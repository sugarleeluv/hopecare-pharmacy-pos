"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  Download,
  Loader2,
  MapPin,
  Menu,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  OWNER_RANGE_OPTIONS,
  computeOwnerOverviewMetrics,
  fetchOwnerOverview,
  formatCompactIDR,
  formatExactIDR,
  formatIntegerID,
  formatPercentID,
  getRangeMeta,
  type OwnerBranchOption,
  type OwnerDateRange,
  type OwnerOverviewApiResponse,
  type RawBranchRevenueRecord,
} from "@/lib/owner-overview";
import { exportOwnerOverviewPdf } from "@/lib/pdf-owner-overview";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
import { useHopeCare } from "@/context/HopeCareContext";
import { OwnerPortalSidebar } from "./OwnerPortalSidebar";
import { OwnerRevenueCharts } from "./OwnerRevenueCharts";

interface OwnerOverviewViewProps {
  embedded?: boolean;
}

function buildGrowthTooltip(
  current: number,
  previous: number,
  formatter: (value: number) => string
): string {
  if (previous <= 0) {
    return `Periode ini: ${formatter(current)} · Periode sebelumnya: ${formatter(previous)} (belum ada data pembanding)`;
  }
  return `Rumus: (${formatter(current)} − ${formatter(previous)}) ÷ ${formatter(previous)} × 100%`;
}

function getGrowthColorClass(value: number | null): string {
  if (value === null) return "text-slate-400";
  if (value > 0) return "text-[#16A34A]";
  if (value < 0) return "text-rose-600";
  return "text-slate-500";
}

export function OwnerOverviewView({ embedded = false }: OwnerOverviewViewProps) {
  const { showToast } = useHopeCare();

  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [selectedRange, setSelectedRange] = useState<OwnerDateRange>("30d");
  const [availableBranches, setAvailableBranches] = useState<
    OwnerBranchOption[]
  >([]);
  const [rawBranches, setRawBranches] = useState<RawBranchRevenueRecord[]>([]);
  const [currentWindow, setCurrentWindow] = useState<
    { start: string; end: string } | undefined
  >(undefined);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [hopyOpen, setHopyOpen] = useState(false);

  const tableRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `owner-overview:${selectedBranchId || "all"}:${selectedRange}`;
    const cached = getSwrCache<OwnerOverviewApiResponse>(cacheKey, {
      maxAgeMs: 60 * 1000,
    });

    if (cached && refreshTick === 0) {
      setAvailableBranches(cached.availableBranches);
      setRawBranches(cached.branches);
      setCurrentWindow(cached.currentWindow);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }
    setError(null);

    fetchOwnerOverview({
      branchId: selectedBranchId || undefined,
      range: selectedRange,
      signal: controller.signal,
    })
      .then((res) => {
        setSwrCache(cacheKey, res);
        setAvailableBranches(res.availableBranches);
        setRawBranches(res.branches);
        setCurrentWindow(res.currentWindow);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cached) {
          setError("Tidak dapat memuat data pendapatan cabang saat ini.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedBranchId, selectedRange, refreshTick]);

  const metrics = useMemo(
    () => computeOwnerOverviewMetrics(rawBranches),
    [rawBranches]
  );

  const rangeMeta = getRangeMeta(selectedRange);
  const topBranch = metrics.branches[0];

  const handleExport = async () => {
    if (exportingPdf) return;
    if (metrics.branches.length === 0) {
      showToast("Tidak ada data cabang untuk diunduh.", "info");
      return;
    }

    const selectedBranch = availableBranches.find(
      (b) => b.id === selectedBranchId
    );
    const branchCount = availableBranches.length || metrics.branches.length;
    const branchScopeLabel = selectedBranch
      ? selectedBranch.name
      : `Konsolidasi Seluruh Cabang (${branchCount} Cabang)`;
    const branchSlug = selectedBranch
      ? (selectedBranch.code || selectedBranch.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
      : "semua-cabang";

    setExportingPdf(true);
    try {
      await exportOwnerOverviewPdf({
        metrics,
        range: selectedRange,
        periodLabel: rangeMeta.label,
        comparisonLabel: rangeMeta.comparisonLabel,
        growthColumnLabel: rangeMeta.growthColumnLabel,
        branchScopeLabel,
        branchSlug,
        currentWindow,
      });
      showToast("Laporan overview berhasil diunduh (PDF).", "success");
    } catch {
      showToast("Gagal membuat laporan PDF. Silakan coba lagi.", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSidebarSection = (key: "overview" | "branches" | "settings") => {
    if (key === "branches") {
      tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (key === "overview") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    showToast("Pengaturan Owner Portal akan segera tersedia.", "info");
  };

  const selectWrapClass = "relative inline-flex items-center";
  const selectClass =
    "appearance-none bg-white border border-slate-200 hover:border-slate-300 rounded-xl pl-8 pr-7 py-2 text-xs font-medium text-slate-700 focus:border-[#0B57D0] focus:outline-none cursor-pointer transition-colors";

  const kpiCardClass =
    "bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-start justify-between gap-3";
  const kpiIconClass =
    "w-9 h-9 rounded-xl bg-blue-50/90 text-blue-600 border border-blue-100/80 flex items-center justify-center shrink-0";

  const overviewBody = (
    <div className="space-y-4">
      {/* Header / Compact Filter Toolbar */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          {!embedded && (
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
              Overview Pendapatan Cabang
            </h1>
          )}
          <p className={embedded ? "text-xs text-slate-500" : "text-sm text-slate-500 mt-0.5"}>
            Kinerja dan kontribusi pendapatan lintas cabang HopeCare Apotek.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Branch Filter */}
          <div className={selectWrapClass}>
            <MapPin
              strokeWidth={1.75}
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Filter cabang"
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className={selectClass}
            >
              <option value="">
                Semua Cabang ({availableBranches.length || 3} Cabang)
              </option>
              {availableBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Date Range Filter */}
          <div className={selectWrapClass}>
            <Calendar
              strokeWidth={1.75}
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Filter periode"
              value={selectedRange}
              onChange={(e) =>
                setSelectedRange(e.target.value as OwnerDateRange)
              }
              className={selectClass}
            >
              {OWNER_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Export Button */}
          <button
            type="button"
            onClick={handleExport}
            disabled={exportingPdf || loading || metrics.branches.length === 0}
            className="bg-blue-50/90 hover:bg-blue-100/80 text-blue-600 border border-blue-100/80 shadow-none rounded-full px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {exportingPdf ? (
              <>
                <Loader2
                  strokeWidth={1.75}
                  className="w-3.5 h-3.5 animate-spin"
                  aria-hidden="true"
                />
                <span>Menyiapkan PDF...</span>
              </>
            ) : (
              <>
                <Download
                  strokeWidth={1.75}
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                />
                <span>Unduh Laporan</span>
              </>
            )}
          </button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            title="Segarkan data overview"
            aria-label="Segarkan data overview"
            className="p-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <RefreshCw
              strokeWidth={1.75}
              className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`}
            />
          </button>
        </div>
      </header>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4 animate-pulse" aria-busy="true">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"
              >
                <div className="h-3 w-24 rounded bg-slate-200/70" />
                <div className="h-6 w-32 rounded bg-slate-200/90" />
                <div className="h-3 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 h-60" />
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 h-60" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 h-52" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            Gagal Memuat Data
          </p>
          <p className="text-xs text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="rounded-full bg-blue-50/90 hover:bg-blue-100/80 text-blue-600 border border-blue-100/80 px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : metrics.branches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            Belum Ada Data Pendapatan
          </p>
          <p className="text-xs text-slate-500">
            Tidak ditemukan data transaksi cabang untuk filter cabang dan
            periode yang dipilih.
          </p>
        </div>
      ) : (
        <>
          {/* Baris 1: 4 Kartu KPI Utama (Seragam Putih HopeCare) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {/* 1. Total Pendapatan */}
            <div className={kpiCardClass}>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Pendapatan
                </p>
                <p className="text-xl font-semibold text-slate-900 tracking-tight tabular-nums mt-1.5">
                  {formatCompactIDR(metrics.totalRevenue, {
                    longMillions: true,
                  })}
                </p>
                <p
                  className={`text-[11px] font-medium mt-1 ${getGrowthColorClass(metrics.revenueMomPct)}`}
                  title={buildGrowthTooltip(
                    metrics.totalRevenue,
                    metrics.previousTotalRevenue,
                    formatExactIDR
                  )}
                >
                  {metrics.revenueMomPct === null ? (
                    <>
                      <span>&mdash;</span>{" "}
                      <span className="text-slate-400 font-normal">
                        belum ada data pembanding
                      </span>
                    </>
                  ) : (
                    <>
                      {formatPercentID(metrics.revenueMomPct, true)}{" "}
                      <span className="text-slate-400 font-normal">
                        {rangeMeta.comparisonLabel}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span className={kpiIconClass}>
                <Wallet strokeWidth={1.75} className="w-4 h-4" />
              </span>
            </div>

            {/* 2. Laba Kotor (Gross Profit) */}
            <div className={kpiCardClass}>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  Laba Kotor (Gross Profit)
                </p>
                <p className="text-xl font-semibold text-slate-900 tracking-tight tabular-nums mt-1.5">
                  {formatCompactIDR(metrics.grossProfit, {
                    longMillions: true,
                  })}
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-1">
                  {formatPercentID(metrics.grossMarginPct)} Margin
                </p>
              </div>
              <span className={kpiIconClass}>
                <TrendingUp strokeWidth={1.75} className="w-4 h-4" />
              </span>
            </div>

            {/* 3. Total Transaksi */}
            <div className={kpiCardClass}>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Transaksi
                </p>
                <p className="text-xl font-semibold text-slate-900 tracking-tight tabular-nums mt-1.5">
                  {formatIntegerID(metrics.totalTransactions)} Order
                </p>
                <p
                  className={`text-[11px] font-medium mt-1 ${getGrowthColorClass(metrics.transactionsMomPct)}`}
                  title={buildGrowthTooltip(
                    metrics.totalTransactions,
                    metrics.previousTotalTransactions,
                    (v) => `${formatIntegerID(v)} order`
                  )}
                >
                  {metrics.transactionsMomPct === null ? (
                    <>
                      <span>&mdash;</span>{" "}
                      <span className="text-slate-400 font-normal">
                        belum ada data pembanding
                      </span>
                    </>
                  ) : (
                    <>
                      {formatPercentID(metrics.transactionsMomPct, true)}{" "}
                      <span className="text-slate-400 font-normal">
                        {rangeMeta.comparisonLabel}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span className={kpiIconClass}>
                <ShoppingBag strokeWidth={1.75} className="w-4 h-4" />
              </span>
            </div>

            {/* 4. Rata-rata Belanja (AOV) */}
            <div className={kpiCardClass}>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  Rata-rata Belanja (AOV)
                </p>
                <p className="text-xl font-semibold text-slate-900 tracking-tight tabular-nums mt-1.5">
                  {formatExactIDR(metrics.consolidatedAov)}
                </p>
                <p
                  className={`text-[11px] font-medium mt-1 ${getGrowthColorClass(metrics.aovMomPct)}`}
                  title={buildGrowthTooltip(
                    metrics.consolidatedAov,
                    metrics.previousConsolidatedAov,
                    formatExactIDR
                  )}
                >
                  {metrics.aovMomPct === null ? (
                    <>
                      <span>&mdash;</span>{" "}
                      <span className="text-slate-400 font-normal">
                        belum ada data pembanding
                      </span>
                    </>
                  ) : (
                    <>
                      {formatPercentID(metrics.aovMomPct, true)}{" "}
                      <span className="text-slate-400 font-normal">
                        {rangeMeta.comparisonLabel}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span className={kpiIconClass}>
                <Receipt strokeWidth={1.75} className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Baris 2: Visualisasi Grafik (2 Kolom) */}
          <OwnerRevenueCharts
            branches={metrics.branches}
            totalRevenue={metrics.totalRevenue}
          />

          {/* Baris 3: Tabel Ringkasan Pendapatan per Cabang (Clean Notion-Style) */}
          <section
            ref={tableRef}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden"
          >
            <div className="px-5 pt-5 pb-3.5 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">
                Ringkasan Pendapatan per Cabang
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {rangeMeta.subtitleLabel}
              </p>
            </div>

            <div className="w-full overflow-x-auto admin-thin-scroll">
              <table className="w-full text-xs border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                    <th className="py-3 px-5 text-left font-medium">Cabang</th>
                    <th className="py-3 px-3 text-left font-medium">Status</th>
                    <th className="py-3 px-3 text-right font-medium">
                      Total Pendapatan
                    </th>
                    <th className="py-3 px-3 text-right font-medium">
                      Kontribusi (%)
                    </th>
                    <th className="py-3 px-3 text-right font-medium">
                      Total Transaksi
                    </th>
                    <th className="py-3 px-3 text-right font-medium">
                      Rata-rata Belanja (AOV)
                    </th>
                    <th
                      className="py-3 px-5 text-right font-medium"
                      title="Rumus: ((Pendapatan Periode Ini − Periode Sebelumnya) ÷ Periode Sebelumnya) × 100%"
                    >
                      {rangeMeta.growthColumnLabel}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {metrics.branches.map((branch) => {
                    const growth = branch.momGrowthPct;
                    const growthTooltip = buildGrowthTooltip(
                      branch.revenue,
                      branch.previousRevenue,
                      formatExactIDR
                    );
                    return (
                      <tr
                        key={branch.branchId}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-medium text-slate-900">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: branch.color }}
                              aria-hidden="true"
                            />
                            <span>{branch.branchName}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={
                              branch.isOpen
                                ? "inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700"
                                : "inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                            }
                          >
                            {branch.isOpen ? "Buka" : "Tutup"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCompactIDR(branch.revenue)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-700 tabular-nums">
                          {formatPercentID(branch.contributionPct)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-700 tabular-nums">
                          {formatIntegerID(branch.transactions)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                          {formatExactIDR(branch.aov)}
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right font-medium tabular-nums whitespace-nowrap ${getGrowthColorClass(growth)}`}
                          title={growthTooltip}
                        >
                          {growth === null ? (
                            <span className="text-slate-400 font-normal">
                              &mdash;
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-end gap-1">
                              <span>{formatPercentID(growth, true)}</span>
                              {growth > 0 ? (
                                <TrendingUp
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              ) : growth < 0 ? (
                                <TrendingDown
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot>
                  <tr className="bg-[#FAFAFA]/70 border-t border-slate-200 font-semibold text-slate-900">
                    <td className="py-3.5 px-5">Total Konsolidasi</td>
                    <td className="py-3.5 px-3 text-slate-400 font-normal">
                      &mdash;
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatCompactIDR(metrics.totalRevenue)}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      100,0%
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {formatIntegerID(metrics.totalTransactions)}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatExactIDR(metrics.consolidatedAov)}
                    </td>
                    <td
                      className={`py-3.5 px-5 text-right tabular-nums whitespace-nowrap ${getGrowthColorClass(metrics.revenueMomPct)}`}
                      title={buildGrowthTooltip(
                        metrics.totalRevenue,
                        metrics.previousTotalRevenue,
                        formatExactIDR
                      )}
                    >
                      {metrics.revenueMomPct === null ? (
                        <span className="text-slate-400 font-normal">
                          &mdash;
                        </span>
                      ) : (
                        formatPercentID(metrics.revenueMomPct, true)
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );

  if (embedded) {
    return overviewBody;
  }

  return (
    <div className="min-h-[100dvh] overflow-x-hidden max-w-full flex bg-[#F8FAFC] text-[#0F172A]">
      <OwnerPortalSidebar
        activeKey="overview"
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectSection={handleSidebarSection}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header Bar */}
        <div className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka menu Owner Portal"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div>
              <p className="text-sm font-bold text-[#0F172A] leading-none">
                hopecare
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mt-0.5">
                OWNER PORTAL
              </p>
            </div>
          </div>
        </div>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-7 pb-24 max-w-[1440px] w-full mx-auto">
          {overviewBody}
        </main>
      </div>

      {/* Floating Widget "Tanya Hopy" */}
      {hopyOpen && (
        <div
          role="dialog"
          aria-label="Ringkasan Cepat Hopy"
          className="fixed bottom-16 right-5 z-40 w-80 max-w-[calc(100vw-2.5rem)] bg-white rounded-2xl border border-slate-200 shadow-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-blue-50 text-[#0B57D0] flex items-center justify-center">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-sm font-bold text-[#0F172A]">Tanya Hopy</p>
            </div>
            <button
              type="button"
              onClick={() => setHopyOpen(false)}
              aria-label="Tutup Tanya Hopy"
              className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {topBranch ? (
              <>
                Pada periode <strong>{rangeMeta.label}</strong>, cabang dengan
                kontribusi terbesar adalah{" "}
                <strong>{topBranch.branchName}</strong> sebesar{" "}
                <strong>{formatCompactIDR(topBranch.revenue)}</strong> (
                {formatPercentID(topBranch.contributionPct)} dari total omzet{" "}
                <strong>{formatCompactIDR(metrics.totalRevenue)}</strong>).
              </>
            ) : (
              "Pilih cabang dan periode untuk melihat ringkasan otomatis performa pendapatan."
            )}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setHopyOpen((prev) => !prev)}
        className="fixed bottom-5 right-5 z-40 bg-white border border-slate-200 hover:border-[#0B57D0]/40 shadow-sm rounded-full px-4 py-2.5 text-sm font-medium text-slate-700 inline-flex items-center gap-2 transition-colors cursor-pointer"
      >
        <img
          src="/images/maskot.webp"
          alt="Hopy"
          className="w-5 h-5 rounded-full object-cover"
        />
        <span>Tanya Hopy</span>
      </button>
    </div>
  );
}
