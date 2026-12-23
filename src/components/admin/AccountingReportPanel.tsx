"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BookOpen,
  FileSpreadsheet,
  Scale,
  TrendingUp,
  Landmark,
  BarChart3,
  Boxes,
  Lock,
  Download,
  Printer,
  RefreshCw,
  Plus,
  X,
  Check,
  Loader2,
  Calendar,
  FileDown,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatDateTimeWIB } from "@/lib/format";
import { exportCorporateReportPdf } from "@/lib/pdf-report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  exportRowsToCsv,
  type AccountDTO,
  type BalanceSheetResponse,
  type CashFlowResponse,
  type GeneralJournalResponse,
  type GeneralLedgerResponse,
  type IncomeStatementResponse,
  type PeriodRowDTO,
  type SalesSummaryResponse,
  type StockCardResponse,
  type StockReportResponse,
  type TrialBalanceResponse,
} from "./reports/reportTypes";
import {
  BalanceSheetView,
  CashFlowView,
  GeneralJournalView,
  GeneralLedgerView,
  IncomeStatementView,
  TrialBalanceView,
} from "./reports/AccountingStatementViews";
import {
  PeriodsAndCorrectionView,
  SalesSummaryView,
  StockAndCardView,
} from "./reports/SalesStockPeriodViews";

interface AccountingReportPanelProps {
  refreshSignal?: number;
}

type ReportTab =
  | "cash-flow"
  | "general-journal"
  | "general-ledger"
  | "trial-balance"
  | "income-statement"
  | "balance-sheet"
  | "sales-summary"
  | "stock"
  | "periods";

const EXPENSE_CATEGORIES = [
  "Listrik & Air PLN/PDAM Cabang",
  "Sewa Gedung & Pemeliharaan Apotek",
  "Gaji & Insentif Apoteker / Staf",
  "Plastik Klip & Label Etiket Obat",
  "Ongkir Kurir Pengantaran Lokal",
  "Biaya Internet & Sistem Kasir",
];

function getInitialWibRange() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = nowWib.getUTCFullYear();
  const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWib.getUTCDate()).padStart(2, "0");
  return {
    startDate: `${y}-${m}-01`,
    endDate: `${y}-${m}-${d}`,
  };
}

export function AccountingReportPanel({
  refreshSignal = 0,
}: AccountingReportPanelProps) {
  const { user, branches, activeBranch, showToast } = useHopeCare();
  const isSuperAdmin = user?.role === "super_admin";

  const initialRange = getInitialWibRange();
  const [activeTab, setActiveTab] = useState<ReportTab>("income-statement");
  const [branchFilter, setBranchFilter] = useState<string>("active");
  const [startDate, setStartDate] = useState<string>(initialRange.startDate);
  const [endDate, setEndDate] = useState<string>(initialRange.endDate);
  const [loading, setLoading] = useState(false);

  // Per-tab parameters
  const [journalRefFilter, setJournalRefFilter] = useState<string>("ALL");
  const [ledgerAccountCode, setLedgerAccountCode] = useState<string>("1-101");
  const [salesSubTab, setSalesSubTab] = useState<
    "branch" | "cashier" | "payment" | "classification"
  >("branch");
  const [stockSubTab, setStockSubTab] = useState<"valuation" | "card">("valuation");
  const [stockCardProductId, setStockCardProductId] = useState<string>("");

  // Loaded report payloads
  const [generalJournal, setGeneralJournal] = useState<GeneralJournalResponse | null>(null);
  const [generalLedger, setGeneralLedger] = useState<GeneralLedgerResponse | null>(null);
  const [trialBalance, setTrialBalance] = useState<TrialBalanceResponse | null>(null);
  const [incomeStatement, setIncomeStatement] = useState<IncomeStatementResponse | null>(
    null
  );
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetResponse | null>(null);
  const [cashFlow, setCashFlow] = useState<CashFlowResponse | null>(null);
  const [salesSummary, setSalesSummary] = useState<SalesSummaryResponse | null>(null);
  const [stockReport, setStockReport] = useState<StockReportResponse | null>(null);
  const [stockCard, setStockCard] = useState<StockCardResponse | null>(null);
  const [periodsData, setPeriodsData] = useState<{
    periods: PeriodRowDTO[];
    accounts: AccountDTO[];
  }>({ periods: [], accounts: [] });

  // Operational Expense Modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expBranchId, setExpBranchId] = useState("");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("150000");
  const [expSource, setExpSource] = useState<"kas" | "bank">("kas");
  const [expNotes, setExpNotes] = useState("");
  const [submittingExp, setSubmittingExp] = useState(false);

  const effectiveBranchId = !isSuperAdmin
    ? activeBranch?.id || "all"
    : branchFilter === "all"
    ? "all"
    : branchFilter === "active"
    ? activeBranch?.id || "all"
    : branchFilter;

  const loadActiveReport = useCallback(async () => {
    setLoading(true);
    try {
      const baseQs = `branchId=${encodeURIComponent(
        effectiveBranchId
      )}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;

      if (activeTab === "cash-flow") {
        const res = await fetch(`/api/admin/reports/cash-flow?${baseQs}`, {
          cache: "no-store",
        });
        if (res.ok) setCashFlow(await res.json());
      } else if (activeTab === "general-journal") {
        const res = await fetch(
          `/api/admin/reports/general-journal?${baseQs}&referenceType=${encodeURIComponent(
            journalRefFilter
          )}`,
          { cache: "no-store" }
        );
        if (res.ok) setGeneralJournal(await res.json());
      } else if (activeTab === "general-ledger") {
        const res = await fetch(
          `/api/admin/reports/general-ledger?${baseQs}&accountCode=${encodeURIComponent(
            ledgerAccountCode
          )}`,
          { cache: "no-store" }
        );
        if (res.ok) setGeneralLedger(await res.json());
      } else if (activeTab === "trial-balance") {
        const res = await fetch(`/api/admin/reports/trial-balance?${baseQs}`, {
          cache: "no-store",
        });
        if (res.ok) setTrialBalance(await res.json());
      } else if (activeTab === "income-statement") {
        const res = await fetch(`/api/admin/reports/income-statement?${baseQs}`, {
          cache: "no-store",
        });
        if (res.ok) setIncomeStatement(await res.json());
      } else if (activeTab === "balance-sheet") {
        const res = await fetch(
          `/api/admin/reports/balance-sheet?branchId=${encodeURIComponent(
            effectiveBranchId
          )}&asOfDate=${encodeURIComponent(endDate)}`,
          { cache: "no-store" }
        );
        if (res.ok) setBalanceSheet(await res.json());
      } else if (activeTab === "sales-summary") {
        const res = await fetch(`/api/admin/reports/sales-summary?${baseQs}`, {
          cache: "no-store",
        });
        if (res.ok) setSalesSummary(await res.json());
      } else if (activeTab === "stock") {
        if (stockSubTab === "valuation") {
          const res = await fetch(
            `/api/admin/reports/stock-report?branchId=${encodeURIComponent(
              effectiveBranchId
            )}`,
            { cache: "no-store" }
          );
          if (res.ok) setStockReport(await res.json());
        } else {
          const prodParam = stockCardProductId
            ? `&productId=${encodeURIComponent(stockCardProductId)}`
            : "";
          const res = await fetch(
            `/api/admin/reports/stock-card?${baseQs}${prodParam}`,
            { cache: "no-store" }
          );
          if (res.ok) setStockCard(await res.json());
        }
      } else if (activeTab === "periods") {
        const res = await fetch(
          `/api/admin/periods?branchId=${encodeURIComponent(effectiveBranchId)}`,
          { cache: "no-store" }
        );
        if (res.ok) setPeriodsData(await res.json());
      }
    } catch {
      showToast("Gagal memuat laporan dari server", "error");
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    effectiveBranchId,
    startDate,
    endDate,
    journalRefFilter,
    ledgerAccountCode,
    stockSubTab,
    stockCardProductId,
    showToast,
  ]);

  useEffect(() => {
    loadActiveReport();
  }, [loadActiveReport, refreshSignal]);

  const applyDatePreset = (preset: "today" | "7d" | "month" | "prevMonth") => {
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const fmt = (dt: Date) =>
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
        dt.getUTCDate()
      ).padStart(2, "0")}`;

    if (preset === "today") {
      const today = fmt(nowWib);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === "7d") {
      const s = new Date(nowWib.getTime() - 6 * 24 * 60 * 60 * 1000);
      setStartDate(fmt(s));
      setEndDate(fmt(nowWib));
    } else if (preset === "month") {
      const y = nowWib.getUTCFullYear();
      const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
      setStartDate(`${y}-${m}-01`);
      setEndDate(fmt(nowWib));
    } else {
      const prevEnd = new Date(Date.UTC(nowWib.getUTCFullYear(), nowWib.getUTCMonth(), 0));
      const prevStart = new Date(
        Date.UTC(prevEnd.getUTCFullYear(), prevEnd.getUTCMonth(), 1)
      );
      setStartDate(fmt(prevStart));
      setEndDate(fmt(prevEnd));
    }
  };

  const handleExportCsv = () => {
    const suffix = `${startDate}_sd_${endDate}`;
    if (activeTab === "cash-flow" && cashFlow) {
      exportRowsToCsv(
        `arus-kas-${suffix}.csv`,
        ["Aktivitas", "Uraian", "Jumlah (Rp)"],
        [
          ...cashFlow.statement.operatingItems.map((i) => [
            "Aktivitas Operasi",
            i.label,
            i.amount,
          ]),
          [
            "Subtotal",
            "Arus kas bersih dari aktivitas operasional",
            cashFlow.statement.netOperatingCash,
          ],
          ...cashFlow.statement.investingItems.map((i) => [
            "Aktivitas Investasi",
            i.label,
            i.amount,
          ]),
          [
            "Subtotal",
            "Arus kas bersih dari aktivitas investasi",
            cashFlow.statement.netInvestingCash,
          ],
          ...cashFlow.statement.financingItems.map((i) => [
            "Aktivitas Pendanaan",
            i.label,
            i.amount,
          ]),
          [
            "Subtotal",
            "Arus kas bersih dari aktivitas pendanaan",
            cashFlow.statement.netFinancingCash,
          ],
          ["Ringkasan", "Kas Bersih Periode Ini", cashFlow.statement.netCashChange],
          ["Ringkasan", "Kas & Setara Kas Awal Periode", cashFlow.statement.openingCash],
          ["Ringkasan", "Kas & Setara Kas Akhir Periode", cashFlow.statement.endingCash],
        ]
      );
    } else if (activeTab === "general-journal" && generalJournal) {
      const rows = generalJournal.entries.flatMap((entry) =>
        entry.lines.map((l) => [
          formatDateTimeWIB(entry.date),
          entry.entryNumber,
          entry.referenceType,
          entry.branch.shortName,
          l.account.code,
          l.account.name,
          l.debit,
          l.credit,
          l.memo ? `${entry.description} - ${l.memo}` : entry.description,
        ])
      );
      exportRowsToCsv(
        `jurnal-umum-${suffix}.csv`,
        ["Tanggal", "No Jurnal", "Tipe", "Cabang", "Kode Akun", "Nama Akun", "Debit", "Kredit", "Keterangan"],
        rows
      );
    } else if (activeTab === "general-ledger" && generalLedger) {
      const rows: Array<Array<string | number>> = [
        ["-", "Saldo Awal", "-", "Saldo Awal Periode", 0, 0, generalLedger.openingBalance],
        ...generalLedger.rows.map((r) => [
          formatDateTimeWIB(r.date),
          r.entryNumber,
          r.branchName,
          r.description,
          r.debit,
          r.credit,
          r.runningBalance,
        ]),
      ];
      exportRowsToCsv(
        `buku-besar-${generalLedger.account?.code || "akun"}-${suffix}.csv`,
        ["Tanggal", "No Jurnal", "Cabang", "Keterangan", "Debit", "Kredit", "Saldo Berjalan"],
        rows
      );
    } else if (activeTab === "trial-balance" && trialBalance) {
      exportRowsToCsv(
        `neraca-saldo-${suffix}.csv`,
        ["Kode", "Nama Akun", "Kategori", "Total Debit", "Total Kredit", "Saldo Akhir Debit", "Saldo Akhir Kredit"],
        trialBalance.rows.map((r) => [
          r.code,
          r.name,
          r.category,
          r.totalDebit,
          r.totalCredit,
          r.endingDebit,
          r.endingCredit,
        ])
      );
    } else if (activeTab === "income-statement" && incomeStatement) {
      const st = incomeStatement.statement;
      exportRowsToCsv(
        `laba-rugi-${suffix}.csv`,
        ["Pos Akun", "Kode COA", "Nilai"],
        [
          ["Pendapatan Penjualan Bruto", "4-101", st.salesRevenue],
          ["Diskon Penjualan", "4-102", -st.salesDiscount],
          ["Retur Penjualan", "4-103", -st.salesReturn],
          ["Penjualan Bersih", "-", st.netSales],
          ["HPP Obat", "5-101", -st.cogs],
          ["Laba Kotor", "-", st.grossProfit],
          ["Beban Operasional", "5-201", -st.operatingExpenses],
          ["Selisih Kas Shift", "5-209", -st.cashVariance],
          ["Laba Bersih", "-", st.netProfit],
        ]
      );
    } else if (activeTab === "balance-sheet" && balanceSheet) {
      exportRowsToCsv(
        `neraca-per-${balanceSheet.filters.asOfDate}.csv`,
        ["Kelompok", "Kode COA", "Nama Akun", "Saldo"],
        [
          ...balanceSheet.assets.map((a) => ["Aset", a.code, a.name, a.balance]),
          ["Aset", "-", "TOTAL ASET", balanceSheet.totals.totalAssets],
          ...balanceSheet.liabilities.map((l) => ["Kewajiban", l.code, l.name, l.balance]),
          ...balanceSheet.equityAccounts.map((e) => ["Ekuitas", e.code, e.name, e.balance]),
          ["Ekuitas", "LR", "Laba Periode Berjalan", balanceSheet.currentPeriodEarnings],
          [
            "Pasiva",
            "-",
            "TOTAL KEWAJIBAN + EKUITAS",
            balanceSheet.totals.totalLiabilitiesAndEquity,
          ],
        ]
      );
    } else if (activeTab === "sales-summary" && salesSummary) {
      if (salesSubTab === "branch") {
        exportRowsToCsv(
          `penjualan-cabang-${suffix}.csv`,
          ["Cabang", "Transaksi", "Omzet Bruto", "Diskon", "Retur", "Omzet Bersih", "Est Laba Kotor"],
          salesSummary.byBranch.map((b) => [
            b.branchName,
            b.txCount,
            b.grossSales,
            b.discount,
            b.returns,
            b.netSales,
            b.estimatedGrossProfit,
          ])
        );
      } else if (salesSubTab === "cashier") {
        exportRowsToCsv(
          `penjualan-kasir-${suffix}.csv`,
          ["Kasir", "Transaksi", "Omzet Bruto", "Diskon", "Penjualan Bersih"],
          salesSummary.byCashier.map((c) => [
            c.cashierName,
            c.txCount,
            c.grossSales,
            c.discount,
            c.netSales,
          ])
        );
      } else if (salesSubTab === "payment") {
        exportRowsToCsv(
          `penjualan-metode-${suffix}.csv`,
          ["Metode Bayar", "Transaksi", "Omzet Bruto", "Penjualan Bersih"],
          salesSummary.byPaymentMethod.map((p) => [
            p.paymentMethod,
            p.txCount,
            p.grossSales,
            p.netSales,
          ])
        );
      } else {
        exportRowsToCsv(
          `penjualan-golongan-${suffix}.csv`,
          ["Golongan", "Unit Terjual", "Penjualan Bruto", "HPP", "Est Laba Kotor"],
          salesSummary.byClassification.map((g) => [
            g.classification,
            g.qtySold,
            g.grossSales,
            g.cogs,
            g.estimatedGrossProfit,
          ])
        );
      }
    } else if (activeTab === "stock") {
      if (stockSubTab === "valuation" && stockReport) {
        exportRowsToCsv(
          `valuasi-persediaan-${endDate}.csv`,
          ["Cabang", "SKU", "Nama Produk", "Batch", "Expired", "Stok", "HPP Satuan", "Nilai Persediaan"],
          stockReport.rows.map((r) => [
            r.branchName,
            r.sku,
            r.productName,
            r.batchNo,
            r.expiryDate,
            r.stockQty,
            r.unitCost,
            r.valuation,
          ])
        );
      } else if (stockSubTab === "card" && stockCard) {
        exportRowsToCsv(
          `kartu-stok-${stockCard.product?.sku || "produk"}-${suffix}.csv`,
          ["Tanggal", "Cabang", "Tipe", "Referensi", "Catatan", "Masuk", "Keluar", "HPP Satuan", "Saldo Berjalan"],
          stockCard.rows.map((m) => [
            formatDateTimeWIB(m.createdAt),
            m.branchName,
            m.type,
            m.referenceId || "",
            m.notes || "",
            m.qtyIn,
            m.qtyOut,
            m.unitCost,
            m.runningQty,
          ])
        );
      }
    } else if (activeTab === "periods") {
      exportRowsToCsv(
        `periode-akuntansi-${endDate}.csv`,
        ["Tahun", "Bulan", "Cabang", "Status", "Ditutup Oleh", "Waktu Tutup"],
        periodsData.periods.map((p) => [
          p.year,
          p.month,
          p.branchName,
          p.status,
          p.closedBy || "",
          p.closedAt ? formatDateTimeWIB(p.closedAt) : "",
        ])
      );
    }
  };

  const handleExportPdf = async () => {
    const selectedBranchObj =
      effectiveBranchId === "all"
        ? null
        : branches.find((b) => b.id === effectiveBranchId) || activeBranch || null;

    const companyAddress = selectedBranchObj
      ? `${selectedBranchObj.address}`
      : "Semarang & Yogyakarta, Indonesia (Konsolidasi Multi-Cabang)";

    const suffix = `${startDate}-sd-${endDate}`;

    if (activeTab === "cash-flow" && cashFlow) {
      const s = cashFlow.statement;
      await exportCorporateReportPdf({
        reportTitle: "LAPORAN ARUS KAS",
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: "AKTIVITAS OPERASI",
            rows: s.operatingItems,
            subtotal: {
              label: "Arus kas bersih dari aktivitas operasional",
              amount: s.netOperatingCash,
            },
          },
          {
            title: "AKTIVITAS INVESTASI",
            rows: s.investingItems,
            subtotal: {
              label: "Arus kas bersih dari aktivitas investasi",
              amount: s.netInvestingCash,
            },
          },
          {
            title: "AKTIVITAS PENDANAAN",
            rows: s.financingItems,
            subtotal: {
              label: "Arus kas bersih dari aktivitas pendanaan",
              amount: s.netFinancingCash,
            },
          },
        ],
        summaryRows: [
          {
            label: "KAS BERSIH (DIHASILKAN/DIPAKAI) DI PERIODE INI",
            amount: s.netCashChange,
          },
          {
            label: "KAS & SETARA KAS DI AWAL PERIODE",
            amount: s.openingCash,
          },
          {
            label: "KAS & SETARA KAS DI AKHIR PERIODE",
            amount: s.endingCash,
          },
        ],
        filename: `hopecare-laporan-arus-kas-${suffix}.pdf`,
      });
      showToast("PDF Laporan Arus Kas berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "income-statement" && incomeStatement) {
      const s = incomeStatement.statement;
      await exportCorporateReportPdf({
        reportTitle: "LAPORAN LABA RUGI",
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: "PENDAPATAN & PENJUALAN",
            rows: [
              { label: "Pendapatan Penjualan (4-101)", amount: s.salesRevenue },
              { label: "Diskon Penjualan (4-102)", amount: -s.salesDiscount },
              { label: "Retur Penjualan (4-103)", amount: -s.salesReturn },
            ],
            subtotal: { label: "Penjualan Bersih", amount: s.netSales },
          },
          {
            title: "BEBAN POKOK PENJUALAN",
            rows: [{ label: "Harga Pokok Penjualan / HPP (5-101)", amount: -s.cogs }],
            subtotal: { label: "Laba Kotor", amount: s.grossProfit },
          },
          {
            title: "BEBAN OPERASIONAL",
            rows: [
              { label: "Beban Operasional Toko (5-201)", amount: -s.operatingExpenses },
              { label: "Selisih Kas Shift (5-209)", amount: -s.cashVariance },
            ],
            subtotal: { label: "Total Beban Operasional", amount: -s.totalExpenses },
          },
        ],
        summaryRows: [{ label: "LABA BERSIH PERIODE INI", amount: s.netProfit }],
        filename: `hopecare-laba-rugi-${suffix}.pdf`,
      });
      showToast("PDF Laporan Laba Rugi berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "balance-sheet" && balanceSheet) {
      await exportCorporateReportPdf({
        reportTitle: "NERACA KEUANGAN",
        companyAddress,
        startDate: balanceSheet.filters.asOfDate,
        endDate: balanceSheet.filters.asOfDate,
        sections: [
          {
            title: "ASET",
            rows: balanceSheet.assets.map((a) => ({
              label: `${a.code} — ${a.name}`,
              amount: a.balance,
            })),
            subtotal: { label: "Total Aset", amount: balanceSheet.totals.totalAssets },
          },
          {
            title: "KEWAJIBAN",
            rows: balanceSheet.liabilities.map((l) => ({
              label: `${l.code} — ${l.name}`,
              amount: l.balance,
            })),
            subtotal: {
              label: "Total Kewajiban",
              amount: balanceSheet.totals.totalLiabilities,
            },
          },
          {
            title: "EKUITAS",
            rows: [
              ...balanceSheet.equityAccounts.map((e) => ({
                label: `${e.code} — ${e.name}`,
                amount: e.balance,
              })),
              {
                label: "Laba Periode Berjalan",
                amount: balanceSheet.currentPeriodEarnings,
              },
            ],
            subtotal: { label: "Total Ekuitas", amount: balanceSheet.totals.totalEquity },
          },
        ],
        summaryRows: [
          { label: "TOTAL ASET", amount: balanceSheet.totals.totalAssets },
          {
            label: "TOTAL KEWAJIBAN & EKUITAS",
            amount: balanceSheet.totals.totalLiabilitiesAndEquity,
          },
        ],
        filename: `hopecare-neraca-${balanceSheet.filters.asOfDate}.pdf`,
      });
      showToast("PDF Neraca Keuangan berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "trial-balance" && trialBalance) {
      await exportCorporateReportPdf({
        reportTitle: "NERACA SALDO",
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: "SALDO AKHIR AKUN COA",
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
        filename: `hopecare-neraca-saldo-${suffix}.pdf`,
      });
      showToast("PDF Neraca Saldo berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "general-journal" && generalJournal) {
      await exportCorporateReportPdf({
        reportTitle: "JURNAL UMUM",
        companyAddress,
        startDate,
        endDate,
        sections: generalJournal.entries.slice(0, 60).map((entry) => ({
          title: `${entry.entryNumber} • ${entry.referenceType} (${entry.branch.shortName})`,
          rows: entry.lines.map((ln) => ({
            label: `${ln.account.code} ${ln.account.name} (${ln.debit > 0 ? "Dr" : "Cr"})`,
            amount: ln.debit > 0 ? ln.debit : -ln.credit,
          })),
        })),
        summaryRows: [
          { label: "TOTAL DEBIT", amount: generalJournal.summary.totalDebit },
          { label: "TOTAL KREDIT", amount: generalJournal.summary.totalCredit },
        ],
        filename: `hopecare-jurnal-umum-${suffix}.pdf`,
      });
      showToast("PDF Jurnal Umum berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "general-ledger" && generalLedger) {
      await exportCorporateReportPdf({
        reportTitle: `BUKU BESAR (${generalLedger.account?.code || ledgerAccountCode})`,
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: `${generalLedger.account?.code || ""} ${generalLedger.account?.name || "AKUN"}`,
            rows: generalLedger.rows.slice(0, 80).map((r) => ({
              label: `${r.entryNumber} • ${r.description}`,
              amount: r.debit > 0 ? r.debit : -r.credit,
            })),
          },
        ],
        summaryRows: [
          { label: "SALDO AWAL PERIODE", amount: generalLedger.openingBalance },
          { label: "SALDO AKHIR PERIODE", amount: generalLedger.closingBalance },
        ],
        filename: `hopecare-buku-besar-${ledgerAccountCode}-${suffix}.pdf`,
      });
      showToast("PDF Buku Besar berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "sales-summary" && salesSummary) {
      await exportCorporateReportPdf({
        reportTitle: "LAPORAN PENJUALAN",
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: "RINGKASAN PER CABANG",
            rows: salesSummary.byBranch.map((b) => ({
              label: `${b.branchName} (${b.txCount} transaksi)`,
              amount: b.netSales,
            })),
            subtotal: { label: "Total Penjualan Bersih", amount: salesSummary.totals.netSales },
          },
          {
            title: "RINGKASAN PER METODE BAYAR",
            rows: salesSummary.byPaymentMethod.map((p) => ({
              label: `${p.paymentMethod} (${p.txCount} transaksi)`,
              amount: p.netSales,
            })),
          },
        ],
        summaryRows: [
          { label: "OMZET BERSIH PERIODE INI", amount: salesSummary.totals.netSales },
        ],
        filename: `hopecare-penjualan-${suffix}.pdf`,
      });
      showToast("PDF Laporan Penjualan berhasil diunduh.", "success");
      return;
    }

    if (activeTab === "stock" && stockReport) {
      await exportCorporateReportPdf({
        reportTitle: "LAPORAN VALUASI PERSEDIAAN",
        companyAddress,
        startDate,
        endDate,
        sections: [
          {
            title: "NILAI PERSEDIAAN OBAT & ALKES",
            rows: stockReport.rows.map((r) => ({
              label: `${r.productName} (${r.stockQty} unit • ${r.branchName})`,
              amount: r.valuation,
            })),
          },
        ],
        summaryRows: [
          { label: "TOTAL NILAI PERSEDIAAN", amount: stockReport.summary.totalValuation },
        ],
        filename: `hopecare-valuasi-stok-${endDate}.pdf`,
      });
      showToast("PDF Valuasi Persediaan berhasil diunduh.", "success");
      return;
    }

    showToast("Pilih tab laporan terlebih dahulu untuk mengunduh PDF.", "info");
  };

  const openExpenseModal = () => {
    setExpBranchId(
      effectiveBranchId !== "all" ? effectiveBranchId : activeBranch?.id || branches[0]?.id || ""
    );
    setExpenseOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (!expBranchId || amt <= 0) {
      showToast("Nominal beban operasional harus lebih dari Rp 0", "error");
      return;
    }

    setSubmittingExp(true);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: expBranchId,
          category: expCategory,
          amount: amt,
          paymentSource: expSource,
          notes: expNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mencatat biaya operasional", "error");
        return;
      }

      setExpenseOpen(false);
      setExpNotes("");
      await loadActiveReport();
      showToast(data.message, "success");
    } catch {
      showToast("Gagal menghubungi server beban operasional", "error");
    } finally {
      setSubmittingExp(false);
    }
  };

  const REPORT_TABS: Array<{
    id: ReportTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "income-statement", label: "Laba Rugi", icon: TrendingUp },
    { id: "cash-flow", label: "Arus Kas", icon: Landmark },
    { id: "balance-sheet", label: "Neraca", icon: Landmark },
    { id: "trial-balance", label: "Neraca Saldo", icon: Scale },
    { id: "general-journal", label: "Jurnal Umum", icon: BookOpen },
    { id: "general-ledger", label: "Buku Besar", icon: FileSpreadsheet },
    { id: "sales-summary", label: "Laporan Penjualan", icon: BarChart3 },
    { id: "stock", label: "Stok & Kartu Stok", icon: Boxes },
    { id: "periods", label: "Periode & Koreksi", icon: Lock },
  ];

  const activeBranchLabel =
    effectiveBranchId === "all"
      ? "Konsolidasi Semua Cabang"
      : branches.find((b) => b.id === effectiveBranchId)?.shortName ||
        activeBranch?.shortName ||
        "Cabang";

  return (
    <div className="space-y-5">
      {/* SHARED FILTER & ACTION BAR */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 space-y-4 print-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-[#0B3B60] text-base">
              Laporan Akuntansi, Penjualan, Stok &amp; Penutupan Periode
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh angka dihitung real-time dari buku besar (JournalEntry &amp;
              StockMovement) cabang aktif atau konsolidasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="cta" onClick={openExpenseModal}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Beban Operasional</span>
            </Button>
            <Button type="button" variant="outline" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5 text-[#0077B6]" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
            <Button type="button" variant="royal" onClick={handleExportPdf}>
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh PDF</span>
            </Button>
            <Button type="button" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={loadActiveReport}
              title="Muat ulang laporan"
              aria-label="Muat ulang laporan"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* FILTER CONTROLS */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 text-xs">
          {isSuperAdmin ? (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B3B60] font-bold outline-none focus:border-[#00A8C6]"
            >
              <option value="all">Konsolidasi Semua Cabang</option>
              <option value="active">Cabang Aktif ({activeBranch?.shortName})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  Cabang {b.shortName}
                </option>
              ))}
            </select>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0A4D7C] font-bold">
              Cabang: {activeBranch?.shortName}
            </span>
          )}

          <div className="flex items-center gap-2 bg-[#F4F8FB] px-3 py-1.5 rounded-xl border border-slate-200">
            <Calendar className="w-3.5 h-3.5 text-[#0A4D7C]" />
            {activeTab !== "balance-sheet" ? (
              <>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent font-semibold text-[#0B3B60] outline-none tabular-nums"
                />
                <span className="text-slate-400">s/d</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent font-semibold text-[#0B3B60] outline-none tabular-nums"
                />
              </>
            ) : (
              <>
                <span className="text-slate-500">Per Tanggal (As Of):</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent font-semibold text-[#0B3B60] outline-none tabular-nums"
                />
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "today", label: "Hari Ini" },
                { id: "7d", label: "7 Hari" },
                { id: "month", label: "Bulan Ini" },
                { id: "prevMonth", label: "Bulan Lalu" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyDatePreset(preset.id)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-[#00A8C6]/15 hover:text-[#0A4D7C] text-slate-600 font-semibold transition"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* REPORT MODULE NAVIGATION */}
      <div className="flex flex-wrap gap-2 print-hidden">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                active
                  ? "bg-[#0B3B60] text-white border-[#0B3B60] shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:border-[#00A8C6] hover:text-[#0B3B60]"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-[#00A8C6]" : "text-[#0A4D7C]"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* PRINTABLE REPORT BODY */}
      <div id="printable-report" className="space-y-4">
        <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
          <h2 className="text-base font-extrabold text-[#0B3B60]">
            HOPECARE APOTEK — {REPORT_TABS.find((t) => t.id === activeTab)?.label}
          </h2>
          <p className="text-xs text-slate-600">
            {activeBranchLabel} • Periode: {startDate} s/d {endDate}
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-12 border border-slate-200 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#0A4D7C]" />
            <span>Menyusun laporan real-time dari database...</span>
          </div>
        ) : (
          <>
            {activeTab === "cash-flow" && (
              <CashFlowView
                data={cashFlow}
                branchAddress={
                  effectiveBranchId === "all"
                    ? "Semarang & Yogyakarta, Indonesia (Konsolidasi Multi-Cabang)"
                    : branches.find((b) => b.id === effectiveBranchId)?.address ||
                      activeBranch?.address ||
                      "Semarang, Indonesia"
                }
              />
            )}
            {activeTab === "general-journal" && (
              <GeneralJournalView
                data={generalJournal}
                referenceType={journalRefFilter}
                onReferenceTypeChange={setJournalRefFilter}
              />
            )}
            {activeTab === "general-ledger" && (
              <GeneralLedgerView
                data={generalLedger}
                accountCode={ledgerAccountCode}
                onAccountCodeChange={setLedgerAccountCode}
              />
            )}
            {activeTab === "trial-balance" && <TrialBalanceView data={trialBalance} />}
            {activeTab === "income-statement" && (
              <IncomeStatementView
                data={incomeStatement}
                onOpenExpenseModal={openExpenseModal}
              />
            )}
            {activeTab === "balance-sheet" && <BalanceSheetView data={balanceSheet} />}
            {activeTab === "sales-summary" && (
              <SalesSummaryView
                data={salesSummary}
                subTab={salesSubTab}
                onSubTabChange={setSalesSubTab}
              />
            )}
            {activeTab === "stock" && (
              <StockAndCardView
                subTab={stockSubTab}
                onSubTabChange={setStockSubTab}
                stockReport={stockReport}
                stockCard={stockCard}
                selectedProductId={stockCardProductId}
                onProductIdChange={setStockCardProductId}
              />
            )}
            {activeTab === "periods" && (
              <PeriodsAndCorrectionView
                periods={periodsData.periods}
                accounts={periodsData.accounts}
                branches={branches}
                defaultBranchId={
                  effectiveBranchId !== "all"
                    ? effectiveBranchId
                    : activeBranch?.id || branches[0]?.id || ""
                }
                onSuccess={loadActiveReport}
                showToast={showToast}
              />
            )}
          </>
        )}
      </div>

      {/* OPERATIONAL EXPENSE MODAL (shadcn Dialog) */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden print-hidden gap-0">
          <DialogHeader className="px-6 py-4 bg-[#0B2545] text-white">
            <DialogTitle className="text-sm font-bold text-white">
              Catat Beban Operasional Cabang
            </DialogTitle>
            <DialogDescription className="text-[11px] text-sky-200">
              Otomatis menjurnal Dr 5-201 Beban Operasional / Cr Kas atau Bank
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveExpense} className="p-6 space-y-4 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="exp-branch">Cabang Penanggung Biaya</Label>
              <select
                id="exp-branch"
                value={expBranchId}
                disabled={!isSuperAdmin}
                onChange={(e) => setExpBranchId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] font-semibold text-[#0B2545] disabled:opacity-75"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-category">Kategori Pengeluaran</Label>
              <select
                id="exp-category"
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] font-semibold text-[#0B2545]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amount">Nominal (Rp)</Label>
                <Input
                  id="exp-amount"
                  type="number"
                  min={1000}
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="bg-[#F4F9FC] font-bold tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-source">Sumber Dana</Label>
                <select
                  id="exp-source"
                  value={expSource}
                  onChange={(e) => setExpSource(e.target.value as "kas" | "bank")}
                  className="w-full h-10 px-3 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] font-semibold text-[#0B2545]"
                >
                  <option value="kas">1-101 Kas Laci</option>
                  <option value="bank">1-102 Bank / Digital</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">Catatan Tambahan (Opsional)</Label>
              <Input
                id="exp-notes"
                type="text"
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
                placeholder="Contoh: Pembayaran tagihan PLN bulan berjalan"
                className="bg-[#F4F9FC]"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={submittingExp}
              className="w-full rounded-xl"
            >
              {submittingExp ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
              )}
              <span>Simpan Beban &amp; Posting Jurnal</span>
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
