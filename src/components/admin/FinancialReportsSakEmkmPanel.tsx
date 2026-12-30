"use client";

import React, { useState, useEffect, useCallback } from "react";
import { LayoutGroup, motion } from "framer-motion";
import * as XLSX from "xlsx";
import {
  TrendingUp,
  Landmark,
  Scale,
  FileText,
  RefreshCw,
  FileSpreadsheet,
  Printer,
  Loader2,
  Search,
  Wallet,
} from "lucide-react";
import { AdminClayKpiCard } from "./AdminClayKpiCard";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import {
  ADMIN_PANEL_TRANSITION,
  IOS_SPRING_PILL,
} from "@/lib/admin-motion";
import { exportCorporateReportPdf } from "@/lib/pdf-report";
import type {
  BalanceSheetResponse,
  IncomeStatementResponse,
  TrialBalanceResponse,
} from "./reports/reportTypes";
import {
  BalanceSheetView,
  IncomeStatementView,
  TrialBalanceView,
} from "./reports/AccountingStatementViews";

type SakEmkmTab =
  | "income-statement"
  | "balance-sheet"
  | "trial-balance"
  | "calk";
type PeriodMode = "month" | "range" | "date" | "year";

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

function getNowWibParts() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = nowWib.getUTCFullYear();
  const month = nowWib.getUTCMonth() + 1;
  const day = nowWib.getUTCDate();
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return { year, month, day, isoToday: `${year}-${mm}-${dd}` };
}

function computeDateRange(
  mode: PeriodMode,
  selectedYear: number,
  selectedMonth: number,
  singleDate: string,
  rangeStart: string,
  rangeEnd: string
): { startDate: string; endDate: string } {
  if (mode === "month") {
    const mm = String(selectedMonth).padStart(2, "0");
    const lastDay = new Date(Date.UTC(selectedYear, selectedMonth, 0)).getUTCDate();
    return {
      startDate: `${selectedYear}-${mm}-01`,
      endDate: `${selectedYear}-${mm}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  if (mode === "date") {
    return { startDate: singleDate, endDate: singleDate };
  }
  if (mode === "year") {
    return {
      startDate: `${selectedYear}-01-01`,
      endDate: `${selectedYear}-12-31`,
    };
  }
  return { startDate: rangeStart, endDate: rangeEnd };
}

interface FinancialReportsSakEmkmPanelProps {
  refreshSignal?: number;
}

export function FinancialReportsSakEmkmPanel({
  refreshSignal = 0,
}: FinancialReportsSakEmkmPanelProps) {
  const { branches, activeBranch, showToast } = useHopeCare();
  const now = getNowWibParts();

  const [activeTab, setActiveTab] = useState<SakEmkmTab>("income-statement");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [periodMode, setPeriodMode] = useState<PeriodMode>("month");
  const [selectedYear, setSelectedYear] = useState<number>(now.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(now.month);
  const [singleDate, setSingleDate] = useState<string>(now.isoToday);
  const [rangeStart, setRangeStart] = useState<string>(
    `${now.year}-${String(now.month).padStart(2, "0")}-01`
  );
  const [rangeEnd, setRangeEnd] = useState<string>(now.isoToday);

  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [incomeStatement, setIncomeStatement] = useState<IncomeStatementResponse | null>(
    null
  );
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetResponse | null>(null);
  const [trialBalance, setTrialBalance] = useState<TrialBalanceResponse | null>(null);

  const { startDate, endDate } = computeDateRange(
    periodMode,
    selectedYear,
    selectedMonth,
    singleDate,
    rangeStart,
    rangeEnd
  );

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const baseQs = `branchId=${encodeURIComponent(
        branchFilter
      )}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;

      const [isRes, bsRes, tbRes] = await Promise.all([
        fetch(`/api/admin/reports/income-statement?${baseQs}`, { cache: "no-store" }),
        fetch(
          `/api/admin/reports/balance-sheet?branchId=${encodeURIComponent(
            branchFilter
          )}&asOfDate=${encodeURIComponent(endDate)}`,
          { cache: "no-store" }
        ),
        fetch(`/api/admin/reports/trial-balance?${baseQs}`, { cache: "no-store" }),
      ]);

      if (isRes.ok) setIncomeStatement(await isRes.json());
      if (bsRes.ok) setBalanceSheet(await bsRes.json());
      if (tbRes.ok) setTrialBalance(await tbRes.json());
    } catch {
      showToast("Gagal memuat laporan keuangan SAK EMKM", "error");
    } finally {
      setLoading(false);
    }
  }, [branchFilter, startDate, endDate, showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshSignal]);

  const branchLabel =
    branchFilter === "all"
      ? "Konsolidasi Seluruh Cabang (Semarang Tengah, Banyumanik, Yogyakarta)"
      : branches.find((b) => b.id === branchFilter)?.name ||
        activeBranch?.name ||
        "HopeCare Apotek";

  const incomeStatementBranchTitle =
    branchFilter === "all"
      ? "Multi Cabang"
      : branches.find((b) => b.id === branchFilter)?.shortName ||
        activeBranch?.shortName ||
        "Multi Cabang";

  const branchAddress =
    branchFilter === "all"
      ? "Semarang & Yogyakarta, Indonesia (Konsolidasi 3 Cabang)"
      : branches.find((b) => b.id === branchFilter)?.address ||
        activeBranch?.address ||
        "Semarang, Indonesia";

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    if (incomeStatement) {
      const st = incomeStatement.statement;
      const rows = [
        ["PT HOPECARE FARMA INDONESIA — LAPORAN LABA RUGI (SAK EMKM)"],
        [`Cabang: ${branchLabel}`],
        [`Periode: ${startDate} s/d ${endDate} (Dalam Rupiah / IDR)`],
        [],
        ["Uraian", "Jumlah (IDR)"],
        ["Penjualan Bruto (4-101)", st.salesRevenue],
        ["Diskon Penjualan (4-102)", -st.salesDiscount],
        ["Retur Penjualan (4-103)", -st.salesReturn],
        ["Penjualan Bersih", st.netSales],
        ["Harga Pokok Penjualan / HPP (5-101)", -st.cogs],
        ["Laba Kotor", st.grossProfit],
        ["Beban Operasional (5-201)", -st.operatingExpenses],
        ["Selisih Kas (5-209)", -st.cashVariance],
        ["Total Beban Operasional", -st.totalExpenses],
        ["Laba Bersih Periode Berjalan", st.netProfit],
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 44 }, { wch: 22 }];
      XLSX.utils.book_append_sheet(wb, ws, "Laba Rugi");
    }

    if (balanceSheet) {
      const rows = [
        ["PT HOPECARE FARMA INDONESIA — LAPORAN POSISI KEUANGAN / NERACA (SAK EMKM)"],
        [`Cabang: ${branchLabel}`],
        [`Per Tanggal: ${endDate} (Dalam Rupiah / IDR)`],
        [],
        ["Kelompok", "Kode", "Nama Akun", "Saldo (IDR)"],
        ...balanceSheet.assets.map((i) => ["ASET", i.code, i.name, i.balance]),
        ["TOTAL ASET", "", "", balanceSheet.totals.totalAssets],
        [],
        ...balanceSheet.liabilities.map((i) => [
          "LIABILITAS",
          i.code,
          i.name,
          i.balance,
        ]),
        ["TOTAL LIABILITAS", "", "", balanceSheet.totals.totalLiabilities],
        [],
        ...balanceSheet.equityAccounts.map((i) => ["EKUITAS", i.code, i.name, i.balance]),
        ["EKUITAS", "-", "Laba Tahun Berjalan", balanceSheet.currentPeriodEarnings],
        ["TOTAL EKUITAS", "", "", balanceSheet.totals.totalEquity],
        [
          "TOTAL LIABILITAS & EKUITAS",
          "",
          "",
          balanceSheet.totals.totalLiabilitiesAndEquity,
        ],
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 24 }, { wch: 10 }, { wch: 32 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws, "Posisi Keuangan");
    }

    if (trialBalance) {
      const rows = [
        ["PT HOPECARE FARMA INDONESIA — NERACA SALDO (SAK EMKM)"],
        [`Cabang: ${branchLabel}`],
        [`Periode: ${startDate} s/d ${endDate} (Dalam Rupiah / IDR)`],
        [],
        ["Kode", "Nama Akun", "Kategori", "Saldo Debit (IDR)", "Saldo Kredit (IDR)"],
        ...trialBalance.rows.map((r) => [
          r.code,
          r.name,
          r.category,
          r.endingDebit,
          r.endingCredit,
        ]),
        [
          "TOTAL",
          "",
          "",
          trialBalance.totals.endingDebit,
          trialBalance.totals.endingCredit,
        ],
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 10 }, { wch: 32 }, { wch: 14 }, { wch: 18 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws, "Neraca Saldo");
    }

    const calkRows = [
      ["PT HOPECARE FARMA INDONESIA — CATATAN ATAS LAPORAN KEUANGAN (CALK)"],
      [`Cabang: ${branchLabel}`],
      [`Periode: ${startDate} s/d ${endDate} (Standar SAK EMKM — IDR)`],
      [],
      ["No", "Topik Catatan", "Uraian"],
      [
        "1",
        "Informasi Umum Entitas",
        "PT HopeCare Farma Indonesia mengoperasikan 3 cabang apotek resmi (Semarang Tengah, Banyumanik, Yogyakarta) di bawah pengawasan Apoteker ber-SIPA.",
      ],
      [
        "2",
        "Dasar Penyusunan",
        "Laporan keuangan disusun sesuai Standar Akuntansi Keuangan Entitas Mikro, Kecil, dan Menengah (SAK EMKM) dalam mata uang Rupiah (IDR).",
      ],
      [
        "3",
        "Kebijakan Penjualan & Retur",
        "Seluruh penjualan customer menggunakan metode pembayaran QRIS atau Tunai (Cash). Tidak melayani penjualan kredit/piutang dan barang yang sudah dibeli tidak dapat dikembalikan.",
      ],
      [
        "4",
        "Persediaan & Utang PBF",
        "Persediaan obat dicatat menggunakan metode perpetual rata-rata tertimbang (moving average). Pembelian kredit dari PBF dicatat pada Utang Usaha (2-101).",
      ],
    ];
    const wsCalk = XLSX.utils.aoa_to_sheet(calkRows);
    wsCalk["!cols"] = [{ wch: 6 }, { wch: 28 }, { wch: 80 }];
    XLSX.utils.book_append_sheet(wb, wsCalk, "CALK");

    XLSX.writeFile(wb, `HopeCare-Laporan-SAK-EMKM-${startDate}-${endDate}.xlsx`);
    showToast("Laporan SAK EMKM (.xlsx) berhasil diekspor", "success");
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      if (activeTab === "income-statement" && incomeStatement) {
        const st = incomeStatement.statement;
        await exportCorporateReportPdf({
          reportTitle: "LAPORAN LABA RUGI (SAK EMKM)",
          companyAddress: branchAddress,
          startDate,
          endDate,
          filename: `HopeCare-Laba-Rugi-${startDate}-${endDate}.pdf`,
          sections: [
            {
              title: "PENDAPATAN USAHA",
              rows: [
                { label: "Penjualan Bruto (4-101)", amount: st.salesRevenue },
                { label: "Diskon Penjualan (4-102)", amount: -st.salesDiscount },
                { label: "Retur Penjualan (4-103)", amount: -st.salesReturn },
              ],
              subtotal: {
                label: "PENJUALAN BERSIH",
                amount: st.netSales,
              },
            },
            {
              title: "BEBAN POKOK PENJUALAN & OPERASIONAL",
              rows: [
                { label: "Harga Pokok Penjualan / HPP (5-101)", amount: -st.cogs },
                { label: "Beban Operasional (5-201)", amount: -st.operatingExpenses },
                { label: "Selisih Kas (5-209)", amount: -st.cashVariance },
              ],
              subtotal: {
                label: "LABA KOTOR",
                amount: st.grossProfit,
              },
            },
          ],
          summaryRows: [
            { label: "LABA BERSIH PERIODE BERJALAN", amount: st.netProfit },
          ],
        });
      } else if (activeTab === "balance-sheet" && balanceSheet) {
        await exportCorporateReportPdf({
          reportTitle: "LAPORAN POSISI KEUANGAN / NERACA (SAK EMKM)",
          companyAddress: branchAddress,
          startDate,
          endDate,
          filename: `HopeCare-Neraca-${endDate}.pdf`,
          sections: [
            {
              title: "ASET",
              rows: balanceSheet.assets.map((i) => ({
                label: `${i.code} — ${i.name}`,
                amount: i.balance,
              })),
              subtotal: { label: "TOTAL ASET", amount: balanceSheet.totals.totalAssets },
            },
            {
              title: "LIABILITAS",
              rows: balanceSheet.liabilities.map((i) => ({
                label: `${i.code} — ${i.name}`,
                amount: i.balance,
              })),
              subtotal: {
                label: "TOTAL LIABILITAS",
                amount: balanceSheet.totals.totalLiabilities,
              },
            },
            {
              title: "EKUITAS",
              rows: [
                ...balanceSheet.equityAccounts.map((i) => ({
                  label: `${i.code} — ${i.name}`,
                  amount: i.balance,
                })),
                {
                  label: "Laba Periode Berjalan",
                  amount: balanceSheet.currentPeriodEarnings,
                },
              ],
              subtotal: { label: "TOTAL EKUITAS", amount: balanceSheet.totals.totalEquity },
            },
          ],
          summaryRows: [
            {
              label: "TOTAL LIABILITAS & EKUITAS",
              amount: balanceSheet.totals.totalLiabilitiesAndEquity,
            },
          ],
        });
      } else if (activeTab === "trial-balance" && trialBalance) {
        await exportCorporateReportPdf({
          reportTitle: "NERACA SALDO (SAK EMKM)",
          companyAddress: branchAddress,
          startDate,
          endDate,
          filename: `HopeCare-Neraca-Saldo-${startDate}-${endDate}.pdf`,
          sections: [
            {
              title: "DAFTAR SALDO AKUN (DEBIT / KREDIT)",
              rows: trialBalance.rows.map((r) => ({
                label: `${r.code} — ${r.name} (${r.endingDebit > 0 ? "Debit" : "Kredit"})`,
                amount: r.endingDebit > 0 ? r.endingDebit : -r.endingCredit,
              })),
            },
          ],
          summaryRows: [
            { label: "TOTAL DEBIT", amount: trialBalance.totals.endingDebit },
            { label: "TOTAL KREDIT", amount: trialBalance.totals.endingCredit },
          ],
        });
      } else {
        await exportCorporateReportPdf({
          reportTitle: "CATATAN ATAS LAPORAN KEUANGAN (CALK — SAK EMKM)",
          companyAddress: branchAddress,
          startDate,
          endDate,
          filename: `HopeCare-CALK-${startDate}-${endDate}.pdf`,
          sections: [
            {
              title: "1. INFORMASI UMUM & KEBIJAKAN AKUNTANSI SAK EMKM",
              rows: [
                {
                  label: "Entitas Pelapor",
                  textValue: "PT HopeCare Farma Indonesia",
                },
                {
                  label: "Standar Pelaporan",
                  textValue: "SAK EMKM (Mata Uang: IDR)",
                },
                {
                  label: "Kebijakan Penjualan",
                  textValue: "Tunai & QRIS (Tanpa Piutang)",
                },
                {
                  label: "Metode Persediaan",
                  textValue: "Perpetual Moving Average",
                },
              ],
            },
            {
              title: "2. IKHTISAR POS UTAMA PERIODE PELAPORAN",
              rows: [
                {
                  label: "Total Aset (Per Akhir Periode)",
                  amount: balanceSheet?.totals.totalAssets ?? 0,
                },
                {
                  label: "Total Liabilitas / Utang",
                  amount: balanceSheet?.totals.totalLiabilities ?? 0,
                },
                {
                  label: "Penjualan Bersih",
                  amount: incomeStatement?.statement.netSales ?? 0,
                },
                {
                  label: "Laba Bersih Periode Berjalan",
                  amount: incomeStatement?.statement.netProfit ?? 0,
                },
              ],
            },
          ],
        });
      }
      showToast("PDF A4 SAK EMKM berhasil diunduh", "success");
    } catch {
      showToast("Gagal membuat dokumen PDF", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Atas: Judul + Tombol Aksi Ekspor/Cetak (Di atas tab laporan) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Laporan Keuangan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Laporan keuangan standar SAK EMKM PT HopeCare Farma Indonesia
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Printer className="w-3.5 h-3.5" />
            )}
            <span>Cetak PDF A4</span>
          </button>
        </div>
      </div>

      {/* Tab Laporan (4 Laporan SAK EMKM) with Soft Pill Segmented Control */}
      <LayoutGroup id="sak-emkm-tabs">
        <div
          role="tablist"
          aria-label="Navigasi Laporan Keuangan"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "income-statement", label: "Laba Rugi", icon: TrendingUp },
              { id: "balance-sheet", label: "Posisi Keuangan (Neraca)", icon: Landmark },
              { id: "trial-balance", label: "Neraca Saldo", icon: Scale },
              { id: "calk", label: "CALK", icon: FileText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <motion.button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveTab(t.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sak-emkm-tab-pill"
                    transition={IOS_SPRING_PILL}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-blue-50/90 border border-blue-100/80 shadow-none pointer-events-none"
                  />
                )}
                <Icon
                  strokeWidth={1.75}
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    active ? "text-blue-600" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{t.label}</span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Filter Bar: Cabang, Mode Periode (Bulan, Rentang, Tanggal, Tahun), Tampilkan & Segarkan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end gap-3 text-xs">
        <div>
          <label className="text-[11px] font-semibold text-slate-500 block mb-1">Cabang</label>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800 font-semibold"
          >
            <option value="all">Semua Cabang (Konsolidasi)</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Cabang {b.shortName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-500 block mb-1">
            Mode Periode
          </label>
          <select
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as PeriodMode)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800 font-semibold"
          >
            <option value="month">Bulan</option>
            <option value="range">Rentang Tanggal</option>
            <option value="date">Tanggal Tunggal</option>
            <option value="year">Tahun</option>
          </select>
        </div>

        {periodMode === "month" && (
          <>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Bulan</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800 font-medium"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Tahun</label>
              <input
                type="number"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value) || now.year)}
                className="w-24 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800 tabular-nums"
              />
            </div>
          </>
        )}

        {periodMode === "range" && (
          <>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800"
              />
            </div>
          </>
        )}

        {periodMode === "date" && (
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Tanggal</label>
            <input
              type="date"
              value={singleDate}
              onChange={(e) => setSingleDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800"
            />
          </div>
        )}

        {periodMode === "year" && (
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Tahun</label>
            <input
              type="number"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value) || now.year)}
              className="w-28 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800 tabular-nums"
            />
          </div>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={loadReports}
            className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tampilkan</span>
          </button>
          <button
            type="button"
            onClick={loadReports}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Report Content */}
      {loading && !incomeStatement && !balanceSheet && !trialBalance ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
          <span>Menyusun Laporan Keuangan SAK EMKM...</span>
        </div>
      ) : (
        <motion.div
          key={activeTab}
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
        >
            {activeTab === "income-statement" && incomeStatement && (
              <IncomeStatementView
                data={incomeStatement}
                branchTitle={incomeStatementBranchTitle}
                onOpenExpenseModal={() =>
                  showToast("Catat beban operasional melalui menu Akuntansi → Pintasan Kas", "info")
                }
              />
            )}
            {activeTab === "balance-sheet" && balanceSheet && (
              <BalanceSheetView data={balanceSheet} />
            )}
            {activeTab === "trial-balance" && trialBalance && (
              <TrialBalanceView data={trialBalance} />
            )}
            {activeTab === "calk" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 text-xs text-slate-700">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Catatan atas Laporan Keuangan (CALK)
                </h2>
                <p className="text-slate-500 mt-0.5">
                  PT HopeCare Farma Indonesia · {branchLabel} · Periode {startDate} s/d {endDate}{" "}
                  (Dalam Rupiah / IDR)
                </p>
              </div>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm">1. Informasi Umum Entitas</h3>
                <p className="leading-relaxed">
                  PT HopeCare Farma Indonesia bergerak di bidang layanan apotek dan distribusi obat
                  resmi berizin BPOM dengan 3 cabang operasional (Semarang Tengah, Banyumanik, dan
                  Yogyakarta) di bawah pengawasan Apoteker Penanggung Jawab ber-SIPA aktif.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm">
                  2. Pernyataan Kepatuhan &amp; Dasar Penyusunan
                </h3>
                <p className="leading-relaxed">
                  Laporan keuangan disusun berdasarkan Standar Akuntansi Keuangan Entitas Mikro,
                  Kecil, dan Menengah (SAK EMKM) yang diterbitkan oleh Ikatan Akuntan Indonesia
                  (IAI), menggunakan dasar pengukuran biaya historis, basis akrual, dan mata uang
                  pelaporan Rupiah Indonesia (IDR).
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  3. Ikhtisar Kebijakan Akuntansi Penting
                </h3>
                <ul className="list-disc pl-5 space-y-1 leading-relaxed">
                  <li>
                    <strong>Kas &amp; Setara Kas (1-101, 1-102):</strong> mencakup kas tunai laci
                    cabang dan saldo rekening bank/QRIS yang siap digunakan untuk operasional.
                  </li>
                  <li>
                    <strong>Persediaan Obat (1-104):</strong> dicatat dengan metode perpetual
                    rata-rata tertimbang (<em>moving average</em>) dan diukur pada biaya perolehan.
                  </li>
                  <li>
                    <strong>Utang Usaha PBF (2-101):</strong> timbul dari pembelian obat secara
                    kredit dari Pedagang Besar Farmasi (PBF) dan dilunasi melalui Kas atau Bank.
                  </li>
                  <li>
                    <strong>Pendapatan &amp; Kebijakan Penjualan:</strong> penjualan diakui saat
                    transaksi selesai melalui QRIS atau Tunai (Cash). HopeCare tidak melayani
                    penjualan kredit/piutang, dan barang yang sudah dibeli tidak dapat dikembalikan.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  4. Rincian Pos Utama Laporan Keuangan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                  <AdminClayKpiCard
                    label="Total Aset"
                    value={formatIDR(balanceSheet?.totals.totalAssets ?? 0)}
                    variant="ice"
                    icon={<Landmark className="w-4 h-4" />}
                  />
                  <AdminClayKpiCard
                    label="Total Liabilitas"
                    value={formatIDR(balanceSheet?.totals.totalLiabilities ?? 0)}
                    variant="royal"
                    icon={<Scale className="w-4 h-4" />}
                  />
                  <AdminClayKpiCard
                    label="Penjualan Bersih"
                    value={formatIDR(incomeStatement?.statement.netSales ?? 0)}
                    variant="royal"
                    icon={<TrendingUp className="w-4 h-4" />}
                  />
                  <AdminClayKpiCard
                    label="Laba Bersih"
                    value={formatIDR(incomeStatement?.statement.netProfit ?? 0)}
                    variant="navy"
                    icon={<Wallet className="w-4 h-4" />}
                  />
                </div>
              </section>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
