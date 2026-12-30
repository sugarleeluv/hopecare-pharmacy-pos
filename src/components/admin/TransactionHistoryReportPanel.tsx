"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Printer,
  Search,
  Receipt,
  Package,
  Tag,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
import { formatIDR } from "@/lib/format";
import {
  ADMIN_PANEL_TRANSITION,
  IOS_SPRING_PILL,
} from "@/lib/admin-motion";
import { AdminClayKpiCard } from "./AdminClayKpiCard";

type HistoryType = "sales" | "purchases";

interface TransactionHistoryItem {
  no: number;
  date: string;
  invoiceNumber: string;
  supplierName?: string;
  branchName: string;
  productName: string;
  qty: number;
  unitPrice: number;
  discount: number;
  total: number;
  paymentMethod: string;
}

interface TransactionHistorySummary {
  totalTransactions: number;
  totalQty: number;
  totalDiscount: number;
  totalRevenue?: number;
  totalExpense?: number;
}

function getTodayWib(): string {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = nowWib.getUTCFullYear();
  const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDdMmYyyy(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function formatHumanDateId(yyyyMmDd: string): string {
  const d = new Date(`${yyyyMmDd}T12:00:00.000+07:00`);
  if (Number.isNaN(d.getTime())) return yyyyMmDd;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

interface TransactionHistoryReportPanelProps {
  refreshSignal?: number;
}

export function TransactionHistoryReportPanel({
  refreshSignal = 0,
}: TransactionHistoryReportPanelProps) {
  const { branches, showToast } = useHopeCare();

  const [historyType, setHistoryType] = useState<HistoryType>("sales");
  const [branchId, setBranchId] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayWib());
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  const [loading, setLoading] = useState<boolean>(false);
  const [items, setItems] = useState<TransactionHistoryItem[]>([]);
  const [summary, setSummary] = useState<TransactionHistorySummary>({
    totalTransactions: 0,
    totalQty: 0,
    totalDiscount: 0,
    totalRevenue: 0,
    totalExpense: 0,
  });

  const loadHistory = useCallback(async () => {
    const qs = new URLSearchParams({
      type: historyType,
      date: selectedDate,
      branchId,
    });
    if (search.trim()) qs.set("search", search.trim());
    const cacheKey = `tx-history:${qs.toString()}`;
    const cached = getSwrCache<{
      items: TransactionHistoryItem[];
      summary: TransactionHistorySummary;
    }>(cacheKey, { maxAgeMs: 60 * 1000 });

    if (cached) {
      setItems(cached.items);
      setSummary(cached.summary);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`/api/reports/transaction-history?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const nextItems = data.items || [];
        const nextSummary = data.summary || {
          totalTransactions: 0,
          totalQty: 0,
          totalDiscount: 0,
          totalRevenue: 0,
          totalExpense: 0,
        };
        setSwrCache(cacheKey, { items: nextItems, summary: nextSummary });
        setItems(nextItems);
        setSummary(nextSummary);
        setPage(1);
      } else if (!cached) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memuat histori transaksi", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [historyType, selectedDate, branchId, search, showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshSignal]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const paginatedItems = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    return items.slice(startIdx, startIdx + pageSize);
  }, [items, page]);

  const isSales = historyType === "sales";
  const grandTotalAmount = isSales ? summary.totalRevenue ?? 0 : summary.totalExpense ?? 0;
  const branchLabel =
    branchId === "all"
      ? "Semua Toko"
      : branches.find((b) => b.id === branchId)?.shortName || "Toko Terpilih";
  const reportTitle = `${
    isSales ? "Laporan Penjualan Harian" : "Laporan Pembelian Harian"
  } — ${formatHumanDateId(selectedDate)}`;

  const handleExportExcel = () => {
    if (items.length === 0) {
      showToast("Tidak ada data transaksi untuk diekspor", "error");
      return;
    }

    const headerRow = isSales
      ? [
          "No",
          "Tanggal",
          "No. Invoice",
          "Produk",
          "Qty",
          "Harga Satuan",
          "Diskon",
          "Total",
          "Metode Bayar",
        ]
      : [
          "No",
          "Tanggal",
          "No. Faktur",
          "Supplier PBF",
          "Produk",
          "Qty",
          "Harga Satuan",
          "Diskon",
          "Total",
          "Metode Bayar",
        ];

    const dataRows = items.map((it) =>
      isSales
        ? [
            it.no,
            formatDdMmYyyy(it.date),
            it.invoiceNumber,
            it.productName,
            it.qty,
            it.unitPrice,
            it.discount,
            it.total,
            it.paymentMethod,
          ]
        : [
            it.no,
            formatDdMmYyyy(it.date),
            it.invoiceNumber,
            it.supplierName || "-",
            it.productName,
            it.qty,
            it.unitPrice,
            it.discount,
            it.total,
            it.paymentMethod,
          ]
    );

    const totalRow = isSales
      ? [
          "TOTAL",
          "",
          "",
          "",
          summary.totalQty,
          "",
          summary.totalDiscount,
          grandTotalAmount,
          "",
        ]
      : [
          "TOTAL",
          "",
          "",
          "",
          "",
          summary.totalQty,
          "",
          summary.totalDiscount,
          grandTotalAmount,
          "",
        ];

    const sheetData = [
      ["HOPECARE APOTEK — PT HopeCare Farma Indonesia"],
      [reportTitle],
      [`Toko: ${branchLabel}`],
      [],
      headerRow,
      ...dataRows,
      totalRow,
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws["!cols"] = isSales
      ? [
          { wch: 6 },
          { wch: 13 },
          { wch: 24 },
          { wch: 30 },
          { wch: 8 },
          { wch: 15 },
          { wch: 14 },
          { wch: 16 },
          { wch: 16 },
        ]
      : [
          { wch: 6 },
          { wch: 13 },
          { wch: 22 },
          { wch: 24 },
          { wch: 28 },
          { wch: 8 },
          { wch: 15 },
          { wch: 14 },
          { wch: 16 },
          { wch: 18 },
        ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isSales ? "Penjualan" : "Pembelian");
    const filename = `HopeCare_${
      isSales ? "Laporan_Penjualan" : "Laporan_Pembelian"
    }_${selectedDate}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(`File Excel ${filename} berhasil diunduh`, "success");
  };

  const handlePrintPdf = () => {
    const win = window.open("", "_blank", "width=1024,height=768");
    if (!win) {
      showToast("Popup diblokir browser. Izinkan popup untuk Cetak PDF.", "error");
      return;
    }

    const esc = (s: string) =>
      String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const headersHtml = isSales
      ? `<th>No</th><th>Tanggal</th><th>No. Invoice</th><th>Produk</th><th style="text-align:right">Qty</th><th style="text-align:right">Harga Satuan</th><th style="text-align:right">Diskon</th><th style="text-align:right">Total</th><th>Metode Bayar</th>`
      : `<th>No</th><th>Tanggal</th><th>No. Faktur</th><th>Supplier PBF</th><th>Produk</th><th style="text-align:right">Qty</th><th style="text-align:right">Harga Satuan</th><th style="text-align:right">Diskon</th><th style="text-align:right">Total</th><th>Metode Bayar</th>`;

    const rowsHtml =
      items.length === 0
        ? `<tr><td colspan="${isSales ? 9 : 10}" style="text-align:center;padding:24px;color:#64748b">Tidak ada transaksi pada tanggal ini.</td></tr>`
        : items
            .map((it) =>
              isSales
                ? `<tr>
                    <td>${it.no}</td>
                    <td>${esc(formatDdMmYyyy(it.date))}</td>
                    <td>${esc(it.invoiceNumber)}</td>
                    <td>${esc(it.productName)}</td>
                    <td style="text-align:right">${it.qty}</td>
                    <td style="text-align:right">${esc(formatIDR(it.unitPrice))}</td>
                    <td style="text-align:right">${esc(formatIDR(it.discount))}</td>
                    <td style="text-align:right;font-weight:600">${esc(formatIDR(it.total))}</td>
                    <td>${esc(it.paymentMethod)}</td>
                  </tr>`
                : `<tr>
                    <td>${it.no}</td>
                    <td>${esc(formatDdMmYyyy(it.date))}</td>
                    <td>${esc(it.invoiceNumber)}</td>
                    <td>${esc(it.supplierName || "-")}</td>
                    <td>${esc(it.productName)}</td>
                    <td style="text-align:right">${it.qty}</td>
                    <td style="text-align:right">${esc(formatIDR(it.unitPrice))}</td>
                    <td style="text-align:right">${esc(formatIDR(it.discount))}</td>
                    <td style="text-align:right;font-weight:600">${esc(formatIDR(it.total))}</td>
                    <td>${esc(it.paymentMethod)}</td>
                  </tr>`
            )
            .join("");

    const totalRowHtml = isSales
      ? `<tr class="total-row">
          <td colspan="4">TOTAL</td>
          <td style="text-align:right">${summary.totalQty}</td>
          <td></td>
          <td style="text-align:right">${esc(formatIDR(summary.totalDiscount))}</td>
          <td style="text-align:right">${esc(formatIDR(grandTotalAmount))}</td>
          <td></td>
        </tr>`
      : `<tr class="total-row">
          <td colspan="5">TOTAL</td>
          <td style="text-align:right">${summary.totalQty}</td>
          <td></td>
          <td style="text-align:right">${esc(formatIDR(summary.totalDiscount))}</td>
          <td style="text-align:right">${esc(formatIDR(grandTotalAmount))}</td>
          <td></td>
        </tr>`;

    win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${esc(reportTitle)} - HopeCare Apotek</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 11px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B57D0; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 16px; font-weight: 800; color: #0B57D0; }
    .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    .title { font-size: 14px; font-weight: 700; margin-bottom: 4px; }
    .meta { font-size: 11px; color: #475569; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; }
    thead th { background: #0B57D0; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; font-size: 11px; }
    tbody td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    tr.total-row td { background: #f8fafc; font-weight: 700; border-top: 2px solid #cbd5e1; padding: 9px 10px; }
    .footer { margin-top: 16px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">HopeCare Apotek</div>
      <div class="sub">PT HopeCare Farma Indonesia · Portal Internal</div>
    </div>
    <div style="text-align:right">
      <div class="title">${esc(reportTitle)}</div>
      <div class="sub">Toko: ${esc(branchLabel)}</div>
    </div>
  </div>
  <div class="meta">
    Total Transaksi: <strong>${summary.totalTransactions}</strong> &nbsp;|&nbsp;
    Total Produk: <strong>${summary.totalQty} Pcs</strong> &nbsp;|&nbsp;
    Total Diskon: <strong>${esc(formatIDR(summary.totalDiscount))}</strong> &nbsp;|&nbsp;
    ${isSales ? "Total Pendapatan" : "Total Pengeluaran"}: <strong>${esc(formatIDR(grandTotalAmount))}</strong>
  </div>
  <table>
    <thead><tr>${headersHtml}</tr></thead>
    <tbody>${rowsHtml}${totalRowHtml}</tbody>
  </table>
  <div class="footer">
    <span>Dicetak dari Sistem Akuntansi &amp; Laporan HopeCare Apotek</span>
    <span>Tanggal Cetak: ${esc(formatDdMmYyyy(new Date().toISOString()))}</span>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Histori Transaksi</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Laporan riwayat transaksi penjualan dan pembelian apotek
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* 2 Sub-Tab Navigasi: Penjualan | Pembelian (Soft Pill Segmented Control) */}
      <LayoutGroup id="tx-history-subtabs">
        <div
          role="tablist"
          aria-label="Navigasi Histori Transaksi"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "sales", label: "Penjualan", icon: Receipt },
              { id: "purchases", label: "Pembelian", icon: Package },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = historyType === t.id;
            return (
              <motion.button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.975 }}
                onClick={() => {
                  setHistoryType(t.id);
                  setSearch("");
                  setPage(1);
                }}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tx-history-subtab-pill"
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

      {/* Main Editorial Card: Filter + 4 KPI + Tabel Laporan Harian + Pagination */}
      <motion.div
        key={historyType}
        initial={{ opacity: 0.92, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={ADMIN_PANEL_TRANSITION}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
      >
        {/* Filter Row */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Toko
              </label>
              <select
                aria-label="Toko"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 font-medium min-w-[175px] focus:outline-none focus:border-[#0B57D0]"
              >
                <option value="all">Semua Toko</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Tanggal
              </label>
              <input
                type="date"
                aria-label="Tanggal Laporan"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 font-medium tabular-nums focus:outline-none focus:border-[#0B57D0]"
              />
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isSales ? "Cari No. Invoice, Produk..." : "Cari No. Faktur, Supplier..."
              }
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
            />
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="px-4 sm:px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <AdminClayKpiCard
            label={isSales ? "Total Transaksi" : "Total Pembelian"}
            value={`${summary.totalTransactions} Transaksi`}
            variant="ice"
            icon={<Receipt className="w-4 h-4" />}
          />
          <AdminClayKpiCard
            label={isSales ? "Total Produk Terjual" : "Total Produk Dibeli"}
            value={`${summary.totalQty} Pcs`}
            variant="royal"
            icon={<Package className="w-4 h-4" />}
          />
          <AdminClayKpiCard
            label={isSales ? "Total Diskon" : "Total Diskon Supplier"}
            value={formatIDR(summary.totalDiscount)}
            variant="royal"
            icon={<Tag className="w-4 h-4" />}
          />
          <AdminClayKpiCard
            label={isSales ? "Total Pendapatan" : "Total Pengeluaran"}
            value={formatIDR(grandTotalAmount)}
            variant="navy"
            icon={<Wallet className="w-4 h-4" />}
          />
        </div>

        {/* Dynamic Report Table Title */}
        <div className="px-5 pb-3">
          <h3 className="text-sm font-bold text-slate-900">{reportTitle}</h3>
        </div>

        {/* Daily Report Table */}
        {loading && items.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
            <span>Memuat histori transaksi...</span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto admin-thin-scroll">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left py-3 px-4 w-12 font-medium">No</th>
                  <th className="text-left py-3 px-3 font-medium whitespace-nowrap">Tanggal</th>
                  <th className="text-left py-3 px-3 font-medium whitespace-nowrap">
                    {isSales ? "No. Invoice" : "No. Faktur"}
                  </th>
                  {!isSales && (
                    <th className="text-left py-3 px-3 font-medium whitespace-nowrap">
                      Supplier PBF
                    </th>
                  )}
                  <th className="text-left py-3 px-3 font-medium">Produk</th>
                  <th className="text-right py-3 px-3 font-medium w-16">Qty</th>
                  <th className="text-right py-3 px-3 font-medium whitespace-nowrap">
                    Harga Satuan
                  </th>
                  <th className="text-right py-3 px-3 font-medium">Diskon</th>
                  <th className="text-right py-3 px-3 font-medium">Total</th>
                  <th className="text-left py-3 px-4 font-medium whitespace-nowrap">
                    Metode Bayar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isSales ? 9 : 10}
                      className="py-10 text-center text-slate-400"
                    >
                      Tidak ada data transaksi pada tanggal {formatHumanDateId(selectedDate)}.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((it) => (
                    <tr key={`${it.invoiceNumber}-${it.no}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-600 tabular-nums">{it.no}</td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDdMmYyyy(it.date)}
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {it.invoiceNumber}
                      </td>
                      {!isSales && (
                        <td className="py-3 px-3 font-medium text-slate-800 whitespace-nowrap">
                          {it.supplierName || "-"}
                        </td>
                      )}
                      <td className="py-3 px-3 text-slate-800">{it.productName}</td>
                      <td className="py-3 px-3 text-right font-medium text-slate-900 tabular-nums">
                        {it.qty}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                        {formatIDR(it.unitPrice)}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                        {formatIDR(it.discount)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(it.total)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0B57D0] text-[11px] font-medium">
                          {it.paymentMethod}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#F8FAFC] border-t border-slate-200 font-bold text-slate-900">
                  <td colSpan={isSales ? 4 : 5} className="py-3 px-4">
                    TOTAL
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{summary.totalQty}</td>
                  <td className="py-3 px-3" />
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatIDR(summary.totalDiscount)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatIDR(grandTotalAmount)}
                  </td>
                  <td className="py-3 px-4" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Footer Pagination */}
        <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {items.length === 0
              ? "Menampilkan 0 transaksi"
              : `Menampilkan ${(page - 1) * pageSize + 1}–${Math.min(
                  page * pageSize,
                  items.length
                )} dari ${items.length} transaksi`}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setPage(pg)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer ${
                  page === pg
                    ? "bg-[#EFF6FF] text-[#0B57D0] border border-[#0B57D0]/30"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pg}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
