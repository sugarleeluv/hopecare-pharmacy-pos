"use client";

import React from "react";
import {
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Plus,
  Scale,
  TrendingUp,
  Landmark,
} from "lucide-react";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import type {
  BalanceSheetResponse,
  CashFlowResponse,
  GeneralJournalResponse,
  GeneralLedgerResponse,
  IncomeStatementResponse,
  TrialBalanceResponse,
} from "./reportTypes";

const REF_TYPES = [
  { id: "ALL", label: "Semua Tipe" },
  { id: "OPENING", label: "Saldo Awal (OPENING)" },
  { id: "SALE", label: "Penjualan (SALE)" },
  { id: "RETURN", label: "Retur (RETURN)" },
  { id: "RESTOCK", label: "Restock PBF (RESTOCK)" },
  { id: "EXPENSE", label: "Beban (EXPENSE)" },
  { id: "SHIFT_VARIANCE", label: "Selisih Shift (SHIFT_VARIANCE)" },
  { id: "CREDIT_PAYMENT", label: "Pelunasan Piutang (CREDIT_PAYMENT)" },
  { id: "CORRECTION", label: "Jurnal Koreksi (CORRECTION)" },
] as const;

/* ============================================================================
 * 1. JURNAL UMUM (GENERAL JOURNAL)
 * ========================================================================== */
export function GeneralJournalView({
  data,
  referenceType,
  onReferenceTypeChange,
}: {
  data: GeneralJournalResponse | null;
  referenceType: string;
  onReferenceTypeChange: (val: string) => void;
}) {
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900 text-sm">
              Jurnal Umum Kronologis ({data.summary.entryCount} Entri)
            </h4>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Total Debit: <strong className="text-slate-900">{formatIDR(data.summary.totalDebit)}</strong> •
              Total Kredit: <strong className="text-slate-900">{formatIDR(data.summary.totalCredit)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 print-hidden">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
              data.summary.isBalanced
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {data.summary.isBalanced ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>{data.summary.isBalanced ? "Seimbang" : "Tidak Seimbang"}</span>
          </span>

          <select
            value={referenceType}
            onChange={(e) => onReferenceTypeChange(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 font-semibold text-slate-900 outline-none focus:border-[#0B57D0]"
          >
            {REF_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left px-4 py-3 font-semibold">Tanggal</th>
                <th className="text-left px-4 py-3 font-semibold">No. Jurnal &amp; Tipe</th>
                <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                <th className="text-left px-4 py-3 font-semibold">Kode &amp; Nama Akun</th>
                <th className="text-right px-4 py-3 font-semibold">Debit</th>
                <th className="text-right px-4 py-3 font-semibold">Kredit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada entri jurnal pada rentang tanggal dan filter ini.
                  </td>
                </tr>
              ) : (
                data.entries.map((entry) => (
                  <React.Fragment key={entry.id}>
                    <tr className="bg-[#F8FAFC]/90 border-t border-slate-200">
                      <td className="px-4 py-2 text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateTimeWIB(entry.date)}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900">
                          {entry.entryNumber}
                        </span>
                        <span className="ml-2 px-2 py-0.5 rounded bg-[#EBF2FF] text-[#0B57D0] font-bold text-[10px]">
                          {entry.referenceType}
                        </span>
                        {entry.isCorrection && (
                          <span className="ml-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                            Koreksi
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-[11px] font-semibold text-[#0B57D0]">
                        {entry.branch.shortName}
                      </td>
                      <td colSpan={3} className="px-4 py-2 text-[11px] text-slate-600">
                        {entry.description}
                        {entry.createdBy ? ` • Oleh: ${entry.createdBy}` : ""}
                      </td>
                    </tr>
                    {entry.lines.map((line) => (
                      <tr key={line.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2" />
                        <td className="px-4 py-2" />
                        <td className="px-4 py-2" />
                        <td className="px-4 py-2">
                          <div className={line.credit > 0 ? "pl-5" : ""}>
                            <span className="font-mono font-semibold text-[#0B57D0] mr-2">
                              {line.account.code}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {line.account.name}
                            </span>
                            {line.memo && (
                              <p className="text-[11px] text-slate-400">{line.memo}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {line.debit > 0 ? formatIDR(line.debit) : "-"}
                        </td>
                        <td className="px-4 py-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {line.credit > 0 ? formatIDR(line.credit) : "-"}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))
              )}
            </tbody>
            {data.entries.length > 0 && (
              <tfoot>
                <tr className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 font-extrabold text-slate-900 tabular-nums">
                  <td colSpan={4} className="px-4 py-3 text-right">
                    TOTAL JURNAL UMUM
                  </td>
                  <td className="px-4 py-3 text-right">{formatIDR(data.summary.totalDebit)}</td>
                  <td className="px-4 py-3 text-right">{formatIDR(data.summary.totalCredit)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. BUKU BESAR PER AKUN (GENERAL LEDGER)
 * ========================================================================== */
export function GeneralLedgerView({
  data,
  accountCode,
  onAccountCodeChange,
}: {
  data: GeneralLedgerResponse | null;
  accountCode: string;
  onAccountCodeChange: (code: string) => void;
}) {
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-slate-900 text-sm">
            Buku Besar Akun{" "}
            {data.account ? `${data.account.code} — ${data.account.name}` : ""}
          </h4>
          {data.account && (
            <p className="text-[11px] text-slate-500">
              Kategori: <strong>{data.account.category}</strong> • Saldo Normal:{" "}
              <strong>{data.account.normalBalance}</strong>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 print-hidden">
          <label className="text-xs font-semibold text-slate-600">Pilih Akun COA:</label>
          <select
            value={accountCode || data.account?.code || "1-101"}
            onChange={(e) => onAccountCodeChange(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 font-bold text-slate-900 outline-none focus:border-[#0B57D0]"
          >
            {data.accounts.map((acc) => (
              <option key={acc.id} value={acc.code}>
                {acc.code} — {acc.name} ({acc.normalBalance})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left px-4 py-3 font-semibold">Tanggal</th>
                <th className="text-left px-4 py-3 font-semibold">No. Jurnal</th>
                <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                <th className="text-left px-4 py-3 font-semibold">Keterangan</th>
                <th className="text-right px-4 py-3 font-semibold">Debit</th>
                <th className="text-right px-4 py-3 font-semibold">Kredit</th>
                <th className="text-right px-4 py-3 font-semibold">Saldo Berjalan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-[#F8FAFC] font-bold text-slate-900">
                <td colSpan={4} className="px-4 py-2.5">
                  Saldo Awal Periode
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">-</td>
                <td className="px-4 py-2.5 text-right tabular-nums">-</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {formatIDR(data.openingBalance)}
                </td>
              </tr>

              {data.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada mutasi akun pada periode yang dipilih.
                  </td>
                </tr>
              ) : (
                data.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateTimeWIB(row.date)}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#0B57D0] whitespace-nowrap">
                      {row.entryNumber}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                      {row.branchName}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{row.description}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      {row.debit > 0 ? formatIDR(row.debit) : "-"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      {row.credit > 0 ? formatIDR(row.credit) : "-"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-extrabold text-slate-900">
                      {formatIDR(row.runningBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 font-extrabold text-slate-900 tabular-nums">
                <td colSpan={4} className="px-4 py-3 text-right">
                  TOTAL MUTASI &amp; SALDO AKHIR
                </td>
                <td className="px-4 py-3 text-right">{formatIDR(data.totalDebit)}</td>
                <td className="px-4 py-3 text-right">{formatIDR(data.totalCredit)}</td>
                <td className="px-4 py-3 text-right text-[#0B57D0]">
                  {formatIDR(data.closingBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. NERACA SALDO (TRIAL BALANCE)
 * ========================================================================== */
export function TrialBalanceView({ data }: { data: TrialBalanceResponse | null }) {
  if (!data) return null;

  return (
    <div className="space-y-4">
      {!data.totals.isBalanced ? (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-extrabold text-sm">
              PERINGATAN: Neraca Saldo Tidak Seimbang!
            </p>
            <p className="tabular-nums">
              Selisih Total Mutasi (Debit vs Kredit):{" "}
              <strong>{formatIDR(data.totals.mutationDiff)}</strong> • Selisih Saldo Akhir:{" "}
              <strong>{formatIDR(data.totals.endingDiff)}</strong>. Periksa entri jurnal
              atau buat jurnal koreksi.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold">Status Neraca Saldo: Seimbang (Balanced)</p>
              <p className="text-[11px] text-emerald-700 tabular-nums">
                Total Mutasi Debit &amp; Kredit sama sebesar {formatIDR(data.totals.totalDebit)}.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1">
            <Scale className="w-3.5 h-3.5" />
            Balanced (Selisih Rp 0)
          </span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left px-4 py-3 font-semibold">Kode</th>
                <th className="text-left px-4 py-3 font-semibold">Nama Akun COA</th>
                <th className="text-left px-4 py-3 font-semibold">Kategori</th>
                <th className="text-right px-4 py-3 font-semibold">Total Debit</th>
                <th className="text-right px-4 py-3 font-semibold">Total Kredit</th>
                <th className="text-right px-4 py-3 font-semibold">Saldo Akhir Debit</th>
                <th className="text-right px-4 py-3 font-semibold">Saldo Akhir Kredit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row) => (
                <tr key={row.accountId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0B57D0]">
                    {row.code}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{row.name}</td>
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                      {row.category}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatIDR(row.totalDebit)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatIDR(row.totalCredit)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                    {row.endingDebit > 0 ? formatIDR(row.endingDebit) : "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                    {row.endingCredit > 0 ? formatIDR(row.endingCredit) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 font-extrabold text-slate-900 tabular-nums">
                <td colSpan={3} className="px-4 py-3 text-right">
                  TOTAL NERACA SALDO
                </td>
                <td className="px-4 py-3 text-right">{formatIDR(data.totals.totalDebit)}</td>
                <td className="px-4 py-3 text-right">{formatIDR(data.totals.totalCredit)}</td>
                <td className="px-4 py-3 text-right text-[#0B57D0]">
                  {formatIDR(data.totals.endingDebit)}
                </td>
                <td className="px-4 py-3 text-right text-[#0B57D0]">
                  {formatIDR(data.totals.endingCredit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. LAPORAN LABA RUGI MULTI-STEP (INCOME STATEMENT)
 * ========================================================================== */
export function IncomeStatementView({
  data,
  branchTitle,
  onOpenExpenseModal,
}: {
  data: IncomeStatementResponse | null;
  branchTitle?: string;
  onOpenExpenseModal: () => void;
}) {
  if (!data) return null;
  const st = data.statement;
  const resolvedBranchTitle = branchTitle?.trim() || "Multi Cabang";

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#0B57D0] flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900 text-sm">
              Laporan Laba Rugi {resolvedBranchTitle}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenExpenseModal}
          className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold inline-flex items-center gap-1.5 print-hidden"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Beban Operasional</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
              <th className="text-left px-5 py-3 font-semibold">Pos Akun &amp; Komponen</th>
              <th className="text-left px-5 py-3 font-semibold">Kode COA</th>
              <th className="text-right px-5 py-3 font-semibold">Nilai (IDR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            <tr className="bg-[#F8FAFC]/70 font-bold text-slate-900">
              <td colSpan={3} className="px-5 py-2.5">
                PENDAPATAN USAHA
              </td>
            </tr>
            <tr>
              <td className="px-5 py-2.5 pl-8">Pendapatan Penjualan Bruto</td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">4-101</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                {formatIDR(st.salesRevenue)}
              </td>
            </tr>
            <tr>
              <td className="px-5 py-2.5 pl-8 text-slate-700">(-) Diskon Penjualan</td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">4-102</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                ({formatIDR(st.salesDiscount)})
              </td>
            </tr>
            <tr>
              <td className="px-5 py-2.5 pl-8 text-slate-700">(-) Retur Penjualan</td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">4-103</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                ({formatIDR(st.salesReturn)})
              </td>
            </tr>
            <tr className="bg-[#F8FAFC] font-extrabold text-slate-900">
              <td className="px-5 py-3">PENJUALAN BERSIH (NET SALES)</td>
              <td className="px-5 py-3" />
              <td className="px-5 py-3 text-right">{formatIDR(st.netSales)}</td>
            </tr>

            <tr>
              <td className="px-5 py-2.5 pl-8 text-slate-700">
                (-) Beban Pokok Penjualan / HPP Obat
              </td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">5-101</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                ({formatIDR(st.cogs)})
              </td>
            </tr>
            <tr className="bg-[#F4F8FF] font-extrabold text-[#0B57D0]">
              <td className="px-5 py-3">LABA KOTOR (GROSS PROFIT)</td>
              <td className="px-5 py-3" />
              <td className="px-5 py-3 text-right">{formatIDR(st.grossProfit)}</td>
            </tr>

            <tr className="bg-[#F8FAFC]/70 font-bold text-slate-900">
              <td colSpan={3} className="px-5 py-2.5">
                BEBAN OPERASIONAL &amp; PENYESUAIAN KAS
              </td>
            </tr>
            <tr>
              <td className="px-5 py-2.5 pl-8">(-) Beban Operasional Toko</td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">5-201</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                ({formatIDR(st.operatingExpenses)})
              </td>
            </tr>
            <tr>
              <td className="px-5 py-2.5 pl-8">
                (-) Selisih Kas Shift{" "}
                <span className="text-[11px] text-slate-400">
                  ({st.cashVariance < 0 ? "Lebih kas / pendapatan lain" : "Kurang kas"})
                </span>
              </td>
              <td className="px-5 py-2.5 font-mono text-[#0B57D0]">5-209</td>
              <td className="px-5 py-2.5 text-right font-semibold text-slate-700">
                {st.cashVariance >= 0
                  ? `(${formatIDR(st.cashVariance)})`
                  : `+${formatIDR(Math.abs(st.cashVariance))}`}
              </td>
            </tr>
            <tr
              className={`border-t-2 border-[#0B57D0]/20 font-extrabold text-sm ${
                st.netProfit >= 0
                  ? "bg-[#F4F8FF] text-[#0B57D0]"
                  : "bg-[#F8FAFC] text-slate-900"
              }`}
            >
              <td className="px-5 py-4">LABA BERSIH (NET PROFIT)</td>
              <td className="px-5 py-4" />
              <td className="px-5 py-4 text-right">{formatIDR(st.netProfit)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. NERACA (BALANCE SHEET)
 * ========================================================================== */
export function BalanceSheetView({ data }: { data: BalanceSheetResponse | null }) {
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
          data.totals.isBalanced
            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
            : "bg-rose-50 border-rose-300 text-rose-900"
        }`}
      >
        <div className="flex items-center gap-2.5">
          {data.totals.isBalanced ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <div>
            <p className="font-bold">
              {data.totals.isBalanced
                ? "Persamaan Akuntansi Terverifikasi: Total Aset = Total Kewajiban + Ekuitas"
                : "Peringatan: Total Aset tidak sama dengan Kewajiban + Ekuitas"}
            </p>
            <p className="text-[11px] opacity-85 tabular-nums">
              Posisi per tanggal {data.filters.asOfDate} • Selisih:{" "}
              <strong>{formatIDR(Math.abs(data.totals.difference))}</strong>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 font-bold px-3 py-1 rounded-full bg-white/80 border border-current/20">
          <Landmark className="w-3.5 h-3.5" />
          <span>Per {data.filters.asOfDate}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT: ASSETS */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 bg-[#0B57D0] text-white font-bold text-sm">
            ASET (AKTIVA)
          </div>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {data.assets.map((a) => (
                <tr key={a.code} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono font-semibold text-[#0B57D0] w-24">
                    {a.code}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-900">{a.name}</td>
                  <td className="px-5 py-3 text-right font-bold text-slate-900">
                    {formatIDR(a.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 font-extrabold text-slate-900 tabular-nums">
                <td colSpan={2} className="px-5 py-3.5">
                  TOTAL ASET
                </td>
                <td className="px-5 py-3.5 text-right text-sm text-[#0B57D0]">
                  {formatIDR(data.totals.totalAssets)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* RIGHT: LIABILITIES + EQUITY */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 bg-[#0B57D0] text-white font-bold text-sm">
              KEWAJIBAN &amp; EKUITAS (PASIVA)
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr className="bg-[#F8FAFC]/80 font-bold text-slate-900">
                  <td colSpan={3} className="px-5 py-2">
                    KEWAJIBAN (LIABILITIES)
                  </td>
                </tr>
                {data.liabilities.map((l) => (
                  <tr key={l.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono font-semibold text-[#0B57D0] w-24">
                      {l.code}
                    </td>
                    <td className="px-5 py-2.5 font-semibold text-slate-900">{l.name}</td>
                    <td className="px-5 py-2.5 text-right font-bold text-slate-900">
                      {formatIDR(l.balance)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td colSpan={2} className="px-5 py-2.5">
                    Total Kewajiban
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    {formatIDR(data.totals.totalLiabilities)}
                  </td>
                </tr>

                <tr className="bg-[#F8FAFC]/80 font-bold text-slate-900">
                  <td colSpan={3} className="px-5 py-2">
                    EKUITAS (EQUITY)
                  </td>
                </tr>
                {data.equityAccounts.map((e) => (
                  <tr key={e.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono font-semibold text-[#0B57D0] w-24">
                      {e.code}
                    </td>
                    <td className="px-5 py-2.5 font-semibold text-slate-900">{e.name}</td>
                    <td className="px-5 py-2.5 text-right font-bold text-slate-900">
                      {formatIDR(e.balance)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="px-5 py-2.5 font-mono font-semibold text-[#0B57D0]">LR</td>
                  <td className="px-5 py-2.5 font-semibold text-slate-900">
                    Laba / (Rugi) Periode Berjalan
                  </td>
                  <td className="px-5 py-2.5 text-right font-bold text-[#0B57D0]">
                    {formatIDR(data.currentPeriodEarnings)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td colSpan={2} className="px-5 py-2.5">
                    Total Ekuitas
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    {formatIDR(data.totals.totalEquity)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 px-5 py-3.5 flex justify-between items-center font-extrabold text-slate-900 tabular-nums">
            <span className="text-xs">TOTAL KEWAJIBAN + EKUITAS</span>
            <span className="text-sm text-[#0B57D0]">
              {formatIDR(data.totals.totalLiabilitiesAndEquity)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. LAPORAN ARUS KAS (CASH FLOW STATEMENT — GAYA KORPORAT NAVY)
 * ============================================================================ */
function formatAccountingCurrencyParts(value: number): {
  prefix: string;
  num: string;
} {
  const rounded = Math.round(value);
  if (rounded === 0) return { prefix: "Rp", num: "-" };
  const absFormatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rounded));
  return {
    prefix: rounded < 0 ? "-Rp" : "Rp",
    num: absFormatted,
  };
}

function formatDdMmYyyy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function CashFlowView({
  data,
  branchAddress,
}: {
  data: CashFlowResponse | null;
  branchAddress: string;
}) {
  if (!data) return null;
  const s = data.statement;

  const sections: Array<{
    title: string;
    items: Array<{ label: string; amount: number }>;
    subtotalLabel: string;
    subtotalAmount: number;
  }> = [
    {
      title: "AKTIVITAS OPERASI",
      items: s.operatingItems,
      subtotalLabel: "Arus kas bersih dari aktivitas operasional",
      subtotalAmount: s.netOperatingCash,
    },
    {
      title: "AKTIVITAS INVESTASI",
      items: s.investingItems,
      subtotalLabel: "Arus kas bersih dari aktivitas investasi",
      subtotalAmount: s.netInvestingCash,
    },
    {
      title: "AKTIVITAS PENDANAAN",
      items: s.financingItems,
      subtotalLabel: "Arus kas bersih dari aktivitas pendanaan",
      subtotalAmount: s.netFinancingCash,
    },
  ];

  const summaryRows = [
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
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden p-4 sm:p-6 space-y-3">
      {/* 1. Kop Resmi */}
      <div className="bg-[#1B365D] text-white py-4 px-5 flex items-center gap-4">
        <div className="h-16 rounded-xl overflow-hidden bg-white p-1 shrink-0 shadow-xs flex items-center justify-center">
          <img
            src="/logo-hopecare.jpeg"
            alt="Logo HopeCare Apotek"
            className="h-full w-auto object-contain"
          />
        </div>
        <div className="flex-1 text-center space-y-1 pr-0 sm:pr-16">
          <h2 className="text-base sm:text-lg font-extrabold tracking-wide">
            HOPECARE APOTEK
          </h2>
          <p className="text-xs text-white/90">
            (Layanan Apotek &amp; Kesehatan Multi-Cabang)
          </p>
          <p className="text-[11px] text-white/85">{branchAddress}</p>
        </div>
      </div>

      <div className="border-t border-slate-300" />

      {/* 2. Judul Laporan */}
      <div className="bg-[#1B365D] text-white text-center py-2.5 px-4">
        <h3 className="text-sm sm:text-base font-extrabold tracking-wider uppercase">
          LAPORAN ARUS KAS
        </h3>
      </div>

      {/* 3. Bar Periode */}
      <div className="flex flex-wrap items-center gap-2 text-xs pb-2 border-b border-slate-300">
        <span className="bg-[#1B365D] text-white font-bold px-4 py-1.5 min-w-[140px]">
          PERIODE
        </span>
        <span className="bg-[#EEF3F9] text-[#0F172A] px-4 py-1.5 tabular-nums font-medium">
          {formatDdMmYyyy(data.filters.startDate)}
        </span>
        <span className="font-bold text-[#0F172A] px-1">SD</span>
        <span className="bg-[#EEF3F9] text-[#0F172A] px-4 py-1.5 tabular-nums font-medium">
          {formatDdMmYyyy(data.filters.endDate)}
        </span>
      </div>

      {/* 4. Sectioned Table */}
      <div className="space-y-4 text-xs">
        {sections.map((sec, secIdx) => (
          <table key={sec.title} className="w-full border-collapse">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left px-3 py-2 font-medium">
                  {sec.title}
                </th>
                <th className="text-left px-3 py-2 font-medium w-48">
                  {secIdx === 0 ? "JUMLAH" : ""}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sec.items.map((item) => {
                const { prefix, num } = formatAccountingCurrencyParts(item.amount);
                return (
                  <tr key={item.label}>
                    <td className="px-4 py-1.5 text-[#0F172A]">{item.label}</td>
                    <td className="px-3 py-1.5 w-48">
                      <div className="flex items-center justify-between tabular-nums text-[#0F172A]">
                        <span className="w-8 text-left">{prefix}</span>
                        <span className="text-right font-medium">{num}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#E8EEF5] font-bold text-[#0F172A]">
                <td className="px-4 py-2">{sec.subtotalLabel}</td>
                <td className="px-3 py-2 w-48">
                  {(() => {
                    const { prefix, num } = formatAccountingCurrencyParts(
                      sec.subtotalAmount
                    );
                    return (
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="w-8 text-left">{prefix}</span>
                        <span className="text-right">{num}</span>
                      </div>
                    );
                  })()}
                </td>
              </tr>
            </tbody>
          </table>
        ))}

        {/* 5. Grand Total Summary Block */}
        <table className="w-full border-collapse">
          <tbody>
            {summaryRows.map((sr) => {
              const { prefix, num } = formatAccountingCurrencyParts(sr.amount);
              return (
                <tr key={sr.label} className="bg-[#1B365D] text-white font-bold">
                  <td className="px-3 py-2">{sr.label}</td>
                  <td className="px-3 py-2 w-48">
                    <div className="flex items-center justify-between tabular-nums">
                      <span className="w-8 text-left">{prefix}</span>
                      <span className="text-right">{num}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
