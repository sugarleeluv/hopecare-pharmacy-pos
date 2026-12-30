export type OwnerDateRange = "7d" | "30d" | "quarter" | "year";

export interface RawBranchRevenueRecord {
  branchId: string;
  branchCode: string;
  branchName: string;
  isOpen: boolean;
  revenue: number;
  previousRevenue: number;
  cogs: number;
  transactions: number;
  previousTransactions: number;
}

export interface OwnerBranchOption {
  id: string;
  code: string;
  name: string;
}

export interface OwnerOverviewApiResponse {
  source: "database" | "mock";
  range: OwnerDateRange;
  periodLabel: string;
  comparisonLabel: string;
  currentWindow?: { start: string; end: string };
  previousWindow?: { start: string; end: string };
  availableBranches: OwnerBranchOption[];
  branches: RawBranchRevenueRecord[];
}

export interface ComputedBranchMetric extends RawBranchRevenueRecord {
  contributionPct: number;
  aov: number;
  grossProfit: number;
  grossMarginPct: number;
  momGrowthPct: number | null;
  color: string;
}

export interface OwnerOverviewData {
  totalRevenue: number;
  previousTotalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  totalTransactions: number;
  previousTotalTransactions: number;
  consolidatedAov: number;
  previousConsolidatedAov: number;
  revenueMomPct: number | null;
  transactionsMomPct: number | null;
  aovMomPct: number | null;
  branches: ComputedBranchMetric[];
}

export const OWNER_RANGE_OPTIONS: Array<{
  value: OwnerDateRange;
  label: string;
  subtitleLabel: string;
  comparisonLabel: string;
  growthColumnLabel: string;
}> = [
  {
    value: "7d",
    label: "7 Hari Terakhir",
    subtitleLabel: "Data periode 7 hari terakhir",
    comparisonLabel: "vs periode lalu",
    growthColumnLabel: "Pertumbuhan (7H)",
  },
  {
    value: "30d",
    label: "30 Hari Terakhir",
    subtitleLabel: "Data periode 30 hari terakhir",
    comparisonLabel: "vs bulan lalu",
    growthColumnLabel: "Pertumbuhan (MoM)",
  },
  {
    value: "quarter",
    label: "Kuartal Ini",
    subtitleLabel: "Data periode kuartal berjalan",
    comparisonLabel: "vs kuartal lalu",
    growthColumnLabel: "Pertumbuhan (QoQ)",
  },
  {
    value: "year",
    label: "Tahun Ini",
    subtitleLabel: "Data periode tahun berjalan",
    comparisonLabel: "vs tahun lalu",
    growthColumnLabel: "Pertumbuhan (YoY)",
  },
];

const FALLBACK_BLUE_PALETTE = [
  "#1E3A8A",
  "#2563EB",
  "#5AB2E6",
  "#38BDF8",
  "#93C5FD",
];

export function getBranchChartColor(branchName: string, rankIndex: number): string {
  const lower = branchName.toLowerCase();
  if (lower.includes("semarang tengah")) return "#1E3A8A";
  if (lower.includes("banyumanik")) return "#2563EB";
  if (lower.includes("yogyakarta") || lower.includes("jogja")) return "#5AB2E6";
  return FALLBACK_BLUE_PALETTE[rankIndex % FALLBACK_BLUE_PALETTE.length];
}

export function formatCompactIDR(
  amount: number,
  options: { longMillions?: boolean } = {}
): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}Rp ${val} Miliar`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toLocaleString("id-ID", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `${sign}Rp ${val} ${options.longMillions ? "Juta" : "Jt"}`;
  }
  return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
}

export function formatExactIDR(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp ${Math.round(Math.abs(amount)).toLocaleString("id-ID")}`;
}

export function formatPercentID(value: number, signed = false): string {
  const prefix = signed && value > 0 ? "+" : "";
  return `${prefix}${value.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function formatIntegerID(value: number): string {
  return Math.round(value).toLocaleString("id-ID");
}

export function calcGrowthPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export function computeOwnerOverviewMetrics(
  rawBranches: RawBranchRevenueRecord[]
): OwnerOverviewData {
  const sortedRaw = [...rawBranches].sort((a, b) => b.revenue - a.revenue);

  const totalRevenue = sortedRaw.reduce((sum, b) => sum + b.revenue, 0);
  const previousTotalRevenue = sortedRaw.reduce(
    (sum, b) => sum + b.previousRevenue,
    0
  );
  const totalCogs = sortedRaw.reduce((sum, b) => sum + b.cogs, 0);
  const grossProfit = totalRevenue - totalCogs;
  const grossMarginPct =
    totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  const totalTransactions = sortedRaw.reduce(
    (sum, b) => sum + b.transactions,
    0
  );
  const previousTotalTransactions = sortedRaw.reduce(
    (sum, b) => sum + b.previousTransactions,
    0
  );
  const consolidatedAov =
    totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
  const previousConsolidatedAov =
    previousTotalTransactions > 0
      ? previousTotalRevenue / previousTotalTransactions
      : 0;

  const branches: ComputedBranchMetric[] = sortedRaw.map((b, idx) => {
    const branchGrossProfit = b.revenue - b.cogs;
    return {
      ...b,
      contributionPct: totalRevenue > 0 ? (b.revenue / totalRevenue) * 100 : 0,
      aov: b.transactions > 0 ? b.revenue / b.transactions : 0,
      grossProfit: branchGrossProfit,
      grossMarginPct:
        b.revenue > 0 ? (branchGrossProfit / b.revenue) * 100 : 0,
      momGrowthPct: calcGrowthPct(b.revenue, b.previousRevenue),
      color: getBranchChartColor(b.branchName, idx),
    };
  });

  return {
    totalRevenue,
    previousTotalRevenue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    totalTransactions,
    previousTotalTransactions,
    consolidatedAov,
    previousConsolidatedAov,
    revenueMomPct: calcGrowthPct(totalRevenue, previousTotalRevenue),
    transactionsMomPct: calcGrowthPct(
      totalTransactions,
      previousTotalTransactions
    ),
    aovMomPct: calcGrowthPct(consolidatedAov, previousConsolidatedAov),
    branches,
  };
}

const RANGE_MULTIPLIERS: Record<OwnerDateRange, number> = {
  "7d": 0.24,
  "30d": 1,
  quarter: 2.92,
  year: 11.4,
};

const BASE_MOCK_BRANCHES: RawBranchRevenueRecord[] = [
  {
    branchId: "mock-smg",
    branchCode: "SMG",
    branchName: "Semarang Tengah",
    isOpen: true,
    revenue: 512_400_000,
    previousRevenue: 444_020_800,
    cogs: 363_804_000,
    transactions: 6_240,
    previousTransactions: 5_750,
  },
  {
    branchId: "mock-bym",
    branchCode: "BYM",
    branchName: "Banyumanik",
    isOpen: true,
    revenue: 342_100_000,
    previousRevenue: 303_280_100,
    cogs: 242_891_000,
    transactions: 4_310,
    previousTransactions: 3_970,
  },
  {
    branchId: "mock-yk",
    branchCode: "YK",
    branchName: "Yogyakarta",
    isOpen: true,
    revenue: 215_300_000,
    previousRevenue: 188_694_100,
    cogs: 152_863_000,
    transactions: 2_680,
    previousTransactions: 2_480,
  },
];

export function getMockRawBranchesForRange(
  range: OwnerDateRange
): RawBranchRevenueRecord[] {
  const m = RANGE_MULTIPLIERS[range] ?? 1;
  return BASE_MOCK_BRANCHES.map((b) => ({
    ...b,
    revenue: Math.round(b.revenue * m),
    previousRevenue: Math.round(b.previousRevenue * m),
    cogs: Math.round(b.cogs * m),
    transactions: Math.round(b.transactions * m),
    previousTransactions: Math.round(b.previousTransactions * m),
  }));
}

export function getRangeMeta(range: OwnerDateRange) {
  return (
    OWNER_RANGE_OPTIONS.find((opt) => opt.value === range) ??
    OWNER_RANGE_OPTIONS[1]
  );
}

export async function fetchOwnerOverview(params: {
  branchId?: string;
  range: OwnerDateRange;
  signal?: AbortSignal;
}): Promise<OwnerOverviewApiResponse> {
  const sp = new URLSearchParams();
  sp.set("range", params.range);
  if (params.branchId) sp.set("branchId", params.branchId);

  const res = await fetch(`/api/owner/overview?${sp.toString()}`, {
    cache: "no-store",
    signal: params.signal,
  });

  if (!res.ok) {
    throw new Error("Gagal memuat data overview pendapatan cabang.");
  }

  return res.json();
}

export function downloadOwnerOverviewCsv(
  data: OwnerOverviewData,
  periodLabel: string
) {
  const header = [
    "Cabang",
    "Status",
    "Total Pendapatan (IDR)",
    "Kontribusi (%)",
    "Total Transaksi",
    "Rata-rata Belanja / AOV (IDR)",
    "Laba Kotor (IDR)",
    "Margin (%)",
    "Pertumbuhan MoM (%)",
  ];

  const rows = data.branches.map((b) => [
    `"${b.branchName}"`,
    b.isOpen ? "Buka" : "Tutup",
    Math.round(b.revenue),
    b.contributionPct.toFixed(1),
    b.transactions,
    Math.round(b.aov),
    Math.round(b.grossProfit),
    b.grossMarginPct.toFixed(1),
    b.momGrowthPct === null ? "N/A" : b.momGrowthPct.toFixed(1),
  ]);

  rows.push([
    '"Total Konsolidasi"',
    '"—"',
    Math.round(data.totalRevenue),
    "100.0",
    data.totalTransactions,
    Math.round(data.consolidatedAov),
    Math.round(data.grossProfit),
    data.grossMarginPct.toFixed(1),
    data.revenueMomPct === null ? "N/A" : data.revenueMomPct.toFixed(1),
  ]);

  const csvContent = [
    `"Laporan Overview Pendapatan Cabang HopeCare Apotek - ${periodLabel}"`,
    header.join(","),
    ...rows.map((r) => r.join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hopecare-owner-overview-${periodLabel
    .toLowerCase()
    .replace(/\s+/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
