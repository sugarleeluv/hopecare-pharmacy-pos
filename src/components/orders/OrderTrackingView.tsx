"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  PackageCheck,
  Clock,
  CheckCircle2,
  Truck,
  Store,
  CalendarClock,
  ReceiptText,
  MessageSquare,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  Pill,
  ChevronRight,
  XCircle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface OrderItemDTO {
  id: string;
  productName: string;
  unit: string;
  qty: number;
  unitSellPrice: number;
  lineTotalSales: number;
  imageUrl?: string | null;
}

interface OrderDTO {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  shippingAddress?: string | null;
  clinicalNotes?: string | null;
  deliveryMethod: string;
  paymentMethod: string;
  subtotal: number;
  discount?: number;
  shippingFee: number;
  packagingFee: number;
  totalSales: number;
  status: string;
  createdAt: string;
  branch?: {
    id: string;
    name: string;
    shortName: string;
    address: string;
  };
  items: OrderItemDTO[];
}

const STEPS = [
  { key: "received", label: "Pesanan Diterima", desc: "Terkonfirmasi cabang" },
  { key: "preparing", label: "Disiapkan Apoteker", desc: "Skrining & pengemasan" },
  { key: "ready", label: "Siap Ambil / Dikirim", desc: "Menuju alamat / kasir" },
  { key: "completed", label: "Selesai", desc: "Pesanan diterima pasien" },
];

function getStepIndex(status: string): number {
  const s = (status || "").toLowerCase();
  if (s === "completed") return 3;
  if (s === "ready") return 2;
  if (s === "preparing" || s === "processing") return 1;
  return 0;
}

function getOrderStatusMeta(status: string): {
  label: string;
  textClass: string;
  badgeClass: string;
} {
  const s = (status || "").toLowerCase();
  if (s === "completed") {
    return {
      label: "Selesai",
      textClass: "text-emerald-600",
      badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    };
  }
  if (s === "ready") {
    return {
      label: "Siap Ambil / Dikirim",
      textClass: "text-[#0B57D0]",
      badgeClass: "bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE]",
    };
  }
  if (s === "preparing" || s === "processing") {
    return {
      label: "Disiapkan",
      textClass: "text-[#0B57D0]",
      badgeClass: "bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE]",
    };
  }
  if (s === "scheduled_next_day") {
    return {
      label: "Terjadwal",
      textClass: "text-amber-600",
      badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
    };
  }
  if (s === "cancelled") {
    return {
      label: "Dibatalkan",
      textClass: "text-rose-600",
      badgeClass: "bg-rose-50 text-rose-700 border border-rose-200",
    };
  }
  return {
    label: "Pesanan Diterima",
    textClass: "text-amber-600",
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
  };
}

function getShortDeliveryLabel(method: string): string {
  const m = (method || "").toUpperCase();
  if (m === "PICKUP" || m === "PICKUP_STORE") return "Pick Up";
  if (m === "GOSEND" || m === "INSTANT_COURIER") return "GoSend";
  if (m === "SCHEDULED") return "Terjadwal";
  return "Apotek";
}

function getDeliveryLabel(method: string) {
  if (method === "PICKUP") return "Pick Up — Ambil di Apotek";
  if (method === "GOSEND") return "GoSend — Kirim ke Alamat";
  if (method === "instant_courier") return "Kurir Instan Medis Lokal (< 1 Jam)";
  if (method === "pickup_store") return "Ambil di Apotek (Click & Collect)";
  if (method === "scheduled") return "Pengiriman Terjadwal (Besok 08:00 WIB)";
  return "Layanan Apotek";
}

function getPaymentLabel(method: string) {
  const norm = method.toUpperCase();
  if (norm === "QRIS" || norm === "QRIS_POS") return "QRIS";
  if (norm === "CASH" || norm === "CASH_COUNTER" || norm === "CASH_POS") {
    return "Cash / Tunai";
  }
  const map: Record<string, string> = {
    va_bank: "Virtual Account Bank",
    e_wallet: "E-Wallet Digital",
  };
  return map[method] || norm;
}

interface OrderTrackingViewProps {
  embedded?: boolean;
  initialInvoice?: string;
}

export function OrderTrackingView({
  embedded = false,
  initialInvoice: initialInvoiceProp,
}: OrderTrackingViewProps = {}) {
  const searchParams = useSearchParams();
  const initialInvoice =
    initialInvoiceProp !== undefined
      ? initialInvoiceProp
      : searchParams.get("invoice") || "";
  const { activeBranch, openChat } = useHopeCare();

  const [invoiceQuery, setInvoiceQuery] = useState(initialInvoice);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);

  const fetchOrders = useCallback(
    async (exactInvoice?: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ channel: "web_online" });
        const inv = (exactInvoice ?? invoiceQuery).trim();
        if (inv) {
          qs.set("invoiceNumber", inv);
        } else if (!embedded && activeBranch?.id) {
          qs.set("branchId", activeBranch.id);
        }

        const res = await fetch(`/api/transactions?${qs.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setOrders(data.transactions || []);
        } else {
          setOrders([]);
        }
      } finally {
        setLoading(false);
      }
    },
    [activeBranch?.id, embedded, invoiceQuery]
  );

  useEffect(() => {
    if (initialInvoice) {
      setInvoiceQuery(initialInvoice);
      void fetchOrders(initialInvoice);
    } else if (embedded || activeBranch?.id) {
      setInvoiceQuery("");
      void fetchOrders("");
    }
  }, [initialInvoice, embedded, activeBranch?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchOrders(invoiceQuery);
  };

  const innerContent = (
    <div className={embedded ? "space-y-5" : "max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6"}>
      {/* Header & Search */}
      <div
        className={
          embedded
            ? "space-y-4"
            : "bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {!embedded && (
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0B57D0] hover:text-[#0842A0] mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Katalog Obat</span>
              </Link>
            )}
            {embedded ? (
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Status Pesanan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pantau progres penyiapan dan pengiriman pesanan Anda secara real-time.
                </p>
              </div>
            ) : (
              <h1 className="text-2xl font-black text-slate-900">
                Lacak Pesanan
              </h1>
            )}
          </div>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE] font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Segarkan Status</span>
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#0B57D0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={invoiceQuery}
              onChange={(e) => setInvoiceQuery(e.target.value)}
              placeholder="Masukkan nomor invoice atau kosongkan untuk melihat semua pesanan..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/20 focus:border-[#0B57D0]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold text-xs transition shrink-0 cursor-pointer"
          >
            Cari Invoice
          </button>
          {invoiceQuery && (
            <button
              type="button"
              onClick={() => {
                setInvoiceQuery("");
                void fetchOrders("");
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs shrink-0 cursor-pointer"
            >
              Tampilkan Semua
            </button>
          )}
        </form>
      </div>

        {/* Orders List */}
        {loading ? (
          <div className="bg-white rounded-3xl p-10 text-center text-xs text-slate-400 border border-slate-200">
            Memuat status pesanan Anda...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
            <ReceiptText className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-extrabold text-slate-900 text-base">
              Pesanan Tidak Ditemukan
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Pastikan nomor invoice yang Anda masukkan sudah benar atau silakan mulai
              berbelanja obat di katalog kami.
            </p>
            <Link
              href="/katalog"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-extrabold text-xs shadow-sm transition"
            >
              Belanja Obat Sekarang
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const statusMeta = getOrderStatusMeta(order.status);
              const firstItem = order.items[0];
              const extraCount = Math.max(0, order.items.length - 1);

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="w-full text-left rounded-xl border border-slate-200/90 bg-white overflow-hidden hover:border-[#0B57D0]/40 hover:shadow-xs transition cursor-pointer"
                >
                  {/* Top Row: Branch & Date | Clean Status */}
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs">
                      <Store
                        className="w-3.5 h-3.5 text-[#0B57D0] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-900 truncate">
                        HopeCare {order.branch?.shortName ?? activeBranch?.shortName ?? "Apotek"}
                      </span>
                      <span className="text-slate-300 hidden sm:inline">&middot;</span>
                      <span className="text-[11px] text-slate-500 hidden sm:inline tabular-nums shrink-0">
                        {formatDateTimeWIB(order.createdAt)}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-semibold uppercase tracking-wide shrink-0 ${statusMeta.textClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* Middle Row: Thumbnail + First Item + Chevron */}
                  <div className="px-4 py-3.5 flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-[#F8FAFC] border border-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                      {firstItem?.imageUrl ? (
                        <img
                          src={firstItem.imageUrl}
                          alt={firstItem.productName}
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Pill className="w-5 h-5 text-slate-300" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] sm:text-sm font-medium text-slate-900 truncate">
                        {firstItem?.productName ?? order.invoiceNumber}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {firstItem ? `x${firstItem.qty}` : ""}
                        {extraCount > 0 ? ` · +${extraCount} produk lainnya` : ""}
                        {firstItem ? " · " : ""}
                        {getShortDeliveryLabel(order.deliveryMethod)} &middot;{" "}
                        {getPaymentLabel(order.paymentMethod)}
                      </p>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Footer Strip: Total & Detail Prompt */}
                  <div className="px-4 py-2.5 bg-[#FAFCFF] border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      <span>Total Pesanan:</span>
                      <span className="ml-1.5 text-sm font-bold text-[#0B57D0] tabular-nums">
                        {formatIDR(order.totalSales)}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#0B57D0] inline-flex items-center gap-0.5">
                      <span>Lihat Detail</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* DETAIL STATUS PESANAN MODAL */}
        <Dialog
          open={Boolean(selectedOrder)}
          onOpenChange={(open) => !open && setSelectedOrder(null)}
        >
          {selectedOrder && (() => {
            const stepIdx = getStepIndex(selectedOrder.status);
            const isScheduled =
              selectedOrder.status.toLowerCase() === "scheduled_next_day";
            const isCancelled =
              selectedOrder.status.toLowerCase() === "cancelled";
            const statusMeta = getOrderStatusMeta(selectedOrder.status);
            const rawAddress =
              selectedOrder.shippingAddress || selectedOrder.deliveryAddress || "";
            const displayAddress = rawAddress
              .replace(/^Pick\s*Up\s*[-–—]\s*/i, "")
              .trim();

            return (
              <DialogContent className="sm:max-w-2xl max-h-[88dvh] flex flex-col p-0 overflow-hidden gap-0">
                <DialogHeader className="px-5 py-4 border-b border-slate-100 bg-white pr-12">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="text-sm sm:text-base font-bold text-slate-900">
                      Detail Status Pesanan
                    </DialogTitle>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      {isScheduled
                        ? "Diproses Besok 08:00 WIB"
                        : statusMeta.label}
                    </span>
                  </div>
                  <DialogDescription className="text-xs text-slate-500 mt-1">
                    <span className="font-mono font-semibold text-slate-700">
                      {selectedOrder.invoiceNumber}
                    </span>{" "}
                    &middot; {formatDateTimeWIB(selectedOrder.createdAt)} &middot;{" "}
                    {selectedOrder.branch?.shortName ?? activeBranch?.shortName ?? "HopeCare"}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
                  {/* 4-Step Progress Tracker */}
                  {isCancelled ? (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-center gap-2.5 text-xs text-rose-700 font-medium">
                      <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>Pesanan ini telah dibatalkan.</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {STEPS.map((st, idx) => {
                        const reached = idx <= stepIdx;
                        const current = idx === stepIdx;
                        return (
                          <div
                            key={st.key}
                            className={`p-3 rounded-xl border text-xs transition ${
                              current
                                ? "bg-[#EFF6FF] border-[#0B57D0] text-[#0B57D0]"
                                : reached
                                ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                                : "bg-white border-slate-200 text-slate-400"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-semibold">
                              {reached ? (
                                <CheckCircle2
                                  className={`w-4 h-4 shrink-0 ${
                                    current ? "text-[#0B57D0]" : "text-emerald-600"
                                  }`}
                                />
                              ) : (
                                <Clock className="w-4 h-4 shrink-0 text-slate-300" />
                              )}
                              <span className="truncate text-[11px] sm:text-xs">
                                {st.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Delivery & Payment Card */}
                  <div className="rounded-xl bg-white border border-slate-200/90 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        {selectedOrder.deliveryMethod === "PICKUP" ||
                        selectedOrder.deliveryMethod === "pickup_store" ? (
                          <Store className="w-4 h-4 text-[#0B57D0]" />
                        ) : selectedOrder.deliveryMethod === "scheduled" ? (
                          <CalendarClock className="w-4 h-4 text-[#0B57D0]" />
                        ) : (
                          <Truck className="w-4 h-4 text-[#0B57D0]" />
                        )}
                        <span>{getDeliveryLabel(selectedOrder.deliveryMethod)}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#0B57D0] tabular-nums whitespace-nowrap">
                        Ongkir: {formatIDR(selectedOrder.shippingFee ?? 0)}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Penerima:{" "}
                      <strong className="text-slate-900">
                        {selectedOrder.customerName}
                      </strong>
                      {selectedOrder.customerPhone &&
                      selectedOrder.customerPhone.trim() !== "" &&
                      selectedOrder.customerPhone.trim() !== "-"
                        ? ` (${selectedOrder.customerPhone.trim()})`
                        : ""}
                    </p>
                    {displayAddress && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {displayAddress}
                      </p>
                    )}
                    <div className="pt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        Pembayaran: {getPaymentLabel(selectedOrder.paymentMethod)}
                      </span>
                    </div>
                  </div>

                  {/* Full Product Breakdown Card */}
                  <div className="rounded-xl bg-white border border-slate-200/90 p-4 space-y-2.5 text-xs">
                    <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <PackageCheck className="w-4 h-4 text-[#0B57D0]" />
                      Rincian Obat &amp; Produk
                    </span>
                    <div className="divide-y divide-slate-100">
                      {selectedOrder.items.map((it) => (
                        <div
                          key={it.id}
                          className="py-2 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {it.productName}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {it.qty} &times; {formatIDR(it.unitSellPrice)}
                            </p>
                          </div>
                          <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatIDR(it.lineTotalSales)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Total Pembayaran
                      </span>
                      <span className="text-base font-bold text-[#0B57D0] tabular-nums">
                        {formatIDR(selectedOrder.totalSales)}
                      </span>
                    </div>
                  </div>
                </div>

                <DialogFooter className="px-5 py-3.5 border-t border-slate-100 bg-white sm:justify-between items-center gap-2">
                  <p className="text-[11px] text-amber-800 font-medium">
                    Barang yang sudah dibeli tidak dapat dikembalikan.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedOrder(null);
                        openChat("pharmacist_live");
                      }}
                      className="rounded-lg border-[#BFDBFE] text-[#0B57D0] hover:bg-[#EFF6FF]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Tanya Apoteker</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setSelectedOrder(null)}
                      className="rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white"
                    >
                      Tutup
                    </Button>
                  </div>
                </DialogFooter>
              </DialogContent>
            );
          })()}
        </Dialog>
      </div>
  );

  if (embedded) {
    return innerContent;
  }

  return <main className="flex-1 bg-[#F8FAFC] py-8">{innerContent}</main>;
}
