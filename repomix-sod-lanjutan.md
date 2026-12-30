This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.
The content has been processed where comments have been removed, empty lines have been removed.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: src/middleware.ts, src/lib/auth.ts, src/lib/session-token.ts, src/lib/accounting.ts, src/lib/reports.ts, src/lib/supabase/sync-user.ts, src/app/api/transactions/**, src/app/api/staff/**, src/app/api/security-logs/**, src/app/owner/**, src/components/admin/AdminDashboardView.tsx, src/components/admin/StaffManagementPanel.tsx, src/components/admin/PosCashierPanel.tsx, src/components/owner/**
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Code comments have been removed from supported file types
- Empty lines have been removed from all files
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  app/
    api/
      security-logs/
        route.ts
      staff/
        products/
          search/
            route.ts
        reset-password/
          route.ts
        users/
          route.ts
      transactions/
        [id]/
          journal/
            route.ts
          route.ts
        route.ts
    owner/
      overview/
        loading.tsx
        page.tsx
  components/
    admin/
      AdminDashboardView.tsx
      PosCashierPanel.tsx
      StaffManagementPanel.tsx
    owner/
      OwnerOverviewView.tsx
      OwnerPortalSidebar.tsx
      OwnerRevenueCharts.tsx
  lib/
    supabase/
      sync-user.ts
    accounting.ts
    auth.ts
    reports.ts
    session-token.ts
  middleware.ts
```

# Files

## File: src/app/api/staff/products/search/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "pharmacist",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;
    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    let branchId = requestedBranchId || session.branchId || "";
    if (session.role === "pharmacist") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun apoteker belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      if (requestedBranchId) {
        const branchErr = assertBranchAccess(session, requestedBranchId);
        if (branchErr) return branchErr;
      }
      branchId = session.branchId;
    }
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      branchId = firstBranch?.id ?? "";
    }
    if (!branchId) {
      return NextResponse.json({ products: [] });
    }
    const inventories = await prisma.branchInventory.findMany({
      where: { branchId },
      include: { product: true },
      orderBy: [{ stockQty: "desc" }, { product: { name: "asc" } }],
    });
    const filtered = inventories
      .map((inv) => ({
        productId: inv.product.id,
        sku: inv.product.sku,
        name: inv.product.name,
        brand: inv.product.brand,
        unit: inv.product.unit,
        category: inv.product.category,
        drugClassification: inv.product.drugClassification as
          | "bebas"
          | "bebas_terbatas"
          | "keras",
        activeIngredient: inv.product.activeIngredient ?? null,
        imageUrl: inv.product.imageUrl ?? null,
        sellPrice: inv.sellPrice,
        stockQty: inv.stockQty,
      }))
      .filter((item) => {
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.activeIngredient?.toLowerCase().includes(q) ?? false)
        );
      });
    return NextResponse.json({ branchId, products: filtered });
  } catch (error) {
    console.error("GET /api/staff/products/search error:", error);
    return NextResponse.json(
      { error: "Gagal mencari produk cabang" },
      { status: 500 }
    );
  }
}
```

## File: src/app/api/staff/reset-password/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRoles } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { recordSecurityLogServer } from "@/lib/security-log-server";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STAFF_ROLES = [
  "pharmacist",
  "cashier_admin",
  "accounting_staff",
  "super_admin",
];
const clientContextSchema = z
  .object({
    deviceType: z.string().trim().max(40),
    deviceModel: z.string().trim().max(120).nullable().optional(),
    os: z.string().trim().max(80),
    browser: z.string().trim().max(80),
    screenResolution: z.string().trim().max(40).nullable().optional(),
    timezone: z.string().trim().max(80).nullable().optional(),
    architecture: z.string().trim().max(40).nullable().optional(),
  })
  .optional();
const resetPasswordSchema = z.object({
  staffUserId: z.string().trim().min(1, "ID staf wajib diisi"),
  staffName: z.string().trim().min(1, "Nama staf wajib diisi").max(160),
  newPassword: z
    .string()
    .min(8, "Password baru minimal 8 karakter")
    .max(100, "Password maksimal 100 karakter"),
  clientContext: clientContextSchema,
});
export async function POST(request: NextRequest) {
  const { session, errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Data reset password tidak valid.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }
    const { staffUserId, staffName, newPassword, clientContext } = parsed.data;
    const target = await prisma.user.findUnique({
      where: { id: staffUserId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        authProvider: true,
      },
    });
    if (!target || !STAFF_ROLES.includes(target.role)) {
      return NextResponse.json(
        { error: "Akun staf tidak ditemukan." },
        { status: 404 }
      );
    }
    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: hashPassword(newPassword),
        authProvider:
          target.authProvider === "google" ? "hybrid" : target.authProvider,
      },
    });
    const supabaseAdmin = getSupabaseAdmin();
    if (supabaseAdmin && UUID_REGEX.test(staffUserId)) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(staffUserId, {
          password: newPassword,
        });
      } catch (err) {
        console.warn(
          "[reset-password] optional Supabase Auth sync skipped:",
          err instanceof Error ? err.message : "unknown"
        );
      }
    }
    const resolvedName = target.name || staffName;
    await recordSecurityLogServer(
      {
        module: "Tim & Staf",
        action: `Mereset password akun staf: ${resolvedName}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          target_user_id: target.id,
          target_name: resolvedName,
        },
        clientContext: clientContext
          ? {
              deviceType: clientContext.deviceType,
              deviceModel: clientContext.deviceModel ?? null,
              os: clientContext.os,
              browser: clientContext.browser,
              screenResolution: clientContext.screenResolution ?? null,
              timezone: clientContext.timezone ?? null,
              architecture: clientContext.architecture ?? null,
            }
          : undefined,
      },
      request
    );
    return NextResponse.json({
      ok: true,
      message: `Password akun ${resolvedName} berhasil direset.`,
    });
  } catch (error) {
    console.error("POST /api/staff/reset-password error:", error);
    return NextResponse.json(
      { error: "Gagal mereset password akun staf." },
      { status: 500 }
    );
  }
}
```

## File: src/app/owner/overview/loading.tsx
```typescript
import React from "react";
import { AdminFullPageSkeleton } from "@/components/admin/AdminLoadingSkeleton";
export default function OwnerOverviewLoading() {
  return <AdminFullPageSkeleton />;
}
```

## File: src/components/owner/OwnerPortalSidebar.tsx
```typescript
"use client";
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  LayoutGrid,
  LogOut,
  Network,
  Settings,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { HopeCareCrossIcon } from "@/components/careers/HopeCareCrossIcon";
interface OwnerPortalSidebarProps {
  activeKey?: "overview" | "branches" | "reports" | "settings";
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection?: (key: "overview" | "branches" | "settings") => void;
}
export function OwnerPortalSidebar({
  activeKey = "overview",
  mobileOpen,
  onCloseMobile,
  onSelectSection,
}: OwnerPortalSidebarProps) {
  const router = useRouter();
  const { user, logout, showToast } = useHopeCare();
  const displayName = user?.name || "Dr. Sugar (Owner)";
  const initials = displayName
    .replace(/^(dr\.|apt\.)\s*/i, "")
    .split(/\s+/)
    .slice(0, 1)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "S";
  const handleLogout = async () => {
    await logout();
    router.push("/");
  };
  const navItemBase =
    "w-full flex items-center gap-3 rounded-full py-2.5 px-3.5 text-sm transition-colors text-left cursor-pointer";
  const activeClass =
    "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80 shadow-none";
  const inactiveClass =
    "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900";
  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-5 bg-white border-r border-slate-200/80">
      <div>
        {}
        <div className="flex items-center justify-between gap-2 pb-7 px-1">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
              <HopeCareCrossIcon className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-[#0F172A]">
                hopecare
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mt-0.5">
                OWNER PORTAL
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {}
        <nav aria-label="Menu Owner Portal" className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection?.("overview");
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "overview" ? activeClass : inactiveClass
            }`}
          >
            <LayoutGrid
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "overview" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Overview</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectSection?.("branches");
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "branches" ? activeClass : inactiveClass
            }`}
          >
            <Network
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "branches" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Kinerja Cabang</span>
          </button>
          <Link
            href="/admin/reports"
            onClick={onCloseMobile}
            className={`${navItemBase} ${
              activeKey === "reports" ? activeClass : inactiveClass
            }`}
          >
            <FileText
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "reports" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Laporan Keuangan</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              if (onSelectSection) {
                onSelectSection("settings");
              } else {
                showToast("Pengaturan portal akan segera tersedia.", "info");
              }
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "settings" ? activeClass : inactiveClass
            }`}
          >
            <Settings
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "settings" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Pengaturan</span>
          </button>
        </nav>
      </div>
      {}
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-bold text-[#0F172A] truncate">
              {displayName.includes("Owner")
                ? displayName
                : `${displayName} (Owner)`}
            </p>
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span>Online</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar dari Owner Portal"
          title="Keluar"
          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
  return (
    <>
      {}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>
      {}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
```

## File: src/components/owner/OwnerRevenueCharts.tsx
```typescript
"use client";
import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCompactIDR,
  formatExactIDR,
  formatPercentID,
  type ComputedBranchMetric,
} from "@/lib/owner-overview";
interface OwnerRevenueChartsProps {
  branches: ComputedBranchMetric[];
  totalRevenue: number;
}
interface PieLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  percent?: number;
}
const RADIAN = Math.PI / 180;
function renderInnerPercentLabel({
  cx = 0,
  cy = 0,
  midAngle = 0,
  innerRadius = 0,
  outerRadius = 0,
  percent = 0,
}: PieLabelProps) {
  if (percent < 0.08) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  const labelText =
    percent >= 0.995
      ? "100%"
      : percent >= 0.14
        ? formatPercentID(percent * 100)
        : `${Math.round(percent * 100)}%`;
  return (
    <text
      x={x}
      y={y}
      fill="#FFFFFF"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={10}
      fontWeight={700}
      pointerEvents="none"
    >
      {labelText}
    </text>
  );
}
export function OwnerRevenueCharts({
  branches,
  totalRevenue,
}: OwnerRevenueChartsProps) {
  const activePositiveCount = branches.filter((b) => b.revenue > 0).length;
  const hasRevenue = totalRevenue > 0 && activePositiveCount > 0;
  const pieData = hasRevenue
    ? branches.map((b) => ({
        name: b.branchName,
        value: b.revenue,
        contributionPct: b.contributionPct,
        color: b.color,
      }))
    : [{ name: "Belum ada pendapatan", value: 1, contributionPct: 0, color: "#E2E8F0" }];
  const barData = [...branches]
    .sort((a, b) => b.revenue - a.revenue)
    .map((b) => ({
      name: b.branchName,
      revenue: b.revenue,
      label: formatCompactIDR(b.revenue),
      color: b.color,
    }));
  const maxRevenue = Math.max(...barData.map((d) => d.revenue), 0);
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
      {}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col min-w-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Proporsi Pendapatan per Cabang
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Distribusi kontribusi omzet antar cabang
          </p>
        </div>
        <div className="flex-1 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 mt-4">
          {}
          <div className="relative w-[172px] h-[172px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={82}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={activePositiveCount > 1 ? 2 : 0}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  labelLine={false}
                  label={hasRevenue ? renderInnerPercentLabel : undefined}
                  isAnimationActive={false}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                {hasRevenue ? (
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value ?? 0);
                      const pct =
                        totalRevenue > 0
                          ? ` (${formatPercentID((num / totalRevenue) * 100)})`
                          : "";
                      return [`${formatExactIDR(num)}${pct}`, String(name ?? "")];
                    }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                      fontSize: "12px",
                      color: "#0F172A",
                    }}
                  />
                ) : null}
              </PieChart>
            </ResponsiveContainer>
            {!hasRevenue ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="text-sm font-semibold text-slate-400 tabular-nums">
                  0%
                </span>
              </div>
            ) : null}
          </div>
          {}
          <div className="flex-1 w-full min-w-0">
            <ul className="space-y-3">
              {branches.map((branch) => (
                <li
                  key={branch.branchId}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: branch.color }}
                      aria-hidden="true"
                    />
                    <span>{branch.branchName}</span>
                  </span>
                  <span className="text-slate-900 font-semibold tabular-nums whitespace-nowrap">
                    {formatCompactIDR(branch.revenue)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-100 pt-3 mt-3 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-500 whitespace-nowrap">
                Total Omzet
              </span>
              <span className="font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                {formatCompactIDR(totalRevenue)}
              </span>
            </div>
          </div>
        </div>
      </section>
      {}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col min-w-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Perbandingan Pendapatan per Cabang
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Urutan cabang dari omzet tertinggi
          </p>
        </div>
        <div className="flex-1 flex items-center mt-4">
          <div
            className="w-full"
            style={{ height: Math.max(168, barData.length * 52) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                layout="vertical"
                margin={{ top: 4, right: 96, bottom: 4, left: 0 }}
                barCategoryGap="28%"
              >
                <XAxis
                  type="number"
                  hide
                  domain={[0, Math.max(maxRevenue, 1)]}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={112}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#475569", fontSize: 12, fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: "#F8FAFC" }}
                  formatter={(value: unknown) => [
                    formatExactIDR(Number(value ?? 0)),
                    "Pendapatan",
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                    fontSize: "12px",
                    color: "#0F172A",
                  }}
                />
                <Bar
                  dataKey="revenue"
                  radius={[0, 8, 8, 0]}
                  barSize={24}
                  background={{ fill: "#F8FAFC", radius: 8 }}
                  isAnimationActive={false}
                >
                  {barData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                  <LabelList
                    dataKey="label"
                    position="right"
                    offset={10}
                    style={{
                      fill: "#0F172A",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
```

## File: src/lib/supabase/sync-user.ts
```typescript
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/session-token";
export type SyncSupabaseUserResult =
  | {
      ok: true;
      user: {
        id: string;
        name: string;
        email: string;
      };
    }
  | {
      ok: false;
      errorCode:
        | "oauth_unverified_email"
        | "account_disabled"
        | "staff_portal_required"
        | "oauth_failed";
    };
function extractGoogleSub(supabaseUser: SupabaseUser): string {
  const googleIdentity = supabaseUser.identities?.find(
    (identity) => identity.provider === "google"
  );
  const identitySub = googleIdentity?.identity_data?.sub;
  if (typeof identitySub === "string" && identitySub.trim()) {
    return identitySub.trim();
  }
  const metaSub = supabaseUser.user_metadata?.sub;
  if (typeof metaSub === "string" && metaSub.trim()) {
    return metaSub.trim();
  }
  return supabaseUser.id;
}
function extractDisplayName(supabaseUser: SupabaseUser, email: string): string {
  const meta = supabaseUser.user_metadata ?? {};
  const candidate =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    email.split("@")[0] ||
    "Pelanggan HopeCare";
  return candidate;
}
function extractAvatarUrl(supabaseUser: SupabaseUser): string | null {
  const meta = supabaseUser.user_metadata ?? {};
  if (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) {
    return meta.avatar_url.trim();
  }
  if (typeof meta.picture === "string" && meta.picture.trim()) {
    return meta.picture.trim();
  }
  return null;
}
function isEmailVerified(supabaseUser: SupabaseUser): boolean {
  if (supabaseUser.email_confirmed_at) return true;
  if (supabaseUser.user_metadata?.email_verified === true) return true;
  const googleIdentity = supabaseUser.identities?.find(
    (identity) => identity.provider === "google"
  );
  if (googleIdentity?.identity_data?.email_verified === true) return true;
  return false;
}
export async function syncSupabaseUserToPrisma(
  supabaseUser: SupabaseUser
): Promise<SyncSupabaseUserResult> {
  const rawEmail = supabaseUser.email?.trim().toLowerCase();
  if (!rawEmail || !isEmailVerified(supabaseUser)) {
    return { ok: false, errorCode: "oauth_unverified_email" };
  }
  const googleSub = extractGoogleSub(supabaseUser);
  const displayName = extractDisplayName(supabaseUser, rawEmail);
  const avatarUrl = extractAvatarUrl(supabaseUser);
  let user = await prisma.user.findUnique({
    where: { googleId: googleSub },
  });
  if (!user && googleSub !== supabaseUser.id) {
    user = await prisma.user.findUnique({
      where: { googleId: supabaseUser.id },
    });
  }
  if (!user) {
    user = await prisma.user.findUnique({
      where: { email: rawEmail },
    });
  }
  if (user) {
    if (!user.isActive) {
      return { ok: false, errorCode: "account_disabled" };
    }
    if (isStaffRole(user.role)) {
      return { ok: false, errorCode: "staff_portal_required" };
    }
    const nextProvider = user.passwordHash ? "hybrid" : "google";
    const nextGoogleId = user.googleId ?? googleSub;
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: nextGoogleId,
        avatarUrl: avatarUrl ?? user.avatarUrl,
        authProvider: nextProvider,
        name: user.name?.trim() ? user.name : displayName,
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        name: displayName,
        email: rawEmail,
        passwordHash: null,
        avatarUrl,
        authProvider: "google",
        googleId: googleSub,
        isActive: true,
        role: "customer",
        branchId: null,
      },
    });
  }
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  };
}
```

## File: src/app/api/security-logs/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromCookies, requireRoles } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  AUDIT_ACCEPT_CH_HEADER,
  insertSecurityLogServer,
} from "@/lib/security-log-server";
const AUDIT_HEADERS = { "Accept-CH": AUDIT_ACCEPT_CH_HEADER };
const unauthPostBuckets = new Map<string, { count: number; resetAt: number }>();
const UNAUTH_RATE_LIMIT = 10;
const UNAUTH_WINDOW_MS = 60_000;
function isUnauthRateLimited(request: NextRequest): boolean {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const bucket = unauthPostBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    unauthPostBuckets.set(ip, { count: 1, resetAt: now + UNAUTH_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > UNAUTH_RATE_LIMIT;
}
const ALLOWED_MODULES = [
  "Auth",
  "Kasir POS",
  "Persetujuan Resep",
  "Inventori",
  "Keuangan",
  "Tim & Staf",
] as const;
const clientContextSchema = z
  .object({
    deviceType: z.string().trim().max(40),
    deviceModel: z.string().trim().max(120).nullable().optional(),
    os: z.string().trim().max(80),
    browser: z.string().trim().max(80),
    screenResolution: z.string().trim().max(40).nullable().optional(),
    timezone: z.string().trim().max(80).nullable().optional(),
    architecture: z.string().trim().max(40).nullable().optional(),
  })
  .optional();
const createLogSchema = z.object({
  module: z.enum(ALLOWED_MODULES),
  action: z.string().trim().min(1).max(240),
  severity: z.enum(["info", "warning", "critical"]).optional().default("info"),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
  actorName: z.string().trim().max(120).optional(),
  actorRole: z.string().trim().max(80).optional(),
  userId: z.string().trim().max(120).optional().nullable(),
  clientContext: clientContextSchema,
});
function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code || "";
  const msg = (error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("could not find the table") ||
    msg.includes("relation \"public.security_logs\" does not exist")
  );
}
function getRangeStartIso(range: string): string | null {
  const now = new Date();
  if (range === "today") {
    const startWib = new Date(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now) + "T00:00:00+07:00"
    );
    return startWib.toISOString();
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}
function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Payload log keamanan tidak valid" },
        { status: 400 }
      );
    }
    const session = await getSessionFromCookies();
    if (!session && parsed.data.module !== "Auth") {
      return NextResponse.json(
        { ok: false, error: "Autentikasi diperlukan" },
        { status: 401 }
      );
    }
    if (!session && isUnauthRateLimited(request)) {
      return NextResponse.json(
        { ok: false, error: "Terlalu banyak permintaan log. Coba lagi sebentar." },
        { status: 429, headers: AUDIT_HEADERS }
      );
    }
    const effectiveSeverity =
      !session && parsed.data.severity === "critical"
        ? "warning"
        : parsed.data.severity;
    const result = await insertSecurityLogServer(
      {
        module: parsed.data.module,
        action: parsed.data.action,
        severity: effectiveSeverity,
        metadata: parsed.data.metadata,
        actorName: session?.name ?? parsed.data.actorName ?? "Pengguna Tidak Dikenal",
        actorRole: session ? session.role : "Auth",
        userId: session?.userId ?? null,
        clientContext: parsed.data.clientContext
          ? {
              deviceType: parsed.data.clientContext.deviceType,
              deviceModel: parsed.data.clientContext.deviceModel ?? null,
              os: parsed.data.clientContext.os,
              browser: parsed.data.clientContext.browser,
              screenResolution: parsed.data.clientContext.screenResolution ?? null,
              timezone: parsed.data.clientContext.timezone ?? null,
              architecture: parsed.data.clientContext.architecture ?? null,
            }
          : undefined,
      },
      request
    );
    return NextResponse.json(result, {
      status: result.ok ? 201 : 200,
      headers: AUDIT_HEADERS,
    });
  } catch (err) {
    console.warn("POST /api/security-logs failed:", err);
    return NextResponse.json({ ok: false }, { status: 200, headers: AUDIT_HEADERS });
  }
}
export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          logs: [],
          pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
          metrics: { todayTotal: 0, warningCount: 0, criticalCount: 0 },
          tableMissing: true,
          setupHint: "Konfigurasi Supabase service role belum tersedia.",
        },
        { headers: AUDIT_HEADERS }
      );
    }
    const sp = request.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const moduleFilter = (sp.get("module") || "all").trim();
    const severityFilter = (sp.get("severity") || "all").trim();
    const range = (sp.get("range") || "7d").trim();
    const format = (sp.get("format") || "json").trim().toLowerCase();
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || "15") || 15));
    const startIso = getRangeStartIso(range);
    const todayStartIso = getRangeStartIso("today");
    let listQuery = supabaseAdmin
      .from("security_logs")
      .select(
        "id, user_id, actor_name, actor_role, module, action, severity, ip_address, location, device_type, device_model, os, browser, user_agent, metadata, created_at",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });
    if (moduleFilter && moduleFilter !== "all") {
      listQuery = listQuery.eq("module", moduleFilter);
    }
    if (severityFilter && severityFilter !== "all") {
      listQuery = listQuery.eq("severity", severityFilter);
    }
    if (startIso) {
      listQuery = listQuery.gte("created_at", startIso);
    }
    if (q) {
      const sanitized = q.replace(/[%_,()]/g, " ").trim();
      if (sanitized) {
        listQuery = listQuery.or(
          `actor_name.ilike.%${sanitized}%,action.ilike.%${sanitized}%,device_model.ilike.%${sanitized}%,ip_address.ilike.%${sanitized}%,location.ilike.%${sanitized}%`
        );
      }
    }
    if (format === "csv") {
      const { data: csvRows, error: csvError } = await listQuery.limit(1000);
      if (isMissingTableError(csvError)) {
        return NextResponse.json(
          { error: "Tabel security_logs belum dibuat di Supabase." },
          { status: 400 }
        );
      }
      if (csvError) {
        return NextResponse.json(
          { error: "Gagal mengekspor CSV log keamanan." },
          { status: 500 }
        );
      }
      const header = [
        "Waktu (WIB)",
        "Aktor",
        "Peran",
        "Modul",
        "Aksi",
        "Severity",
        "IP Address",
        "Lokasi",
        "Perangkat",
        "OS",
        "Browser",
        "Metadata",
      ];
      const lines = [header.map(escapeCsvCell).join(",")];
      for (const row of csvRows || []) {
        lines.push(
          [
            row.created_at,
            row.actor_name,
            row.actor_role,
            row.module,
            row.action,
            row.severity,
            row.ip_address ?? "",
            row.location ?? "",
            row.device_type ?? "",
            row.os ?? "",
            row.browser ?? "",
            JSON.stringify(row.metadata ?? {}),
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
      const csvContent = "\uFEFF" + lines.join("\r\n");
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="hopecare-security-logs-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const [{ data: rows, count, error: listError }, todayRes, warningRes, criticalRes] =
      await Promise.all([
        listQuery.range(from, to),
        supabaseAdmin
          .from("security_logs")
          .select("id", { count: "exact", head: true })
          .gte("created_at", todayStartIso!),
        startIso
          ? supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "warning")
              .gte("created_at", startIso)
          : supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "warning"),
        startIso
          ? supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "critical")
              .gte("created_at", startIso)
          : supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "critical"),
      ]);
    if (isMissingTableError(listError)) {
      return NextResponse.json(
        {
          logs: [],
          pagination: { page: 1, limit, total: 0, totalPages: 1 },
          metrics: { todayTotal: 0, warningCount: 0, criticalCount: 0 },
          tableMissing: true,
        },
        { headers: AUDIT_HEADERS }
      );
    }
    if (listError) {
      console.error("GET /api/security-logs error:", listError);
      return NextResponse.json(
        { error: "Gagal memuat data log keamanan" },
        { status: 500, headers: AUDIT_HEADERS }
      );
    }
    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return NextResponse.json(
      {
        logs: rows || [],
        pagination: { page, limit, total, totalPages },
        metrics: {
          todayTotal: todayRes.count ?? 0,
          warningCount: warningRes.count ?? 0,
          criticalCount: criticalRes.count ?? 0,
        },
        tableMissing: false,
      },
      { headers: AUDIT_HEADERS }
    );
  } catch (err) {
    console.error("GET /api/security-logs exception:", err);
    return NextResponse.json(
      { error: "Gagal memuat log keamanan" },
      { status: 500 }
    );
  }
}
```

## File: src/app/api/transactions/[id]/journal/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: {
        salesReturns: { select: { id: true } },
      },
    });
    if (!transaction) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, transaction.branchId);
    if (branchErr) return branchErr;
    const refIds = [
      transaction.id,
      transaction.invoiceNumber,
      ...transaction.salesReturns.map((r) => r.id),
    ];
    const entries = await prisma.journalEntry.findMany({
      where: {
        branchId: transaction.branchId,
        referenceId: { in: refIds },
      },
      include: {
        lines: {
          include: { account: true },
        },
      },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    });
    let totalDebit = 0;
    let totalCredit = 0;
    const mappedEntries = entries.map((e) => ({
      id: e.id,
      entryNumber: e.entryNumber,
      date: e.date,
      referenceType: e.referenceType,
      description: e.description,
      isCorrection: e.isCorrection,
      createdBy: e.createdBy,
      lines: e.lines.map((l) => {
        totalDebit += l.debit;
        totalCredit += l.credit;
        return {
          id: l.id,
          accountCode: l.account.code,
          accountName: l.account.name,
          account: {
            code: l.account.code,
            name: l.account.name,
            category: l.account.category,
          },
          debit: l.debit,
          credit: l.credit,
          memo: l.memo,
        };
      }),
    }));
    return NextResponse.json({
      invoiceNumber: transaction.invoiceNumber,
      entries: mappedEntries,
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
    });
  } catch (error) {
    console.error("GET /api/transactions/[id]/journal error:", error);
    return NextResponse.json(
      { error: "Gagal memuat jurnal transaksi" },
      { status: 500 }
    );
  }
}
```

## File: src/app/owner/overview/page.tsx
```typescript
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Overview Pendapatan Cabang | HopeCare Portal Internal",
  description:
    "Pantau kinerja, proporsi, dan pertumbuhan pendapatan lintas cabang HopeCare Apotek secara dinamis.",
};
export default async function OwnerOverviewPage() {
  const user = await getAuthenticatedUser("staff");
  if (!user) {
    redirect("/staff/login?next=/owner/overview");
  }
  if (user.role !== "super_admin" && user.role !== "accounting_staff") {
    redirect("/admin");
  }
  return <AdminDashboardView initialTab="overview" initialUser={user} />;
}
```

## File: src/components/owner/OwnerOverviewView.tsx
```typescript
"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  Download,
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
  downloadOwnerOverviewCsv,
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
  const handleExport = () => {
    if (metrics.branches.length === 0) {
      showToast("Tidak ada data cabang untuk diunduh.", "info");
      return;
    }
    downloadOwnerOverviewCsv(metrics, rangeMeta.label);
    showToast("Laporan overview berhasil diunduh (CSV).", "success");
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
      {}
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
          {}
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
          {}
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
          {}
          <button
            type="button"
            onClick={handleExport}
            className="bg-blue-50/90 hover:bg-blue-100/80 text-blue-600 border border-blue-100/80 shadow-none rounded-full px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download strokeWidth={1.75} className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh Laporan</span>
          </button>
          {}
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
      {}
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
          {}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {}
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
            {}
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
            {}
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
            {}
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
          {}
          <OwnerRevenueCharts
            branches={metrics.branches}
            totalRevenue={metrics.totalRevenue}
          />
          {}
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
        {}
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
      {}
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
```

## File: src/lib/reports.ts
```typescript
import { NextResponse } from "next/server";
import type { SessionPayload } from "@/lib/session-token";
export function resolveReportBranchScope(
  session: SessionPayload,
  requestedBranchId?: string | null
): { branchId?: string; errorResponse: NextResponse | null } {
  if (session.role === "super_admin" || session.role === "accounting_staff") {
    if (!requestedBranchId || requestedBranchId === "all") {
      return { branchId: undefined, errorResponse: null };
    }
    return { branchId: requestedBranchId, errorResponse: null };
  }
  return {
    errorResponse: NextResponse.json(
      { error: "Akses ditolak: Role Anda tidak berwenang melihat laporan akuntansi." },
      { status: 403 }
    ),
  };
}
export function getDefaultMonthRangeWIB(): { startDate: string; endDate: string } {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = nowWib.getUTCFullYear();
  const month = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(nowWib.getUTCDate()).padStart(2, "0");
  return {
    startDate: `${year}-${month}-01`,
    endDate: `${year}-${month}-${day}`,
  };
}
export function parseWibDateRange(
  startDateParam?: string | null,
  endDateParam?: string | null
): { start: Date; end: Date; startDate: string; endDate: string } {
  const defaults = getDefaultMonthRangeWIB();
  const startDate =
    startDateParam && /^\d{4}-\d{2}-\d{2}$/.test(startDateParam)
      ? startDateParam
      : defaults.startDate;
  const endDate =
    endDateParam && /^\d{4}-\d{2}-\d{2}$/.test(endDateParam)
      ? endDateParam
      : defaults.endDate;
  const start = new Date(`${startDate}T00:00:00.000+07:00`);
  const end = new Date(`${endDate}T23:59:59.999+07:00`);
  return { start, end, startDate, endDate };
}
export function parseWibAsOfDate(asOfParam?: string | null): {
  asOf: Date;
  asOfDate: string;
} {
  const defaults = getDefaultMonthRangeWIB();
  const asOfDate =
    asOfParam && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam)
      ? asOfParam
      : defaults.endDate;
  return {
    asOf: new Date(`${asOfDate}T23:59:59.999+07:00`),
    asOfDate,
  };
}
```

## File: src/app/api/staff/users/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRoles } from "@/lib/auth";
const createStaffSchema = z.object({
  name: z.string().min(2, "Nama staff minimal 2 karakter"),
  email: z.string().email("Email perusahaan tidak valid"),
  phone: z.string().optional().nullable(),
  password: z.string().min(8, "Password staff minimal 8 karakter"),
  role: z.enum(["pharmacist", "cashier_admin", "accounting_staff", "super_admin"]),
  branchId: z.string().optional().nullable(),
});
export async function GET() {
  const { errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;
  try {
    const staff = await prisma.user.findMany({
      where: {
        role: { in: ["pharmacist", "cashier_admin", "accounting_staff", "super_admin"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        isActive: true,
        role: true,
        branchId: true,
        createdAt: true,
        branch: {
          select: {
            id: true,
            code: true,
            name: true,
            shortName: true,
            address: true,
            operationalHours: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ staff });
  } catch (error) {
    console.error("GET /api/staff/users error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar akun perusahaan" }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  const { errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;
  try {
    const body = await request.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data akun staff tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const data = parsed.data;
    const isCentralRole =
      data.role === "super_admin" || data.role === "accounting_staff";
    if (!isCentralRole && !data.branchId) {
      return NextResponse.json(
        { error: "Apoteker dan Kasir wajib ditugaskan ke salah satu cabang." },
        { status: 400 }
      );
    }
    const emailNormalized = data.email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: emailNormalized } });
    if (exists) {
      return NextResponse.json(
        { error: "Email tersebut sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }
    const created = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email: emailNormalized,
        phone: data.phone?.trim() || null,
        passwordHash: hashPassword(data.password),
        role: data.role,
        branchId: isCentralRole ? null : data.branchId ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        isActive: true,
        role: true,
        branchId: true,
        createdAt: true,
        branch: {
          select: {
            id: true,
            code: true,
            name: true,
            shortName: true,
            address: true,
            operationalHours: true,
          },
        },
      },
    });
    return NextResponse.json(
      {
        message: `Akun perusahaan ${created.email} (${created.role}) berhasil diterbitkan.`,
        user: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/staff/users error:", error);
    return NextResponse.json(
      { error: "Gagal menerbitkan akun staff baru" },
      { status: 500 }
    );
  }
}
```

## File: src/lib/session-token.ts
```typescript
export type UserRole =
  | "customer"
  | "pharmacist"
  | "cashier_admin"
  | "accounting_staff"
  | "super_admin";
export interface SessionPayload {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
  exp: number;
}
export const SESSION_COOKIE_NAME = "hopecare_session";
export const STAFF_SESSION_COOKIE_NAME = "hopecare_staff_session";
function getSecret(): string {
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET environment variable must be set (minimum 16 characters) in production."
    );
  }
  return "dev-only-local-hopecare-secret-do-not-use-in-prod";
}
function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
export async function signSessionToken(payload: Omit<SessionPayload, "exp">, ttlSeconds = 60 * 60 * 12): Promise<string> {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const enc = new TextEncoder();
  const bodyB64 = toBase64Url(enc.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey();
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(bodyB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${bodyB64}.${sigB64}`;
}
export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [bodyB64, sigB64] = token.split(".");
  if (!bodyB64 || !sigB64) return null;
  try {
    const enc = new TextEncoder();
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigCopy.buffer,
      enc.encode(bodyB64)
    );
    if (!valid) return null;
    const decoded = new TextDecoder().decode(fromBase64Url(bodyB64));
    const parsed = JSON.parse(decoded) as SessionPayload;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}
export const REPORT_ALLOWED_ROLES: UserRole[] = ["accounting_staff", "super_admin"];
export function isStaffRole(role: string | undefined | null): boolean {
  return (
    role === "pharmacist" ||
    role === "cashier_admin" ||
    role === "accounting_staff" ||
    role === "super_admin"
  );
}
export function canAccessReports(role: string | undefined | null): boolean {
  return role === "accounting_staff" || role === "super_admin";
}
```

## File: src/app/api/transactions/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import {
  createBalancedJournal,
  postSalePerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
const updateStatusSchema = z.object({
  status: z.enum([
    "pending_queue",
    "preparing",
    "ready",
    "completed",
    "scheduled_next_day",
    "cancelled",
  ]),
});
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status transaksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const nextStatus = parsed.data.status;
    const existingPreCheck = await prisma.transaction.findUnique({
      where: { id },
      select: { id: true, branchId: true, status: true },
    });
    if (!existingPreCheck) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, existingPreCheck.branchId);
    if (branchErr) return branchErr;
    if (existingPreCheck.status === "cancelled") {
      return NextResponse.json(
        { error: "Transaksi yang sudah dibatalkan tidak dapat diubah statusnya." },
        { status: 400 }
      );
    }
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({
        where: { id },
        include: {
          items: true,
          accountingJournals: true,
        },
      });
      if (!existing) {
        throw new Error("NOT_FOUND");
      }
      if (existing.status === "cancelled") {
        throw new Error("ALREADY_CANCELLED");
      }
      if (existing.status === nextStatus) {
        return existing;
      }
      if (
        nextStatus === "completed" &&
        existing.paymentMethod === "cash_counter" &&
        existing.accountingJournals.length === 0
      ) {
        const productRevenue = Math.max(0, existing.subtotal - existing.discount);
        const shippingAndPackagingRevenue = existing.shippingFee + existing.packagingFee;
        await postSalePerpetualJournals(tx, {
          journalRef: existing.invoiceNumber,
          branchId: existing.branchId,
          transactionId: existing.id,
          paymentMethod: existing.paymentMethod,
          productRevenue,
          shippingAndPackagingRevenue,
          totalSales: existing.totalSales,
          totalHpp: existing.totalHpp,
          discountAmount: existing.discount,
          descriptionPrefix: `Pelunasan Kasir Click & Collect - ${existing.customerName}`,
        });
      }
      if (nextStatus === "cancelled") {
        if (existing.status !== "PENDING") {
          for (const item of existing.items) {
            await tx.branchInventory.updateMany({
              where: {
                branchId: existing.branchId,
                productId: item.productId,
              },
              data: {
                stockQty: { increment: item.qty },
              },
            });
            await recordStockMovement(tx, {
              branchId: existing.branchId,
              productId: item.productId,
              type: "RETURN",
              qtyIn: item.qty,
              unitCost: item.unitBuyHpp,
              referenceId: existing.invoiceNumber,
              notes: `Pembatalan pesanan (${existing.invoiceNumber})`,
              skipInventoryUpdate: true,
            });
          }
        }
        const originalEntries = await tx.journalEntry.findMany({
          where: {
            branchId: existing.branchId,
            referenceType: "SALE",
            referenceId: existing.id,
            status: { not: "REVERSED" },
          },
          include: {
            lines: { include: { account: true } },
          },
        });
        for (let idx = 0; idx < originalEntries.length; idx += 1) {
          const orig = originalEntries[idx];
          await tx.journalEntry.update({
            where: { id: orig.id },
            data: {
              status: "REVERSED",
              cancelReason: `Pembatalan transaksi ${existing.invoiceNumber}`,
            },
          });
          await createBalancedJournal(tx, {
            entryNumber: `REV-${orig.entryNumber}${idx > 0 ? `-${idx + 1}` : ""}`,
            date: new Date(),
            branchId: orig.branchId,
            referenceType: "CORRECTION",
            referenceId: existing.id,
            journalType: "JK",
            status: "POSTED",
            correctedJournalId: orig.id,
            isCorrection: true,
            description: `Reversal Pembatalan (${existing.invoiceNumber})`,
            createdBy: session.name,
            lines: orig.lines.map((l) => ({
              accountCode: l.account.code,
              debit: l.credit,
              credit: l.debit,
              memo: l.memo ? `Reversal: ${l.memo}` : "Reversal pembatalan",
            })),
          });
        }
        if (existing.accountingJournals.length > 0 && originalEntries.length > 0) {
          const reversalDate = new Date();
          await tx.accountingJournal.createMany({
            data: existing.accountingJournals.map((j) => ({
              journalRef: `REV-${existing.invoiceNumber}`,
              branchId: j.branchId,
              transactionId: existing.id,
              entryDate: reversalDate,
              accountCode: j.accountCode,
              accountName: j.accountName,
              debit: j.credit,
              credit: j.debit,
              description: `Reversal Pembatalan (${existing.invoiceNumber}) - ${j.description}`,
              entryType: "reversal",
            })),
          });
        }
      }
      return tx.transaction.update({
        where: { id },
        data: { status: nextStatus },
        include: { items: true },
      });
    },
    { maxWait: 15000, timeout: 30000 }
    );
    return NextResponse.json({ transaction: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    if (msg === "ALREADY_CANCELLED") {
      return NextResponse.json(
        { error: "Transaksi yang sudah dibatalkan tidak dapat diubah statusnya." },
        { status: 400 }
      );
    }
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("PATCH /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan" },
      { status: 500 }
    );
  }
}
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const existing = await prisma.transaction.findUnique({
      where: { id },
      select: { id: true, branchId: true, status: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;
    if (existing.status !== "PENDING") {
      return NextResponse.json(
        {
          error:
            "Hanya transaksi berstatus PENDING (Hold) yang dapat dihapus. Gunakan Retur untuk transaksi selesai.",
        },
        { status: 400 }
      );
    }
    await prisma.transaction.delete({ where: { id } });
    return NextResponse.json({ message: "Transaksi ditahan berhasil dihapus." });
  } catch (error) {
    console.error("DELETE /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus transaksi ditahan" },
      { status: 500 }
    );
  }
}
```

## File: src/lib/auth.ts
```typescript
import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import {
  SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  SessionPayload,
  UserRole,
  isStaffRole,
  signSessionToken,
  verifySessionToken,
} from "./session-token";
const scryptAsync = promisify(scrypt);
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
export async function verifyPassword(
  plain: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, keyHex] = parts;
  const derived = (await scryptAsync(plain, salt, 64)) as Buffer;
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}
async function detectPortalFromReferer(): Promise<"staff" | "customer" | undefined> {
  try {
    const hdrs = await headers();
    const referer = hdrs.get("referer");
    if (!referer) return undefined;
    const pathname = new URL(referer).pathname;
    if (
      pathname.startsWith("/admin") ||
      pathname.startsWith("/staff") ||
      pathname.startsWith("/laporan") ||
      pathname.startsWith("/log-keamanan") ||
      pathname.startsWith("/owner")
    ) {
      return "staff";
    }
    return "customer";
  } catch {
    return undefined;
  }
}
export async function getSessionFromCookies(
  portal?: "customer" | "staff"
): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const effectivePortal = portal ?? (await detectPortalFromReferer());
  if (effectivePortal === "staff") {
    const staffToken = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
    const staffSession = await verifySessionToken(staffToken);
    if (staffSession && isStaffRole(staffSession.role)) return staffSession;
    const legacyToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const legacySession = await verifySessionToken(legacyToken);
    if (legacySession && isStaffRole(legacySession.role)) return legacySession;
    return null;
  }
  if (effectivePortal === "customer") {
    const customerToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    if (customerSession) return customerSession;
    return null;
  }
  const customerToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const customerSession = await verifySessionToken(customerToken);
  if (customerSession) return customerSession;
  const staffToken = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(staffToken);
}
const BRANCH_CACHE_TTL_MS = 60_000;
let branchCache: {
  expiresAt: number;
  byId: Map<string, { id: string; code: string; name: string; shortName: string }>;
} | null = null;
async function getBranchSummaryById(branchId: string | null) {
  if (!branchId) return null;
  const now = Date.now();
  if (!branchCache || branchCache.expiresAt < now) {
    const list = await prisma.branch.findMany({
      select: { id: true, code: true, name: true, shortName: true },
    });
    branchCache = {
      expiresAt: now + BRANCH_CACHE_TTL_MS,
      byId: new Map(list.map((b) => [b.id, b])),
    };
  }
  return branchCache.byId.get(branchId) ?? null;
}
function isTransientDbConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string; name?: string };
  if (e.code === "P1001" || e.code === "P1002" || e.code === "P1008" || e.code === "P1017") {
    return true;
  }
  const msg = e.message || "";
  return (
    msg.includes("Can't reach database server") ||
    msg.includes("Timed out fetching a new connection") ||
    msg.includes("Server has closed the connection") ||
    msg.includes("ECONNRESET")
  );
}
export async function getAuthenticatedUser(portal?: "customer" | "staff") {
  const session = await getSessionFromCookies(portal);
  if (!session) return null;
  const queryUser = () =>
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        passwordHash: true,
        role: true,
        branchId: true,
        isActive: true,
      },
    });
  let user: Awaited<ReturnType<typeof queryUser>> | null = null;
  try {
    user = await queryUser();
  } catch (err) {
    if (!isTransientDbConnectionError(err)) throw err;
    await new Promise((r) => setTimeout(r, 250));
    try {
      user = await queryUser();
    } catch (retryErr) {
      if (!isTransientDbConnectionError(retryErr)) throw retryErr;
      const branch = await getBranchSummaryById(session.branchId).catch(() => null);
      return {
        id: session.userId,
        name: session.name,
        email: session.email,
        phone: null,
        avatarUrl: null,
        authProvider: "credentials",
        hasPassword: true,
        role: session.role as UserRole,
        branchId: session.branchId,
        branch,
      };
    }
  }
  if (!user || !user.isActive) return null;
  const branch = await getBranchSummaryById(user.branchId).catch(() => null);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    hasPassword: Boolean(user.passwordHash),
    role: user.role as UserRole,
    branchId: user.branchId,
    branch,
  };
}
export async function setSessionCookie(payload: Omit<SessionPayload, "exp">) {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  const cookieName = isStaffRole(payload.role)
    ? STAFF_SESSION_COOKIE_NAME
    : SESSION_COOKIE_NAME;
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return token;
}
export async function clearSessionCookie(portal?: "customer" | "staff" | "all") {
  const cookieStore = await cookies();
  const effectivePortal = portal ?? (await detectPortalFromReferer()) ?? "all";
  if (effectivePortal === "staff" || effectivePortal === "all") {
    cookieStore.set(STAFF_SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  if (effectivePortal === "customer" || effectivePortal === "all") {
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}
export async function requireRoles(
  allowedRoles: UserRole[]
): Promise<
  | { session: SessionPayload; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const staffOnly = allowedRoles.every((r) => isStaffRole(r));
  const session = await getSessionFromCookies(staffOnly ? "staff" : undefined);
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        {
          error: `Akses ditolak (Segregation of Duties). Role '${session.role}' tidak memiliki wewenang untuk aksi ini.`,
        },
        { status: 403 }
      ),
    };
  }
  return { session, errorResponse: null };
}
export function assertBranchAccess(
  session: SessionPayload,
  targetBranchId: string
): NextResponse | null {
  if (session.role === "super_admin" || session.role === "accounting_staff") return null;
  if (!session.branchId || session.branchId !== targetBranchId) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak: Anda hanya berwenang mengelola data pada cabang penugasan Anda sendiri.",
      },
      { status: 403 }
    );
  }
  return null;
}
```

## File: src/middleware.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  isStaffRole,
  verifySessionToken,
} from "@/lib/session-token";
import { isReportRoute } from "@/lib/callback-url";
async function getStaffSession(request: NextRequest) {
  const staffToken = request.cookies.get(STAFF_SESSION_COOKIE_NAME)?.value;
  const staffSession = await verifySessionToken(staffToken);
  if (staffSession && isStaffRole(staffSession.role)) return staffSession;
  const legacyToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const legacySession = await verifySessionToken(legacyToken);
  if (legacySession && isStaffRole(legacySession.role)) return legacySession;
  return null;
}
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isReportRoute(pathname)) {
    const staffSession = await getStaffSession(request);
    if (staffSession) {
      return NextResponse.next();
    }
    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    if (!customerSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/log-keamanan") ||
    pathname.startsWith("/owner")
  ) {
    if (pathname === "/admin/login") {
      return NextResponse.redirect(new URL("/staff/login", request.url));
    }
    const staffSession = await getStaffSession(request);
    if (staffSession) {
      return NextResponse.next();
    }
    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    const loginUrl = new URL("/staff/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    if (customerSession && !isStaffRole(customerSession.role)) {
      loginUrl.searchParams.set("authError", "staff_only");
    }
    return NextResponse.redirect(loginUrl);
  }
  if (pathname.startsWith("/checkout") || pathname.startsWith("/profile")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      if (pathname.startsWith("/checkout")) {
        loginUrl.searchParams.set("reason", "checkout");
      }
      return NextResponse.redirect(loginUrl);
    }
  }
  if (
    pathname.startsWith("/prescription-chat") ||
    pathname.startsWith("/chat/apoteker")
  ) {
    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    const staffSession = await getStaffSession(request);
    if (!customerSession && !staffSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/admin/:path*",
    "/laporan/:path*",
    "/log-keamanan/:path*",
    "/owner/:path*",
    "/checkout/:path*",
    "/profile/:path*",
    "/prescription-chat/:path*",
    "/chat/apoteker/:path*",
  ],
};
```

## File: src/components/admin/StaffManagementPanel.tsx
```typescript
"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  UserPlus,
  RefreshCw,
  Loader2,
  Search,
  X,
  Check,
  Copy,
  KeyRound,
  Eye,
  EyeOff,
  Wand2,
  AlertTriangle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { collectClientDeviceContext, recordSecurityLog } from "@/lib/logger";
import { IOS_EASE } from "@/lib/admin-motion";
type StaffRole =
  | "pharmacist"
  | "cashier_admin"
  | "accounting_staff"
  | "super_admin";
interface StaffAccountDTO {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  authProvider?: string;
  isActive?: boolean;
  role: StaffRole;
  branchId?: string | null;
  branch?: {
    id: string;
    code: string;
    name?: string;
    shortName: string;
    address?: string;
    operationalHours?: string;
  } | null;
  createdAt: string;
}
const ROLE_ACCESS_MODULES: Record<StaffRole, string[]> = {
  super_admin: [
    "Kasir POS",
    "Konsultasi",
    "Persetujuan Resep",
    "Inventori",
    "Histori Transaksi",
    "Akuntansi",
    "Laporan Keuangan",
    "Tim & Staf",
    "Log Keamanan",
  ],
  accounting_staff: ["Histori Transaksi", "Akuntansi", "Laporan Keuangan"],
  pharmacist: ["Konsultasi", "Persetujuan Resep", "Inventori"],
  cashier_admin: ["Kasir POS", "Inventori"],
};
function formatAuthProviderLabel(provider?: string): string {
  switch ((provider || "").toLowerCase()) {
    case "google":
      return "Google SSO";
    case "hybrid":
      return "Email & Google";
    default:
      return "Email & Password";
  }
}
function formatCreatedAtWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    })
      .format(date)
      .replace(/\./g, ":") + " WIB"
  );
}
const ROLE_META: Record<StaffRole, { label: string; badge: string }> = {
  super_admin: {
    label: "Super Admin / Owner",
    badge: "bg-blue-50 text-[#0B57D0] border border-blue-200/80",
  },
  accounting_staff: {
    label: "Staf Akuntansi Pusat",
    badge: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
  },
  pharmacist: {
    label: "Apoteker",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
  },
  cashier_admin: {
    label: "Kasir / Admin Cabang",
    badge: "bg-slate-100 text-slate-700 border border-slate-200",
  },
};
function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}
function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;
  const pick = (charset: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return charset[arr[0] % charset.length];
  };
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
export function StaffManagementPanel() {
  const { user, branches, showToast } = useHopeCare();
  const canResetPassword = user?.role === "super_admin";
  const [staffList, setStaffList] = useState<StaffAccountDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | StaffRole>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffAccountDTO | null>(
    null
  );
  const [copiedField, setCopiedField] = useState<"email" | "phone" | null>(null);
  const [resetFormOpen, setResetFormOpen] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSavedPassword, setResetSavedPassword] = useState<string | null>(
    null
  );
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);
  const resetInlinePasswordState = useCallback(() => {
    setResetFormOpen(false);
    setResetNewPassword("");
    setShowResetPassword(false);
    setResetSubmitting(false);
    setResetError("");
    setResetSavedPassword(null);
    setCopiedResetPwd(false);
  }, []);
  const closeStaffDetail = useCallback(() => {
    setSelectedStaff(null);
    resetInlinePasswordState();
  }, [resetInlinePasswordState]);
  const openStaffDetail = useCallback(
    (staff: StaffAccountDTO) => {
      resetInlinePasswordState();
      setSelectedStaff(staff);
    },
    [resetInlinePasswordState]
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("cashier_admin");
  const [branchId, setBranchId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);
  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/staff/users", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStaffList(data.staff || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadStaff();
  }, [loadStaff]);
  useEffect(() => {
    if (!modalOpen && !selectedStaff) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        closeStaffDetail();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, selectedStaff, closeStaffDetail]);
  const handleResetStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    const trimmed = resetNewPassword.trim();
    if (trimmed.length < 8) {
      setResetError("Password baru minimal 8 karakter.");
      return;
    }
    setResetError("");
    setResetSubmitting(true);
    try {
      const clientContext = await collectClientDeviceContext();
      const res = await fetch("/api/staff/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffUserId: selectedStaff.id,
          staffName: selectedStaff.name,
          newPassword: resetNewPassword,
          clientContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || "Gagal mereset password akun staf.");
        return;
      }
      setResetSavedPassword(resetNewPassword);
      setResetFormOpen(false);
      setResetNewPassword("");
      setShowResetPassword(false);
      showToast(
        data.message || `Password ${selectedStaff.name} berhasil direset.`,
        "success"
      );
    } catch {
      setResetError("Gagal terhubung ke server reset password.");
    } finally {
      setResetSubmitting(false);
    }
  };
  const handleCopyResetPassword = async () => {
    if (!resetSavedPassword) return;
    try {
      await navigator.clipboard.writeText(resetSavedPassword);
      setCopiedResetPwd(true);
      setTimeout(() => setCopiedResetPwd(false), 1800);
    } catch {
    }
  };
  const handleCopyField = async (field: "email" | "phone", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
    }
  };
  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.branch?.shortName || "").toLowerCase().includes(q)
      );
    });
  }, [staffList, search, roleFilter]);
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/staff/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || null,
          password,
          role,
          branchId:
            role === "super_admin" || role === "accounting_staff"
              ? null
              : branchId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menerbitkan akun perusahaan", "error");
        return;
      }
      void recordSecurityLog({
        module: "Tim & Staf",
        action: `Menerbitkan akun staf baru: ${name}`,
        severity: "critical",
        metadata: {
          email,
          role,
          branchId:
            role === "super_admin" || role === "accounting_staff"
              ? "Pusat (Semua Cabang)"
              : branchId,
        },
      });
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setModalOpen(false);
      await loadStaff();
      showToast(data.message, "success");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="space-y-4">
      {}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Staf</span>
            </button>
            <div className="relative w-56 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau cabang..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>
            <select
              aria-label="Filter Peran"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as "all" | StaffRole)}
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
            >
              <option value="all">Semua Peran</option>
              <option value="super_admin">Super Admin / Owner</option>
              <option value="accounting_staff">Staf Akuntansi Pusat</option>
              <option value="pharmacist">Apoteker</option>
              <option value="cashier_admin">Kasir / Admin Cabang</option>
            </select>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              {filteredStaff.length} akun
            </span>
            <button
              type="button"
              onClick={loadStaff}
              title="Refresh daftar staf"
              className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[#0B57D0] transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
        {}
        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left py-3 px-5 whitespace-nowrap">Staf</th>
                <th className="text-left py-3 px-4 whitespace-nowrap">Peran</th>
                <th className="text-left py-3 px-4 whitespace-nowrap">Cabang</th>
                <th className="text-left py-3 px-5 whitespace-nowrap">Kontak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && staffList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0] mx-auto mb-2" />
                    Memuat daftar staf...
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    Tidak ada akun staf yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((u) => {
                  const meta = ROLE_META[u.role] ?? {
                    label: u.role,
                    badge: "bg-slate-100 text-slate-700 border border-slate-200",
                  };
                  return (
                    <tr
                      key={u.id}
                      onClick={() => openStaffDetail(u)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white font-bold text-[11px] flex items-center justify-center shrink-0 overflow-hidden">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              getInitials(u.name)
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 block truncate">
                              {u.name}
                            </span>
                            <span className="text-[11px] text-slate-500 block truncate">
                              {u.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-700">
                        {u.branch ? u.branch.shortName : "Semua Cabang (Pusat)"}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-slate-600 tabular-nums">
                        {u.phone || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {}
      <AnimatePresence>
        {selectedStaff && (
          <motion.div
            key="staff-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={closeStaffDetail}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: 0.14, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[85dvh] rounded-t-2xl rounded-b-none sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-xs pb-[env(safe-area-inset-bottom)]"
            >
              {}
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                <span className="w-10 h-1 rounded-full bg-slate-200" aria-hidden="true" />
              </div>
              {}
              <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-12 h-12 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden shadow-[0_6px_14px_-6px_rgba(11,87,208,0.45)]">
                    {selectedStaff.avatarUrl ? (
                      <img
                        src={selectedStaff.avatarUrl}
                        alt={selectedStaff.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      getInitials(selectedStaff.name)
                    )}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-slate-900 leading-snug truncate">
                      {selectedStaff.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          (ROLE_META[selectedStaff.role] ?? {
                            badge:
                              "bg-slate-100 text-slate-700 border border-slate-200",
                          }).badge
                        }`}
                      >
                        {(ROLE_META[selectedStaff.role] ?? {
                          label: selectedStaff.role,
                        }).label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          selectedStaff.isActive !== false
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                            : "bg-rose-50 text-rose-700 border border-rose-200/80"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            selectedStaff.isActive !== false
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                        {selectedStaff.isActive !== false ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeStaffDetail}
                  aria-label="Tutup detail staf"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {}
              <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 divide-y divide-slate-200/60 overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Email Perusahaan
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900 truncate">
                        {selectedStaff.email}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyField("email", selectedStaff.email)
                        }
                        aria-label="Salin email staf"
                        className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                      >
                        {copiedField === "email" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Nomor HP / WhatsApp
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-900 tabular-nums">
                        {selectedStaff.phone || "—"}
                      </span>
                      {selectedStaff.phone && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyField("phone", selectedStaff.phone!)
                          }
                          aria-label="Salin nomor HP staf"
                          className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                        >
                          {copiedField === "phone" ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-start justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Cabang Penugasan
                    </span>
                    <div className="text-right">
                      <span className="font-semibold text-slate-900 block">
                        {selectedStaff.branch
                          ? selectedStaff.branch.name ||
                            selectedStaff.branch.shortName
                          : "Semua Cabang (Pusat)"}
                      </span>
                      {selectedStaff.branch && (
                        <span className="text-[11px] text-slate-500 block mt-0.5 leading-snug">
                          {selectedStaff.branch.code}
                          {selectedStaff.branch.address
                            ? ` · ${selectedStaff.branch.address}`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Metode Login
                    </span>
                    <span className="font-medium text-slate-800">
                      {formatAuthProviderLabel(selectedStaff.authProvider)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Tanggal Terdaftar
                    </span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {formatCreatedAtWIB(selectedStaff.createdAt)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">ID Akun</span>
                    <code className="font-mono text-[11px] text-slate-700 truncate">
                      {selectedStaff.id}
                    </code>
                  </div>
                </div>
                {}
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Akses Modul Portal Internal
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(ROLE_ACCESS_MODULES[selectedStaff.role] ?? []).map(
                      (mod) => (
                        <span
                          key={mod}
                          className="px-2.5 py-1 rounded-full bg-blue-50/70 text-[#0B57D0] border border-blue-200/60 text-[11px] font-medium"
                        >
                          {mod}
                        </span>
                      )
                    )}
                  </div>
                </div>
                {}
                {canResetPassword && resetFormOpen && (
                  <form
                    onSubmit={handleResetStaffPassword}
                    className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3"
                  >
                    <div>
                      <h5 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#0B57D0]" />
                        <span>Reset Password Staf</span>
                      </h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Perubahan akan langsung tercatat di Log Keamanan.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showResetPassword ? "text" : "password"}
                          required
                          minLength={8}
                          value={resetNewPassword}
                          onChange={(e) => {
                            setResetNewPassword(e.target.value);
                            if (resetError) setResetError("");
                          }}
                          placeholder="Password baru (min. 8 karakter)"
                          className="w-full pl-3 pr-9 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono text-xs focus:outline-none focus:border-[#0B57D0]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPassword((v) => !v)}
                          aria-label={
                            showResetPassword
                              ? "Sembunyikan password"
                              : "Tampilkan password"
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showResetPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setResetNewPassword(generateStrongPassword(12));
                          setShowResetPassword(true);
                          setResetError("");
                        }}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-[#0B57D0]/40 text-slate-700 hover:text-[#0B57D0] font-semibold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Generate</span>
                      </button>
                    </div>
                    {resetError && (
                      <p className="text-[11px] font-medium text-rose-600">
                        {resetError}
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setResetFormOpen(false);
                          setResetNewPassword("");
                          setResetError("");
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={resetSubmitting}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        {resetSubmitting && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        <span>Simpan Password</span>
                      </button>
                    </div>
                  </form>
                )}
                {}
                {resetSavedPassword && (
                  <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Password sementara berhasil diperbarui</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-emerald-200/80 px-3 py-2">
                      <code className="font-mono text-xs font-bold text-slate-900 select-all break-all">
                        {resetSavedPassword}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyResetPassword}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        {copiedResetPwd ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Salin Password</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-amber-800 flex items-start gap-1.5 leading-snug">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Segera salin dan kirimkan ke staf. Password ini hanya
                        ditampilkan sekali dan tidak akan muncul lagi setelah
                        modal ditutup.
                      </span>
                    </p>
                  </div>
                )}
              </div>
              {}
              <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  {canResetPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetSavedPassword(null);
                        setResetError("");
                        setResetFormOpen((v) => !v);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#0B57D0]/40 text-slate-700 hover:text-[#0B57D0] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Reset Password</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={closeStaffDetail}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold transition cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            key="create-staff-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: 0.14, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[85dvh] rounded-t-2xl rounded-b-none sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-xs pb-[env(safe-area-inset-bottom)]"
            >
              {}
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                <span className="w-10 h-1 rounded-full bg-slate-200" aria-hidden="true" />
              </div>
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-2xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      Terbitkan Akun Staf Baru
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Buat akses login resmi untuk tim internal HopeCare.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup modal tambah staf"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateStaff} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Nama Lengkap &amp; Gelar *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="apt. Budi Santoso, S.Farm."
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Email Perusahaan *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@hopecare.id"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Password Awal (min. 8) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Nomor HP / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Peran / Wewenang *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as StaffRole)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                  >
                    <option value="pharmacist">Apoteker Cabang</option>
                    <option value="cashier_admin">Kasir / Admin Toko</option>
                    <option value="accounting_staff">Staf Akuntansi Pusat</option>
                    <option value="super_admin">Super Admin / Owner</option>
                  </select>
                </div>
                {role !== "super_admin" && role !== "accounting_staff" && (
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Cabang Penugasan *
                    </label>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Terbitkan Akun</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

## File: src/app/api/transactions/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  calculateSaleTax,
  postSalePerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
import { generateInvoiceNumber } from "@/lib/format";
import { evaluatePromoCode } from "@/lib/promo";
import { calculateGoSendShippingFee } from "@/lib/shipping";
import { assertBranchAccess, getSessionFromCookies, requireRoles } from "@/lib/auth";
const createTransactionSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  consultationId: z.string().optional().nullable(),
  customerName: z.string().min(1).default("Pelanggan Walk-In"),
  customerPhone: z.string().optional().nullable(),
  deliveryAddress: z.string().optional().nullable(),
  shippingAddress: z.string().optional().nullable(),
  clinicalNotes: z.string().optional().nullable(),
  channel: z.enum(["web_online", "pos_offline"]),
  deliveryMethod: z.enum(["PICKUP", "GOSEND", "walk_in"]),
  paymentMethod: z.enum(["QRIS", "CASH"], {
    errorMap: () => ({
      message: "Metode pembayaran hanya mendukung QRIS atau CASH.",
    }),
  }),
  discount: z.number().int().min(0).default(0),
  promoCode: z.string().trim().max(40).optional().nullable(),
  applyTax: z.boolean().default(false),
  hold: z.boolean().default(false),
  resumeTransactionId: z.string().optional().nullable(),
  shiftId: z.string().optional().nullable(),
  memberId: z.string().optional().nullable(),
  redeemPoints: z.number().int().min(0).default(0),
  cashReceived: z.number().int().min(0).optional().nullable(),
  creditDetails: z
    .object({
      clientName: z.string().min(1),
      clientContact: z.string().optional().nullable(),
      dueDate: z.string().min(1),
    })
    .optional()
    .nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().positive("Kuantitas minimal 1"),
        dosageInstruction: z.string().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 item obat diperlukan"),
});
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");
    const channel = searchParams.get("channel");
    const status = searchParams.get("status");
    const invoiceNumber = searchParams.get("invoiceNumber")?.trim();
    const where: Record<string, unknown> = {};
    if (!session) {
      if (!invoiceNumber) {
        return NextResponse.json(
          { error: "Autentikasi diperlukan untuk melihat daftar transaksi." },
          { status: 401 }
        );
      }
      where.invoiceNumber = invoiceNumber;
      const transactions = await prisma.transaction.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, shortName: true, name: true, address: true } },
          items: {
            select: {
              id: true,
              productId: true,
              productName: true,
              unit: true,
              qty: true,
              unitSellPrice: true,
              lineTotalSales: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      const sanitized = transactions.map((t) => ({
        id: t.id,
        invoiceNumber: t.invoiceNumber,
        branchId: t.branchId,
        customerName: t.customerName,
        clinicalNotes: t.clinicalNotes,
        channel: t.channel,
        deliveryMethod: t.deliveryMethod,
        paymentMethod: t.paymentMethod,
        subtotal: t.subtotal,
        discount: t.discount,
        shippingFee: t.shippingFee,
        packagingFee: t.packagingFee,
        totalSales: t.totalSales,
        status: t.status,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        branch: t.branch,
        items: t.items,
      }));
      return NextResponse.json({ transactions: sanitized });
    }
    if (session.role === "super_admin") {
      if (branchId && branchId !== "all") where.branchId = branchId;
    } else if (session.role === "cashier_admin") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun kasir belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      where.branchId = session.branchId;
    } else if (session.role === "customer") {
      where.customerId = session.userId;
    } else {
      return NextResponse.json(
        { error: "Akses ditolak: Role Anda tidak berwenang mengakses daftar transaksi." },
        { status: 403 }
      );
    }
    if (channel && channel !== "all") where.channel = channel;
    if (status && status !== "all") where.status = status;
    if (invoiceNumber) where.invoiceNumber = invoiceNumber;
    if (session.role === "customer") {
      const customerTransactions = await prisma.transaction.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, shortName: true, name: true, address: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      const sanitizedForCustomer = customerTransactions.map(
        ({ totalHpp: _omitHpp, items, ...rest }) => ({
          ...rest,
          items: items.map(
            ({ unitBuyHpp: _u, lineTotalHpp: _l, unitCost: _c, ...itemRest }) => itemRest
          ),
        })
      );
      return NextResponse.json({ transactions: sanitizedForCustomer });
    }
    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        branch: {
          select: {
            id: true,
            code: true,
            shortName: true,
            name: true,
            address: true,
            siaNumber: true,
            pharmacistName: true,
          },
        },
        items: true,
        member: { select: { id: true, name: true, phone: true, points: true } },
        receivable: true,
        salesReturns: {
          include: { items: true },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ transactions });
  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar transaksi" },
      { status: 500 }
    );
  }
}
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data transaksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const data = parsed.data;
    if (data.channel === "pos_offline") {
      const { session, errorResponse } = await requireRoles([
        "cashier_admin",
        "super_admin",
      ]);
      if (errorResponse) return errorResponse;
      const branchErr = assertBranchAccess(session, data.branchId);
      if (branchErr) return branchErr;
    }
    const currentSession = await getSessionFromCookies();
    if (data.channel === "web_online" && !currentSession) {
      return NextResponse.json(
        {
          error:
            "Silakan masuk ke akun Anda terlebih dahulu untuk melanjutkan checkout.",
        },
        { status: 401 }
      );
    }
    const resolvedCustomerId =
      currentSession?.role === "customer"
        ? currentSession.userId
        : data.customerId ?? null;
    const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }
    const resolvedShippingAddress = (
      data.shippingAddress ??
      data.deliveryAddress ??
      ""
    ).trim();
    if (data.channel === "web_online") {
      if (data.deliveryMethod !== "PICKUP" && data.deliveryMethod !== "GOSEND") {
        return NextResponse.json(
          {
            error: "Metode pengiriman hanya mendukung PICKUP atau GOSEND.",
          },
          { status: 400 }
        );
      }
      if (data.deliveryMethod === "GOSEND" && !resolvedShippingAddress) {
        return NextResponse.json(
          {
            error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend.",
          },
          { status: 400 }
        );
      }
    } else if (data.deliveryMethod === "GOSEND" && !resolvedShippingAddress) {
      return NextResponse.json(
        {
          error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend.",
        },
        { status: 400 }
      );
    }
    if (data.hold && data.channel !== "pos_offline") {
      return NextResponse.json(
        { error: "Tahan transaksi (Hold) hanya tersedia untuk Kasir POS." },
        { status: 400 }
      );
    }
    const isCashPos =
      data.channel === "pos_offline" && data.paymentMethod === "CASH";
    let resolvedShiftId: string | null = null;
    if (data.channel === "pos_offline") {
      const activeShift = data.shiftId
        ? await prisma.cashierShift.findFirst({
            where: { id: data.shiftId, branchId: branch.id, status: "OPEN" },
          })
        : await prisma.cashierShift.findFirst({
            where: { branchId: branch.id, status: "OPEN" },
            orderBy: { openedAt: "desc" },
          });
      if (!data.hold && isCashPos && !activeShift) {
        return NextResponse.json(
          {
            error:
              "Buka shift kasir terlebih dahulu sebelum memproses transaksi tunai.",
          },
          { status: 400 }
        );
      }
      resolvedShiftId = activeShift?.id ?? null;
    }
    const qtyByProduct = new Map<string, number>();
    const dosageByProduct = new Map<string, string | null>();
    for (const item of data.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.qty);
      if (item.dosageInstruction !== undefined) {
        dosageByProduct.set(item.productId, item.dosageInstruction?.trim() || null);
      }
    }
    const productIds = Array.from(qtyByProduct.keys());
    const result = await prisma.$transaction(async (tx) => {
      if (data.resumeTransactionId) {
        const heldTx = await tx.transaction.findUnique({
          where: { id: data.resumeTransactionId },
          select: { id: true, branchId: true, status: true },
        });
        if (heldTx && heldTx.branchId === branch.id && heldTx.status === "PENDING") {
          await tx.transaction.delete({ where: { id: heldTx.id } });
        }
      }
      const inventories = await tx.branchInventory.findMany({
        where: {
          branchId: branch.id,
          productId: { in: productIds },
        },
        include: { product: true },
      });
      const invMap = new Map(inventories.map((inv) => [inv.productId, inv]));
      if (data.channel === "web_online") {
        const kerasInventories = Array.from(qtyByProduct.keys())
          .map((pid) => invMap.get(pid))
          .filter((inv): inv is NonNullable<typeof inv> => Boolean(inv && inv.product.drugClassification === "keras"));
        if (kerasInventories.length > 0) {
          if (!data.consultationId) {
            throw new Error(
              "RX_ERROR:Pembelian Obat Keras (Rx) secara online wajib melalui konsultasi & verifikasi resep Apoteker (consultationId diperlukan)."
            );
          }
          const consultation = await tx.consultation.findUnique({
            where: { id: data.consultationId },
            include: {
              messages: {
                where: { isRxApproved: true },
              },
            },
          });
          if (!consultation) {
            throw new Error("RX_ERROR:Sesi konsultasi / resep dokter tidak ditemukan.");
          }
          if (consultation.branchId !== branch.id) {
            throw new Error(
              "RX_ERROR:Sesi konsultasi resep tidak sesuai dengan cabang tujuan pesanan."
            );
          }
          if (
            consultation.prescriptionStatus !== "APPROVED" &&
            consultation.prescriptionStatus !== "approved"
          ) {
            throw new Error(
              "RX_ERROR:Resep belum disetujui (APPROVED) oleh Apoteker SIPA."
            );
          }
          if (
            resolvedCustomerId &&
            consultation.customerId &&
            consultation.customerId !== resolvedCustomerId
          ) {
            throw new Error(
              "RX_ERROR:Sesi resep tidak sesuai dengan akun pelanggan yang sedang login."
            );
          }
          for (const kerasInv of kerasInventories) {
            const approvedForProduct = consultation.messages.some(
              (m) => m.isRxApproved && m.recommendedProductId === kerasInv.productId
            );
            if (!approvedForProduct) {
              throw new Error(
                `RX_ERROR:Obat Keras ${kerasInv.product.name} belum mendapat persetujuan Apoteker pada sesi konsultasi ini.`
              );
            }
          }
        }
      }
      let subtotal = 0;
      let totalHpp = 0;
      const lineItemsToCreate: Array<{
        productId: string;
        productName: string;
        unit: string;
        qty: number;
        unitSellPrice: number;
        unitBuyHpp: number;
        unitCost: number;
        lineTotalSales: number;
        lineTotalHpp: number;
        dosageInstruction: string | null;
      }> = [];
      for (const [productId, requestedQty] of qtyByProduct.entries()) {
        const inv = invMap.get(productId);
        if (!inv) {
          throw new Error(`STOCK_ERROR:Produk tidak tersedia di cabang ${branch.shortName}`);
        }
        if (!data.hold && requestedQty > inv.stockQty) {
          throw new Error(
            `STOCK_ERROR:Stok ${inv.product.name} di ${branch.shortName} tidak mencukupi (diminta ${requestedQty}, tersedia ${inv.stockQty})`
          );
        }
        const lineTotalSales = inv.sellPrice * requestedQty;
        const lineTotalHpp = inv.buyPriceHpp * requestedQty;
        subtotal += lineTotalSales;
        totalHpp += lineTotalHpp;
        lineItemsToCreate.push({
          productId: inv.productId,
          productName: inv.product.name,
          unit: inv.product.unit,
          qty: requestedQty,
          unitSellPrice: inv.sellPrice,
          unitBuyHpp: inv.buyPriceHpp,
          unitCost: inv.buyPriceHpp,
          lineTotalSales,
          lineTotalHpp,
          dosageInstruction: dosageByProduct.get(productId) ?? null,
        });
      }
      let shippingFee = 0;
      const packagingFee = 0;
      if (data.deliveryMethod === "GOSEND") {
        shippingFee = calculateGoSendShippingFee(subtotal);
      } else {
        shippingFee = 0;
      }
      let pointDiscount = 0;
      if (data.memberId) {
        const member = await tx.member.findUnique({ where: { id: data.memberId } });
        if (!member) {
          throw new Error("MEMBER_ERROR:Member tidak ditemukan.");
        }
        if (!data.hold && data.redeemPoints > 0) {
          if (data.redeemPoints > member.points) {
            throw new Error(
              `MEMBER_ERROR:Poin member tidak mencukupi (diminta ${data.redeemPoints}, tersedia ${member.points}).`
            );
          }
          pointDiscount = data.redeemPoints * 100;
        }
      } else if (data.redeemPoints > 0) {
        throw new Error("MEMBER_ERROR:Pilih member terlebih dahulu untuk menukar poin.");
      }
      const promoDiscount =
        data.channel === "web_online" && data.promoCode
          ? evaluatePromoCode(data.promoCode, subtotal).promo?.discount ?? 0
          : 0;
      const baseDiscount =
        data.channel === "web_online" ? promoDiscount : data.discount;
      const discount = Math.min(baseDiscount + pointDiscount, subtotal);
      const productRevenue = Math.max(0, subtotal - discount);
      const taxAmount =
        data.channel === "pos_offline" && data.applyTax
          ? calculateSaleTax(subtotal, discount, true)
          : 0;
      const shippingAndPackagingRevenue = shippingFee + packagingFee;
      const totalSales = productRevenue + taxAmount + shippingAndPackagingRevenue;
      let cashReceived = data.cashReceived ?? null;
      let changeAmount: number | null = null;
      if (!data.hold && data.channel === "pos_offline" && isCashPos) {
        const received = cashReceived ?? totalSales;
        if (received < totalSales) {
          throw new Error("PAYMENT_ERROR:Nominal uang tunai diterima kurang dari total tagihan POS.");
        }
        cashReceived = received;
        changeAmount = received - totalSales;
      } else if (!data.hold && data.channel === "pos_offline") {
        cashReceived = totalSales;
        changeAmount = 0;
      }
      const invoiceNumber = generateInvoiceNumber(branch.code, data.channel);
      if (!data.hold) {
        for (const [productId, requestedQty] of qtyByProduct.entries()) {
          const inv = invMap.get(productId)!;
          const updated = await tx.branchInventory.updateMany({
            where: { id: inv.id, stockQty: { gte: requestedQty } },
            data: { stockQty: { decrement: requestedQty } },
          });
          if (updated.count === 0) {
            throw new Error(`STOCK_ERROR:Stok ${inv.product.name} tidak mencukupi`);
          }
          await recordStockMovement(tx, {
            branchId: branch.id,
            productId,
            type: "SALE",
            qtyOut: requestedQty,
            unitCost: inv.buyPriceHpp,
            referenceId: invoiceNumber,
            notes: `Penjualan ${data.channel} (${invoiceNumber})`,
            skipInventoryUpdate: true,
          });
        }
      }
      const initialStatus = data.hold
        ? "PENDING"
        : data.channel === "pos_offline"
        ? "COMPLETED"
        : !branch.isCurrentlyOpen
        ? "scheduled_next_day"
        : "pending_queue";
      const transaction = await tx.transaction.create({
        data: {
          invoiceNumber,
          branchId: branch.id,
          customerId: resolvedCustomerId,
          consultationId: data.consultationId ?? null,
          memberId: data.memberId ?? null,
          shiftId: resolvedShiftId,
          customerName: data.customerName,
          cashierName:
            currentSession && currentSession.role !== "customer"
              ? currentSession.name
              : null,
          customerPhone: data.customerPhone ?? null,
          shippingAddress:
            data.deliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          deliveryAddress:
            data.deliveryMethod === "GOSEND"
              ? resolvedShippingAddress
              : data.channel === "web_online"
              ? `Pick Up - ${branch.address}`
              : data.deliveryAddress ?? null,
          clinicalNotes: data.clinicalNotes ?? null,
          channel: data.channel,
          deliveryMethod: data.deliveryMethod,
          paymentMethod: data.paymentMethod,
          subtotal,
          discount,
          discountAmount: discount,
          taxAmount,
          shippingFee,
          packagingFee,
          totalSales,
          totalAmount: totalSales,
          totalHpp,
          cashReceived,
          changeAmount,
          status: initialStatus,
          items: { create: lineItemsToCreate },
        },
        include: {
          items: true,
          member: { select: { id: true, name: true, phone: true, points: true } },
          branch: {
            select: {
              id: true,
              code: true,
              name: true,
              shortName: true,
              address: true,
              siaNumber: true,
              pharmacistName: true,
            },
          },
        },
      });
      let journalsCount = 0;
      let earnedPoints = 0;
      if (!data.hold) {
        const descriptionPrefix =
          data.channel === "web_online"
            ? `Penjualan Web Checkout (${data.paymentMethod.toUpperCase()}) - ${data.customerName}`
            : `Penjualan Kasir POS (${data.paymentMethod.toUpperCase()}) - ${branch.shortName}`;
        const journals = await postSalePerpetualJournals(tx, {
          journalRef: invoiceNumber,
          branchId: branch.id,
          transactionId: transaction.id,
          paymentMethod: data.paymentMethod,
          productRevenue,
          shippingAndPackagingRevenue,
          totalSales,
          totalHpp,
          discountAmount: discount,
          taxAmount,
          descriptionPrefix,
        });
        journalsCount = journals.length;
        if (data.memberId) {
          earnedPoints = Math.floor(Math.max(0, totalSales - taxAmount) / 10000);
          const netDelta = earnedPoints - data.redeemPoints;
          if (data.redeemPoints > 0) {
            await tx.pointLedger.create({
              data: {
                memberId: data.memberId,
                type: "REDEEM",
                pointsDelta: -data.redeemPoints,
                transactionId: transaction.id,
              },
            });
          }
          if (earnedPoints > 0) {
            await tx.pointLedger.create({
              data: {
                memberId: data.memberId,
                type: "EARN",
                pointsDelta: earnedPoints,
                transactionId: transaction.id,
              },
            });
          }
          if (netDelta !== 0) {
            await tx.member.update({
              where: { id: data.memberId },
              data: { points: { increment: netDelta } },
            });
          }
        }
      }
      return { transaction, journalsCount, earnedPoints };
    },
    { maxWait: 15000, timeout: 30000 }
    );
    return NextResponse.json(
      {
        message: data.hold
          ? "Transaksi ditahan (Hold) tanpa memotong stok dan jurnal."
          : "Transaksi berhasil diproses, stok cabang dipotong, dan jurnal perpetual tercatat otomatis.",
        ...result,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (
      msg.startsWith("STOCK_ERROR:") ||
      msg.startsWith("PAYMENT_ERROR:") ||
      msg.startsWith("RX_ERROR:") ||
      msg.startsWith("MEMBER_ERROR:") ||
      msg.startsWith("PERIOD_CLOSED:") ||
      msg.startsWith("JOURNAL_")
    ) {
      return NextResponse.json({ error: msg.split(":").slice(1).join(":") }, { status: 400 });
    }
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memproses transaksi penjualan" },
      { status: 500 }
    );
  }
}
```

## File: src/components/admin/PosCashierPanel.tsx
```typescript
"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  Search,
  Receipt,
  Printer,
  Clock,
  CheckCircle2,
  PackageCheck,
  X,
  XCircle,
  Loader2,
  RefreshCw,
  Wallet,
  PauseCircle,
  Play,
  Trash2,
  UserPlus,
  Users,
  BookOpen,
  Tag,
  RotateCcw,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  QrCode,
  Banknote,
  Percent,
  Pill,
  MapPin,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB, formatTimeWIB } from "@/lib/format";
import { getProductDetailMeta } from "@/lib/product-details";
import { recordSecurityLog } from "@/lib/logger";
import {
  FREE_SHIPPING_THRESHOLD,
  calculateGoSendShippingFee,
  isFreeShippingEligible,
} from "@/lib/shipping";
import type { CatalogProductDTO } from "@/types/hopecare";
import { Button } from "@/components/ui/button";
import {
  ADMIN_PANEL_TRANSITION,
  ADMIN_PANEL_VARIANTS,
  IOS_EASE,
  IOS_SPRING_PILL,
} from "@/lib/admin-motion";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  DOSAGE_PRESETS,
  type MemberDTO,
  type PosCartItem,
  type ShiftBreakdownDTO,
  type ShiftDTO,
  type TransactionDTO,
} from "./pos/posTypes";
import {
  AlternativesModal,
  CloseShiftModal,
  DosageLabelsModal,
  JournalViewerModal,
  OpenShiftModal,
  PosReceiptModal,
} from "./pos/PosModals";
interface PosCashierPanelProps {
  onDataChanged?: () => void;
  onWebQueueCountChange?: (count: number) => void;
}
type PosSubTab = "cashier" | "held" | "history";
type PosPaymentMethod = "CASH" | "QRIS";
export function PosCashierPanel({
  onDataChanged,
  onWebQueueCountChange,
}: PosCashierPanelProps) {
  const { activeBranch, products, refreshProducts, showToast } = useHopeCare();
  const [activeSubTab, setActiveSubTab] = useState<PosSubTab>("cashier");
  const [webOrders, setWebOrders] = useState<TransactionDTO[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [showWebQueue, setShowWebQueue] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<TransactionDTO | null>(null);
  const [selectedWebOrderId, setSelectedWebOrderId] = useState<string | null>(null);
  const [activeShift, setActiveShift] = useState<ShiftDTO | null>(null);
  const [shiftBreakdown, setShiftBreakdown] = useState<ShiftBreakdownDTO | null>(null);
  const [loadingShift, setLoadingShift] = useState(false);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [nowRealtime, setNowRealtime] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNowRealtime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const shiftDurationLabel = useMemo(() => {
    if (!activeShift?.openedAt) return "Durasi Buka: Belum aktif";
    const openedMs = new Date(activeShift.openedAt).getTime();
    if (Number.isNaN(openedMs)) return "Durasi Buka: —";
    const elapsedSec = Math.max(0, Math.floor((nowRealtime.getTime() - openedMs) / 1000));
    const hours = Math.floor(elapsedSec / 3600);
    const minutes = Math.floor((elapsedSec % 3600) / 60);
    const seconds = elapsedSec % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    if (hours > 0) {
      return `Durasi Buka: ${hours} jam ${pad(minutes)} mnt ${pad(seconds)} dtk`;
    }
    return `Durasi Buka: ${minutes} mnt ${pad(seconds)} dtk`;
  }, [activeShift?.openedAt, nowRealtime]);
  const [posOrders, setPosOrders] = useState<TransactionDTO[]>([]);
  const [loadingPosOrders, setLoadingPosOrders] = useState(false);
  const [deletingHeldId, setDeletingHeldId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState("");
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState<
    "ALL" | "CASH" | "QRIS"
  >("ALL");
  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [resumedTxId, setResumedTxId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("CASH");
  const [posDeliveryMethod, setPosDeliveryMethod] = useState<"PICKUP" | "GOSEND">("PICKUP");
  const [resumedShippingAddress, setResumedShippingAddress] = useState("");
  const [discountMode, setDiscountMode] = useState<"nominal" | "percent">("nominal");
  const [discountInput, setDiscountInput] = useState<string>("");
  const [cashReceivedInput, setCashReceivedInput] = useState<string>("");
  const [customerName, setCustomerName] = useState("Pelanggan Walk-In");
  const [submittingPos, setSubmittingPos] = useState(false);
  const [holdingPos, setHoldingPos] = useState(false);
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<MemberDTO[]>([]);
  const [searchingMembers, setSearchingMembers] = useState(false);
  const [selectedMember, setSelectedMember] = useState<MemberDTO | null>(null);
  const [redeemPointsInput, setRedeemPointsInput] = useState<string>("");
  const [showQuickMemberForm, setShowQuickMemberForm] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);
  const [customDosageOpen, setCustomDosageOpen] = useState<Record<string, boolean>>({});
  const [alternativeSource, setAlternativeSource] = useState<CatalogProductDTO | null>(null);
  const [selectedDetailProduct, setSelectedDetailProduct] = useState<CatalogProductDTO | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [receiptTx, setReceiptTx] = useState<TransactionDTO | null>(null);
  const [journalTarget, setJournalTarget] = useState<{ id: string; invoiceNumber: string } | null>(
    null
  );
  const [labelsTx, setLabelsTx] = useState<TransactionDTO | null>(null);
  const loadWebQueue = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingQueue(true);
    try {
      const res = await fetch(
        `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=web_online`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      const all: TransactionDTO[] = data.transactions || [];
      setWebOrders(all);
      const activeCount = all.filter(
        (t) =>
          t.status !== "completed" &&
          t.status !== "COMPLETED" &&
          t.status !== "cancelled"
      ).length;
      onWebQueueCountChange?.(activeCount);
    } catch (err) {
      console.error("Failed loading web queue", err);
    } finally {
      setLoadingQueue(false);
    }
  }, [activeBranch, onWebQueueCountChange]);
  const loadPosOrders = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingPosOrders(true);
    try {
      const res = await fetch(
        `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=pos_offline`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setPosOrders(data.transactions || []);
    } catch (err) {
      console.error("Failed loading POS orders", err);
    } finally {
      setLoadingPosOrders(false);
    }
  }, [activeBranch]);
  const loadShift = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingShift(true);
    try {
      const res = await fetch(
        `/api/admin/shifts?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setActiveShift(data.activeShift ?? null);
      setShiftBreakdown(data.activeBreakdown ?? data.activeShift?.breakdown ?? null);
    } catch (err) {
      console.error("Failed loading cashier shift", err);
    } finally {
      setLoadingShift(false);
    }
  }, [activeBranch]);
  useEffect(() => {
    loadWebQueue();
    loadPosOrders();
    loadShift();
    setPosCart([]);
    setResumedTxId(null);
    setSelectedMember(null);
    setRedeemPointsInput("");
  }, [loadWebQueue, loadPosOrders, loadShift]);
  useEffect(() => {
    if (!activeBranch) return;
    const timer = setInterval(() => {
      loadWebQueue();
    }, 15000);
    return () => clearInterval(timer);
  }, [activeBranch, loadWebQueue]);
  useEffect(() => {
    const q = memberQuery.trim();
    if (q.length < 2) {
      setMemberResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingMembers(true);
      try {
        const res = await fetch(`/api/admin/members?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        setMemberResults(data.members || []);
      } finally {
        setSearchingMembers(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [memberQuery]);
  const activeQueue = useMemo(
    () =>
      webOrders.filter(
        (o) =>
          o.status !== "completed" &&
          o.status !== "COMPLETED" &&
          o.status !== "cancelled"
      ),
    [webOrders]
  );
  const selectedWebOrder = useMemo(
    () => activeQueue.find((o) => o.id === selectedWebOrderId) ?? null,
    [activeQueue, selectedWebOrderId]
  );
  const heldOrders = useMemo(
    () => posOrders.filter((o) => o.status === "PENDING"),
    [posOrders]
  );
  const completedPosOrders = useMemo(
    () => posOrders.filter((o) => o.status !== "PENDING"),
    [posOrders]
  );
  const isWalkInCustomer = (name?: string | null) => {
    const trimmed = (name || "").trim().toLowerCase();
    return !trimmed || trimmed === "pelanggan walk-in";
  };
  const filteredCompletedPosOrders = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return completedPosOrders.filter((tx) => {
      if (
        historyPaymentFilter !== "ALL" &&
        tx.paymentMethod.toUpperCase() !== historyPaymentFilter
      ) {
        return false;
      }
      if (!q) return true;
      const inInvoice = tx.invoiceNumber.toLowerCase().includes(q);
      const inCashier = (tx.cashierName || "").toLowerCase().includes(q);
      const inCustomer =
        !isWalkInCustomer(tx.customerName) &&
        tx.customerName.toLowerCase().includes(q);
      const inItems = tx.items.some((it) =>
        it.productName.toLowerCase().includes(q)
      );
      return inInvoice || inCashier || inCustomer || inItems;
    });
  }, [completedPosOrders, historySearch, historyPaymentFilter]);
  const autoCheckoutAddress = useMemo(() => {
    const getAddr = (o: TransactionDTO) =>
      (o.shippingAddress || o.deliveryAddress || "").trim();
    if (selectedMember) {
      const normalizedPhone = selectedMember.phone.replace(/\D+/g, "");
      const memberOrders = [...webOrders, ...posOrders];
      const match = memberOrders.find((o) => {
        const addr = getAddr(o);
        if (!addr) return false;
        const orderPhone = (o.customerPhone || "").replace(/\D+/g, "");
        return (
          (normalizedPhone && orderPhone && orderPhone === normalizedPhone) ||
          o.customerName.trim().toLowerCase() ===
            selectedMember.name.trim().toLowerCase()
        );
      });
      if (match) return getAddr(match);
    }
    const latestActiveWeb = activeQueue.find((o) => Boolean(getAddr(o)));
    if (latestActiveWeb) return getAddr(latestActiveWeb);
    const latestAnyWeb = webOrders.find((o) => Boolean(getAddr(o)));
    return latestAnyWeb ? getAddr(latestAnyWeb) : "";
  }, [selectedMember, webOrders, posOrders, activeQueue]);
  const resolvedShippingAddress =
    resumedShippingAddress.trim() || autoCheckoutAddress;
  useEffect(() => {
    setResumedShippingAddress("");
  }, [selectedMember?.id]);
  const filteredPosProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.batchNo.toLowerCase().includes(q) ||
        (p.activeIngredient ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, posSearch]);
  const addPosItem = (product: CatalogProductDTO) => {
    if (product.stockQty <= 0) {
      setAlternativeSource(product);
      return;
    }
    setPosCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stockQty) {
          showToast(`Maksimal stok cabang hanya ${product.stockQty} unit`, "error");
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          product,
          qty: 1,
          dosageInstruction:
            product.category === "Alat Kesehatan" ? "" : "3x1 sesudah makan",
        },
      ];
    });
  };
  const changePosQty = (productId: string, delta: number) => {
    setPosCart((prev) => {
      const target = prev.find((i) => i.product.id === productId);
      if (!target) return prev;
      const next = target.qty + delta;
      if (next > target.product.stockQty) {
        showToast(`Maksimal stok fisik ${target.product.stockQty} unit`, "error");
        return prev;
      }
      if (next <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => (i.product.id === productId ? { ...i, qty: next } : i));
    });
  };
  const updateItemDosage = (productId: string, dosageInstruction: string) => {
    setPosCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, dosageInstruction } : i))
    );
  };
  const subtotal = posCart.reduce((s, i) => s + i.product.sellPrice * i.qty, 0);
  const rawInputVal = Math.max(0, Number(discountInput) || 0);
  const manualDiscount =
    discountMode === "percent"
      ? Math.round((subtotal * Math.min(100, rawInputVal)) / 100)
      : Math.min(Math.round(rawInputVal), subtotal);
  const maxRedeemableBySubtotal = Math.floor(Math.max(0, subtotal - manualDiscount) / 100);
  const requestedRedeemPoints = selectedMember
    ? Math.min(
        selectedMember.points,
        maxRedeemableBySubtotal,
        Math.max(0, Math.floor(Number(redeemPointsInput) || 0))
      )
    : 0;
  const pointDiscount = requestedRedeemPoints * 100;
  const totalDiscount = Math.min(subtotal, manualDiscount + pointDiscount);
  const dpp = Math.max(0, subtotal - totalDiscount);
  const isGoSendFree = isFreeShippingEligible(subtotal);
  const posShippingFee =
    posDeliveryMethod === "GOSEND" ? calculateGoSendShippingFee(subtotal) : 0;
  const grandTotal = dpp + posShippingFee;
  const cashReceived = Number(cashReceivedInput) || 0;
  const changeAmount = paymentMethod === "CASH" ? cashReceived - grandTotal : 0;
  const estimatedEarnedPoints = selectedMember ? Math.floor(dpp / 10000) : 0;
  const resetCartState = () => {
    setPosCart([]);
    setResumedTxId(null);
    setDiscountInput("");
    setCashReceivedInput("");
    setCustomerName("Pelanggan Walk-In");
    setSelectedMember(null);
    setMemberQuery("");
    setRedeemPointsInput("");
    setPosDeliveryMethod("PICKUP");
    setResumedShippingAddress("");
    setCustomDosageOpen({});
  };
  const handleQuickRegisterMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim() || !newMemberPhone.trim()) {
      showToast("Nama dan nomor HP member wajib diisi", "error");
      return;
    }
    setCreatingMember(true);
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMemberName.trim(),
          phone: newMemberPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mendaftarkan member", "error");
        return;
      }
      const created: MemberDTO = data.member;
      setSelectedMember(created);
      setCustomerName(created.name);
      setShowQuickMemberForm(false);
      setNewMemberName("");
      setNewMemberPhone("");
      setMemberQuery("");
      setMemberResults([]);
      showToast(`Member ${created.name} terdaftar & terpilih.`, "success");
    } catch {
      showToast("Gagal menghubungi server member", "error");
    } finally {
      setCreatingMember(false);
    }
  };
  const handleSubmitPos = async (holdMode: boolean) => {
    if (!activeBranch) return;
    if (posCart.length === 0) {
      showToast("Tambahkan obat terlebih dahulu ke keranjang POS", "error");
      return;
    }
    if (!holdMode) {
      if (paymentMethod === "CASH" && !activeShift) {
        showToast("Buka shift kasir terlebih dahulu sebelum transaksi tunai", "error");
        setShowOpenShiftModal(true);
        return;
      }
      if (paymentMethod === "CASH" && cashReceived < grandTotal) {
        showToast("Nominal uang tunai diterima kurang dari total tagihan", "error");
        return;
      }
    }
    if (posDeliveryMethod === "GOSEND" && !resolvedShippingAddress) {
      showToast(
        "GoSend hanya berlaku untuk pelanggan yang sudah mengisi alamat pengiriman",
        "error"
      );
      return;
    }
    if (holdMode) setHoldingPos(true);
    else setSubmittingPos(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          customerName: customerName.trim() || selectedMember?.name || "Pelanggan Walk-In",
          customerPhone: selectedMember?.phone ?? null,
          channel: "pos_offline",
          deliveryMethod: posDeliveryMethod,
          shippingAddress:
            posDeliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          deliveryAddress:
            posDeliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          paymentMethod,
          discount: manualDiscount,
          applyTax: false,
          hold: holdMode,
          resumeTransactionId: resumedTxId,
          shiftId: activeShift?.id ?? null,
          memberId: selectedMember?.id ?? null,
          redeemPoints: holdMode ? 0 : requestedRedeemPoints,
          cashReceived:
            holdMode || paymentMethod !== "CASH"
              ? grandTotal
              : cashReceived,
          items: posCart.map((i) => ({
            productId: i.product.id,
            qty: i.qty,
            dosageInstruction: i.dosageInstruction.trim() || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses transaksi POS", "error");
        return;
      }
      if (holdMode) {
        void recordSecurityLog({
          module: "Kasir POS",
          action: `Menahan Transaksi POS #${data.transaction.invoiceNumber}`,
          severity: "info",
          metadata: {
            invoiceNumber: data.transaction.invoiceNumber,
            branch: activeBranch.shortName,
            itemCount: posCart.length,
            total: grandTotal,
          },
        });
        resetCartState();
        await loadPosOrders();
        showToast(
          `Transaksi ${data.transaction.invoiceNumber} ditahan tanpa memotong stok.`,
          "info"
        );
      } else {
        void recordSecurityLog({
          module: "Kasir POS",
          action: `Menyelesaikan Transaksi POS #${data.transaction.invoiceNumber}`,
          severity: "info",
          metadata: {
            invoiceNumber: data.transaction.invoiceNumber,
            branch: activeBranch.shortName,
            paymentMethod,
            deliveryMethod: posDeliveryMethod,
            itemCount: posCart.length,
            total: data.transaction.totalSales ?? grandTotal,
          },
        });
        setReceiptTx(data.transaction);
        resetCartState();
        await Promise.all([refreshProducts(), loadPosOrders(), loadShift()]);
        onDataChanged?.();
        showToast(
          data.earnedPoints > 0
            ? `Transaksi ${data.transaction.invoiceNumber} lunas! +${data.earnedPoints} poin member.`
            : `Transaksi ${data.transaction.invoiceNumber} lunas & jurnal perpetual tercatat.`,
          "success"
        );
      }
    } catch {
      showToast("Gagal terhubung ke server transaksi POS", "error");
    } finally {
      setHoldingPos(false);
      setSubmittingPos(false);
    }
  };
  const handleResumeHeldOrder = (order: TransactionDTO) => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const restoredItems: PosCartItem[] = [];
    const missingNames: string[] = [];
    for (const item of order.items) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        missingNames.push(item.productName);
        continue;
      }
      restoredItems.push({
        product: prod,
        qty: Math.min(item.qty, Math.max(1, prod.stockQty)),
        dosageInstruction: item.dosageInstruction ?? "",
      });
    }
    if (missingNames.length > 0) {
      showToast(
        `Beberapa produk (${missingNames.join(", ")}) tidak ditemukan di katalog aktif.`,
        "info"
      );
    }
    setPosCart(restoredItems);
    setResumedTxId(order.id);
    setCustomerName(order.customerName || "Pelanggan Walk-In");
    setDiscountMode("nominal");
    setDiscountInput(order.discount > 0 ? String(order.discount) : "");
    setSelectedMember(order.member ?? null);
    const heldAddress = (order.shippingAddress || order.deliveryAddress || "").trim();
    if (order.deliveryMethod === "GOSEND") {
      setPosDeliveryMethod("GOSEND");
      setResumedShippingAddress(heldAddress);
    }
    setActiveSubTab("cashier");
    showToast(`Keranjang ${order.invoiceNumber} dimuat kembali.`, "info");
  };
  const handleDeleteHeldOrder = async (orderId: string) => {
    setDeletingHeldId(orderId);
    try {
      const res = await fetch(`/api/transactions/${orderId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menghapus transaksi ditahan", "error");
        return;
      }
      if (resumedTxId === orderId) setResumedTxId(null);
      await loadPosOrders();
      showToast("Transaksi ditahan dihapus.", "info");
    } finally {
      setDeletingHeldId(null);
    }
  };
  const advanceOrderStatus = async (order: TransactionDTO) => {
    const nextMap: Record<string, string> = {
      scheduled_next_day: "preparing",
      pending_queue: "preparing",
      preparing: "ready",
      ready: "completed",
    };
    const nextStatus = nextMap[order.status] || "completed";
    setUpdatingOrderId(order.id);
    try {
      const res = await fetch(`/api/transactions/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadWebQueue();
        if (nextStatus === "completed") {
          await refreshProducts();
          onDataChanged?.();
        }
        showToast(
          `Status ${order.invoiceNumber} diperbarui ke ${getStatusMeta(nextStatus).label}`,
          "success"
        );
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memperbarui status pesanan", "error");
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };
  const handleCancelWebOrder = async () => {
    if (!cancelConfirmOrder) return;
    const target = cancelConfirmOrder;
    setUpdatingOrderId(target.id);
    try {
      const res = await fetch(`/api/transactions/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal membatalkan pesanan", "error");
        return;
      }
      setCancelConfirmOrder(null);
      await Promise.all([loadWebQueue(), refreshProducts()]);
      onDataChanged?.();
      showToast(
        `Pesanan ${target.invoiceNumber} dibatalkan. Stok cabang dan jurnal pembalik diperbarui.`,
        "info"
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };
  return (
    <div className="space-y-5">
      {}
      <div className="rounded-2xl p-4 sm:p-5 border border-slate-200 bg-white text-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="clay-icon-well w-11 h-11 rounded-2xl text-[#0B57D0] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900">
                Shift Kasir{activeBranch?.shortName ? ` · ${activeBranch.shortName}` : ""}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeShift
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-600 text-white"
                }`}
              >
                {activeShift ? "Shift Aktif" : "Belum Dibuka"}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  activeShift
                    ? "font-medium text-slate-800"
                    : "font-normal text-slate-500"
                }`}
              >
                <Clock strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
                <span>{shiftDurationLabel}</span>
              </span>
              {loadingShift ? (
                <span className="text-slate-400">· Memeriksa shift...</span>
              ) : activeShift ? (
                <>
                  <span className="text-slate-300">|</span>
                  <span>
                    Kasir: <strong className="text-slate-800">{activeShift.cashierName}</strong> (mulai{" "}
                    {formatTimeWIB(activeShift.openedAt)})
                  </span>
                  {shiftBreakdown && (
                    <>
                      <span className="text-slate-300">|</span>
                      <span>
                        Kas Laci:{" "}
                        <strong className="text-slate-900">
                          {formatIDR(shiftBreakdown.expectedCash)}
                        </strong>
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-slate-500">· Silakan buka shift untuk mulai transaksi tunai</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            disabled={Boolean(activeShift) || loadingShift}
            onClick={() => setShowOpenShiftModal(true)}
            className="bg-[#0B57D0] hover:bg-[#0842A0] text-white disabled:opacity-40 cursor-pointer"
          >
            Buka Shift
          </Button>
          <Button
            type="button"
            disabled={!activeShift || loadingShift}
            onClick={() => setShowCloseShiftModal(true)}
            className="bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 cursor-pointer"
          >
            Tutup Shift
          </Button>
        </div>
      </div>
      {}
      <LayoutGroup id="pos-subtabs">
        <div
          role="tablist"
          aria-label="Navigasi Kasir POS"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "cashier", label: "Kasir POS & Antrean", icon: Receipt },
              {
                id: "held",
                label: `Transaksi Ditahan (${heldOrders.length})`,
                icon: PauseCircle,
              },
              { id: "history", label: "Riwayat & Retur POS", icon: RotateCcw },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="pos-subtab-pill"
                    transition={IOS_SPRING_PILL}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-blue-50/90 border border-blue-100/80 shadow-none pointer-events-none"
                  />
                )}
                <Icon
                  strokeWidth={1.75}
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    isActive ? "text-blue-600" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{tab.label}</span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>
      {
}
      {activeSubTab === "cashier" && (
        <motion.div
          key="pos-tab-cashier"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="space-y-5"
        >
          {}
          <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowWebQueue((v) => !v)}
                className="flex items-center gap-2 text-left cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#0B57D0] animate-pulse" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Antrean Pesanan Website ({activeQueue.length} Aktif)
                </h3>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    showWebQueue ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  Cabang <strong className="text-slate-900">{activeBranch?.shortName}</strong>
                </span>
                <button
                  type="button"
                  onClick={loadWebQueue}
                  className="p-1.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-200/70 text-[#0B57D0] transition cursor-pointer"
                  title="Muat ulang antrean"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {showWebQueue && (
                <motion.div
                  key="web-queue-body"
                  initial={{ opacity: 0, height: 0, scale: 0.99 }}
                  animate={{ opacity: 1, height: "auto", scale: 1 }}
                  exit={{ opacity: 0, height: 0, scale: 0.99 }}
                  transition={{ duration: 0.12, ease: IOS_EASE }}
                  className="overflow-hidden"
                >
                  {activeQueue.length === 0 ? (
                    <div className="py-4 text-center bg-[#F8FAFC] rounded-xl text-xs text-slate-500">
                      Semua pesanan website cabang {activeBranch?.shortName} telah selesai diproses.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {activeQueue.map((order) => {
                    const st = getStatusMeta(order.status);
                    const previewItems = order.items.slice(0, 2);
                    const remainingItems = order.items.length - previewItems.length;
                    return (
                      <div
                        key={order.id}
                        className="pos-queue-card rounded-2xl bg-[#E4EEFF] border border-[#9EC5FE] p-3 flex flex-col justify-between gap-2 shadow-[0_6px_14px_-10px_rgba(11,87,208,0.25),inset_0_1px_2px_rgba(255,255,255,0.85)]"
                      >
                        {}
                        <button
                          type="button"
                          onClick={() => setSelectedWebOrderId(order.id)}
                          className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-[#0F2B66] truncate">
                              {order.customerName}
                            </p>
                            <p className="text-[10px] text-[#47689E] truncate tabular-nums mt-0.5">
                              {formatTimeWIB(order.createdAt)} &middot;{" "}
                              {getDeliveryLabel(order.deliveryMethod)} &middot;{" "}
                              {getWebPaymentLabel(order.paymentMethod)}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${st.badge}`}
                          >
                            {st.label}
                          </span>
                        </button>
                        {}
                        <button
                          type="button"
                          onClick={() => setSelectedWebOrderId(order.id)}
                          className="pos-queue-items w-full text-left rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#BFDBFE] px-3 py-2 space-y-1 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition cursor-pointer"
                        >
                          {previewItems.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="text-slate-900 font-normal truncate">
                                {it.productName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0B57D0] font-medium text-[10px] tabular-nums shrink-0">
                                &times;{it.qty}
                              </span>
                            </div>
                          ))}
                          {remainingItems > 0 && (
                            <p className="text-[10px] font-semibold text-[#0B57D0] pt-0.5">
                              +{remainingItems} obat lainnya &middot; lihat detail
                            </p>
                          )}
                        </button>
                        {}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-xs font-medium text-[#0F2B66] tabular-nums">
                            {formatIDR(order.totalSales)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedWebOrderId(order.id)}
                              className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-[#C7DCFF] text-[#0F2B66] text-[11px] font-normal transition cursor-pointer"
                            >
                              Detail
                            </button>
                            <button
                              type="button"
                              disabled={updatingOrderId === order.id}
                              onClick={() => advanceOrderStatus(order)}
                              className="px-3 py-1 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-normal text-[11px] inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            >
                              {updatingOrderId === order.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : order.status === "ready" ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : order.status === "preparing" ? (
                                <PackageCheck className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>{st.nextAction}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  Katalog Kasir POS ({activeBranch?.shortName})
                </h3>
                {resumedTxId && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center gap-1">
                    <PauseCircle className="w-3.5 h-3.5" />
                    Melanjutkan Transaksi Ditahan
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="Cari nama obat, SKU, merek, batch, atau zat aktif..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs focus:border-[#0B57D0] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[580px] overflow-y-auto pr-1">
                {filteredPosProducts.map((product) => {
                  const outOfStock = product.stockQty <= 0;
                  const isRx = product.drugClassification === "keras";
                  return (
                    <div
                      key={product.id}
                      onClick={() => setSelectedDetailProduct(product)}
                      className={`group p-3 rounded-[20px] text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                        outOfStock
                          ? "clay-inset opacity-85"
                          : "clay-btn-soft hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-12px_rgba(11,61,145,0.22),inset_0_2px_4px_rgba(255,255,255,0.95)]"
                      }`}
                    >
                      <div>
                        {}
                        <div className="relative h-24 rounded-2xl clay-inset p-2 flex items-center justify-center overflow-hidden">
                          {product.imageUrl && !failedImages[product.id] ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              loading="lazy"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [product.id]: true,
                                }))
                              }
                              className="object-contain max-h-full w-auto group-hover:scale-105 transition-transform duration-200"
                            />
                          ) : (
                            <Pill className="w-6 h-6 text-slate-300" aria-hidden="true" />
                          )}
                          {isRx && (
                            <span className="absolute top-1.5 left-1.5 rounded-full bg-rose-600 text-white text-[9px] font-bold px-2 py-0.5 leading-none">
                              Rx
                            </span>
                          )}
                          <span
                            className={`absolute top-1.5 right-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                              outOfStock
                                ? "bg-rose-600 text-white"
                                : product.isLowStock
                                ? "bg-amber-600 text-white"
                                : "bg-emerald-600 text-white"
                            }`}
                          >
                            {outOfStock ? "Habis" : `Stok ${product.stockQty}`}
                          </span>
                        </div>
                        {}
                        <p className="font-normal text-slate-800 group-hover:text-[#0B57D0] text-xs line-clamp-2 mt-2.5 leading-snug transition-colors">
                          {product.name}
                        </p>
                        <p className="font-medium text-slate-900 text-sm tabular-nums mt-1">
                          {formatIDR(product.sellPrice)}
                        </p>
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-slate-100">
                        {outOfStock ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAlternativeSource(product);
                            }}
                            className="w-full py-1.5 rounded-xl bg-[#EBF2FF] hover:bg-[#0B57D0] text-[#0B57D0] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Cari Pengganti</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addPosItem(product);
                            }}
                            className="w-full py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[11px] font-medium transition cursor-pointer"
                          >
                            + Tambah
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#0B57D0]" />
                  <span>Struk Kasir POS</span>
                </h3>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {posCart.reduce((s, i) => s + i.qty, 0)} item
                </span>
              </div>
              {}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0B57D0]" />
                    <span>Member &amp; Poin Loyalitas</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickMemberForm((v) => !v)}
                    className="text-[11px] font-bold text-[#0B57D0] hover:text-slate-900 flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>{showQuickMemberForm ? "Tutup" : "Daftar Cepat"}</span>
                  </button>
                </div>
                {showQuickMemberForm ? (
                  <form onSubmit={handleQuickRegisterMember} className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Nama Member"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="No. HP (08...)"
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingMember}
                      className="w-full py-1.5 rounded-lg bg-[#0B57D0] text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {creatingMember && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Simpan &amp; Pilih Member</span>
                    </button>
                  </form>
                ) : selectedMember ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#0B57D0]/30">
                      <div>
                        <p className="font-bold text-slate-900">{selectedMember.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {selectedMember.phone} • Saldo:{" "}
                          <strong className="text-[#0B57D0]">
                            {selectedMember.points} poin
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMember(null);
                          setRedeemPointsInput("");
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Lepas member"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {selectedMember.points > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-600">
                          Tukar Poin (1 poin = Rp 100):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={Math.min(selectedMember.points, maxRedeemableBySubtotal)}
                            value={redeemPointsInput}
                            onChange={(e) => setRedeemPointsInput(e.target.value)}
                            placeholder="0"
                            className="w-20 px-2 py-1 rounded-lg bg-white border border-slate-200 text-right font-bold text-slate-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRedeemPointsInput(
                                String(Math.min(selectedMember.points, maxRedeemableBySubtotal))
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0B57D0]"
                          >
                            Maks
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={memberQuery}
                      onChange={(e) => setMemberQuery(e.target.value)}
                      placeholder="Cari member via No. HP / nama (min. 2 huruf)..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
                    />
                    {(searchingMembers || memberResults.length > 0) && (
                      <div className="mt-1 bg-white rounded-xl border border-slate-200 shadow-md max-h-36 overflow-y-auto divide-y divide-slate-100">
                        {searchingMembers ? (
                          <p className="p-2 text-[11px] text-slate-400">Mencari member...</p>
                        ) : (
                          memberResults.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setSelectedMember(m);
                                setCustomerName(m.name);
                                setMemberQuery("");
                                setMemberResults([]);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-[#F8FAFC] flex items-center justify-between"
                            >
                              <div>
                                <p className="font-bold text-slate-900">{m.name}</p>
                                <p className="text-[10px] text-slate-500">{m.phone}</p>
                              </div>
                              <span className="text-[11px] font-bold text-[#0B57D0] tabular-nums">
                                {m.points} poin
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {}
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {posCart.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-[#F8FAFC]/70 rounded-xl">
                    Klik obat di katalog kiri untuk menambahkan ke struk POS.
                  </p>
                ) : (
                  posCart.map((item) => {
                    const isPreset = (DOSAGE_PRESETS as readonly string[]).includes(
                      item.dosageInstruction
                    );
                    const isCustom =
                      customDosageOpen[item.product.id] ||
                      (item.dosageInstruction !== "" && !isPreset);
                    return (
                      <div
                        key={item.product.id}
                        className="p-2.5 bg-[#F8FAFC] rounded-xl border border-slate-200/70 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-900 truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatIDR(item.product.sellPrice)} x {item.qty} ={" "}
                              <strong className="text-slate-900">
                                {formatIDR(item.product.sellPrice * item.qty)}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, -1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-slate-900"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-bold text-slate-900 tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-slate-900"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        {}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={
                              isCustom
                                ? "__custom__"
                                : item.dosageInstruction || ""
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "__custom__") {
                                setCustomDosageOpen((p) => ({ ...p, [item.product.id]: true }));
                                updateItemDosage(item.product.id, "");
                              } else {
                                setCustomDosageOpen((p) => ({ ...p, [item.product.id]: false }));
                                updateItemDosage(item.product.id, val);
                              }
                            }}
                            className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 outline-none focus:border-[#0B57D0]"
                          >
                            <option value="">Aturan pakai (opsional)</option>
                            {DOSAGE_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value="__custom__">Custom aturan pakai...</option>
                          </select>
                          {isCustom && (
                            <input
                              type="text"
                              value={item.dosageInstruction}
                              onChange={(e) =>
                                updateItemDosage(item.product.id, e.target.value)
                              }
                              placeholder="Tulis aturan pakai etiket..."
                              className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-[#0B57D0] text-[11px] outline-none"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 font-semibold">Diskon</span>
                    <div className="inline-flex rounded-full border border-slate-200/80 overflow-hidden bg-white p-0.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountMode("nominal");
                          setDiscountInput("");
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] transition cursor-pointer ${
                          discountMode === "nominal"
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        Rp
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountMode("percent");
                          setDiscountInput("");
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] flex items-center transition cursor-pointer ${
                          discountMode === "percent"
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <Percent className="w-2.5 h-2.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={discountMode === "percent" ? 100 : undefined}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-right font-bold text-slate-900 tabular-nums outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div className="space-y-1 pt-2 border-t border-slate-100 tabular-nums">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>{formatIDR(subtotal)}</span>
                  </div>
                  {totalDiscount > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>
                        Diskon
                        {pointDiscount > 0 && ` (incl. ${requestedRedeemPoints} poin)`}
                      </span>
                      <span>-{formatIDR(totalDiscount)}</span>
                    </div>
                  )}
                  {}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Opsi Pengambilan / Pengiriman
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPosDeliveryMethod("PICKUP")}
                        className={`py-2 px-2.5 rounded-xl text-[11px] border transition flex items-center justify-between cursor-pointer ${
                          posDeliveryMethod === "PICKUP"
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <span>Pick Up</span>
                        <span className="tabular-nums opacity-85">Rp 0</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPosDeliveryMethod("GOSEND")}
                        className={`py-2 px-2.5 rounded-xl text-[11px] border transition flex items-center justify-between cursor-pointer ${
                          posDeliveryMethod === "GOSEND"
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <span>GoSend</span>
                        <span className="tabular-nums opacity-85">
                          {isGoSendFree ? "Gratis" : `+${formatIDR(10000)}`}
                        </span>
                      </button>
                    </div>
                    {posDeliveryMethod === "GOSEND" &&
                      (resolvedShippingAddress ? (
                        <div className="rounded-2xl bg-[#EEF4FF] border border-[#C7DCFF] px-3.5 py-3 flex items-start gap-3">
                          <span className="w-7 h-7 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#0F2B66]">
                                Alamat Pengiriman
                              </span>
                              <span
                                className={
                                  isGoSendFree
                                    ? "px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0"
                                    : "px-2 py-0.5 rounded-full bg-white text-[#0B57D0] border border-[#BFDBFE] text-[10px] font-semibold shrink-0"
                                }
                              >
                                {isGoSendFree ? "Gratis Ongkir" : "Gratis ≥ 300rb"}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-[#1E3A5F] leading-snug line-clamp-2 mt-1">
                              {resolvedShippingAddress}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-3 flex items-start gap-3">
                          <span className="w-7 h-7 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-amber-950">
                              Alamat pelanggan belum tersedia
                            </p>
                            <p className="text-[11px] text-amber-800 leading-snug mt-0.5">
                              GoSend otomatis aktif setelah pelanggan mengisi alamat.
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Ongkos Kirim ({posDeliveryMethod === "PICKUP" ? "Pick Up" : "GoSend"})
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        posDeliveryMethod === "GOSEND" && posShippingFee === 0
                          ? "text-emerald-700"
                          : "text-slate-900"
                      }`}
                    >
                      {posDeliveryMethod === "GOSEND" && posShippingFee === 0
                        ? "Gratis (Rp 0)"
                        : formatIDR(posShippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-100">
                    <span>Total Tagihan</span>
                    <span className="text-base text-[#0B57D0]">{formatIDR(grandTotal)}</span>
                  </div>
                  {selectedMember && estimatedEarnedPoints > 0 && (
                    <p className="text-[11px] text-emerald-700 font-semibold text-right">
                      Estimasi tambahan +{estimatedEarnedPoints} poin member
                    </p>
                  )}
                </div>
                {}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {(
                    [
                      { id: "CASH", label: "Tunai", icon: Banknote },
                      { id: "QRIS", label: "QRIS", icon: QrCode },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`py-2.5 px-3 rounded-xl text-xs border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          paymentMethod === m.id
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <Icon
                          strokeWidth={1.75}
                          className={`w-3.5 h-3.5 shrink-0 ${
                            paymentMethod === m.id ? "text-blue-600" : ""
                          }`}
                        />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                {paymentMethod === "CASH" && (
                  <div className="p-3 bg-[#F8FAFC] rounded-xl space-y-2 border border-slate-200/70">
                    {!activeShift && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] flex items-center justify-between gap-2">
                        <span className="font-medium">
                          Shift kasir wajib dibuka untuk bayar tunai.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowOpenShiftModal(true)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold shrink-0 cursor-pointer"
                        >
                          Buka Shift
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 font-semibold">Uang Diterima</span>
                      <input
                        type="number"
                        min={0}
                        value={cashReceivedInput}
                        onChange={(e) => setCashReceivedInput(e.target.value)}
                        placeholder={String(grandTotal)}
                        className="w-32 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-right font-bold text-slate-900 tabular-nums outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {[grandTotal, 50000, 100000, 200000].map((nom, idx) => (
                        <button
                          key={`${nom}-${idx}`}
                          type="button"
                          onClick={() => setCashReceivedInput(String(nom))}
                          className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0B57D0] tabular-nums"
                        >
                          {idx === 0 ? "Uang Pas" : formatIDR(nom)}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between font-bold text-xs tabular-nums">
                      <span className="text-slate-600">Kembalian</span>
                      <span className={changeAmount < 0 ? "text-rose-600" : "text-emerald-700"}>
                        {formatIDR(Math.max(0, changeAmount))}
                      </span>
                    </div>
                  </div>
                )}
                {}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={holdingPos || submittingPos || posCart.length === 0}
                    onClick={() => handleSubmitPos(true)}
                    className="py-3 rounded-xl border border-slate-300 hover:border-[#0B57D0] text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {holdingPos ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <PauseCircle className="w-4 h-4" />
                    )}
                    <span>Tahan (Hold)</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      submittingPos ||
                      holdingPos ||
                      posCart.length === 0 ||
                      (paymentMethod === "CASH" && !activeShift)
                    }
                    onClick={() => handleSubmitPos(false)}
                    className="col-span-2 py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    {submittingPos && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Bayar POS &amp; Cetak Struk</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
      {
}
      {activeSubTab === "held" && (
        <motion.div
          key="pos-tab-held"
          variants={ADMIN_PANEL_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={ADMIN_PANEL_TRANSITION}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
        >
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Daftar Transaksi Ditahan (Status PENDING)
              </h3>
              <p className="text-[11px] text-slate-500">
                Belum memotong stok cabang dan belum membuat jurnal akuntansi
              </p>
            </div>
            <button
              type="button"
              onClick={loadPosOrders}
              className="p-2 rounded-xl bg-[#F8FAFC] text-[#0B57D0]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPosOrders ? "animate-spin" : ""}`} />
            </button>
          </div>
          {heldOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Belum ada transaksi yang ditahan di cabang {activeBranch?.shortName}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {heldOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 font-mono">
                        {order.invoiceNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                        PENDING
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeWIB(order.createdAt)}
                      </span>
                    </div>
                    {!isWalkInCustomer(order.customerName) && (
                      <p className="font-semibold text-slate-800">{order.customerName}</p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {order.items.map((it) => `${it.productName} (${it.qty})`).join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-slate-900 text-sm tabular-nums">
                      {formatIDR(order.totalAmount ?? order.totalSales)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResumeHeldOrder(order)}
                      className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-bold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Lanjutkan (Resume)</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingHeldId === order.id}
                      onClick={() => handleDeleteHeldOrder(order.id)}
                      className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50"
                      title="Hapus transaksi ditahan"
                    >
                      {deletingHeldId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}
      {
}
      {activeSubTab === "history" && (
        <motion.div
          key="pos-tab-history"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
        >
          {}
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari invoice, obat, atau kasir..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 text-[11px]">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "CASH", label: "Tunai" },
                    { id: "QRIS", label: "QRIS" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistoryPaymentFilter(opt.id)}
                    className={`px-3 py-1 rounded-full transition cursor-pointer ${
                      historyPaymentFilter === opt.id
                        ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                        : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                {filteredCompletedPosOrders.length} transaksi
              </span>
              <button
                type="button"
                onClick={loadPosOrders}
                title="Refresh riwayat POS"
                className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[#0B57D0] transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingPosOrders ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
          {filteredCompletedPosOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {completedPosOrders.length === 0
                ? "Belum ada transaksi POS selesai di cabang ini."
                : "Tidak ada transaksi yang cocok dengan pencarian atau filter."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                    <th className="text-left py-3 px-4 whitespace-nowrap">
                      Invoice &amp; Waktu
                    </th>
                    <th className="text-left py-3 px-3 whitespace-nowrap">Kasir</th>
                    <th className="text-left py-3 px-3">Item Obat</th>
                    <th className="text-left py-3 px-3 whitespace-nowrap">
                      Metode &amp; Status
                    </th>
                    <th className="text-right py-3 px-3 whitespace-nowrap">Total</th>
                    <th className="text-right py-3 px-4 whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCompletedPosOrders.map((tx) => {
                    const isReturned = tx.status === "RETURNED";
                    const isPartialReturn = tx.status === "PARTIAL_RETURN";
                    const statusLabel = isReturned
                      ? "Diretur"
                      : isPartialReturn
                      ? "Retur Sebagian"
                      : "Lunas";
                    const statusClass = isReturned
                      ? "bg-rose-100 text-rose-800 border border-rose-200"
                      : isPartialReturn
                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                      : "bg-emerald-100 text-emerald-800 border border-emerald-200";
                    const previewItems = tx.items.slice(0, 2);
                    const extraCount = tx.items.length - previewItems.length;
                    const showCustomer = !isWalkInCustomer(tx.customerName);
                    const totalReturned =
                      tx.salesReturns?.reduce((s, r) => s + r.refundAmount, 0) ?? 0;
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[#F8FAFC] transition-colors align-top"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">
                            {tx.invoiceNumber}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums mt-0.5 block">
                            {formatDateTimeWIB(tx.createdAt)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 block">
                            {tx.cashierName || "-"}
                          </span>
                          {showCustomer && (
                            <span className="text-[11px] text-slate-500 mt-0.5 block">
                              {tx.customerName}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 min-w-[200px]">
                          <div className="space-y-1">
                            {previewItems.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-slate-800 font-medium truncate max-w-[220px]">
                                  {it.productName}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0B57D0] font-bold text-[10px] tabular-nums shrink-0">
                                  &times;{it.qty}
                                </span>
                              </div>
                            ))}
                            {extraCount > 0 && (
                              <span className="text-[11px] text-slate-500 block">
                                +{extraCount} obat lainnya
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                              {getWebPaymentLabel(tx.paymentMethod)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusClass}`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          {totalReturned > 0 && (
                            <span className="text-[11px] text-rose-600 font-semibold tabular-nums mt-1 block">
                              Retur -{formatIDR(totalReturned)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            {formatIDR(tx.totalAmount ?? tx.totalSales)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setJournalTarget({
                                  id: tx.id,
                                  invoiceNumber: tx.invoiceNumber,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5 text-[#0B57D0]" />
                              <span>Jurnal</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setLabelsTx(tx)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Tag className="w-3.5 h-3.5 text-[#0B57D0]" />
                              <span>Etiket</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setReceiptTx(tx)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Struk</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      )}
      {
}
      <AnimatePresence>
        {selectedWebOrder && (
          <motion.div
            key="web-order-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setSelectedWebOrderId(null)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            {(() => {
              const order = selectedWebOrder;
              const st = getStatusMeta(order.status);
              const address = (order.shippingAddress || order.deliveryAddress || "").trim();
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: 4 }}
                  transition={{ duration: 0.14, ease: IOS_EASE }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl bg-white border border-white shadow-[0_24px_54px_-18px_rgba(11,61,145,0.35)] overflow-hidden text-xs"
                >
                  <div className="px-5 py-4 bg-gradient-to-br from-[#EEF5FF] to-[#E2EEFF] border-b border-[#C7DCFF] flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-[#0F2B66] tabular-nums">
                          {order.invoiceNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${st.badge}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {order.customerName}
                        {order.customerPhone ? (
                          <span className="font-medium text-xs text-slate-600">
                            {" "}
                            · {order.customerPhone}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-[#3B5998] tabular-nums">
                        {formatTimeWIB(order.createdAt)} ·{" "}
                        {getDeliveryLabel(order.deliveryMethod)} (
                        {order.shippingFee === 0
                          ? "Gratis Ongkir"
                          : `Ongkir ${formatIDR(order.shippingFee)}`}
                        ) · {getWebPaymentLabel(order.paymentMethod)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedWebOrderId(null)}
                      aria-label="Tutup detail pesanan"
                      className="w-8 h-8 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 cursor-pointer transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
                    {address && (
                      <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FF] px-3.5 py-2.5 flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#0B57D0] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B57D0] block">
                            Alamat Pengiriman
                          </span>
                          <p className="text-xs text-slate-800 leading-snug mt-0.5">
                            {address}
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Daftar Obat ({order.items.length} item)
                      </span>
                      <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                        {order.items.map((it) => (
                          <div
                            key={it.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {it.productName}
                              </p>
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                {it.qty} {it.unit} × {formatIDR(it.unitSellPrice)}
                              </p>
                            </div>
                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                              {formatIDR(it.lineTotalSales)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-xs font-semibold text-slate-600">
                        Total Tagihan
                      </span>
                      <span className="text-base font-extrabold text-[#0B57D0] tabular-nums">
                        {formatIDR(order.totalSales)}
                      </span>
                    </div>
                  </div>
                  <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={() => {
                        setSelectedWebOrderId(null);
                        setCancelConfirmOrder(order);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Batalkan</span>
                    </button>
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={async () => {
                        await advanceOrderStatus(order);
                        setSelectedWebOrderId(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {updatingOrderId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : order.status === "ready" ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : order.status === "preparing" ? (
                        <PackageCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span>{st.nextAction}</span>
                    </button>
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
      {showOpenShiftModal && activeBranch && (
        <OpenShiftModal
          branchId={activeBranch.id}
          branchName={activeBranch.shortName}
          onClose={() => setShowOpenShiftModal(false)}
          onSuccess={loadShift}
          showToast={showToast}
        />
      )}
      {showCloseShiftModal && activeShift && shiftBreakdown && (
        <CloseShiftModal
          shift={activeShift}
          breakdown={shiftBreakdown}
          onClose={() => setShowCloseShiftModal(false)}
          onSuccess={() => {
            loadShift();
            onDataChanged?.();
          }}
          showToast={showToast}
        />
      )}
      {alternativeSource && activeBranch && (
        <AlternativesModal
          sourceProduct={alternativeSource}
          branchId={activeBranch.id}
          catalogProducts={products}
          onAddProduct={addPosItem}
          onClose={() => setAlternativeSource(null)}
        />
      )}
      {receiptTx && (
        <PosReceiptModal
          transaction={receiptTx}
          branchName={activeBranch?.name || ""}
          branchAddress={activeBranch?.address}
          siaNumber={activeBranch?.siaNumber}
          pharmacistName={activeBranch?.pharmacistName}
          hideForPrint={labelsTx !== null}
          onOpenJournal={(tx) =>
            setJournalTarget({ id: tx.id, invoiceNumber: tx.invoiceNumber })
          }
          onOpenLabels={(tx) => setLabelsTx(tx)}
          onClose={() => setReceiptTx(null)}
        />
      )}
      {journalTarget && (
        <JournalViewerModal
          transactionId={journalTarget.id}
          invoiceNumber={journalTarget.invoiceNumber}
          onClose={() => setJournalTarget(null)}
        />
      )}
      {labelsTx && (
        <DosageLabelsModal
          transaction={labelsTx}
          branchName={activeBranch?.name || ""}
          onClose={() => setLabelsTx(null)}
        />
      )}
      {}
      <AlertDialog
        open={Boolean(cancelConfirmOrder)}
        onOpenChange={(open) => !open && setCancelConfirmOrder(null)}
      >
        {cancelConfirmOrder && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <AlertDialogTitle>
                    Batalkan Pesanan {cancelConfirmOrder.invoiceNumber}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Pesanan atas nama <strong>{cancelConfirmOrder.customerName}</strong> senilai{" "}
                    <strong className="tabular-nums">
                      {formatIDR(cancelConfirmOrder.totalSales)}
                    </strong>{" "}
                    akan dibatalkan, stok cabang dikembalikan, dan jurnal pembalik otomatis
                    dicatat jika pembayaran sudah masuk.
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={updatingOrderId === cancelConfirmOrder.id}
                onClick={() => setCancelConfirmOrder(null)}
              >
                Kembali
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={updatingOrderId === cancelConfirmOrder.id}
                onClick={(e) => {
                  e.preventDefault();
                  handleCancelWebOrder();
                }}
              >
                {updatingOrderId === cancelConfirmOrder.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Ya, Batalkan Pesanan</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
      {}
      {selectedDetailProduct && (() => {
        const meta = getProductDetailMeta(selectedDetailProduct);
        const outOfStock = selectedDetailProduct.stockQty <= 0;
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
            onClick={() => setSelectedDetailProduct(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    Detail Produk
                  </h4>
                  {meta.isRx && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                      Rx
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetailProduct(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 text-xs">
                <div className="sm:col-span-5">
                  <div className="aspect-square rounded-2xl bg-[#F4F8FF] border border-slate-200/70 p-5 flex items-center justify-center">
                    {selectedDetailProduct.imageUrl &&
                    !failedImages[selectedDetailProduct.id] ? (
                      <img
                        src={selectedDetailProduct.imageUrl}
                        alt={selectedDetailProduct.name}
                        className="object-contain max-h-full w-auto"
                      />
                    ) : (
                      <Pill className="w-12 h-12 text-slate-300" />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-7 space-y-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {selectedDetailProduct.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {meta.kemasan} · {meta.kategori}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                      {formatIDR(selectedDetailProduct.sellPrice)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        outOfStock
                          ? "bg-rose-600 text-white"
                          : selectedDetailProduct.isLowStock
                          ? "bg-amber-600 text-white"
                          : "bg-emerald-600 text-white"
                      }`}
                    >
                      {outOfStock ? "Stok Habis" : `Stok ${selectedDetailProduct.stockQty}`}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">Kemasan</span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.kemasan}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">
                        {meta.isMedicalDevice ? "Cara Penggunaan" : "Aturan Pakai"}
                      </span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.isMedicalDevice
                          ? meta.caraPenggunaan
                          : meta.aturanPakai}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">Golongan</span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.golonganLabel}
                      </span>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="font-bold text-slate-900 mb-1">Deskripsi</p>
                    <p className="text-slate-600 leading-relaxed">{meta.deskripsi}</p>
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDetailProduct(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
                {outOfStock ? (
                  <button
                    type="button"
                    onClick={() => {
                      const prod = selectedDetailProduct;
                      setSelectedDetailProduct(null);
                      setAlternativeSource(prod);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Cari Pengganti</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      addPosItem(selectedDetailProduct);
                      setSelectedDetailProduct(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Tambah ke Struk POS
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
function getWebPaymentLabel(method: string) {
  const norm = method.toUpperCase();
  if (norm === "QRIS" || norm === "QRIS_POS") return "QRIS";
  if (norm === "CASH" || norm === "CASH_COUNTER" || norm === "CASH_POS") {
    return "Tunai";
  }
  if (norm === "VA_BANK") return "VA Bank";
  if (norm === "E_WALLET") return "E-Wallet";
  return norm;
}
function getDeliveryLabel(method: string) {
  if (method === "PICKUP") return "Pick Up";
  if (method === "GOSEND") return "GoSend";
  if (method === "instant_courier") return "Kurir Instan (< 1 Jam)";
  if (method === "pickup_store") return "Click & Collect";
  if (method === "scheduled") return "Scheduled Order (08:00)";
  return "Walk-In POS";
}
function getStatusMeta(status: string) {
  switch (status) {
    case "scheduled_next_day":
      return {
        label: "Scheduled Besok 08:00",
        badge: "bg-slate-200 text-slate-800 border border-slate-300",
        nextAction: "Siapkan Obat",
      };
    case "pending_queue":
      return {
        label: "Pesanan Masuk",
        badge: "bg-amber-100 text-amber-800 border border-amber-300/80",
        nextAction: "Proses Obat",
      };
    case "preparing":
      return {
        label: "Disiapkan Apoteker",
        badge: "bg-slate-100 text-slate-700 border border-slate-200",
        nextAction: "Siap Ambil/Kirim",
      };
    case "ready":
      return {
        label: "Siap Diserahkan",
        badge: "bg-emerald-100 text-emerald-800 border border-emerald-200",
        nextAction: "Tandai Selesai",
      };
    default:
      return {
        label: "Selesai",
        badge: "bg-emerald-100 text-emerald-800 border border-emerald-200",
        nextAction: "Selesai",
      };
  }
}
```

## File: src/lib/accounting.ts
```typescript
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type {
  AccountCategory,
  JournalReferenceType,
  NormalBalance,
  StockMovementType,
} from "@/types/hopecare";
export interface CoaAccountSeed {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  isSystem: boolean;
  isContra: boolean;
}
export const STANDARD_COA: readonly CoaAccountSeed[] = [
  { code: "1-101", name: "Kas", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "1-102", name: "Bank", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "1-104", name: "Persediaan Obat & Alkes", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "2-101", name: "Utang Dagang PBF", category: "KEWAJIBAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "2-102", name: "Utang PPN 11%", category: "KEWAJIBAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "3-101", name: "Modal", category: "EKUITAS", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "3-102", name: "Prive", category: "EKUITAS", normalBalance: "DEBIT", isSystem: true, isContra: true },
  { code: "4-101", name: "Pendapatan Penjualan", category: "PENDAPATAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "4-102", name: "Diskon Penjualan", category: "PENDAPATAN", normalBalance: "DEBIT", isSystem: true, isContra: true },
  { code: "4-201", name: "Pendapatan Lain-lain", category: "PENDAPATAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "5-101", name: "Harga Pokok Penjualan / HPP", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "5-201", name: "Beban Operasional", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "5-209", name: "Selisih Kas", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
] as const;
export const COA: Record<string, CoaAccountSeed> = Object.fromEntries(
  STANDARD_COA.map((acc) => [acc.code, acc])
);
export type CoaCode = (typeof STANDARD_COA)[number]["code"];
export function getPaymentAccountCode(paymentMethod: string): CoaCode {
  const normalized = paymentMethod.trim().toLowerCase();
  switch (normalized) {
    case "cash":
    case "cash_pos":
    case "cash_counter":
    case "kas":
    case "tunai":
      return "1-101";
    case "credit":
    case "receivable":
    case "piutang":
      return "1-103";
    case "utang":
    case "kredit_pbf":
      return "2-101";
    default:
      return "1-102";
  }
}
export function calculateSaleTax(
  subtotal: number,
  discountAmount = 0,
  applyTax = true
): number {
  if (!applyTax) return 0;
  const dpp = Math.max(0, subtotal - discountAmount);
  return Math.round(dpp * 0.11);
}
function getJakartaYearMonth(date: Date): { year: number; month: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getUTCFullYear());
  const month = Number(
    parts.find((p) => p.type === "month")?.value ?? date.getUTCMonth() + 1
  );
  return { year, month };
}
function generateEntryNumber(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}
async function resolveAccountsByCode(
  tx: Prisma.TransactionClient,
  codes: string[]
): Promise<Map<string, { id: string; code: string; name: string }>> {
  const uniqueCodes = Array.from(new Set(codes));
  const existing = await tx.account.findMany({
    where: { code: { in: uniqueCodes } },
    select: { id: true, code: true, name: true },
  });
  const accountMap = new Map(existing.map((a) => [a.code, a]));
  for (const code of uniqueCodes) {
    if (accountMap.has(code)) continue;
    const def = COA[code];
    if (!def) {
      throw new Error(`ACCOUNT_NOT_FOUND:Kode akun COA tidak dikenal: ${code}`);
    }
    const created = await tx.account.upsert({
      where: { code: def.code },
      update: {},
      create: {
        code: def.code,
        name: def.name,
        category: def.category,
        normalBalance: def.normalBalance,
      },
      select: { id: true, code: true, name: true },
    });
    accountMap.set(created.code, created);
  }
  return accountMap;
}
export async function assertPeriodOpen(
  tx: Prisma.TransactionClient,
  date: Date,
  branchId: string,
  isCorrection = false
) {
  if (isCorrection) return;
  const { year, month } = getJakartaYearMonth(date);
  const period = await tx.accountingPeriod.findUnique({
    where: {
      year_month_branchId: {
        year,
        month,
        branchId,
      },
    },
    select: { status: true },
  });
  if (period?.status === "CLOSED") {
    const mm = String(month).padStart(2, "0");
    throw new Error(
      `PERIOD_CLOSED:Periode akuntansi ${mm}/${year} pada cabang ini sudah ditutup (CLOSED). Gunakan jurnal koreksi.`
    );
  }
}
export interface JournalLineInput {
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string | null;
}
export interface CreateBalancedJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  referenceType: JournalReferenceType;
  referenceId?: string | null;
  description: string;
  journalType?: "PJ" | "PB" | "OP" | "JU" | "JK";
  status?: "DRAFT" | "POSTED" | "REVERSED";
  isManual?: boolean;
  partnerId?: string | null;
  partnerName?: string | null;
  correctedJournalId?: string | null;
  isCorrection?: boolean;
  createdBy?: string | null;
  lines: JournalLineInput[];
}
export function inferJournalType(
  referenceType: JournalReferenceType
): "PJ" | "PB" | "OP" | "JU" | "JK" {
  if (referenceType === "SALE" || referenceType === "RETURN") return "PJ";
  if (referenceType === "RESTOCK" || referenceType === "VENDOR_REFUND") return "PB";
  if (referenceType === "OPENING") return "JU";
  return "OP";
}
export async function createBalancedJournal(
  tx: Prisma.TransactionClient,
  payload: CreateBalancedJournalPayload
) {
  const entryDate = payload.date ?? new Date();
  const isCorrection = Boolean(payload.isCorrection);
  await assertPeriodOpen(tx, entryDate, payload.branchId, isCorrection);
  if (!payload.lines || payload.lines.length < 2) {
    throw new Error(
      "JOURNAL_INVALID:Minimal diperlukan 2 baris akun (debit & kredit) untuk membuat jurnal."
    );
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of payload.lines) {
    if (!Number.isFinite(line.debit) || !Number.isFinite(line.credit)) {
      throw new Error("JOURNAL_INVALID:Nilai debit/kredit harus berupa angka valid.");
    }
    if (line.debit < 0 || line.credit < 0) {
      throw new Error("JOURNAL_NEGATIVE:Nilai debit dan kredit tidak boleh negatif.");
    }
    if (line.debit > 0 && line.credit > 0) {
      throw new Error(
        `JOURNAL_INVALID:Satu baris akun (${line.accountCode}) tidak boleh memiliki debit dan kredit sekaligus.`
      );
    }
    if (line.debit === 0 && line.credit === 0) {
      throw new Error(
        `JOURNAL_INVALID:Baris akun (${line.accountCode}) tidak boleh bernilai 0 pada debit maupun kredit.`
      );
    }
    totalDebit += Math.round(line.debit);
    totalCredit += Math.round(line.credit);
  }
  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new Error(
      `JOURNAL_UNBALANCED:Jurnal tidak seimbang (Total Debit: ${totalDebit}, Total Kredit: ${totalCredit}).`
    );
  }
  const accountMap = await resolveAccountsByCode(
    tx,
    payload.lines.map((l) => l.accountCode)
  );
  const entryNumber =
    payload.entryNumber?.trim() || generateEntryNumber(payload.referenceType);
  const journalType = payload.journalType ?? inferJournalType(payload.referenceType);
  const status = payload.status ?? "POSTED";
  return tx.journalEntry.create({
    data: {
      entryNumber,
      date: entryDate,
      branchId: payload.branchId,
      referenceType: payload.referenceType,
      referenceId: payload.referenceId ?? null,
      description: payload.description,
      journalType,
      status,
      isManual: Boolean(payload.isManual),
      partnerId: payload.partnerId ?? null,
      partnerName: payload.partnerName ?? null,
      correctedJournalId: payload.correctedJournalId ?? null,
      postedAt: status === "POSTED" ? new Date() : null,
      postedBy: status === "POSTED" ? payload.createdBy ?? "Sistem" : null,
      isCorrection,
      createdBy: payload.createdBy ?? null,
      lines: {
        create: payload.lines.map((line) => ({
          accountId: accountMap.get(line.accountCode)!.id,
          debit: Math.round(line.debit),
          credit: Math.round(line.credit),
          memo: line.memo ?? null,
        })),
      },
    },
    include: {
      lines: {
        include: { account: true },
      },
    },
  });
}
export interface RecordSaleJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  transactionId: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount?: number;
  taxAmount?: number;
  shippingRevenue?: number;
  applyTax?: boolean;
  totalAmount?: number;
  totalCogs: number;
  description?: string;
  createdBy?: string | null;
  isCorrection?: boolean;
}
export async function recordSaleJournal(
  tx: Prisma.TransactionClient,
  payload: RecordSaleJournalPayload
) {
  const discountAmount = Math.max(0, Math.round(payload.discountAmount ?? 0));
  const subtotal = Math.max(0, Math.round(payload.subtotal));
  const taxAmount =
    payload.taxAmount !== undefined
      ? Math.max(0, Math.round(payload.taxAmount))
      : calculateSaleTax(subtotal, discountAmount, Boolean(payload.applyTax));
  const computedTotal = Math.max(0, subtotal - discountAmount + taxAmount);
  const totalAmount =
    payload.totalAmount !== undefined
      ? Math.round(payload.totalAmount)
      : computedTotal;
  const settlementCode = getPaymentAccountCode(payload.paymentMethod);
  const lines: JournalLineInput[] = [];
  if (totalAmount > 0) {
    lines.push({
      accountCode: settlementCode,
      debit: totalAmount,
      credit: 0,
      memo: `Penerimaan ${payload.paymentMethod}`,
    });
  }
  if (discountAmount > 0) {
    lines.push({
      accountCode: "4-102",
      debit: discountAmount,
      credit: 0,
      memo: "Diskon penjualan",
    });
  }
  const revenueCredit = totalAmount + discountAmount - taxAmount;
  const shippingRevenue = Math.min(
    Math.max(0, Math.round(payload.shippingRevenue ?? 0)),
    Math.max(0, revenueCredit)
  );
  const productRevenueCredit = Math.max(0, revenueCredit - shippingRevenue);
  if (productRevenueCredit > 0) {
    lines.push({
      accountCode: "4-101",
      debit: 0,
      credit: productRevenueCredit,
      memo: "Pendapatan penjualan",
    });
  }
  if (shippingRevenue > 0) {
    lines.push({
      accountCode: "4-201",
      debit: 0,
      credit: shippingRevenue,
      memo: "Pendapatan pengiriman / ongkir",
    });
  }
  if (taxAmount > 0) {
    lines.push({
      accountCode: "2-102",
      debit: 0,
      credit: taxAmount,
      memo: "PPN keluaran 11%",
    });
  }
  const totalCogs = Math.max(0, Math.round(payload.totalCogs));
  if (totalCogs > 0) {
    lines.push(
      {
        accountCode: "5-101",
        debit: totalCogs,
        credit: 0,
        memo: "Harga pokok penjualan perpetual",
      },
      {
        accountCode: "1-104",
        debit: 0,
        credit: totalCogs,
        memo: "Pengurangan persediaan obat",
      }
    );
  }
  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "SALE",
    referenceId: payload.transactionId,
    description:
      payload.description ?? `Penjualan (${payload.paymentMethod.toUpperCase()})`,
    isCorrection: payload.isCorrection,
    createdBy: payload.createdBy,
    lines,
  });
}
export interface RecordSalesReturnJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  salesReturnId: string;
  transactionId: string;
  paymentMethod: string;
  returnNetAmount: number;
  taxReversed?: number;
  refundAmount: number;
  cogsReversed: number;
  reason?: string;
  createdBy?: string | null;
}
export async function recordSalesReturnJournal(
  tx: Prisma.TransactionClient,
  payload: RecordSalesReturnJournalPayload
) {
  const returnNetAmount = Math.max(0, Math.round(payload.returnNetAmount));
  const taxReversed = Math.max(0, Math.round(payload.taxReversed ?? 0));
  const refundAmount = Math.max(0, Math.round(payload.refundAmount));
  const cogsReversed = Math.max(0, Math.round(payload.cogsReversed));
  const settlementCode = getPaymentAccountCode(payload.paymentMethod);
  const lines: JournalLineInput[] = [];
  if (returnNetAmount > 0) {
    lines.push({
      accountCode: "4-103",
      debit: returnNetAmount,
      credit: 0,
      memo: payload.reason ? `Retur: ${payload.reason}` : "Retur penjualan",
    });
  }
  if (taxReversed > 0) {
    lines.push({
      accountCode: "2-102",
      debit: taxReversed,
      credit: 0,
      memo: "Pembalikan PPN keluaran retur",
    });
  }
  if (refundAmount > 0) {
    lines.push({
      accountCode: settlementCode,
      debit: 0,
      credit: refundAmount,
      memo: `Refund / pengurangan piutang (${payload.paymentMethod})`,
    });
  }
  if (cogsReversed > 0) {
    lines.push(
      {
        accountCode: "1-104",
        debit: cogsReversed,
        credit: 0,
        memo: "Pengembalian persediaan retur penjualan",
      },
      {
        accountCode: "5-101",
        debit: 0,
        credit: cogsReversed,
        memo: "Pembalikan HPP retur penjualan",
      }
    );
  }
  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "RETURN",
    referenceId: payload.salesReturnId,
    description: payload.reason
      ? `Retur Penjualan (${payload.transactionId}): ${payload.reason}`
      : `Retur Penjualan (${payload.transactionId})`,
    createdBy: payload.createdBy,
    lines,
  });
}
export interface RecordShiftVarianceJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  shiftId: string;
  cashierName: string;
  expectedCash: number;
  actualCash: number;
  createdBy?: string | null;
}
export async function recordShiftVarianceJournal(
  tx: Prisma.TransactionClient,
  payload: RecordShiftVarianceJournalPayload
) {
  const diff = Math.round(payload.actualCash) - Math.round(payload.expectedCash);
  if (diff === 0) return null;
  const absDiff = Math.abs(diff);
  const isShortage = diff < 0;
  const lines: JournalLineInput[] = isShortage
    ? [
        {
          accountCode: "5-209",
          debit: absDiff,
          credit: 0,
          memo: `Selisih kurang kas shift ${payload.cashierName}`,
        },
        {
          accountCode: "1-101",
          debit: 0,
          credit: absDiff,
          memo: "Penyesuaian kas laci kurang",
        },
      ]
    : [
        {
          accountCode: "1-101",
          debit: absDiff,
          credit: 0,
          memo: `Selisih lebih kas shift ${payload.cashierName}`,
        },
        {
          accountCode: "5-209",
          debit: 0,
          credit: absDiff,
          memo: "Penyesuaian kas laci lebih",
        },
      ];
  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "SHIFT_VARIANCE",
    referenceId: payload.shiftId,
    description: isShortage
      ? `Selisih Kurang Tutup Shift Kasir (${payload.cashierName})`
      : `Selisih Lebih Tutup Shift Kasir (${payload.cashierName})`,
    createdBy: payload.createdBy ?? payload.cashierName,
    lines,
  });
}
export interface RecordCreditPaymentJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  receivablePaymentId: string;
  clientName: string;
  paymentMethod: string;
  amount: number;
  createdBy?: string | null;
}
export async function recordCreditPaymentJournal(
  tx: Prisma.TransactionClient,
  payload: RecordCreditPaymentJournalPayload
) {
  const amount = Math.round(payload.amount);
  const settlementCode =
    getPaymentAccountCode(payload.paymentMethod) === "1-101" ? "1-101" : "1-102";
  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "CREDIT_PAYMENT",
    referenceId: payload.receivablePaymentId,
    description: `Pelunasan Piutang Usaha - ${payload.clientName}`,
    createdBy: payload.createdBy,
    lines: [
      {
        accountCode: settlementCode,
        debit: amount,
        credit: 0,
        memo: `Penerimaan pembayaran piutang (${payload.paymentMethod})`,
      },
      {
        accountCode: "1-103",
        debit: 0,
        credit: amount,
        memo: `Pengurangan piutang ${payload.clientName}`,
      },
    ],
  });
}
export interface RecordStockMovementPayload {
  branchId: string;
  productId: string;
  type: StockMovementType;
  qtyIn?: number;
  qtyOut?: number;
  unitCost: number;
  referenceId?: string | null;
  notes?: string | null;
  skipInventoryUpdate?: boolean;
}
export async function recordStockMovement(
  tx: Prisma.TransactionClient,
  payload: RecordStockMovementPayload
) {
  const qtyIn = Math.max(0, Math.round(payload.qtyIn ?? 0));
  const qtyOut = Math.max(0, Math.round(payload.qtyOut ?? 0));
  if (qtyIn === 0 && qtyOut === 0) {
    throw new Error("STOCK_ERROR:Mutasi kartu stok harus memiliki qtyIn atau qtyOut > 0.");
  }
  if (!payload.skipInventoryUpdate) {
    if (qtyOut > 0) {
      const dec = await tx.branchInventory.updateMany({
        where: {
          branchId: payload.branchId,
          productId: payload.productId,
          stockQty: { gte: qtyOut },
        },
        data: {
          stockQty: { decrement: qtyOut },
        },
      });
      if (dec.count === 0) {
        throw new Error("STOCK_ERROR:Stok cabang tidak mencukupi untuk pengurangan stok.");
      }
    }
    if (qtyIn > 0) {
      const inc = await tx.branchInventory.updateMany({
        where: {
          branchId: payload.branchId,
          productId: payload.productId,
        },
        data: {
          stockQty: { increment: qtyIn },
        },
      });
      if (inc.count === 0) {
        throw new Error("STOCK_ERROR:Baris inventori cabang tidak ditemukan.");
      }
    }
  }
  const currentInv = await tx.branchInventory.findUnique({
    where: {
      branchId_productId: {
        branchId: payload.branchId,
        productId: payload.productId,
      },
    },
    select: { stockQty: true },
  });
  if (!currentInv) {
    throw new Error("STOCK_ERROR:Inventori cabang tidak ditemukan untuk mencatat kartu stok.");
  }
  return tx.stockMovement.create({
    data: {
      branchId: payload.branchId,
      productId: payload.productId,
      type: payload.type,
      qtyIn,
      qtyOut,
      unitCost: Math.max(0, Math.round(payload.unitCost)),
      balanceAfter: currentInv.stockQty,
      referenceId: payload.referenceId ?? null,
      notes: payload.notes ?? null,
    },
  });
}
export async function postSalePerpetualJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    transactionId: string;
    paymentMethod: string;
    productRevenue: number;
    shippingAndPackagingRevenue: number;
    totalSales: number;
    totalHpp: number;
    discountAmount?: number;
    taxAmount?: number;
    descriptionPrefix: string;
  }
) {
  const cashOrBankCode = getPaymentAccountCode(params.paymentMethod);
  const cashOrBankName = COA[cashOrBankCode].name;
  const now = new Date();
  const subtotalFromParams =
    params.productRevenue +
    (params.discountAmount ?? 0) +
    params.shippingAndPackagingRevenue -
    (params.taxAmount ?? 0);
  await recordSaleJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    transactionId: params.transactionId,
    paymentMethod: params.paymentMethod,
    subtotal: Math.max(params.totalSales, subtotalFromParams),
    discountAmount: params.discountAmount ?? 0,
    taxAmount: params.taxAmount ?? 0,
    shippingRevenue: params.shippingAndPackagingRevenue,
    totalAmount: params.totalSales,
    totalCogs: params.totalHpp,
    description: `${params.descriptionPrefix} (${params.journalRef})`,
  });
  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: cashOrBankCode,
      accountName: cashOrBankName,
      debit: params.totalSales,
      credit: 0,
      description: `${params.descriptionPrefix} (${params.journalRef})`,
      entryType: "sales",
    },
  ];
  const discountAmt = Math.max(0, Math.round(params.discountAmount ?? 0));
  const taxAmt = Math.max(0, Math.round(params.taxAmount ?? 0));
  if (discountAmt > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-102",
      accountName: COA["4-102"].name,
      debit: discountAmt,
      credit: 0,
      description: `Diskon Penjualan (${params.journalRef})`,
      entryType: "sales",
    });
  }
  const totalRevenueCredit =
    params.productRevenue + discountAmt + params.shippingAndPackagingRevenue;
  if (totalRevenueCredit > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-101",
      accountName: COA["4-101"].name,
      debit: 0,
      credit: totalRevenueCredit,
      description: `Pendapatan Penjualan ${params.journalRef}`,
      entryType: "sales",
    });
  }
  if (taxAmt > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "2-102",
      accountName: COA["2-102"].name,
      debit: 0,
      credit: taxAmt,
      description: `Utang PPN Keluaran 11% (${params.journalRef})`,
      entryType: "sales",
    });
  }
  legacyEntries.push(
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "5-101",
      accountName: COA["5-101"].name,
      debit: params.totalHpp,
      credit: 0,
      description: `HPP Obat Terjual (${params.journalRef})`,
      entryType: "cogs",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "1-104",
      accountName: COA["1-104"].name,
      debit: 0,
      credit: params.totalHpp,
      description: `Pengurangan Persediaan Obat (${params.journalRef})`,
      entryType: "cogs",
    }
  );
  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
}
export async function postRestockPerpetualJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    paymentMethod: "kas" | "bank" | "utang";
    totalCost: number;
    productName: string;
    qty: number;
    supplierName: string;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentMethod);
  const now = new Date();
  const creditDesc =
    params.paymentMethod === "utang"
      ? `Utang Usaha Faktur PBF ${params.supplierName} (${params.journalRef})`
      : `Pembayaran Restock PBF ${params.supplierName} (${params.journalRef})`;
  await createBalancedJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    referenceType: "RESTOCK",
    referenceId: params.journalRef,
    description: `Restock ${params.qty} unit ${params.productName} dari ${params.supplierName}`,
    lines: [
      {
        accountCode: "1-104",
        debit: params.totalCost,
        credit: 0,
        memo: `Persediaan masuk (${params.qty} unit)`,
      },
      {
        accountCode: creditCode,
        debit: 0,
        credit: params.totalCost,
        memo: creditDesc,
      },
    ],
  });
  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "1-104",
      accountName: COA["1-104"].name,
      debit: params.totalCost,
      credit: 0,
      description: `Restock ${params.qty} unit ${params.productName} dari ${params.supplierName}`,
      entryType: "restock",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: creditCode,
      accountName: COA[creditCode].name,
      debit: 0,
      credit: params.totalCost,
      description: creditDesc,
      entryType: "restock",
    },
  ];
  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
}
export async function postOperationalExpenseJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    paymentSource: "kas" | "bank";
    amount: number;
    category: string;
    notes?: string;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentSource);
  const now = new Date();
  const detail = params.notes ? `${params.category} - ${params.notes}` : params.category;
  await createBalancedJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    referenceType: "EXPENSE",
    referenceId: params.journalRef,
    description: `Beban Operasional: ${detail}`,
    lines: [
      {
        accountCode: "5-201",
        debit: params.amount,
        credit: 0,
        memo: detail,
      },
      {
        accountCode: creditCode,
        debit: 0,
        credit: params.amount,
        memo: `Pembayaran ${params.paymentSource === "kas" ? "Kas" : "Bank"}`,
      },
    ],
  });
  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "5-201",
      accountName: COA["5-201"].name,
      debit: params.amount,
      credit: 0,
      description: `Beban Operasional: ${detail}`,
      entryType: "expense",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: creditCode,
      accountName: COA[creditCode].name,
      debit: 0,
      credit: params.amount,
      description: `Pembayaran ${params.paymentSource === "kas" ? "Kas" : "Bank"}: ${detail}`,
      entryType: "expense",
    },
  ];
  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
}
export async function postVendorRefundJournal(
  tx: Prisma.TransactionClient,
  params: {
    refundRef: string;
    branchId: string;
    paymentMethod: "kas" | "bank" | "utang";
    refundAmount: number;
    productName: string;
    qty: number;
    supplierName: string;
    reason: string;
    reviewedBy?: string;
  }
) {
  const debitCode = getPaymentAccountCode(params.paymentMethod);
  const now = new Date();
  const debitDesc =
    params.paymentMethod === "utang"
      ? `Pengurangan Utang Usaha PBF ${params.supplierName} (${params.refundRef})`
      : `Pengembalian Dana Vendor ${params.supplierName} (${params.refundRef})`;
  const entry = await createBalancedJournal(tx, {
    entryNumber: params.refundRef,
    date: now,
    branchId: params.branchId,
    referenceType: "VENDOR_REFUND",
    referenceId: params.refundRef,
    description: `Retur Pembelian Vendor ${params.qty} unit ${params.productName} ke ${params.supplierName}: ${params.reason}`,
    createdBy: params.reviewedBy,
    lines: [
      {
        accountCode: debitCode,
        debit: params.refundAmount,
        credit: 0,
        memo: debitDesc,
      },
      {
        accountCode: "1-104",
        debit: 0,
        credit: params.refundAmount,
        memo: `Persediaan keluar retur vendor (${params.qty} unit)`,
      },
    ],
  });
  await tx.accountingJournal.createMany({
    data: [
      {
        journalRef: params.refundRef,
        branchId: params.branchId,
        entryDate: now,
        accountCode: debitCode,
        accountName: COA[debitCode].name,
        debit: params.refundAmount,
        credit: 0,
        description: debitDesc,
        entryType: "vendor_refund",
      },
      {
        journalRef: params.refundRef,
        branchId: params.branchId,
        entryDate: now,
        accountCode: "1-104",
        accountName: COA["1-104"].name,
        debit: 0,
        credit: params.refundAmount,
        description: `Retur Pembelian Vendor ${params.qty} unit ${params.productName}`,
        entryType: "vendor_refund",
      },
    ],
  });
  return entry;
}
function mapReferenceTypeToLegacyEntryType(referenceType: string, accountCode: string): string {
  if (referenceType === "OPENING") return "opening";
  if (referenceType === "RESTOCK") return "restock";
  if (referenceType === "EXPENSE" || referenceType === "SHIFT_VARIANCE") return "expense";
  if (referenceType === "RETURN" || referenceType === "CORRECTION") return "reversal";
  if (referenceType === "SALE") {
    return accountCode === "5-101" || accountCode === "1-104" ? "cogs" : "sales";
  }
  return "sales";
}
export async function computeFinancialReports(branchId?: string | null) {
  const isAll = !branchId || branchId === "all";
  const branchWhere = isAll ? {} : { branchId };
  const [journalEntries, inventories] = await Promise.all([
    prisma.journalEntry.findMany({
      where: {
        ...branchWhere,
        status: { in: ["POSTED", "REVERSED"] },
      },
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        lines: {
          include: { account: true },
        },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
    prisma.branchInventory.findMany({
      where: branchWhere,
      include: {
        product: { select: { sku: true, name: true, unit: true, category: true } },
        branch: { select: { code: true, shortName: true } },
      },
    }),
  ]);
  let cashDebit = 0;
  let cashCredit = 0;
  let bankDebit = 0;
  let bankCredit = 0;
  let openingCashAndBank = 0;
  let cashInflows = 0;
  let cashOutflows = 0;
  let grossRevenue = 0;
  let salesDiscount = 0;
  let salesReturn = 0;
  let cogs = 0;
  let operatingExpenses = 0;
  let accountsPayable = 0;
  let accountsReceivable = 0;
  let taxPayable = 0;
  let inventoryLedgerBalance = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const flattenedJournals: Array<{
    id: string;
    journalRef: string;
    branchId: string;
    entryDate: Date;
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    description: string;
    entryType: string;
    branch: { code: string; shortName: string };
  }> = [];
  for (const entry of journalEntries) {
    for (const line of entry.lines) {
      const code = line.account.code;
      totalDebit += line.debit;
      totalCredit += line.credit;
      if (code === "1-101") {
        cashDebit += line.debit;
        cashCredit += line.credit;
        if (entry.referenceType === "OPENING") {
          openingCashAndBank += line.debit - line.credit;
        } else if (
          entry.referenceType === "SALE" ||
          entry.referenceType === "CREDIT_PAYMENT"
        ) {
          cashInflows += line.debit;
        } else {
          cashOutflows += line.credit;
        }
      } else if (code === "1-102") {
        bankDebit += line.debit;
        bankCredit += line.credit;
        if (entry.referenceType === "OPENING") {
          openingCashAndBank += line.debit - line.credit;
        } else if (
          entry.referenceType === "SALE" ||
          entry.referenceType === "CREDIT_PAYMENT"
        ) {
          cashInflows += line.debit;
        } else {
          cashOutflows += line.credit;
        }
      } else if (code === "1-103") {
        accountsReceivable += line.debit - line.credit;
      } else if (code === "1-104") {
        inventoryLedgerBalance += line.debit - line.credit;
      } else if (code === "2-101") {
        accountsPayable += line.credit - line.debit;
      } else if (code === "2-102") {
        taxPayable += line.credit - line.debit;
      } else if (code === "4-101") {
        grossRevenue += line.credit - line.debit;
      } else if (code === "4-201") {
        grossRevenue += line.credit - line.debit;
      } else if (code === "4-102") {
        salesDiscount += line.debit - line.credit;
      } else if (code === "4-103") {
        salesReturn += line.debit - line.credit;
      } else if (code === "5-101") {
        cogs += line.debit - line.credit;
      } else if (code === "5-201" || code === "5-209" || code === "6-101") {
        operatingExpenses += line.debit - line.credit;
      }
      flattenedJournals.push({
        id: line.id,
        journalRef: entry.entryNumber,
        branchId: entry.branchId,
        entryDate: entry.date,
        accountCode: code,
        accountName: line.account.name,
        debit: line.debit,
        credit: line.credit,
        description: line.memo ? `${entry.description} — ${line.memo}` : entry.description,
        entryType: mapReferenceTypeToLegacyEntryType(entry.referenceType, code),
        branch: {
          code: entry.branch.code,
          shortName: entry.branch.shortName,
        },
      });
    }
  }
  const cashBalance = cashDebit - cashCredit;
  const bankBalance = bankDebit - bankCredit;
  const totalCashAndBank = cashBalance + bankBalance;
  const netRevenue = grossRevenue - salesDiscount - salesReturn;
  const grossProfit = netRevenue - cogs;
  const netProfit = grossProfit - operatingExpenses;
  const inventoryValuation = inventories.reduce(
    (sum, item) => sum + item.stockQty * item.buyPriceHpp,
    0
  );
  const lowStockCount = inventories.filter((i) => i.stockQty < i.minStockAlert).length;
  return {
    scope: isAll ? "all" : branchId,
    cashflow: {
      openingBalance: openingCashAndBank,
      cashBalance,
      bankBalance,
      cashInflows,
      cashOutflows,
      endingBalance: totalCashAndBank,
    },
    profitAndLoss: {
      grossRevenue,
      salesDiscount,
      salesReturn,
      revenue: netRevenue,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
    },
    balanceSummary: {
      inventoryValuation,
      inventoryLedgerBalance,
      accountsPayable,
      accountsReceivable,
      taxPayable,
      totalSkuCount: inventories.length,
      lowStockCount,
    },
    trialBalance: {
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
    },
    journals: flattenedJournals,
  };
}
```

## File: src/components/admin/AdminDashboardView.tsx
```typescript
"use client";
import React, { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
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
import {
  ADMIN_HEADER_TRANSITION,
  IOS_SPRING_PILL,
} from "@/lib/admin-motion";
import type { AuthUserDTO } from "@/types/hopecare";
import { PosCashierPanel } from "./PosCashierPanel";
import { PharmacistChatDesk } from "./PharmacistChatDesk";
import { InventoryRestockPanel } from "./InventoryRestockPanel";
import { AccountingWorkspacePanel } from "./AccountingWorkspacePanel";
import { FinancialReportsSakEmkmPanel } from "./FinancialReportsSakEmkmPanel";
import { TransactionHistoryReportPanel } from "./TransactionHistoryReportPanel";
import { StaffManagementPanel } from "./StaffManagementPanel";
import { SecurityLogsView } from "./SecurityLogsView";
import { OwnerOverviewView } from "@/components/owner/OwnerOverviewView";
import { AdminPanelSkeleton } from "./AdminLoadingSkeleton";
import {
  AdminSettingsPanel,
  type AdminThemePreset,
  type AdminSurfaceStyle,
  type AdminTableDensity,
} from "./AdminSettingsPanel";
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
        allowedRoles: ["super_admin", "pharmacist", "cashier_admin"],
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
    }
  }, []);
  const handleAdminThemeChange = useCallback((nextTheme: AdminThemePreset) => {
    setAdminTheme(nextTheme);
    try {
      window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, nextTheme);
    } catch {
    }
  }, []);
  const handleSurfaceStyleChange = useCallback((nextSurface: AdminSurfaceStyle) => {
    setSurfaceStyle(nextSurface);
    try {
      window.localStorage.setItem(ADMIN_SURFACE_STORAGE_KEY, nextSurface);
    } catch {
    }
  }, []);
  const handleTableDensityChange = useCallback((nextDensity: AdminTableDensity) => {
    setTableDensity(nextDensity);
    try {
      window.localStorage.setItem(ADMIN_DENSITY_STORAGE_KEY, nextDensity);
    } catch {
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
  }, [effectiveUser?.role]);
  const refreshSidebarCounts = useCallback(async () => {
    if (!activeBranch || !effectiveUser) return;
    if (
      effectiveUser.role === "cashier_admin" ||
      effectiveUser.role === "super_admin"
    ) {
      try {
        const res = await fetch(
          `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=web_online`,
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
      }
    }
    if (
      effectiveUser.role === "pharmacist" ||
      effectiveUser.role === "super_admin"
    ) {
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const all: Array<{
            rxCode?: string | null;
            prescriptionImageUrl?: string | null;
            prescriptionStatus?: string | null;
          }> = data.consultations || [];
          const rxCount = all.filter(isPrescriptionConsultation).length;
          const consultCount = all.length - rxCount;
          setConsultationCount(consultCount);
          setPrescriptionCount(rxCount);
        }
      } catch {
      }
    }
  }, [activeBranch, effectiveUser]);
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
      {}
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
      {}
      <div className="relative z-10 flex-1 flex flex-col min-h-[100dvh] px-4 py-4 sm:px-6 lg:px-8 gap-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] max-w-full">
        {}
        <header className="clay-header rounded-[26px] px-3.5 sm:px-5 py-2.5 sticky top-3 z-40">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {}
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
              {}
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
              {}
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
              {}
              <motion.div
                key={activeTab}
                initial={{ opacity: 0.9, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={ADMIN_HEADER_TRANSITION}
                className="hidden sm:flex items-center gap-2.5 min-w-0"
              >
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
              </motion.div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {}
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
        {}
        <div className="flex-1 flex flex-col lg:flex-row gap-3.5 items-start min-w-0 w-full">
          {}
          <aside
            className={`hidden lg:flex clay-sidebar transition-[width,padding,border-radius] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-[84px] lg:h-[calc(100dvh-6.25rem)] ${
              sidebarCollapsed
                ? "rounded-[34px] lg:w-[68px] lg:px-2 lg:overflow-visible"
                : "rounded-[32px] lg:w-60 px-3.5 overflow-hidden"
            } py-4 text-slate-800 shrink-0 flex-col z-30`}
          >
            {}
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
            {}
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
          {}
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
      {}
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
              {}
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
              {}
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
              {}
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
      {}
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
```
