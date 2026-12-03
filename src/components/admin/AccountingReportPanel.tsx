"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Wallet,
  TrendingUp,
  PieChart,
  BadgeDollarSign,
  CheckCircle2,
  X,
  Check,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";

interface JournalRowDTO {
  id: string;
  journalRef: string;
  branchId: string;
  entryDate: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  description: string;
  entryType: string;
  branch?: { code: string; shortName: string };
}

interface AccountingReportDTO {
  scope: string;
  cashflow: {
    openingBalance: number;
    cashBalance: number;
    bankBalance: number;
    cashInflows: number;
    cashOutflows: number;
    endingBalance: number;
  };
  profitAndLoss: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
  };
  balanceSummary: {
    inventoryValuation: number;
    inventoryLedgerBalance: number;
    accountsPayable: number;
    totalSkuCount: number;
    lowStockCount: number;
  };
  trialBalance: {
    totalDebit: number;
    totalCredit: number;
    isBalanced: boolean;
  };
  journals: JournalRowDTO[];
}

interface AccountingReportPanelProps {
  refreshSignal?: number;
}

const EXPENSE_CATEGORIES = [
  "Listrik & Air PLN/PDAM Cabang",
  "Gaji & Insentif Apoteker / Staf",
  "Plastik Klip & Label Etiket Obat",
  "Ongkir Kurir Pengantaran Lokal",
  "Kebersihan & Perlengkapan Apotek",
  "Biaya Internet & POS Cloud",
];

export function AccountingReportPanel({ refreshSignal = 0 }: AccountingReportPanelProps) {
  const { user, branches, activeBranch, showToast } = useHopeCare();
  const isSuperAdmin = user?.role === "super_admin";

  const [branchFilter, setBranchFilter] = useState<string>("active");
  const [entryTypeFilter, setEntryTypeFilter] = useState<string>("all");
  const [report, setReport] = useState<AccountingReportDTO | null>(null);
  const [loading, setLoading] = useState(false);

  // Operational Expense Modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expBranchId, setExpBranchId] = useState("");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("150000");
  const [expSource, setExpSource] = useState<"kas" | "bank">("kas");
  const [expNotes, setExpNotes] = useState("");
  const [submittingExp, setSubmittingExp] = useState(false);

  const effectiveBranchId =
    branchFilter === "all"
      ? "all"
      : branchFilter === "active"
      ? activeBranch?.id || "all"
      : branchFilter;

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/accounting/reports?branchId=${encodeURIComponent(effectiveBranchId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data: AccountingReportDTO = await res.json();
        setReport(data);
      }
    } finally {
      setLoading(false);
    }
  }, [effectiveBranchId]);

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshSignal]);

  const openExpenseModal = () => {
    setExpBranchId(activeBranch?.id || branches[0]?.id || "");
    setExpenseOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expBranchId || amt <= 0) {
      showToast("Nominal beban operasional harus lebih dari 0", "error");
      return;
    }

    setSubmittingExp(true);
    try {
      const res = await fetch("/api/accounting/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: expBranchId,
          category: expCategory,
          amount: amt,
          paymentSource: expSource,
          notes: expNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mencatat biaya operasional", "error");
        return;
      }

      setExpenseOpen(false);
      setExpNotes("");
      await loadReports();
      showToast(data.message, "success");
    } finally {
      setSubmittingExp(false);
    }
  };

  const filteredJournals = (report?.journals || []).filter(
    (j) => entryTypeFilter === "all" || j.entryType === entryTypeFilter
  );

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cleanwhite p-5 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h3 className="font-black text-navy text-lg">
            Pencatatan Akuntansi Simpel Otomatis (Metode Perpetual)
          </h3>
          <p className="text-xs text-slate-500">
            Real-time Auto-Journaling dari transaksi Web Checkout, Kasir POS, Restock PBF,
            &amp; Beban Operasional
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isSuperAdmin ? (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="text-xs px-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-bold focus:outline-none"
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
            <span className="text-xs px-3 py-2.5 rounded-xl bg-softblue border border-royal/20 text-royal font-bold">
              Laporan Cabang: {activeBranch?.shortName}
            </span>
          )}

          <button
            type="button"
            onClick={openExpenseModal}
            className="px-4 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-cyan font-bold text-xs shadow-sm transition flex items-center gap-2"
          >
            <BadgeDollarSign className="w-4 h-4 text-cyan" />
            <span>+ Catat Biaya Operasional</span>
          </button>

          <button
            type="button"
            onClick={loadReports}
            className="p-2.5 rounded-xl bg-softblue hover:bg-royal/10 text-royal transition"
            title="Refresh laporan"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3 FINANCIAL SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Buku Kas Harian */}
        <div className="bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-extrabold text-royal uppercase tracking-wide">
              Buku Kas Harian (Cashflow)
            </span>
            <Wallet className="w-4 h-4 text-royal" />
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Saldo Awal Kas &amp; Bank:</span>
              <span className="font-bold text-navy tabular-nums">
                {formatIDR(report?.cashflow.openingBalance ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Kas Tunai (1-101 Laci POS):</span>
              <span className="font-bold text-navy tabular-nums">
                {formatIDR(report?.cashflow.cashBalance ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Bank / Digital (1-102 QRIS/VA):</span>
              <span className="font-bold text-navy tabular-nums">
                {formatIDR(report?.cashflow.bankBalance ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700 pt-1">
              <span>(+) Kas Masuk Penjualan:</span>
              <span className="font-bold tabular-nums">
                + {formatIDR(report?.cashflow.cashInflows ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-rose-600">
              <span>(-) Kas Keluar (Stok + Beban):</span>
              <span className="font-bold tabular-nums">
                - {formatIDR(report?.cashflow.cashOutflows ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-black text-navy pt-2 border-t border-slate-200">
              <span>Saldo Akhir Kas &amp; Bank:</span>
              <span className="text-royal tabular-nums">
                {formatIDR(report?.cashflow.endingBalance ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Laporan Laba Rugi Simpel */}
        <div className="bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-extrabold text-royal uppercase tracking-wide">
              Laporan Laba Rugi Simpel (P&amp;L)
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Pendapatan Penjualan (4-101):</span>
              <span className="font-bold text-navy tabular-nums">
                {formatIDR(report?.profitAndLoss.revenue ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>(-) Harga Pokok / HPP (5-101):</span>
              <span className="font-bold text-rose-600 tabular-nums">
                ({formatIDR(report?.profitAndLoss.cogs ?? 0)})
              </span>
            </div>
            <div className="flex justify-between text-slate-800 font-bold pt-1.5 border-t border-slate-100">
              <span>= Laba Kotor (Gross Profit):</span>
              <span className="text-emerald-700 tabular-nums">
                {formatIDR(report?.profitAndLoss.grossProfit ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>(-) Beban Operasional (6-101):</span>
              <span className="font-bold text-rose-600 tabular-nums">
                ({formatIDR(report?.profitAndLoss.operatingExpenses ?? 0)})
              </span>
            </div>
            <div className="flex justify-between text-sm font-black text-navy pt-2 border-t border-slate-200">
              <span>= Laba Bersih (Net Profit):</span>
              <span
                className={`tabular-nums ${
                  (report?.profitAndLoss.netProfit ?? 0) >= 0
                    ? "text-emerald-600"
                    : "text-rose-600"
                }`}
              >
                {formatIDR(report?.profitAndLoss.netProfit ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Valuasi Persediaan & Utang Dagang */}
        <div className="bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-extrabold text-royal uppercase tracking-wide">
              Valuasi Persediaan &amp; Kewajiban
            </span>
            <PieChart className="w-4 h-4 text-cyan" />
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 bg-softblue rounded-xl border border-royal/10">
              <span className="text-slate-500 block text-[11px]">
                Total Valuasi Persediaan Cabang (1-103)
              </span>
              <span className="text-lg font-black text-navy block mt-0.5 tabular-nums">
                {formatIDR(report?.balanceSummary.inventoryValuation ?? 0)}
              </span>
              <span className="text-[10px] text-slate-500">
                &Sigma; (Stok Tersedia &times; Harga Beli HPP)
              </span>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-100">
              <span className="text-rose-700 block text-[11px] font-semibold">
                Utang Dagang PBF Tempo (2-101)
              </span>
              <span className="text-lg font-black text-rose-800 block mt-0.5 tabular-nums">
                {formatIDR(report?.balanceSummary.accountsPayable ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* JURNAL UMUM OTOMATIS (DOUBLE-ENTRY GENERAL LEDGER) */}
      <div className="bg-cleanwhite rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-black text-navy text-sm">
              Jurnal Umum Otomatis (Double-Entry Perpetual Ledger)
            </h4>
            <p className="text-xs text-slate-500">
              COA Ringkas: 1-101 Kas | 1-102 Bank | 1-103 Persediaan | 2-101 Utang | 4-101
              Penjualan | 5-101 HPP | 6-101 Beban
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={entryTypeFilter}
              onChange={(e) => setEntryTypeFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold"
            >
              <option value="all">Semua Tipe Jurnal</option>
              <option value="sales">Penjualan (4-101)</option>
              <option value="cogs">HPP &amp; Persediaan (5-101)</option>
              <option value="restock">Pembelian Restock PBF</option>
              <option value="expense">Beban Operasional (6-101)</option>
              <option value="opening">Saldo Awal</option>
            </select>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1 ${
                report?.trialBalance.isBalanced
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {report?.trialBalance.isBalanced ? "Trial Balance: BALANCED" : "Unbalanced"}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-softblue text-navy font-bold uppercase tracking-wider text-[11px] sticky top-0 border-b border-slate-200 z-10">
              <tr>
                <th className="p-3.5">Ref &amp; Waktu</th>
                <th className="p-3.5">Cabang</th>
                <th className="p-3.5">Keterangan Jurnal</th>
                <th className="p-3.5">Kode &amp; Nama Akun (COA)</th>
                <th className="p-3.5 text-right">Debit (Rp)</th>
                <th className="p-3.5 text-right">Kredit (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJournals.map((j) => (
                <tr key={j.id} className="hover:bg-softblue/60 transition">
                  <td className="p-3.5">
                    <span className="font-mono font-extrabold text-navy block">
                      {j.journalRef}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatDateTimeWIB(j.entryDate)}
                    </span>
                  </td>
                  <td className="p-3.5 font-semibold text-slate-600">
                    {j.branch?.shortName ?? "-"}
                  </td>
                  <td className="p-3.5 text-slate-700">{j.description}</td>
                  <td className="p-3.5 font-bold text-royal">
                    <span className="font-mono text-navy mr-1.5">{j.accountCode}</span>
                    {j.accountName}
                  </td>
                  <td
                    className={`p-3.5 text-right font-mono tabular-nums ${
                      j.debit > 0 ? "text-navy font-bold" : "text-slate-300"
                    }`}
                  >
                    {j.debit > 0 ? formatIDR(j.debit) : "-"}
                  </td>
                  <td
                    className={`p-3.5 text-right font-mono tabular-nums ${
                      j.credit > 0 ? "text-navy font-bold" : "text-slate-300"
                    }`}
                  >
                    {j.credit > 0 ? formatIDR(j.credit) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
            {report && (
              <tfoot className="bg-navy text-white font-mono font-bold text-xs sticky bottom-0">
                <tr>
                  <td colSpan={4} className="p-3.5 font-sans">
                    Total Akumulasi Neraca Saldo ({report.journals.length} baris jurnal)
                  </td>
                  <td className="p-3.5 text-right text-cyan tabular-nums">
                    {formatIDR(report.trialBalance.totalDebit)}
                  </td>
                  <td className="p-3.5 text-right text-cyan tabular-nums">
                    {formatIDR(report.trialBalance.totalCredit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* OPERATIONAL EXPENSE MODAL */}
      {expenseOpen && (
        <div className="fixed inset-0 z-[70] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-cleanwhite rounded-3xl shadow-2xl max-w-md w-full border border-royal/20 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-navy text-cyan flex items-center justify-center">
                  <BadgeDollarSign className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-navy text-base">
                    Catat Biaya Operasional Toko
                  </h3>
                  <p className="text-xs text-slate-500">
                    Auto-Jurnal: Dr 6-101 Beban Operasional / Cr Kas atau Bank
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpenseOpen(false)}
                className="p-1 text-slate-400 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-navy block mb-1">Cabang *</label>
                <select
                  value={expBranchId}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setExpBranchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold disabled:opacity-70"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">
                  Jenis Beban Operasional *
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">Nominal (Rp) *</label>
                <input
                  type="number"
                  min={1000}
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-black text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">
                  Sumber Pembayaran *
                </label>
                <select
                  value={expSource}
                  onChange={(e) => setExpSource(e.target.value as "kas" | "bank")}
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold"
                >
                  <option value="kas">Kas Tunai Laci POS (1-101)</option>
                  <option value="bank">Bank / Kas Digital (1-102)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Misal: Tagihan listrik bulan November 2026"
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy"
                />
              </div>

              <button
                type="submit"
                disabled={submittingExp}
                className="w-full py-3.5 rounded-xl bg-navy hover:bg-navy-light text-cyan font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submittingExp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Posting Jurnal Beban (6-101)</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
