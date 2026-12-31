"use client";

import React, { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  Receipt,
  MessageSquareText,
  FileCheck2,
  Boxes,
  BookOpen,
  Calculator,
  Users,
  ExternalLink,
  Loader2,
  ShieldCheck,
  MapPin,
  Clock,
  History,
  Menu,
  Settings,
  ShieldAlert,
  LayoutGrid,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { canAccessReports } from "@/lib/session-token";
import { IOS_SPRING_PILL } from "@/lib/admin-motion";
import type { AuthUserDTO } from "@/types/hopecare";
import { PharmacistChatDesk } from "./PharmacistChatDesk";
import { AdminPanelSkeleton } from "./AdminLoadingSkeleton";
import type {
  AdminThemePreset,
  AdminSurfaceStyle,
  AdminTableDensity,
} from "./AdminSettingsPanel";

const PosCashierPanel = dynamic(
  () => import("./PosCashierPanel").then((m) => m.PosCashierPanel),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const InventoryRestockPanel = dynamic(
  () =>
    import("./InventoryRestockPanel").then((m) => m.InventoryRestockPanel),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const AccountingWorkspacePanel = dynamic(
  () =>
    import("./AccountingWorkspacePanel").then(
      (m) => m.AccountingWorkspacePanel
    ),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const FinancialReportsSakEmkmPanel = dynamic(
  () =>
    import("./FinancialReportsSakEmkmPanel").then(
      (m) => m.FinancialReportsSakEmkmPanel
    ),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const TransactionHistoryReportPanel = dynamic(
  () =>
    import("./TransactionHistoryReportPanel").then(
      (m) => m.TransactionHistoryReportPanel
    ),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const StaffManagementPanel = dynamic(
  () => import("./StaffManagementPanel").then((m) => m.StaffManagementPanel),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const SecurityLogsView = dynamic(
  () => import("./SecurityLogsView").then((m) => m.SecurityLogsView),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const OwnerOverviewView = dynamic(
  () =>
    import("@/components/owner/OwnerOverviewView").then(
      (m) => m.OwnerOverviewView
    ),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);
const AdminSettingsPanel = dynamic(
  () => import("./AdminSettingsPanel").then((m) => m.AdminSettingsPanel),
  { ssr: false, loading: () => <AdminPanelSkeleton /> }
);

type AdminTab =
  | "pos"
  | "consultation"
  | "prescriptions"
  | "stock"
  | "overview"
  | "accounting"
  | "reports"
  | "transaction-history"
  | "staff"
  | "security-logs"
  | "settings";

const TAB_CLAY_ICONS: Record<AdminTab, string> = {
  pos: "/images/admin-icons/pos.webp",
  consultation: "/images/admin-icons/consultation.webp",
  prescriptions: "/images/admin-icons/prescriptions.webp",
  stock: "/images/admin-icons/stock.webp",
  overview: "/images/bento-lacak.webp",
  accounting: "/images/bento-lacak.webp",
  reports: "/images/bento-resep.webp",
  "transaction-history": "/images/admin-icons/transaction-history.webp",
  staff: "/images/admin-icons/staff.webp",
  "security-logs": "/images/admin-icons/settings.webp",
  settings: "/images/admin-icons/settings.webp",
};

const ADMIN_THEME_STORAGE_KEY = "hopecare-admin-theme";
const ADMIN_SURFACE_STORAGE_KEY = "hopecare-admin-surface";
const ADMIN_DENSITY_STORAGE_KEY = "hopecare-admin-density";

type BadgeKey = "pos" | "consultation" | "prescriptions";
type StaffRole =
  | "super_admin"
  | "accounting_staff"
  | "pharmacist"
  | "cashier_admin";

interface MenuItemConfig {
  id: AdminTab;
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badgeKey?: BadgeKey;
  allowedRoles: StaffRole[];
}

interface MenuGroupConfig {
  groupLabel: string;
  items: MenuItemConfig[];
}

const MENU_GROUPS: MenuGroupConfig[] = [
  {
    groupLabel: "OPERASIONAL",
    items: [
      {
        id: "pos",
        label: "Kasir POS",
        icon: Receipt,
        badgeKey: "pos",
        allowedRoles: ["super_admin", "cashier_admin"],
      },
      {
        id: "consultation",
        label: "Konsultasi",
        icon: MessageSquareText,
        badgeKey: "consultation",
        allowedRoles: ["super_admin", "pharmacist"],
      },
      {
        id: "prescriptions",
        label: "Persetujuan Resep",
        icon: FileCheck2,
        badgeKey: "prescriptions",
        allowedRoles: ["super_admin", "pharmacist"],
      },
      {
        id: "stock",
        label: "Inventori",
        icon: Boxes,
        allowedRoles: ["super_admin", "pharmacist", "cashier_admin", "accounting_staff"],
      },
    ],
  },
  {
    groupLabel: "KEUANGAN",
    items: [
      {
        id: "overview",
        label: "Overview",
        icon: LayoutGrid,
        allowedRoles: ["super_admin", "accounting_staff"],
      },
      {
        id: "transaction-history",
        label: "Histori Transaksi",
        icon: History,
        allowedRoles: ["super_admin", "accounting_staff"],
      },
      {
        id: "accounting",
        label: "Akuntansi",
        icon: BookOpen,
        allowedRoles: ["super_admin", "accounting_staff"],
      },
      {
        id: "reports",
        label: "Laporan Keuangan",
        icon: Calculator,
        allowedRoles: ["super_admin", "accounting_staff"],
      },
    ],
  },
  {
    groupLabel: "SISTEM & AKSES",
    items: [
      {
        id: "staff",
        label: "Tim & Staf",
        icon: Users,
        allowedRoles: ["super_admin"],
      },
      {
        id: "security-logs",
        label: "Log Keamanan",
        icon: ShieldAlert,
        allowedRoles: ["super_admin"],
      },
    ],
  },
];

function isPrescriptionConsultation(c: {
  rxCode?: string | null;
  prescriptionImageUrl?: string | null;
  prescriptionStatus?: string | null;
}): boolean {
  const status = (c.prescriptionStatus || "").toUpperCase();
  return Boolean(
    c.rxCode ||
      c.prescriptionImageUrl ||
      (status && status !== "NONE")
  );
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}

const ROLE_DISPLAY: Record<string, string> = {
  super_admin: "Super Admin / Owner",
  accounting_staff: "Staf Akuntansi Pusat",
  pharmacist: "Apoteker SIPA",
  cashier_admin: "Kasir & Admin Toko",
};

const TAB_TITLES: Record<AdminTab, string> = {
  pos: "Kasir POS",
  consultation: "Konsultasi",
  prescriptions: "Persetujuan Resep",
  stock: "Inventori",
  overview: "Overview Pendapatan",
  accounting: "Akuntansi",
  reports: "Laporan Keuangan",
  "transaction-history": "Histori Transaksi",
  staff: "Tim & Staf",
  "security-logs": "Log Keamanan & Aktivitas",
  settings: "Pengaturan Akun",
};

interface AdminDashboardViewProps {
  initialTab?: AdminTab;
  initialUser?: AuthUserDTO | null;
}

export function AdminDashboardView({
  initialTab = "pos",
  initialUser = null,
}: AdminDashboardViewProps) {
  const router = useRouter();
  const {
    user,
    loadingAuth,
    logout,
    branches,
    activeBranch,
    activeBranchId,
    setActiveBranchId,
    toggleActiveBranchOpen,
    refreshBranches,
    showToast,
  } = useHopeCare();

  const effectiveUser = user ?? (loadingAuth ? initialUser : null);

  const allowedTabs: AdminTab[] =
    effectiveUser?.role === "pharmacist"
      ? ["consultation", "prescriptions", "stock", "settings"]
      : effectiveUser?.role === "cashier_admin"
      ? ["pos", "stock", "settings"]
      : effectiveUser?.role === "accounting_staff"
      ? ["overview", "accounting", "reports", "transaction-history", "settings"]
      : effectiveUser?.role === "super_admin"
      ? [
          "pos",
          "consultation",
          "prescriptions",
          "stock",
          "overview",
          "accounting",
          "reports",
          "transaction-history",
          "staff",
          "security-logs",
          "settings",
        ]
      : [];

  const resolvedDefaultTab =
    allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0] ?? "pos";

  const [activeTab, setActiveTab] = useState<AdminTab>(resolvedDefaultTab);
  const [visitedTabs, setVisitedTabs] = useState<AdminTab[]>(() => [
    resolvedDefaultTab,
  ]);
  const [webQueueCount, setWebQueueCount] = useState<number>(0);
  const [consultationCount, setConsultationCount] = useState<number>(0);
  const [prescriptionCount, setPrescriptionCount] = useState<number>(0);
  const [accountingRefreshSignal, setAccountingRefreshSignal] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [adminTheme, setAdminTheme] = useState<AdminThemePreset>("clay-clean");

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen]);
  const [surfaceStyle, setSurfaceStyle] = useState<AdminSurfaceStyle>("clay");
  const [tableDensity, setTableDensity] = useState<AdminTableDensity>("compact");
  const [nowRealtime, setNowRealtime] = useState<Date | null>(null);

  useEffect(() => {
    setNowRealtime(new Date());
    const timer = setInterval(() => setNowRealtime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const realtimeWibDate = nowRealtime
    ? new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(nowRealtime)
    : "";

  const realtimeWibTime = nowRealtime
    ? new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
        .format(nowRealtime)
        .replace(/\./g, ":") + " WIB"
    : "";

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
      if (
        saved === "clay-diorama" ||
        saved === "clay-clean" ||
        saved === "dark-clay"
      ) {
        setAdminTheme(saved);
      }
      const savedSurface = window.localStorage.getItem(ADMIN_SURFACE_STORAGE_KEY);
      if (savedSurface === "clay" || savedSurface === "flat") {
        setSurfaceStyle(savedSurface);
      }
      const savedDensity = window.localStorage.getItem(ADMIN_DENSITY_STORAGE_KEY);
      if (savedDensity === "compact" || savedDensity === "comfortable") {
        setTableDensity(savedDensity);
      }
    } catch {
      // ignore storage error
    }
  }, []);

  const handleAdminThemeChange = useCallback((nextTheme: AdminThemePreset) => {
    setAdminTheme(nextTheme);
    try {
      window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage error
    }
  }, []);

  const handleSurfaceStyleChange = useCallback((nextSurface: AdminSurfaceStyle) => {
    setSurfaceStyle(nextSurface);
    try {
      window.localStorage.setItem(ADMIN_SURFACE_STORAGE_KEY, nextSurface);
    } catch {
      // ignore storage error
    }
  }, []);

  const handleTableDensityChange = useCallback((nextDensity: AdminTableDensity) => {
    setTableDensity(nextDensity);
    try {
      window.localStorage.setItem(ADMIN_DENSITY_STORAGE_KEY, nextDensity);
    } catch {
      // ignore storage error
    }
  }, []);

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev.includes(activeTab) ? prev : [...prev, activeTab]
    );
  }, [activeTab]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(
        allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0]
      );
    }
  }, [effectiveUser?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch initial sidebar badge counts when branch/role loads (parallel, skip duplicate consultation fetch when chat desk is active)
  const branchIdForCounts = activeBranch?.id ?? "";
  const userRoleForCounts = effectiveUser?.role ?? "";
  const isChatDeskActive =
    activeTab === "consultation" || activeTab === "prescriptions";

  const refreshSidebarCounts = useCallback(async () => {
    if (!branchIdForCounts || !userRoleForCounts) return;

    const tasks: Promise<void>[] = [];

    if (
      userRoleForCounts === "cashier_admin" ||
      userRoleForCounts === "super_admin"
    ) {
      tasks.push(
        (async () => {
          try {
            const res = await fetch(
              `/api/transactions?branchId=${encodeURIComponent(branchIdForCounts)}&channel=web_online`,
              { cache: "no-store" }
            );
            if (res.ok) {
              const data = await res.json();
              const active = (data.transactions || []).filter(
                (t: { status: string }) =>
                  t.status !== "completed" && t.status !== "cancelled"
              ).length;
              setWebQueueCount(active);
            }
          } catch {
            // ignore silent badge poll failure
          }
        })()
      );
    }

    if (
      !isChatDeskActive &&
      (userRoleForCounts === "pharmacist" ||
        userRoleForCounts === "super_admin")
    ) {
      tasks.push(
        (async () => {
          try {
            const res = await fetch(
              `/api/consultations?branchId=${encodeURIComponent(branchIdForCounts)}`,
              { cache: "no-store" }
            );
            if (res.ok) {
              const data = await res.json();
              const all: Array<{
                status?: string | null;
                mode?: string | null;
                rxCode?: string | null;
                prescriptionImageUrl?: string | null;
                prescriptionStatus?: string | null;
                messages?: Array<{ sender?: string }>;
              }> = data.consultations || [];
              const activeOnly = all.filter(
                (c) => (c.status || "").toLowerCase() !== "archived"
              );
              const rxCount = activeOnly.filter(
                isPrescriptionConsultation
              ).length;
              const consultCount = activeOnly.filter(
                (c) =>
                  !isPrescriptionConsultation(c) &&
                  (c.mode === "pharmacist_live" ||
                    (c.messages || []).some(
                      (m) => m.sender === "user" || m.sender === "pharmacist"
                    ))
              ).length;
              setConsultationCount(consultCount);
              setPrescriptionCount(rxCount);
            }
          } catch {
            // ignore silent badge poll failure
          }
        })()
      );
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }, [branchIdForCounts, userRoleForCounts, isChatDeskActive]);

  useEffect(() => {
    refreshSidebarCounts();
  }, [refreshSidebarCounts]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    router.replace("/staff/login");
    router.refresh();
  };

  if (loggingOut) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
        <span>Mengakhiri sesi portal internal...</span>
      </div>
    );
  }

  if (loadingAuth && !effectiveUser) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
        <span>Memverifikasi otorisasi sesi internal...</span>
      </div>
    );
  }

  if (!effectiveUser || effectiveUser.role === "customer") {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-8">
        <div className="bg-white rounded-2xl p-8 border border-slate-200/80 shadow-sm max-w-md text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF2FF] text-[#0B57D0] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Akses Portal Internal Dibatasi
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Halaman ini hanya dapat diakses oleh Apoteker, Kasir Cabang, atau Owner
            menggunakan akun resmi perusahaan.
          </p>
          <Link
            href="/staff/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-xs transition-colors"
          >
            Masuk Portal Internal Staff
          </Link>
        </div>
      </div>
    );
  }

  const isSuperAdmin = effectiveUser.role === "super_admin";
  const canSwitchBranch =
    effectiveUser.role === "super_admin" ||
    effectiveUser.role === "accounting_staff";
  const hasReportAccess = canAccessReports(effectiveUser.role);
  const canToggleHours =
    effectiveUser.role === "super_admin" ||
    effectiveUser.role === "cashier_admin";
  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  const triggerAccountingRefresh = () => setAccountingRefreshSignal((n) => n + 1);
  const currentTitle = TAB_TITLES[activeTab];

  const navButtonClass = (isActive: boolean) =>
    `group relative w-full flex items-center ${
      sidebarCollapsed
        ? "md:w-10 md:h-10 md:mx-auto md:justify-center md:px-0 rounded-full"
        : "justify-between py-2.5 px-3.5 rounded-full"
    } text-xs text-left cursor-pointer transition-colors duration-150 ${
      isActive
        ? "text-blue-600 font-medium"
        : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900 rounded-full"
    }`;

  const renderActiveNavPill = () => (
    <motion.span
      layoutId="admin-sidebar-active-pill"
      transition={IOS_SPRING_PILL}
      aria-hidden="true"
      className="bg-blue-50/90 border border-blue-100/80 shadow-none absolute inset-0 rounded-full pointer-events-none"
    />
  );

  const renderRailTooltip = (label: string, count?: number) =>
    sidebarCollapsed ? (
      <span
        role="tooltip"
        className="hidden md:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3 top-1/2 -translate-y-1/2 bg-slate-800 text-white text-[11px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap z-50"
      >
        {label}
        {typeof count === "number" && count > 0 ? ` (${count})` : ""}
      </span>
    ) : null;

  const renderNavCount = (count: number, isActive: boolean) => {
    if (count <= 0) return null;
    if (sidebarCollapsed) {
      return (
        <>
          <span
            aria-hidden="true"
            className="hidden md:block absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white z-20"
          />
          <span
            className={`md:hidden relative z-10 px-2 py-0.5 text-[10px] rounded-full font-semibold tabular-nums ${
              isActive
                ? "bg-blue-100/90 text-blue-600"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {count}
          </span>
        </>
      );
    }
    return (
      <span
        className={`relative z-10 px-2 py-0.5 text-[10px] rounded-full font-semibold tabular-nums flex items-center justify-center ${
          isActive
            ? "bg-blue-100/90 text-blue-600"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        {count}
      </span>
    );
  };

  return (
    <div
      className={`relative admin-clay-theme flex-1 flex flex-col min-h-[100dvh] overflow-x-hidden max-w-full ${
        adminTheme === "dark-clay" ? "admin-theme-dark" : ""
      } ${surfaceStyle === "flat" ? "admin-flat-surface" : ""} ${
        tableDensity === "comfortable" ? "admin-density-comfortable" : ""
      }`}
    >
      {/* FIXED STOREFRONT 3D CLAY DIORAMA / THEME BACKGROUND */}
      {adminTheme === "clay-diorama" && (
        <div
          aria-hidden="true"
          className="clay-diorama-bg fixed inset-0 z-0 pointer-events-none select-none print-hidden bg-gradient-to-b from-[#DCEEFF] via-[#EAF4FF] to-[#DFEFE0]"
        >
          <img
            src="/images/cta.webp"
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-bottom opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/35 to-white/15" />
        </div>
      )}
      {adminTheme === "clay-clean" && (
        <div
          aria-hidden="true"
          className="clay-diorama-bg clay-canvas fixed inset-0 z-0 pointer-events-none print-hidden"
        />
      )}
      {adminTheme === "dark-clay" && (
        <div
          aria-hidden="true"
          className="clay-diorama-bg fixed inset-0 z-0 pointer-events-none print-hidden bg-[#0B1220]"
          style={{
            backgroundImage:
              "radial-gradient(640px circle at 0% 0%, rgba(37, 99, 235, 0.2), transparent 62%), radial-gradient(600px circle at 100% 100%, rgba(56, 189, 248, 0.14), transparent 60%)",
          }}
        />
      )}

      {/* FOREGROUND WORKSPACE */}
      <div className="relative z-10 flex-1 flex flex-col min-h-[100dvh] px-4 py-4 sm:px-6 lg:px-8 gap-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] max-w-full">
        {/* GMAIL-STYLE FIXED FULL-WIDTH TOP HEADER (Logo NEVER shifts when sidebar collapses) */}
        <header className="clay-header rounded-[26px] px-3.5 sm:px-5 py-2.5 sticky top-3 z-40">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {/* Mobile & Tablet (< lg): Open Slide-over Drawer */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={mobileDrawerOpen}
                className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </motion.button>

              {/* Desktop (lg+): Collapse/Expand Rail */}
              <div className="relative group shrink-0 hidden lg:block">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setSidebarCollapsed((v) => !v)}
                  aria-label="Menu utama"
                  aria-expanded={!sidebarCollapsed}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </motion.button>
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 top-full mt-1.5 bg-slate-800 text-white text-[11px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap z-50"
                >
                  Menu utama
                </span>
              </div>

              {/* Stationary HopeCare Brand */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="w-9 h-9 rounded-2xl overflow-hidden bg-white border border-white shadow-[0_6px_14px_-6px_rgba(11,61,145,0.22),inset_0_2px_4px_rgba(255,255,255,0.95)] flex items-center justify-center shrink-0">
                  <img
                    src="/logo-hopecare.webp"
                    alt="HopeCare"
                    className="w-full h-full object-cover scale-125"
                  />
                </div>
                <div className="leading-tight">
                  <span className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight block leading-none">
                    hopecare
                  </span>
                  <span className="text-[10px] font-semibold text-[#0B57D0] tracking-wider uppercase block mt-0.5">
                    Portal Internal
                  </span>
                </div>
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block h-6 w-px bg-slate-200/80 mx-1"
              />

              {/* Active Module Cute 3D Clay Thumbnail + Title (Zero-Delay Switch) */}
              <div className="hidden sm:flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F4F8FF] to-[#DBEAFE] border border-white p-1 shadow-[0_6px_14px_-6px_rgba(11,87,208,0.28),inset_0_2px_3px_rgba(255,255,255,0.95)] flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={TAB_CLAY_ICONS[activeTab]}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-contain scale-110 select-none pointer-events-none"
                  />
                </span>
                <h1 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight tracking-tight truncate">
                  {currentTitle}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {/* Recessed Clay Branch Selector */}
              <div className="clay-inset inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />
                {canSwitchBranch ? (
                  <select
                    aria-label="Pilih Cabang Operasional"
                    value={activeBranchId}
                    onChange={(e) => setActiveBranchId(e.target.value)}
                    className="bg-transparent font-semibold text-xs text-slate-800 focus:outline-none cursor-pointer pr-1"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-semibold">
                    {activeBranch?.shortName ?? "Cabang"}
                  </span>
                )}
              </div>

              <div
                title="Waktu Real-Time (WIB)"
                className="bg-blue-50/90 text-blue-600 border border-blue-100/80 shadow-none inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl tabular-nums shrink-0"
              >
                <Clock strokeWidth={1.75} className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <div className="leading-none">
                  <span className="block text-[10px] font-normal text-blue-600/80">
                    {realtimeWibDate || "-- --- ----"}
                  </span>
                  <span className="block text-[11px] font-medium text-blue-600 mt-0.5">
                    {realtimeWibTime || "--:--:-- WIB"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* WORKSPACE ROW: Adaptive Desktop Sidebar (lg+) + Mobile/Tablet Drawer (< lg) */}
        <div className="flex-1 flex flex-col lg:flex-row gap-3.5 items-start min-w-0 w-full">
          {/* DESKTOP PERMANENT COLLAPSIBLE SIDEBAR (lg+ only) */}
          <aside
            className={`hidden lg:flex clay-sidebar transition-[width,padding,border-radius] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-[84px] lg:h-[calc(100dvh-6.25rem)] ${
              sidebarCollapsed
                ? "rounded-[34px] lg:w-[68px] lg:px-2 lg:overflow-visible"
                : "rounded-[32px] lg:w-60 px-3.5 overflow-hidden"
            } py-4 text-slate-800 shrink-0 flex-col z-30`}
          >
            {/* Scrollable middle navigation groups */}
            <div
              className={`flex-1 min-h-0 ${
                sidebarCollapsed
                  ? "overflow-visible"
                  : "overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
              }`}
            >
              <LayoutGroup id="admin-sidebar-nav">
                <nav aria-label="Navigasi Portal Internal">
                  {(() => {
                    const userRole = effectiveUser.role as StaffRole;
                    const badgeCounts: Record<BadgeKey, number> = {
                      pos: webQueueCount,
                      consultation: consultationCount,
                      prescriptions: prescriptionCount,
                    };
                    const visibleGroups = MENU_GROUPS.map((group) => ({
                      ...group,
                      items: group.items.filter((item) => {
                        if (!item.allowedRoles.includes(userRole)) return false;
                        if (
                          (item.id === "overview" ||
                            item.id === "accounting" ||
                            item.id === "reports" ||
                            item.id === "transaction-history") &&
                          !hasReportAccess
                        ) {
                          return false;
                        }
                        if (!item.href && !allowedTabs.includes(item.id as AdminTab)) {
                          return false;
                        }
                        return true;
                      }),
                    })).filter((group) => group.items.length > 0);

                    return visibleGroups.map((group, groupIdx) => (
                      <div
                        key={group.groupLabel}
                        className={
                          groupIdx === 0
                            ? "mt-0"
                            : sidebarCollapsed
                            ? "mt-3"
                            : "mt-5"
                        }
                      >
                        <p
                          className={`text-[10px] font-medium uppercase tracking-widest text-slate-400/80 mb-1.5 px-3.5 ${
                            sidebarCollapsed ? "md:hidden" : ""
                          }`}
                        >
                          {group.groupLabel}
                        </p>
                        <div className={sidebarCollapsed ? "space-y-1.5" : "space-y-1"}>
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const badgeCount = item.badgeKey
                              ? badgeCounts[item.badgeKey]
                              : 0;

                            if (item.href) {
                              return (
                                <Link
                                  key={item.id}
                                  href={item.href}
                                  prefetch={true}
                                  aria-label={item.label}
                                  className={navButtonClass(false)}
                                >
                                  <div className="relative z-10 flex items-center gap-2.5">
                                    <Icon
                                      strokeWidth={1.75}
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span
                                      className={sidebarCollapsed ? "md:hidden" : ""}
                                    >
                                      {item.label}
                                    </span>
                                  </div>
                                  {renderRailTooltip(item.label)}
                                </Link>
                              );
                            }

                            const isActive = activeTab === item.id;
                            return (
                              <motion.button
                                key={item.id}
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                aria-label={item.label}
                                onClick={() => setActiveTab(item.id as AdminTab)}
                                className={navButtonClass(isActive)}
                              >
                                {isActive && renderActiveNavPill()}
                                <div className="relative z-10 flex items-center gap-2.5">
                                  <Icon
                                    strokeWidth={1.75}
                                    className={
                                      isActive
                                        ? "w-4 h-4 shrink-0 text-blue-600"
                                        : "w-4 h-4 shrink-0"
                                    }
                                  />
                                  <span
                                    className={sidebarCollapsed ? "md:hidden" : ""}
                                  >
                                    {item.label}
                                  </span>
                                </div>
                                {item.badgeKey &&
                                  renderNavCount(badgeCount, isActive)}
                                {renderRailTooltip(
                                  item.label,
                                  item.badgeKey ? badgeCount : undefined
                                )}
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()}
                </nav>
              </LayoutGroup>
            </div>

            {/* Bottom Actions + Staff Profile Card (Sticky Footer) */}
            <div className="mt-auto pt-4 border-t border-slate-200/50 space-y-2.5 shrink-0">
          <Link
            href="/"
            prefetch={true}
            aria-label="Lihat Storefront"
            className={`group relative clay-btn-soft ${
              sidebarCollapsed
                ? "md:w-10 md:h-10 md:mx-auto md:px-0 md:rounded-full"
                : "w-full py-2.5 px-3 rounded-2xl"
            } text-slate-700 hover:text-[#0B57D0] text-xs font-semibold flex items-center justify-center gap-1.5`}
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />
            <span className={sidebarCollapsed ? "md:hidden" : ""}>Lihat Storefront</span>
            {renderRailTooltip("Lihat Storefront")}
          </Link>

          {/* Authenticated Staff Profile -> Opens Dedicated Settings Tab */}
          <div className="relative pt-1">
            {sidebarCollapsed ? (
              <div className="hidden md:flex justify-center">
                <div className="relative group">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setActiveTab("settings")}
                    aria-label="Pengaturan Akun"
                    className={`w-9 h-9 rounded-full p-[2px] mx-auto cursor-pointer flex items-center justify-center shadow-[0_6px_14px_-6px_rgba(11,87,208,0.45)] ${
                      activeTab === "settings"
                        ? "bg-[#0B57D0] ring-2 ring-[#0B57D0]/30"
                        : "bg-gradient-to-tr from-[#0B57D0] via-[#3B82F6] to-[#60A5FA]"
                    }`}
                  >
                    <span className="w-full h-full rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-bold text-[11px] ring-2 ring-white overflow-hidden">
                      {effectiveUser.avatarUrl ? (
                        <img
                          src={effectiveUser.avatarUrl}
                          alt={effectiveUser.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        getInitials(effectiveUser.name)
                      )}
                    </span>
                  </motion.button>
                  {renderRailTooltip("Pengaturan Akun")}
                </div>
              </div>
            ) : null}

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-full border transition cursor-pointer text-left ${
                activeTab === "settings"
                  ? "bg-blue-50 border-[#0B57D0]/40 shadow-[0_6px_14px_-8px_rgba(11,87,208,0.3)]"
                  : "bg-white/85 hover:bg-white border-white shadow-[0_6px_14px_-8px_rgba(11,61,145,0.22),inset_0_1px_2px_rgba(255,255,255,0.95)]"
              } ${sidebarCollapsed ? "md:hidden" : ""}`}
            >
              <span className="w-8 h-8 rounded-full p-[2px] bg-gradient-to-tr from-[#0B57D0] via-[#3B82F6] to-[#60A5FA] shrink-0 flex items-center justify-center">
                <span className="w-full h-full rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-bold text-[11px] ring-2 ring-white overflow-hidden">
                  {effectiveUser.avatarUrl ? (
                    <img
                      src={effectiveUser.avatarUrl}
                      alt={effectiveUser.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    getInitials(effectiveUser.name)
                  )}
                </span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-800 truncate block leading-tight">
                  {effectiveUser.name}
                </span>
                <span className="text-[10px] text-slate-500 truncate block leading-tight mt-0.5">
                  {ROLE_DISPLAY[effectiveUser.role]}
                </span>
              </span>
              <Settings
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTab === "settings" ? "text-[#0B57D0]" : "text-slate-400"
                }`}
              />
            </motion.button>
          </div>
        </div>
      </aside>

      {/* TABLET & MOBILE SLIDE-OVER DRAWER (< lg) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            key="admin-mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-slate-900/20 backdrop-blur-xs flex"
          >
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Drawer Navigasi Portal Internal"
              className="w-[280px] max-w-[85vw] h-[100dvh] bg-white/95 backdrop-blur-md border-r border-slate-200/80 shadow-2xl flex flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl overflow-hidden bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
                    <img
                      src="/logo-hopecare.webp"
                      alt="HopeCare"
                      className="w-full h-full object-cover scale-125"
                    />
                  </div>
                  <div className="leading-tight min-w-0">
                    <span className="text-sm font-extrabold text-slate-900 tracking-tight block leading-none">
                      hopecare
                    </span>
                    <span className="text-[10px] font-semibold text-[#0B57D0] tracking-wider uppercase block mt-0.5">
                      Portal Internal
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              {/* Drawer Scrollable Menu Groups */}
              <div className="flex-1 min-h-0 overflow-y-auto py-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <nav aria-label="Menu Mobile Portal Internal">
                  {(() => {
                    const userRole = effectiveUser.role as StaffRole;
                    const badgeCounts: Record<BadgeKey, number> = {
                      pos: webQueueCount,
                      consultation: consultationCount,
                      prescriptions: prescriptionCount,
                    };
                    const visibleGroups = MENU_GROUPS.map((group) => ({
                      ...group,
                      items: group.items.filter((item) => {
                        if (!item.allowedRoles.includes(userRole)) return false;
                        if (
                          (item.id === "overview" ||
                            item.id === "accounting" ||
                            item.id === "reports" ||
                            item.id === "transaction-history") &&
                          !hasReportAccess
                        ) {
                          return false;
                        }
                        if (!item.href && !allowedTabs.includes(item.id as AdminTab)) {
                          return false;
                        }
                        return true;
                      }),
                    })).filter((group) => group.items.length > 0);

                    return visibleGroups.map((group, groupIdx) => (
                      <div
                        key={group.groupLabel}
                        className={groupIdx === 0 ? "mt-0" : "mt-5"}
                      >
                        <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400/80 mb-1.5 px-3.5">
                          {group.groupLabel}
                        </p>
                        <div className="space-y-1">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const badgeCount = item.badgeKey
                              ? badgeCounts[item.badgeKey]
                              : 0;
                            const isActive = !item.href && activeTab === item.id;

                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setMobileDrawerOpen(false);
                                  if (item.href) {
                                    router.push(item.href);
                                  } else {
                                    setActiveTab(item.id as AdminTab);
                                  }
                                }}
                                className={`w-full min-h-[44px] flex items-center justify-between py-2.5 px-3.5 rounded-full text-xs text-left transition-colors cursor-pointer ${
                                  isActive
                                    ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                                    : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                                }`}
                              >
                                <span className="flex items-center gap-2.5">
                                  <Icon
                                    strokeWidth={1.75}
                                    className={`w-4 h-4 shrink-0 ${
                                      isActive ? "text-blue-600" : ""
                                    }`}
                                  />
                                  <span>{item.label}</span>
                                </span>
                                {item.badgeKey && badgeCount > 0 && (
                                  <span
                                    className={`px-2 py-0.5 text-[10px] rounded-full font-semibold tabular-nums ${
                                      isActive
                                        ? "bg-blue-100/90 text-blue-600"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {badgeCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()}
                </nav>
              </div>

              {/* Drawer Sticky Footer */}
              <div className="pt-3 border-t border-slate-100 space-y-2 shrink-0">
                <Link
                  href="/"
                  prefetch={true}
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] py-2.5 px-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Lihat Storefront</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("settings");
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full min-h-[44px] flex items-center gap-2.5 px-2.5 py-1.5 rounded-full border transition cursor-pointer text-left ${
                    activeTab === "settings"
                      ? "bg-blue-50/90 border-blue-100/80"
                      : "bg-white border-slate-200/80 hover:bg-slate-50"
                  }`}
                >
                  <span className="w-8 h-8 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-bold text-[11px] shrink-0 overflow-hidden">
                    {effectiveUser.avatarUrl ? (
                      <img
                        src={effectiveUser.avatarUrl}
                        alt={effectiveUser.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      getInitials(effectiveUser.name)
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="text-xs font-semibold text-slate-800 truncate block leading-tight">
                      {effectiveUser.name}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate block leading-tight mt-0.5">
                      {ROLE_DISPLAY[effectiveUser.role]}
                    </span>
                  </span>
                  <Settings className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RIGHT MAIN WORKSPACE (Zero-Delay Keep-Alive Mounted Modules) */}
      <main className="flex-1 min-w-0 w-full pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto">
          {visitedTabs.includes("pos") && allowedTabs.includes("pos") && (
            <div
              className={activeTab === "pos" ? "block" : "hidden"}
              aria-hidden={activeTab !== "pos"}
            >
              <PosCashierPanel
                onDataChanged={triggerAccountingRefresh}
                onWebQueueCountChange={setWebQueueCount}
              />
            </div>
          )}

          {visitedTabs.includes("consultation") &&
            allowedTabs.includes("consultation") && (
              <div
                className={activeTab === "consultation" ? "block" : "hidden"}
                aria-hidden={activeTab !== "consultation"}
              >
                <PharmacistChatDesk
                  mode="consultation"
                  onCountsChange={({ consultation, prescription }) => {
                    setConsultationCount(consultation);
                    setPrescriptionCount(prescription);
                  }}
                />
              </div>
            )}

          {visitedTabs.includes("prescriptions") &&
            allowedTabs.includes("prescriptions") && (
              <div
                className={activeTab === "prescriptions" ? "block" : "hidden"}
                aria-hidden={activeTab !== "prescriptions"}
              >
                <PharmacistChatDesk
                  mode="prescriptions"
                  onCountsChange={({ consultation, prescription }) => {
                    setConsultationCount(consultation);
                    setPrescriptionCount(prescription);
                  }}
                />
              </div>
            )}

          {visitedTabs.includes("stock") && allowedTabs.includes("stock") && (
            <div
              className={activeTab === "stock" ? "block" : "hidden"}
              aria-hidden={activeTab !== "stock"}
            >
              <InventoryRestockPanel onDataChanged={triggerAccountingRefresh} />
            </div>
          )}

          {visitedTabs.includes("overview") && allowedTabs.includes("overview") && (
            <div
              className={activeTab === "overview" ? "block" : "hidden"}
              aria-hidden={activeTab !== "overview"}
            >
              <Suspense fallback={<AdminPanelSkeleton />}>
                <OwnerOverviewView embedded />
              </Suspense>
            </div>
          )}

          {visitedTabs.includes("accounting") &&
            allowedTabs.includes("accounting") && (
              <div
                className={activeTab === "accounting" ? "block" : "hidden"}
                aria-hidden={activeTab !== "accounting"}
              >
                <Suspense fallback={<AdminPanelSkeleton />}>
                  <AccountingWorkspacePanel onDataChanged={triggerAccountingRefresh} />
                </Suspense>
              </div>
            )}

          {visitedTabs.includes("reports") && allowedTabs.includes("reports") && (
            <div
              className={activeTab === "reports" ? "block" : "hidden"}
              aria-hidden={activeTab !== "reports"}
            >
              <Suspense fallback={<AdminPanelSkeleton />}>
                <FinancialReportsSakEmkmPanel refreshSignal={accountingRefreshSignal} />
              </Suspense>
            </div>
          )}

          {visitedTabs.includes("transaction-history") &&
            allowedTabs.includes("transaction-history") && (
              <div
                className={
                  activeTab === "transaction-history" ? "block" : "hidden"
                }
                aria-hidden={activeTab !== "transaction-history"}
              >
                <Suspense fallback={<AdminPanelSkeleton />}>
                  <TransactionHistoryReportPanel
                    refreshSignal={accountingRefreshSignal}
                  />
                </Suspense>
              </div>
            )}

          {visitedTabs.includes("staff") && allowedTabs.includes("staff") && (
            <div
              className={activeTab === "staff" ? "block" : "hidden"}
              aria-hidden={activeTab !== "staff"}
            >
              <StaffManagementPanel />
            </div>
          )}

          {visitedTabs.includes("security-logs") &&
            allowedTabs.includes("security-logs") && (
              <div
                className={activeTab === "security-logs" ? "block" : "hidden"}
                aria-hidden={activeTab !== "security-logs"}
              >
                <Suspense fallback={<AdminPanelSkeleton />}>
                  <SecurityLogsView initialUser={effectiveUser} />
                </Suspense>
              </div>
            )}

          {visitedTabs.includes("settings") && allowedTabs.includes("settings") && (
            <div
              className={activeTab === "settings" ? "block" : "hidden"}
              aria-hidden={activeTab !== "settings"}
            >
              <AdminSettingsPanel
                user={effectiveUser}
                adminTheme={adminTheme}
                onAdminThemeChange={handleAdminThemeChange}
                surfaceStyle={surfaceStyle}
                onSurfaceStyleChange={handleSurfaceStyleChange}
                tableDensity={tableDensity}
                onTableDensityChange={handleTableDensityChange}
                onLogout={handleLogout}
                loggingOut={loggingOut}
              />
            </div>
          )}
        </div>
      </main>
        </div>
      </div>
    </div>
  );
}
