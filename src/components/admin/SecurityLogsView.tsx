"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  RefreshCw,
  Search,
  Monitor,
  Smartphone,
  Tablet,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  Check,
  Loader2,
  MapPin,
  Info,
  Clock,
  Zap,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
import { IOS_EASE } from "@/lib/admin-motion";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import {
  recordSecurityLog,
  type SecurityLogModule,
  type SecurityLogRecord,
  type SecurityLogSeverity,
} from "@/lib/logger";
import type { AuthUserDTO } from "@/types/hopecare";
import { AdminClayKpiCard } from "./AdminClayKpiCard";

const MODULES: Array<"all" | SecurityLogModule> = [
  "all",
  "Auth",
  "Kasir POS",
  "Persetujuan Resep",
  "Inventori",
  "Keuangan",
  "Tim & Staf",
];

const SEVERITY_META: Record<
  SecurityLogSeverity,
  { label: string; dot: string; pill: string }
> = {
  info: {
    label: "Info",
    dot: "bg-[#0B57D0]",
    pill: "bg-blue-50 text-[#0B57D0] border border-blue-200/70",
  },
  warning: {
    label: "Warning",
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 border border-amber-200",
  },
  critical: {
    label: "Critical",
    dot: "bg-rose-500",
    pill: "bg-rose-50 text-rose-700 border border-rose-200",
  },
};

function formatDateWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function formatTimeWithSecondsWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    })
      .format(date)
      .replace(/\./g, ":") + " WIB"
  );
}

function formatExactDateTimeWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return `${formatDateWIB(iso)}, ${formatTimeWithSecondsWIB(iso)}`;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hr lalu`;
  return "";
}

function DeviceIcon({ deviceType }: { deviceType?: string | null }) {
  const lower = (deviceType || "").toLowerCase();
  if (lower === "mobile") {
    return <Smartphone className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />;
  }
  if (lower === "tablet") {
    return <Tablet className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />;
  }
  return <Monitor className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />;
}

function formatDevicePrimaryLine(row: SecurityLogRecord): string {
  const isMobileOrTablet =
    row.device_type === "Mobile" || row.device_type === "Tablet";
  if (isMobileOrTablet && row.device_model) {
    return [row.device_model, row.browser].filter(Boolean).join(" • ");
  }
  return (
    [row.os, row.browser].filter(Boolean).join(" • ") ||
    row.device_model ||
    row.device_type ||
    "Desktop"
  );
}

function formatMetadataKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function flattenMetadataEntries(
  obj: Record<string, unknown> | null | undefined,
  prefix = ""
): Array<{ key: string; value: string }> {
  if (!obj || typeof obj !== "object") return [];
  const entries: Array<{ key: string; value: string }> = [];
  for (const [rawKey, val] of Object.entries(obj)) {
    const label = prefix
      ? `${prefix} / ${formatMetadataKey(rawKey)}`
      : formatMetadataKey(rawKey);
    if (val === null || val === undefined || val === "") {
      entries.push({ key: label, value: "—" });
    } else if (typeof val === "boolean") {
      entries.push({ key: label, value: val ? "Ya" : "Tidak" });
    } else if (typeof val === "object" && !Array.isArray(val)) {
      entries.push(
        ...flattenMetadataEntries(val as Record<string, unknown>, label)
      );
    } else if (Array.isArray(val)) {
      entries.push({
        key: label,
        value:
          val
            .map((item) =>
              typeof item === "object" ? JSON.stringify(item) : String(item)
            )
            .join(", ") || "—",
      });
    } else {
      entries.push({ key: label, value: String(val) });
    }
  }
  return entries;
}

interface SecurityLogsViewProps {
  initialUser?: AuthUserDTO | null;
}

export function SecurityLogsView({ initialUser = null }: SecurityLogsViewProps) {
  const { user, loadingAuth, showToast } = useHopeCare();
  const effectiveUser = user ?? (loadingAuth ? initialUser : null);

  const [logs, setLogs] = useState<SecurityLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [metrics, setMetrics] = useState({
    todayTotal: 0,
    warningCount: 0,
    criticalCount: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState<"all" | SecurityLogModule>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | SecurityLogSeverity>(
    "all"
  );
  const [range, setRange] = useState<"today" | "7d" | "30d">("7d");
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState<SecurityLogRecord | null>(null);
  const [copiedIp, setCopiedIp] = useState(false);

  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [sendingTestLog, setSendingTestLog] = useState(false);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const filterRef = useRef({ search, moduleFilter, severityFilter, page });
  const highlightTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  useEffect(() => {
    filterRef.current = { search, moduleFilter, severityFilter, page };
  }, [search, moduleFilter, severityFilter, page]);

  useEffect(() => {
    const timers = highlightTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const handleIncomingLog = useCallback((incoming: SecurityLogRecord) => {
    if (!incoming?.id) return;
    if (seenIdsRef.current.has(incoming.id)) return;
    seenIdsRef.current.add(incoming.id);

    setMetrics((prev) => ({
      todayTotal: prev.todayTotal + 1,
      warningCount:
        prev.warningCount + (incoming.severity === "warning" ? 1 : 0),
      criticalCount:
        prev.criticalCount + (incoming.severity === "critical" ? 1 : 0),
    }));

    const { search: curQ, moduleFilter: curMod, severityFilter: curSev, page: curPage } =
      filterRef.current;

    if (curMod !== "all" && incoming.module !== curMod) return;
    if (curSev !== "all" && incoming.severity !== curSev) return;
    const q = curQ.trim().toLowerCase();
    if (q) {
      const hay = [
        incoming.actor_name,
        incoming.action,
        incoming.device_model,
        incoming.os,
        incoming.browser,
        incoming.ip_address,
        incoming.location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return;
    }

    setPagination((prev) => {
      const total = prev.total + 1;
      return {
        ...prev,
        total,
        totalPages: Math.max(1, Math.ceil(total / prev.limit)),
      };
    });

    if (curPage === 1) {
      setLogs((prev) => {
        if (prev.some((row) => row.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 15);
      });
      setHighlightedIds((prev) => {
        const next = new Set(prev);
        next.add(incoming.id);
        return next;
      });
      const existing = highlightTimersRef.current.get(incoming.id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        setHighlightedIds((prev) => {
          if (!prev.has(incoming.id)) return prev;
          const next = new Set(prev);
          next.delete(incoming.id);
          return next;
        });
        highlightTimersRef.current.delete(incoming.id);
      }, 3500);
      highlightTimersRef.current.set(incoming.id, timer);
    }
  }, []);

  const buildQueryString = useCallback(
    (overrides?: { page?: number }) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("q", search.trim());
      if (moduleFilter !== "all") qs.set("module", moduleFilter);
      if (severityFilter !== "all") qs.set("severity", severityFilter);
      qs.set("range", range);
      qs.set("page", String(overrides?.page ?? page));
      qs.set("limit", "15");
      return qs.toString();
    },
    [search, moduleFilter, severityFilter, range, page]
  );

  const loadLogs = useCallback(async () => {
    if (effectiveUser?.role !== "super_admin") {
      setLoading(false);
      return;
    }
    const qsStr = buildQueryString();
    const cacheKey = `security-logs:${qsStr}`;
    const cached = getSwrCache<{
      logs: SecurityLogRecord[];
      metrics: { todayTotal: number; warningCount: number; criticalCount: number };
      pagination: { page: number; limit: number; total: number; totalPages: number };
      tableMissing: boolean;
    }>(cacheKey, { maxAgeMs: 45 * 1000 });

    if (cached) {
      for (const row of cached.logs) {
        seenIdsRef.current.add(row.id);
      }
      setLogs(cached.logs);
      setMetrics(cached.metrics);
      setPagination(cached.pagination);
      setTableMissing(cached.tableMissing);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`/api/security-logs?${qsStr}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        if (!cached) showToast("Gagal memuat log keamanan", "error");
        return;
      }
      const data = await res.json();
      const loaded: SecurityLogRecord[] = data.logs || [];
      for (const row of loaded) {
        seenIdsRef.current.add(row.id);
      }
      const nextMetrics = data.metrics || {
        todayTotal: 0,
        warningCount: 0,
        criticalCount: 0,
      };
      const nextPagination = data.pagination || {
        page: 1,
        limit: 15,
        total: 0,
        totalPages: 1,
      };
      const nextTableMissing = Boolean(data.tableMissing);
      setSwrCache(cacheKey, {
        logs: loaded,
        metrics: nextMetrics,
        pagination: nextPagination,
        tableMissing: nextTableMissing,
      });
      setLogs(loaded);
      setMetrics(nextMetrics);
      setPagination(nextPagination);
      setTableMissing(nextTableMissing);
    } catch {
      if (!cached) showToast("Gagal terhubung ke server log keamanan", "error");
    } finally {
      setLoading(false);
    }
  }, [effectiveUser?.role, buildQueryString, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Supabase Realtime subscription (postgres_changes + broadcast fallback)
  useEffect(() => {
    if (effectiveUser?.role !== "super_admin" || !isSupabaseAuthConfigured()) {
      return;
    }

    let supabase;
    try {
      supabase = createClient();
    } catch {
      return;
    }

    const channel = supabase
      .channel("security-logs-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "security_logs" },
        (payload) => {
          handleIncomingLog(payload.new as SecurityLogRecord);
        }
      )
      .on("broadcast", { event: "new_security_log" }, ({ payload }) => {
        if (payload && typeof payload === "object") {
          handleIncomingLog(payload as SecurityLogRecord);
        }
      })
      .subscribe();

    return () => {
      void channel.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [effectiveUser?.role, handleIncomingLog]);

  useEffect(() => {
    if (!selectedLog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedLog(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedLog]);

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 1500);
    } catch {
      // ignore clipboard error
    }
  };

  const handleSendTestLog = async () => {
    if (sendingTestLog) return;
    setSendingTestLog(true);
    try {
      const created = await recordSecurityLog({
        module: "Auth",
        action: "Uji Deteksi Perangkat & Realtime Log",
        severity: "info",
        metadata: { trigger: "Tombol Test Log" },
      });
      if (created) {
        showToast("Log uji coba terkirim", "success");
        setTimeout(() => {
          handleIncomingLog(created);
        }, 400);
      } else {
        showToast("Log uji coba dikirim (memuat ulang...)", "info");
        await loadLogs();
      }
    } finally {
      setSendingTestLog(false);
    }
  };

  if (loadingAuth && !initialUser) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
        <span>Memeriksa hak akses...</span>
      </div>
    );
  }

  if (!effectiveUser || effectiveUser.role !== "super_admin") {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0B57D0] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Akses Khusus Owner</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
          Modul Log Keamanan &amp; Aktivitas hanya dapat diakses oleh akun dengan
          wewenang <strong>Super Admin / Owner</strong>.
        </p>
      </div>
    );
  }

  const fromItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const toItem = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <div className="space-y-4">
      {/* TOP 3D CLAY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        <AdminClayKpiCard
          variant="ice"
          label="Total Aktivitas Hari Ini"
          value={metrics.todayTotal}
          subtitle="Rekam jejak harian"
          icon={<Activity className="w-5 h-5" />}
        />
        <AdminClayKpiCard
          variant="royal"
          label="Peringatan / Gagal Login"
          value={metrics.warningCount}
          subtitle="Periode terpilih"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
        <AdminClayKpiCard
          variant="navy"
          label="Perubahan Sensitif"
          value={metrics.criticalCount}
          subtitle="Aksi kritikal & akses"
          icon={<ShieldAlert className="w-5 h-5" />}
        />
      </div>

      {/* Setup Banner if SQL migration hasn't been applied yet */}
      {tableMissing && (
        <div className="rounded-2xl bg-blue-50/90 border border-blue-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
          <Info className="w-4 h-4 text-[#0B57D0] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">
              Tabel <code className="font-mono text-[#0B57D0]">security_logs</code>{" "}
              belum tersedia di Supabase.
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Jalankan file migrasi{" "}
              <code className="font-mono text-slate-800">
                supabase/migrations/20261230_create_security_logs.sql
              </code>{" "}
              agar seluruh aktivitas mulai terekam otomatis.
            </p>
          </div>
        </div>
      )}

      {/* UNIFIED ODOO-LITE FILTER + TABLE CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative w-full sm:flex-1 sm:min-w-[180px] sm:max-w-[240px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari aktor, aksi, perangkat, IP..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-nowrap">
              <select
                value={moduleFilter}
                onChange={(e) => {
                  setModuleFilter(e.target.value as "all" | SecurityLogModule);
                  setPage(1);
                }}
                aria-label="Filter Modul"
                className="px-2.5 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
              >
                {MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m === "all" ? "Semua Modul" : m}
                  </option>
                ))}
              </select>

              <select
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value as "all" | SecurityLogSeverity);
                  setPage(1);
                }}
                aria-label="Filter Severity"
                className="px-2.5 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
              >
                <option value="all">Semua Severity</option>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 text-[11px]">
              {(
                [
                  { id: "today", label: "Hari ini" },
                  { id: "7d", label: "7 Hari" },
                  { id: "30d", label: "30 Hari" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRange(opt.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full transition cursor-pointer ${
                    range === opt.id
                      ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                      : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={sendingTestLog}
              onClick={handleSendTestLog}
              title="Kirim log uji coba untuk tes deteksi perangkat & realtime"
              className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200/80 text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {sendingTestLog ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              <span>Test Log</span>
            </button>

            <button
              type="button"
              onClick={loadLogs}
              title="Refresh log keamanan"
              aria-label="Refresh log keamanan"
              className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[#0B57D0] transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* HopeCare Notion-Style Log Table */}
        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left py-3 px-4 whitespace-nowrap">
                  Waktu (WIB)
                </th>
                <th className="text-left py-3 px-3 whitespace-nowrap">Aktor</th>
                <th className="text-left py-3 px-3">Modul &amp; Aksi</th>
                <th className="text-left py-3 px-3 whitespace-nowrap">
                  Perangkat &amp; Lokasi
                </th>
                <th className="text-left py-3 px-3 whitespace-nowrap">
                  Severity
                </th>
                <th className="text-right py-3 px-4 whitespace-nowrap">
                  Detail
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0] mx-auto mb-2" />
                    Memuat log aktivitas...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Belum ada catatan aktivitas yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                logs.map((row) => {
                  const sev =
                    SEVERITY_META[row.severity] ?? SEVERITY_META.info;
                  const primaryDevice = formatDevicePrimaryLine(row);
                  const relativeHint = formatRelativeTime(row.created_at);
                  const isHighlighted = highlightedIds.has(row.id);

                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedLog(row)}
                      className={`transition-colors duration-700 cursor-pointer ${
                        isHighlighted
                          ? "bg-blue-50/90 hover:bg-blue-50"
                          : "hover:bg-[#F8FAFC]"
                      }`}
                    >
                      {/* Detailed WIB Timestamp */}
                      <td
                        className="py-3.5 px-4 whitespace-nowrap"
                        title={formatExactDateTimeWIB(row.created_at)}
                      >
                        <span className="font-semibold text-slate-900 block tabular-nums">
                          {formatDateWIB(row.created_at)}
                        </span>
                        <div className="flex items-center gap-1 mt-0.5 whitespace-nowrap">
                          <span className="font-mono text-[11px] font-semibold text-[#0B57D0] tabular-nums">
                            {formatTimeWithSecondsWIB(row.created_at)}
                          </span>
                          {relativeHint && (
                            <span className="text-[10px] text-slate-400 font-sans font-normal">
                              · {relativeHint}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-900 block">
                          {row.actor_name}
                        </span>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium">
                          {row.actor_role}
                        </span>
                      </td>

                      {/* Module & Action */}
                      <td className="py-3.5 px-3 min-w-[220px]">
                        <span className="text-[11px] font-semibold text-[#0B57D0] block">
                          {row.module}
                        </span>
                        <span className="text-slate-800 font-medium block mt-0.5">
                          {row.action}
                        </span>
                      </td>

                      {/* Device (Windows 11 • Chrome 131) & Location (Semarang, ID · 114.x.x.x) */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-900 font-semibold">
                          <DeviceIcon deviceType={row.device_type} />
                          <span>{primaryDevice}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 block mt-0.5 tabular-nums">
                          {row.location || "—"}
                          {row.ip_address ? ` · ${row.ip_address}` : ""}
                        </span>
                      </td>

                      {/* Severity */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                          <span className={`w-2 h-2 rounded-full ${sev.dot}`} />
                          {sev.label}
                        </span>
                      </td>

                      {/* Detail Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(row);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-[#0B57D0]/40 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] transition cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="tabular-nums">
            Menampilkan {fromItem}–{toItem} dari {pagination.total} log
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 font-semibold text-slate-700 tabular-nums">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT SLIDE-OVER DETAIL DRAWER */}
      <AnimatePresence>
        {selectedLog && (
          <motion.div
            key="log-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setSelectedLog(null)}
            className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-end sm:items-stretch sm:justify-end"
          >
            <motion.aside
              initial={{ y: "100%", opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0.9 }}
              transition={{ duration: 0.18, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[85dvh] sm:max-h-none sm:h-[100dvh] rounded-t-2xl sm:rounded-none bg-white shadow-2xl border-t sm:border-t-0 sm:border-l border-slate-200 flex flex-col pb-[env(safe-area-inset-bottom)]"
            >
              {/* Mobile drag handle */}
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                <span className="w-10 h-1 rounded-full bg-slate-200" aria-hidden="true" />
              </div>
              {/* Drawer Header */}
              <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        (SEVERITY_META[selectedLog.severity] ?? SEVERITY_META.info)
                          .pill
                      }`}
                    >
                      {(SEVERITY_META[selectedLog.severity] ?? SEVERITY_META.info)
                        .label}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 leading-snug">
                    {selectedLog.action}
                  </h2>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-[#0B57D0] tabular-nums">
                    <Clock className="w-3 h-3" />
                    {formatExactDateTimeWIB(selectedLog.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label="Tutup detail log"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-xs">
                {/* Info Aktor */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Aktor
                  </h3>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Nama</span>
                      <span className="font-semibold text-slate-900">
                        {selectedLog.actor_name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Peran</span>
                      <span className="font-medium text-slate-800">
                        {selectedLog.actor_role}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Jaringan & Lokasi */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Jaringan &amp; Lokasi
                  </h3>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">IP Address</span>
                      <div className="flex items-center gap-1.5">
                        <code className="font-mono font-semibold text-slate-900">
                          {selectedLog.ip_address || "—"}
                        </code>
                        {selectedLog.ip_address && (
                          <button
                            type="button"
                            onClick={() => handleCopyIp(selectedLog.ip_address!)}
                            aria-label="Salin IP Address"
                            className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          >
                            {copiedIp ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Lokasi</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <MapPin className="w-3 h-3 text-[#0B57D0]" />
                        {selectedLog.location || "—"}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Perangkat & Browser */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Perangkat &amp; Browser
                  </h3>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Model Perangkat</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {selectedLog.device_model || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Tipe Perangkat</span>
                      <span className="font-medium text-slate-800">
                        {selectedLog.device_type || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Sistem Operasi</span>
                      <span className="font-medium text-slate-800">
                        {selectedLog.os || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Browser</span>
                      <span className="font-medium text-slate-800">
                        {selectedLog.browser || "—"}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70">
                      <span className="text-[11px] text-slate-500 block mb-1">
                        Raw User Agent
                      </span>
                      <p className="font-mono text-[10px] text-slate-600 leading-relaxed break-all bg-white rounded-lg border border-slate-200/70 p-2">
                        {selectedLog.user_agent || "—"}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Metadata (Formatted Key-Value List) */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Detail Tambahan
                  </h3>
                  {(() => {
                    const kv = flattenMetadataEntries(selectedLog.metadata);
                    if (kv.length === 0) {
                      return (
                        <p className="text-slate-400 italic">
                          Tidak ada detail tambahan.
                        </p>
                      );
                    }
                    return (
                      <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 divide-y divide-slate-200/60 overflow-hidden">
                        {kv.map((item) => (
                          <div
                            key={item.key}
                            className="px-3.5 py-2.5 flex items-start justify-between gap-3"
                          >
                            <span className="text-slate-500 shrink-0">
                              {item.key}
                            </span>
                            <span className="font-medium text-slate-900 text-right break-words">
                              {item.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </section>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
