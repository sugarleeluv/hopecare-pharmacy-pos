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
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";

interface OrderItemDTO {
  id: string;
  productName: string;
  unit: string;
  qty: number;
  unitSellPrice: number;
  lineTotalSales: number;
}

interface OrderDTO {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  clinicalNotes?: string | null;
  deliveryMethod: string;
  paymentMethod: string;
  subtotal: number;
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
  if (status === "completed") return 3;
  if (status === "ready") return 2;
  if (status === "preparing") return 1;
  return 0;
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

export function OrderTrackingView() {
  const searchParams = useSearchParams();
  const initialInvoice = searchParams.get("invoice") || "";
  const { activeBranch, openChat } = useHopeCare();

  const [invoiceQuery, setInvoiceQuery] = useState(initialInvoice);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(
    async (exactInvoice?: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ channel: "web_online" });
        const inv = (exactInvoice ?? invoiceQuery).trim();
        if (inv) {
          qs.set("invoiceNumber", inv);
        } else if (activeBranch?.id) {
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
    [activeBranch?.id, invoiceQuery]
  );

  useEffect(() => {
    if (initialInvoice) {
      setInvoiceQuery(initialInvoice);
      fetchOrders(initialInvoice);
    } else if (activeBranch?.id) {
      fetchOrders("");
    }
  }, [initialInvoice, activeBranch?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders(invoiceQuery);
  };

  return (
    <main className="flex-1 bg-softblue/60 py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Search */}
        <div className="bg-cleanwhite rounded-3xl p-6 shadow-sm border border-royal/15 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-bold text-royal hover:text-navy mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Katalog Obat</span>
              </Link>
              <h1 className="text-2xl font-black text-navy">
                Lacak Status Pesanan &amp; Pengiriman
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Pantau proses penyiapan obat oleh Apoteker dan pengantaran dari cabang
                HopeCare secara real-time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchOrders()}
              className="px-3.5 py-2 rounded-xl bg-softblue hover:bg-royal/10 text-royal font-bold text-xs flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Segarkan Status</span>
            </button>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-royal absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={invoiceQuery}
                onChange={(e) => setInvoiceQuery(e.target.value)}
                placeholder="Masukkan Nomor Invoice (contoh: INV/20261123/SMG/1082) atau kosongkan untuk lihat pesanan cabang..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-softblue border border-slate-200 text-xs text-navy font-medium focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-xs shadow-sm transition shrink-0"
            >
              Lacak Invoice
            </button>
            {invoiceQuery && (
              <button
                type="button"
                onClick={() => {
                  setInvoiceQuery("");
                  fetchOrders("");
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs shrink-0"
              >
                Tampilkan Semua
              </button>
            )}
          </form>
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="bg-cleanwhite rounded-3xl p-10 text-center text-xs text-slate-400 border border-slate-200">
            Memuat status pesanan Anda...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-cleanwhite rounded-3xl p-12 text-center border border-royal/15 space-y-3">
            <ReceiptText className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-extrabold text-navy text-base">
              Pesanan Tidak Ditemukan
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Pastikan nomor invoice yang Anda masukkan sudah benar atau silakan mulai
              berbelanja obat di katalog kami.
            </p>
            <Link
              href="/#catalog-section"
              className="inline-block px-5 py-2.5 rounded-xl bg-cyan text-navy font-extrabold text-xs shadow-sm"
            >
              Belanja Obat Sekarang
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const stepIdx = getStepIndex(order.status);
              const isScheduled = order.status === "scheduled_next_day";

              return (
                <article
                  key={order.id}
                  className="bg-cleanwhite rounded-3xl p-6 shadow-sm border border-royal/15 space-y-5"
                >
                  {/* Order Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-navy text-sm">
                          {order.invoiceNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            order.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : isScheduled
                              ? "bg-amber-100 text-amber-800"
                              : "bg-cyan/20 text-navy"
                          }`}
                        >
                          {isScheduled
                            ? "Scheduled Order (Diproses Besok 08:00 WIB)"
                            : STEPS[stepIdx].label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatDateTimeWIB(order.createdAt)} &bull; Cabang{" "}
                        <strong className="text-royal">
                          {order.branch?.name ?? activeBranch?.name}
                        </strong>
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block">
                        Total Pembayaran
                      </span>
                      <span className="text-lg font-black text-navy tabular-nums">
                        {formatIDR(order.totalSales)}
                      </span>
                    </div>
                  </div>

                  {/* 4-Step Visual Progress Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {STEPS.map((st, idx) => {
                      const reached = idx <= stepIdx;
                      const current = idx === stepIdx;
                      return (
                        <div
                          key={st.key}
                          className={`p-3 rounded-2xl border text-xs transition ${
                            current
                              ? "bg-softblue border-royal shadow-sm"
                              : reached
                              ? "bg-emerald-50/70 border-emerald-200"
                              : "bg-slate-50 border-slate-200 opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-extrabold text-navy">
                            {reached ? (
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  current ? "text-royal" : "text-emerald-600"
                                }`}
                              />
                            ) : (
                              <Clock className="w-4 h-4 shrink-0 text-slate-400" />
                            )}
                            <span className="truncate">{st.label}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1">{st.desc}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Delivery & Items Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs pt-2">
                    <div className="md:col-span-5 p-4 rounded-2xl bg-softblue border border-royal/10 space-y-2">
                      <div className="flex items-center justify-between gap-2 font-bold text-navy">
                        <div className="flex items-center gap-1.5">
                          {order.deliveryMethod === "PICKUP" ||
                          order.deliveryMethod === "pickup_store" ? (
                            <Store className="w-4 h-4 text-royal" />
                          ) : order.deliveryMethod === "scheduled" ? (
                            <CalendarClock className="w-4 h-4 text-royal" />
                          ) : (
                            <Truck className="w-4 h-4 text-royal" />
                          )}
                          <span>{getDeliveryLabel(order.deliveryMethod)}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-royal tabular-nums whitespace-nowrap">
                          Ongkir: {formatIDR(order.shippingFee ?? 0)}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Penerima: <strong className="text-navy">{order.customerName}</strong>
                        {order.customerPhone ? ` (${order.customerPhone})` : ""}
                      </p>
                      {order.deliveryAddress && (
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {order.deliveryAddress}
                        </p>
                      )}
                      <div className="pt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Pembayaran: {getPaymentLabel(order.paymentMethod)}</span>
                      </div>
                    </div>

                    <div className="md:col-span-7 p-4 rounded-2xl bg-softblue/50 border border-slate-200 space-y-2">
                      <span className="font-bold text-navy flex items-center gap-1.5">
                        <PackageCheck className="w-4 h-4 text-royal" />
                        Rincian Obat &amp; Produk
                      </span>
                      <div className="divide-y divide-slate-200/70">
                        {order.items.map((it) => (
                          <div
                            key={it.id}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <span className="text-slate-700">
                              <strong className="text-navy">{it.productName}</strong>{" "}
                              <span className="text-slate-400">
                                ({it.qty} &times; {formatIDR(it.unitSellPrice)})
                              </span>
                            </span>
                            <span className="font-bold text-navy tabular-nums">
                              {formatIDR(it.lineTotalSales)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Policy & Customer Help Action */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-semibold text-amber-800">
                        Kebijakan Transaksi: Barang yang sudah di beli tidak dapat di kembalikan.
                      </p>
                      <span className="text-slate-500 text-[11px] block">
                        Butuh bantuan dosis atau perubahan pengantaran untuk pesanan ini?
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openChat("pharmacist_live")}
                      className="px-3.5 py-2 rounded-xl bg-softblue hover:bg-royal hover:text-white text-royal font-bold text-xs border border-royal/25 flex items-center gap-1.5 transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Tanya Apoteker Cabang</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
