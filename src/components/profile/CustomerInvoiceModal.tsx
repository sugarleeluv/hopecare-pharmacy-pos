"use client";

import React, { useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatAccountingParts } from "@/lib/pdf-report";
import {
  exportCustomerInvoicePdf,
  formatInvoiceDateTimeWib,
  getInvoiceDeliveryLabel,
  getInvoicePaymentLabel,
  getInvoiceStatusLabel,
  resolveInvoiceItemTotal,
  resolveInvoiceSubtotal,
  type CustomerInvoiceData,
} from "@/lib/pdf-invoice";

interface CustomerInvoiceModalProps {
  invoice: CustomerInvoiceData | null;
  open: boolean;
  onClose: () => void;
  onDownloadError?: (message: string) => void;
}

function formatRpCell(amount: number): string {
  const { prefix, numberText } = formatAccountingParts(amount);
  return `${prefix} ${numberText}`;
}

export function CustomerInvoiceModal({
  invoice,
  open,
  onClose,
  onDownloadError,
}: CustomerInvoiceModalProps) {
  const [downloading, setDownloading] = useState(false);

  if (!invoice) return null;

  const subtotal = resolveInvoiceSubtotal(invoice);
  const discount = Math.max(0, Math.round(invoice.discount || 0));
  const shippingFee = Math.max(0, Math.round(invoice.shippingFee || 0));
  const packagingFee = Math.max(0, Math.round(invoice.packagingFee || 0));
  const taxAmount = Math.max(0, Math.round(invoice.taxAmount || 0));
  const shippingAddress =
    invoice.deliveryMethod.toUpperCase() === "GOSEND"
      ? (invoice.shippingAddress || invoice.deliveryAddress || "").trim()
      : "";

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await exportCustomerInvoicePdf(invoice);
    } catch {
      onDownloadError?.("Gagal membuat file PDF invoice. Silakan coba lagi.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90dvh] flex flex-col p-0 overflow-hidden gap-0">
        <DialogHeader className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 pr-12 print-hidden">
          <DialogTitle className="text-sm font-bold text-slate-900">
            Invoice Transaksi Resmi
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 font-mono">
            {invoice.invoiceNumber}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable Corporate Invoice Preview (Matches Admin Laporan Keuangan Template) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100">
          <div className="bg-white border border-slate-300 shadow-xs rounded-md overflow-hidden text-slate-900">
            <div className="p-4 sm:p-6 space-y-3">
              {/* 1. Kop Resmi Navy */}
              <div className="bg-[#1B365D] text-white px-4 py-3.5 flex items-center gap-4">
                <div className="w-14 h-14 rounded-lg bg-white p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src="/logo-hopecare.webp"
                    alt="HopeCare Apotek"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex-1 text-center pr-0 sm:pr-14">
                  <h2 className="text-base sm:text-lg font-extrabold tracking-wide leading-tight">
                    HOPECARE APOTEK
                  </h2>
                  <p className="text-[11px] text-blue-100 mt-0.5">
                    (Layanan Apotek &amp; Kesehatan Multi-Cabang)
                  </p>
                  <p className="text-[10px] text-blue-100/90 mt-1 line-clamp-1">
                    {invoice.branch?.address || "Semarang & Yogyakarta, Indonesia"}
                  </p>
                </div>
              </div>

              <div className="h-px bg-slate-300" />

              {/* 2. Title Banner Navy */}
              <div className="bg-[#1B365D] text-white py-2 px-3 text-center">
                <p className="text-xs sm:text-sm font-bold tracking-wider uppercase">
                  INVOICE TRANSAKSI RESMI
                </p>
              </div>

              {/* 3. Metadata Grid (Navy Label + #EEF3F9 Value) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    NO. INVOICE
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 font-mono truncate">
                    {invoice.invoiceNumber}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    TANGGAL
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 tabular-nums truncate">
                    {formatInvoiceDateTimeWib(invoice.createdAt)}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    PELANGGAN
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 truncate">
                    {invoice.customerName || "-"}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    STATUS
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 font-semibold truncate">
                    {getInvoiceStatusLabel(invoice.status)}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    CABANG
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 truncate">
                    {invoice.branch?.name ||
                      invoice.branch?.shortName ||
                      "HopeCare Apotek"}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                    METODE
                  </span>
                  <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 truncate">
                    {getInvoiceDeliveryLabel(invoice.deliveryMethod)} &bull;{" "}
                    {getInvoicePaymentLabel(invoice.paymentMethod)}
                  </span>
                </div>
                {shippingAddress && (
                  <div className="flex sm:col-span-2">
                    <span className="w-28 shrink-0 bg-[#1B365D] text-white font-bold px-2.5 py-1.5">
                      ALAMAT
                    </span>
                    <span className="flex-1 bg-[#EEF3F9] text-slate-900 px-2.5 py-1.5 leading-relaxed">
                      {shippingAddress}
                    </span>
                  </div>
                )}
              </div>

              {/* 4. Sectioned Items Table */}
              <div className="pt-1 overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-[#1B365D] text-white">
                      <th className="text-left px-3 py-2 font-bold uppercase tracking-wide">
                        Rincian Obat &amp; Produk
                      </th>
                      <th className="text-center px-2 py-2 font-bold uppercase whitespace-nowrap">
                        Qty
                      </th>
                      <th className="text-right px-3 py-2 font-bold uppercase whitespace-nowrap">
                        Harga Satuan
                      </th>
                      <th className="text-right px-3 py-2 font-bold uppercase whitespace-nowrap">
                        Jumlah
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-slate-200/80 text-slate-900"
                      >
                        <td className="px-3 py-2 font-medium">{item.productName}</td>
                        <td className="px-2 py-2 text-center tabular-nums whitespace-nowrap">
                          {item.unit ? `${item.qty} ${item.unit}` : item.qty}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                          {formatRpCell(item.unitSellPrice || 0)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-medium whitespace-nowrap">
                          {formatRpCell(resolveInvoiceItemTotal(item))}
                        </td>
                      </tr>
                    ))}

                    <tr className="bg-[#E8EEF5] border-b border-slate-300/70 font-semibold text-slate-900">
                      <td colSpan={3} className="px-3 py-1.5">
                        Subtotal Produk
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatRpCell(subtotal)}
                      </td>
                    </tr>
                    {discount > 0 && (
                      <tr className="bg-[#E8EEF5] border-b border-slate-300/70 font-semibold text-slate-900">
                        <td colSpan={3} className="px-3 py-1.5">
                          Diskon / Promo
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRpCell(-discount)}
                        </td>
                      </tr>
                    )}
                    {shippingFee > 0 && (
                      <tr className="bg-[#E8EEF5] border-b border-slate-300/70 font-semibold text-slate-900">
                        <td colSpan={3} className="px-3 py-1.5">
                          Ongkos Kirim (
                          {invoice.deliveryMethod.toUpperCase() === "GOSEND"
                            ? "GoSend"
                            : "Pick Up"}
                          )
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRpCell(shippingFee)}
                        </td>
                      </tr>
                    )}
                    {packagingFee > 0 && (
                      <tr className="bg-[#E8EEF5] border-b border-slate-300/70 font-semibold text-slate-900">
                        <td colSpan={3} className="px-3 py-1.5">
                          Biaya Pengemasan
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRpCell(packagingFee)}
                        </td>
                      </tr>
                    )}
                    {taxAmount > 0 && (
                      <tr className="bg-[#E8EEF5] border-b border-slate-300/70 font-semibold text-slate-900">
                        <td colSpan={3} className="px-3 py-1.5">
                          PPN (11%)
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRpCell(taxAmount)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#1B365D] text-white font-bold text-xs">
                      <td colSpan={3} className="px-3 py-2.5 uppercase tracking-wide">
                        Total Pembayaran
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {formatRpCell(invoice.totalSales)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* 5. Policy & Signature */}
              <div className="bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-800">
                Catatan Kebijakan: Barang yang sudah dibeli tidak dapat dikembalikan.
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[10px] text-slate-500">
                <p>
                  Dicetak otomatis oleh Sistem HOPECARE APOTEK (IDR). Dokumen ini sah
                  sebagai bukti transaksi resmi.
                </p>
                <div className="text-center sm:min-w-[200px] text-slate-900">
                  <p className="text-slate-600">Apoteker Penanggung Jawab,</p>
                  <div className="h-10" />
                  <div className="border-t border-slate-300 pt-1">
                    <p className="font-bold text-[11px]">
                      {invoice.branch?.pharmacistName || "Apoteker HopeCare Apotek"}
                    </p>
                    {invoice.branch?.siaNumber && (
                      <p className="text-[10px] text-slate-500">
                        SIA: {invoice.branch.siaNumber}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="px-5 py-3.5 border-t border-slate-200 bg-white print-hidden gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </Button>
          <Button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadPdf()}
            className="bg-[#0B57D0] hover:bg-[#0842A0] text-white"
          >
            {downloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{downloading ? "Menyiapkan PDF..." : "Unduh PDF"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
