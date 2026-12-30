"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Boxes,
  Lock,
  Unlock,
  Plus,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FilePenLine,
} from "lucide-react";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
import type {
  AccountDTO,
  PeriodRowDTO,
  SalesSummaryResponse,
  StockCardResponse,
  StockReportResponse,
} from "./reportTypes";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/* ============================================================================
 * 6. LAPORAN PENJUALAN (SALES SUMMARY — 4 SUB-TABS)
 * ========================================================================== */
export function SalesSummaryView({
  data,
  subTab,
  onSubTabChange,
}: {
  data: SalesSummaryResponse | null;
  subTab: "branch" | "cashier" | "payment" | "classification";
  onSubTabChange: (tab: "branch" | "cashier" | "payment" | "classification") => void;
}) {
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Total Transaksi</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
            {data.totals.txCount} Nota
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Omzet Bruto</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
            {formatIDR(data.totals.grossSales)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Omzet Bersih</p>
          <p className="text-lg font-extrabold text-[#0B57D0] tabular-nums mt-1">
            {formatIDR(data.totals.netSales)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Estimasi Laba Kotor</p>
          <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatIDR(data.totals.estimatedGrossProfit)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit print-hidden">
        {(
          [
            { id: "branch", label: "Per Cabang" },
            { id: "cashier", label: "Per Kasir" },
            { id: "payment", label: "Per Metode Bayar" },
            { id: "classification", label: "Per Golongan Obat" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSubTabChange(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              subTab === t.id
                ? "bg-[#0B57D0] text-white"
                : "text-slate-600 hover:bg-[#F8FAFC]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          {subTab === "branch" && (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                  <th className="text-right px-4 py-3 font-semibold">Transaksi</th>
                  <th className="text-right px-4 py-3 font-semibold">Omzet Bruto</th>
                  <th className="text-right px-4 py-3 font-semibold">Diskon</th>
                  <th className="text-right px-4 py-3 font-semibold">Retur</th>
                  <th className="text-right px-4 py-3 font-semibold">Omzet Bersih</th>
                  <th className="text-right px-4 py-3 font-semibold">Est. Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.byBranch.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Belum ada transaksi penjualan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.byBranch.map((b) => (
                    <tr key={b.branchId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {b.branchName}{" "}
                        <span className="text-[11px] font-mono text-slate-400">
                          ({b.branchCode})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">{b.txCount}</td>
                      <td className="px-4 py-3 text-right">{formatIDR(b.grossSales)}</td>
                      <td className="px-4 py-3 text-right text-rose-600">
                        -{formatIDR(b.discount)}
                      </td>
                      <td className="px-4 py-3 text-right text-rose-600">
                        -{formatIDR(b.returns)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#0B57D0]">
                        {formatIDR(b.netSales)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {formatIDR(b.estimatedGrossProfit)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {subTab === "cashier" && (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-semibold">Nama Kasir / Kanal</th>
                  <th className="text-right px-4 py-3 font-semibold">Jumlah Transaksi</th>
                  <th className="text-right px-4 py-3 font-semibold">Omzet Bruto</th>
                  <th className="text-right px-4 py-3 font-semibold">Diskon</th>
                  <th className="text-right px-4 py-3 font-semibold">Total Penjualan Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.byCashier.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Belum ada data penjualan per kasir pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.byCashier.map((c) => (
                    <tr key={c.cashierName} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">{c.cashierName}</td>
                      <td className="px-4 py-3 text-right">{c.txCount}</td>
                      <td className="px-4 py-3 text-right">{formatIDR(c.grossSales)}</td>
                      <td className="px-4 py-3 text-right text-rose-600">
                        -{formatIDR(c.discount)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#0B57D0]">
                        {formatIDR(c.netSales)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {subTab === "payment" && (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-semibold">Metode Pembayaran</th>
                  <th className="text-right px-4 py-3 font-semibold">Jumlah Transaksi</th>
                  <th className="text-right px-4 py-3 font-semibold">Omzet Bruto</th>
                  <th className="text-right px-4 py-3 font-semibold">Penjualan Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.byPaymentMethod.map((p) => (
                  <tr key={p.paymentMethod} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-slate-200 font-mono text-[11px]">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">{p.txCount}</td>
                    <td className="px-4 py-3 text-right">{formatIDR(p.grossSales)}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-[#0B57D0]">
                      {formatIDR(p.netSales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === "classification" && (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-semibold">Golongan Obat / Produk</th>
                  <th className="text-right px-4 py-3 font-semibold">Unit Terjual</th>
                  <th className="text-right px-4 py-3 font-semibold">Penjualan Bruto</th>
                  <th className="text-right px-4 py-3 font-semibold">HPP</th>
                  <th className="text-right px-4 py-3 font-semibold">Est. Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.byClassification.map((cls) => (
                  <tr key={cls.classification} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {cls.classification}
                    </td>
                    <td className="px-4 py-3 text-right">{cls.qtySold}</td>
                    <td className="px-4 py-3 text-right">{formatIDR(cls.grossSales)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatIDR(cls.cogs)}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                      {formatIDR(cls.estimatedGrossProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. LAPORAN STOK & KARTU STOK (STOCK REPORT & STOCK CARD)
 * ========================================================================== */
export function StockAndCardView({
  subTab,
  onSubTabChange,
  stockReport,
  stockCard,
  selectedProductId,
  onProductIdChange,
}: {
  subTab: "valuation" | "card";
  onSubTabChange: (tab: "valuation" | "card") => void;
  stockReport: StockReportResponse | null;
  stockCard: StockCardResponse | null;
  selectedProductId: string;
  onProductIdChange: (productId: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit print-hidden">
          <button
            type="button"
            onClick={() => onSubTabChange("valuation")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              subTab === "valuation"
                ? "bg-[#0B57D0] text-white"
                : "text-slate-600 hover:bg-[#F8FAFC]"
            }`}
          >
            Saldo &amp; Nilai Persediaan
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange("card")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              subTab === "card"
                ? "bg-[#0B57D0] text-white"
                : "text-slate-600 hover:bg-[#F8FAFC]"
            }`}
          >
            Kartu Stok per Produk
          </button>
        </div>

        {subTab === "card" && stockCard && (
          <div className="flex items-center gap-2 print-hidden">
            <label className="text-xs font-semibold text-slate-600">Pilih Produk:</label>
            <select
              value={selectedProductId || stockCard.product?.id || ""}
              onChange={(e) => onProductIdChange(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-900 outline-none focus:border-[#0B57D0]"
            >
              {stockCard.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} ({p.unit})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB A: SALDO & NILAI PERSEDIAAN */}
      {subTab === "valuation" && stockReport && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500">Total Unit Fisik</p>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                {stockReport.summary.totalQty} Unit ({stockReport.summary.totalSku} Baris)
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500">
                Nilai Persediaan Fisik
              </p>
              <p className="text-lg font-extrabold text-[#0B57D0] tabular-nums mt-1">
                {formatIDR(stockReport.summary.totalValuation)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500">
                Saldo Buku Besar (1-104)
              </p>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                {formatIDR(stockReport.summary.ledgerInventoryBalance)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500">
                Selisih Fisik vs Buku (1-104)
              </p>
              <p
                className={`text-lg font-extrabold tabular-nums mt-1 ${
                  stockReport.summary.variance === 0 ? "text-emerald-700" : "text-amber-600"
                }`}
              >
                {formatIDR(stockReport.summary.variance)}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                    <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                    <th className="text-left px-4 py-3 font-semibold">SKU &amp; Nama Produk</th>
                    <th className="text-left px-4 py-3 font-semibold">Batch &amp; Exp</th>
                    <th className="text-right px-4 py-3 font-semibold">Stok Fisik</th>
                    <th className="text-right px-4 py-3 font-semibold">HPP Satuan</th>
                    <th className="text-right px-4 py-3 font-semibold">Nilai Persediaan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {stockReport.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-[#0B57D0]">
                        {r.branchName}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-slate-900">{r.productName}</p>
                        <p className="text-[11px] text-slate-500">
                          {r.sku} • {r.unit} • {r.category}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-600">
                        {r.batchNo} • {r.expiryDate}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold">
                        <span
                          className={
                            r.stockQty === 0
                              ? "text-rose-600"
                              : r.isLowStock
                              ? "text-amber-600"
                              : "text-slate-900"
                          }
                        >
                          {r.stockQty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">{formatIDR(r.unitCost)}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-slate-900">
                        {formatIDR(r.valuation)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F8FAFC] border-t-2 border-[#0B57D0]/20 font-extrabold text-slate-900 tabular-nums">
                    <td colSpan={3} className="px-4 py-3 text-right">
                      TOTAL NILAI ASET PERSEDIAAN
                    </td>
                    <td className="px-4 py-3 text-right">{stockReport.summary.totalQty}</td>
                    <td className="px-4 py-3" />
                    <td className="px-4 py-3 text-right text-[#0B57D0]">
                      {formatIDR(stockReport.summary.totalValuation)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB B: KARTU STOK PER PRODUK */}
      {subTab === "card" && stockCard && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[#0B57D0]" />
              <span className="font-bold text-slate-900">
                Kartu Stok:{" "}
                {stockCard.product
                  ? `${stockCard.product.sku} — ${stockCard.product.name} (${stockCard.product.unit})`
                  : "-"}
              </span>
            </div>
            <div className="flex items-center gap-4 tabular-nums text-[11px]">
              <span>
                Saldo Awal: <strong className="text-slate-900">{stockCard.openingQty}</strong>
              </span>
              <span>
                Masuk: <strong className="text-emerald-700">+{stockCard.totalIn}</strong>
              </span>
              <span>
                Keluar: <strong className="text-rose-600">-{stockCard.totalOut}</strong>
              </span>
              <span>
                Saldo Akhir: <strong className="text-[#0B57D0]">{stockCard.closingQty}</strong>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-semibold">Tanggal</th>
                  <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                  <th className="text-left px-4 py-3 font-semibold">Tipe Mutasi</th>
                  <th className="text-left px-4 py-3 font-semibold">Referensi &amp; Catatan</th>
                  <th className="text-right px-4 py-3 font-semibold">Masuk</th>
                  <th className="text-right px-4 py-3 font-semibold">Keluar</th>
                  <th className="text-right px-4 py-3 font-semibold">HPP Satuan</th>
                  <th className="text-right px-4 py-3 font-semibold">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr className="bg-[#F8FAFC] font-bold text-slate-900">
                  <td colSpan={4} className="px-4 py-2.5">
                    Saldo Awal Periode
                  </td>
                  <td className="px-4 py-2.5 text-right">-</td>
                  <td className="px-4 py-2.5 text-right">-</td>
                  <td className="px-4 py-2.5 text-right">-</td>
                  <td className="px-4 py-2.5 text-right">{stockCard.openingQty}</td>
                </tr>
                {stockCard.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada mutasi stok produk pada periode dan filter cabang ini.
                    </td>
                  </tr>
                ) : (
                  stockCard.rows.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                        {formatDateTimeWIB(m.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#0B57D0]">
                        {m.branchName}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-900 font-bold text-[10px]">
                          {m.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {m.referenceId ? (
                          <span className="font-mono font-semibold text-slate-900 mr-1.5">
                            [{m.referenceId}]
                          </span>
                        ) : null}
                        {m.notes || "-"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                        {m.qtyIn > 0 ? `+${m.qtyIn}` : "-"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-rose-600">
                        {m.qtyOut > 0 ? `-${m.qtyOut}` : "-"}
                      </td>
                      <td className="px-4 py-2.5 text-right">{formatIDR(m.unitCost)}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-slate-900">
                        {m.runningQty}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 8. PENUTUPAN PERIODE & JURNAL KOREKSI (PERIODS & CORRECTION)
 * ========================================================================== */
interface CorrectionLineDraft {
  accountCode: string;
  debit: string;
  credit: string;
  memo: string;
}

export function PeriodsAndCorrectionView({
  periods,
  accounts,
  branches,
  defaultBranchId,
  onSuccess,
  showToast,
}: {
  periods: PeriodRowDTO[];
  accounts: AccountDTO[];
  branches: Array<{ id: string; code: string; shortName: string }>;
  defaultBranchId: string;
  onSuccess: () => void;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [closingTarget, setClosingTarget] = useState<PeriodRowDTO | null>(null);
  const [submittingClose, setSubmittingClose] = useState(false);
  const [reopeningKey, setReopeningKey] = useState<string | null>(null);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrBranchId, setCorrBranchId] = useState(defaultBranchId);
  const [corrDate, setCorrDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [corrRefNote, setCorrRefNote] = useState("");
  const [corrDescription, setCorrDescription] = useState("");
  const [corrLines, setCorrLines] = useState<CorrectionLineDraft[]>([
    { accountCode: "5-201", debit: "", credit: "0", memo: "" },
    { accountCode: "1-101", debit: "0", credit: "", memo: "" },
  ]);
  const [submittingCorr, setSubmittingCorr] = useState(false);

  const totalCorrDebit = corrLines.reduce(
    (s, l) => s + Math.max(0, Math.round(Number(l.debit) || 0)),
    0
  );
  const totalCorrCredit = corrLines.reduce(
    (s, l) => s + Math.max(0, Math.round(Number(l.credit) || 0)),
    0
  );
  const isCorrBalanced = totalCorrDebit > 0 && totalCorrDebit === totalCorrCredit;

  const handleConfirmClosePeriod = async () => {
    if (!closingTarget) return;
    setSubmittingClose(true);
    try {
      const res = await fetch("/api/admin/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: closingTarget.branchId,
          year: closingTarget.year,
          month: closingTarget.month,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menutup periode akuntansi", "error");
        return;
      }
      showToast(data.message, "success");
      setClosingTarget(null);
      onSuccess();
    } catch {
      showToast("Gagal menghubungi server penutupan periode", "error");
    } finally {
      setSubmittingClose(false);
    }
  };

  const handleReopenPeriod = async (p: PeriodRowDTO) => {
    const key = `${p.branchId}-${p.year}-${p.month}`;
    if (reopeningKey) return;
    setReopeningKey(key);
    try {
      const res = await fetch("/api/admin/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: p.branchId,
          year: p.year,
          month: p.month,
          action: "reopen",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal membuka kembali periode akuntansi", "error");
        return;
      }
      showToast(data.message, "success");
      onSuccess();
    } catch {
      showToast("Gagal menghubungi server pembukaan periode", "error");
    } finally {
      setReopeningKey(null);
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCorrBalanced) {
      showToast("Total Debit dan Kredit jurnal koreksi harus sama dan > Rp 0", "error");
      return;
    }
    if (corrDescription.trim().length < 5) {
      showToast("Isi deskripsi alasan koreksi minimal 5 karakter", "error");
      return;
    }

    setSubmittingCorr(true);
    try {
      const res = await fetch("/api/admin/journals/correction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: corrBranchId || defaultBranchId,
          date: corrDate,
          referenceNote: corrRefNote.trim() || null,
          description: corrDescription.trim(),
          lines: corrLines.map((l) => ({
            accountCode: l.accountCode,
            debit: Math.max(0, Math.round(Number(l.debit) || 0)),
            credit: Math.max(0, Math.round(Number(l.credit) || 0)),
            memo: l.memo.trim() || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan jurnal koreksi", "error");
        return;
      }
      showToast(data.message, "success");
      setCorrectionOpen(false);
      setCorrRefNote("");
      setCorrDescription("");
      setCorrLines([
        { accountCode: "5-201", debit: "", credit: "0", memo: "" },
        { accountCode: "1-101", debit: "0", credit: "", memo: "" },
      ]);
      onSuccess();
    } catch {
      showToast("Gagal menghubungi server jurnal koreksi", "error");
    } finally {
      setSubmittingCorr(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-slate-900 text-sm">
            Manajemen Periode Akuntansi &amp; Kunci Jurnal
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Periode berstatus <strong>CLOSED</strong> mengunci seluruh transaksi penjualan,
            retur, restock, dan beban baru pada bulan tersebut via{" "}
            <code className="font-mono text-[#0B57D0]">assertPeriodOpen</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCorrBranchId(defaultBranchId || branches[0]?.id || "");
            setCorrectionOpen(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold inline-flex items-center gap-1.5 print-hidden"
        >
          <FilePenLine className="w-4 h-4 text-[#0B57D0]" />
          <span>Buat Jurnal Koreksi</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left px-4 py-3 font-semibold">Periode Bulan</th>
                <th className="text-left px-4 py-3 font-semibold">Cabang</th>
                <th className="text-center px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold">Ditutup Oleh &amp; Waktu</th>
                <th className="text-right px-4 py-3 font-semibold print-hidden">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.map((p) => {
                const monthLabel = `${MONTH_NAMES[p.month - 1] ?? p.month} ${p.year}`;
                return (
                  <tr
                    key={`${p.branchId}-${p.year}-${p.month}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3 font-bold text-slate-900">{monthLabel}</td>
                    <td className="px-4 py-3 font-semibold text-[#0B57D0]">
                      {p.branchName}{" "}
                      <span className="text-[11px] font-mono text-slate-400">
                        ({p.branchCode})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {p.status === "CLOSED" ? (
                        <Badge variant="danger" className="text-[10px]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          CLOSED (TERKUNCI)
                        </Badge>
                      ) : (
                        <Badge variant="success" className="text-[10px]">
                          <Unlock className="w-3 h-3" aria-hidden="true" />
                          OPEN
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#475569] tabular-nums">
                      {p.closedAt
                        ? `${p.closedBy || "Sistem"} • ${formatDateTimeWIB(p.closedAt)}`
                        : "Belum ditutup"}
                    </td>
                    <td className="px-4 py-3 text-right print-hidden">
                      {p.status === "OPEN" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setClosingTarget(p)}
                          className="border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]/70"
                        >
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>Tutup Periode</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={reopeningKey === `${p.branchId}-${p.year}-${p.month}`}
                          onClick={() => void handleReopenPeriod(p)}
                          className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        >
                          <Unlock className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {reopeningKey === `${p.branchId}-${p.year}-${p.month}`
                              ? "Membuka..."
                              : "Buka Kembali"}
                          </span>
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONFIRM CLOSE PERIOD MODAL (shadcn AlertDialog) */}
      <AlertDialog
        open={Boolean(closingTarget)}
        onOpenChange={(open) => !open && setClosingTarget(null)}
      >
        {closingTarget && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <AlertDialogTitle>
                    Tutup Periode {MONTH_NAMES[closingTarget.month - 1]} {closingTarget.year}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Cabang <strong>{closingTarget.branchName}</strong> akan dikunci oleh{" "}
                    <code className="font-mono text-[#0B57D0]">assertPeriodOpen</code>. Seluruh
                    transaksi penjualan, retur, dan restock pada bulan tersebut tidak dapat
                    diubah lagi. Perbaikan selanjutnya hanya dapat dilakukan lewat{" "}
                    <strong>Jurnal Koreksi</strong> di periode aktif.
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={submittingClose}
                onClick={() => setClosingTarget(null)}
              >
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={submittingClose}
                onClick={(e) => {
                  e.preventDefault();
                  handleConfirmClosePeriod();
                }}
              >
                {submittingClose && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Ya, Kunci Periode</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>

      {/* CORRECTION JOURNAL MODAL (shadcn Dialog) */}
      <Dialog open={correctionOpen} onOpenChange={setCorrectionOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0]">
            <DialogTitle className="text-sm font-bold text-slate-900">
              Buat Jurnal Koreksi Resmi (isCorrection: true)
            </DialogTitle>
            <DialogDescription className="text-[11px] text-[#475569]">
              Mencatat jurnal penyesuaian/koreksi seimbang tanpa menghapus riwayat lama
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitCorrection} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="corr-branch">Cabang</Label>
                  <select
                    id="corr-branch"
                    value={corrBranchId}
                    onChange={(e) => setCorrBranchId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-semibold text-slate-900"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="corr-date">Tanggal Koreksi</Label>
                  <Input
                    id="corr-date"
                    type="date"
                    required
                    value={corrDate}
                    onChange={(e) => setCorrDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="corr-ref">Ref. Periode Dikoreksi</Label>
                  <Input
                    id="corr-ref"
                    type="text"
                    value={corrRefNote}
                    onChange={(e) => setCorrRefNote(e.target.value)}
                    placeholder="Contoh: Periode Nov 2026"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="corr-desc">Deskripsi &amp; Alasan Koreksi</Label>
                <Input
                  id="corr-desc"
                  type="text"
                  required
                  value={corrDescription}
                  onChange={(e) => setCorrDescription(e.target.value)}
                  placeholder="Contoh: Penyesuaian klasifikasi beban listrik bulan sebelumnya"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    Baris Jurnal Debit &amp; Kredit
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() =>
                      setCorrLines((prev) => [
                        ...prev,
                        { accountCode: accounts[0]?.code || "1-101", debit: "0", credit: "0", memo: "" },
                      ])
                    }
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Tambah Baris</span>
                  </Button>
                </div>

                {corrLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-[#F8FAFC] p-2.5 rounded-xl border border-[#E2E8F0]"
                  >
                    <select
                      value={line.accountCode}
                      onChange={(e) =>
                        setCorrLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, accountCode: e.target.value } : row
                          )
                        )
                      }
                      className="col-span-5 h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] font-semibold text-slate-900"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.code}>
                          {acc.code} — {acc.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min={0}
                      placeholder="Debit"
                      value={line.debit}
                      onChange={(e) =>
                        setCorrLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, debit: e.target.value } : row
                          )
                        )
                      }
                      className="col-span-3 h-8 px-2.5 rounded-lg text-right font-bold tabular-nums"
                    />
                    <Input
                      type="number"
                      min={0}
                      placeholder="Kredit"
                      value={line.credit}
                      onChange={(e) =>
                        setCorrLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, credit: e.target.value } : row
                          )
                        )
                      }
                      className="col-span-3 h-8 px-2.5 rounded-lg text-right font-bold tabular-nums"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={corrLines.length <= 2}
                      onClick={() =>
                        setCorrLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-[#B91C1C] hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>

              <div
                className={`p-3 rounded-xl border flex items-center justify-between tabular-nums ${
                  isCorrBalanced
                    ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                    : "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]"
                }`}
              >
                <div className="flex items-center gap-2">
                  {isCorrBalanced ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-bold">
                    {isCorrBalanced
                      ? "Jurnal Koreksi Seimbang"
                      : "Total Debit dan Kredit harus sama (> Rp 0)"}
                  </span>
                </div>
                <span className="font-bold">
                  Dr {formatIDR(totalCorrDebit)} / Cr {formatIDR(totalCorrCredit)}
                </span>
              </div>
            </div>

            <DialogFooter className="px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCorrectionOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submittingCorr || !isCorrBalanced}
              >
                {submittingCorr && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>Posting Jurnal Koreksi</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export { BarChart3 };
