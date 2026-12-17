"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Store,
  Truck,
  CalendarClock,
  User,
  Phone,
  MapPin,
  QrCode,
  Building2,
  Wallet,
  Banknote,
  CheckCircle2,
  Pill,
  ShoppingCart,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type DeliveryMethod = "pickup_store" | "instant_courier" | "scheduled";
type PaymentMethod = "qris" | "va_bank" | "e_wallet" | "cash_counter";

interface CompletedInvoice {
  invoiceNumber: string;
  branchName: string;
  deliveryLabel: string;
  paymentLabel: string;
  totalSales: number;
  status: string;
}

export function DirectCheckoutView() {
  const {
    user,
    activeBranch,
    products,
    cart,
    cartSubtotal,
    updateCartQty,
    clearCart,
    refreshProducts,
    showToast,
  } = useHopeCare();

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openTime = activeBranch?.openTime ?? "08:00";

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    isOpen ? "instant_courier" : "scheduled"
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("qris");

  const [customerName, setCustomerName] = useState("Bpk. Hendra Darmadi");
  const [customerPhone, setCustomerPhone] = useState("0812-3456-7890");
  const [deliveryAddress, setDeliveryAddress] = useState(
    "Jl. Erlangga Raya No. 18B, RT 03 / RW 05, Pleburan, Semarang Selatan"
  );
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<CompletedInvoice | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user?.name) setCustomerName(user.name);
    if (user?.phone) setCustomerPhone(user.phone);
  }, [user]);

  // Enforce non-24h operational rule whenever branch open/closed changes
  useEffect(() => {
    if (!isOpen && deliveryMethod === "instant_courier") {
      setDeliveryMethod("scheduled");
    }
  }, [isOpen, deliveryMethod]);

  // Enforce Bayar di Kasir strictly for Click & Collect
  useEffect(() => {
    if (deliveryMethod !== "pickup_store" && paymentMethod === "cash_counter") {
      setPaymentMethod("qris");
    }
  }, [deliveryMethod, paymentMethod]);

  const shippingFee =
    deliveryMethod === "pickup_store"
      ? 0
      : deliveryMethod === "instant_courier"
      ? 15000
      : 10000;
  const packagingFee = cart.length > 0 ? 2000 : 0;
  const grandTotal = cartSubtotal + shippingFee + packagingFee;

  const rawPharmacist = activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm.";
  const pharmacistDisplay = rawPharmacist.endsWith(".")
    ? rawPharmacist
    : `${rawPharmacist}.`;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;
    if (cart.length === 0) {
      showToast("Keranjang belanja masih kosong", "error");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      showToast("Nama lengkap dan Nomor WhatsApp wajib diisi", "error");
      return;
    }
    if (deliveryMethod !== "pickup_store" && !deliveryAddress.trim()) {
      showToast("Alamat pengiriman wajib diisi untuk kurir", "error");
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          consultationId: cart.find((ci) => ci.consultationId)?.consultationId ?? null,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress:
            deliveryMethod === "pickup_store"
              ? `Click & Collect - ${activeBranch.address}`
              : deliveryAddress.trim(),
          clinicalNotes: clinicalNotes.trim() || null,
          channel: "web_online",
          deliveryMethod,
          paymentMethod,
          items: cart.map((ci) => ({ productId: ci.productId, qty: ci.qty })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || "Gagal memproses pesanan";
        setSubmitError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      const deliveryLabels: Record<DeliveryMethod, string> = {
        pickup_store: "Ambil di Apotek (Click & Collect)",
        instant_courier: "Kurir Instan Lokal",
        scheduled: `Pengiriman Terjadwal (Besok ${openTime} WIB)`,
      };
      const paymentLabels: Record<PaymentMethod, string> = {
        qris: "QRIS",
        va_bank: "Virtual Account Bank",
        e_wallet: "E-Wallet",
        cash_counter: "Bayar di Kasir Cabang",
      };

      setInvoice({
        invoiceNumber: data.transaction.invoiceNumber,
        branchName: activeBranch.name,
        deliveryLabel: deliveryLabels[deliveryMethod],
        paymentLabel: paymentLabels[paymentMethod],
        totalSales: data.transaction.totalSales,
        status: data.transaction.status,
      });

      clearCart();
      await refreshProducts();
      showToast(
        `Pesanan ${data.transaction.invoiceNumber} berhasil dibuat.`,
        "success"
      );
    } catch {
      const connErr = "Terjadi kesalahan koneksi saat checkout";
      setSubmitError(connErr);
      showToast(connErr, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-[#F4F8FB]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {cart.length === 0 && !invoice ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 max-w-lg mx-auto space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F4F8FB] text-[#0B2545] mx-auto flex items-center justify-center">
              <ShoppingCart className="w-7 h-7" />
            </div>
            <h1 className="text-lg font-bold text-[#0B2545]">
              Keranjang Belanja Kosong
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Pilih obat atau alat kesehatan dari katalog cabang{" "}
              <strong className="text-[#0B2545]">{activeBranch?.shortName}</strong>{" "}
              untuk melanjutkan pembayaran.
            </p>
            <div className="pt-2">
              <Link
                href="/katalog"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#0B2545] hover:bg-[#133B6B] text-white font-semibold text-xs transition"
              >
                Lihat Katalog Obat
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleCheckoutSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* LEFT COLUMN: 3 Checkout Steps */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-5">
              {/* STEP 1: Pengiriman */}
              <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-[#00B4D8] text-[#0B2545] font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h2 className="font-bold text-[#0B2545] text-base">
                      Pilihan Pengiriman
                    </h2>
                    <p className="text-xs text-slate-500">
                      Dikirim dari cabang {activeBranch?.shortName ?? "Semarang Tengah"}
                    </p>
                  </div>
                </div>

                {/* Single subtle closed alert banner */}
                {!isOpen && (
                  <div className="px-4 py-2.5 rounded-xl bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Cabang sedang tutup. Pesanan akan diproses besok pukul {openTime}{" "}
                      WIB.
                    </span>
                  </div>
                )}

                <div className="space-y-3">
                  {/* Click & Collect */}
                  <label
                    className={`flex items-start justify-between gap-4 p-4 rounded-xl border cursor-pointer transition ${
                      deliveryMethod === "pickup_store"
                        ? "border-[#0B2545] bg-[#F4F8FB]"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="pickup_store"
                        checked={deliveryMethod === "pickup_store"}
                        onChange={() => setDeliveryMethod("pickup_store")}
                        className="mt-1 accent-[#0B2545] h-4 w-4 shrink-0"
                      />
                      <div className="space-y-1 min-w-0">
                        <span className="font-semibold text-[#0B2545] text-sm block">
                          Ambil di Apotek (Click &amp; Collect)
                        </span>
                        <p className="text-xs text-slate-500">
                          {isOpen
                            ? "Siap diambil di kasir cabang dalam 15 menit"
                            : `Siap diambil besok mulai pukul ${openTime} WIB`}
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Store className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                          <span className="truncate">{activeBranch?.address}</span>
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-[#0B2545] text-sm tabular-nums whitespace-nowrap shrink-0">
                      Rp 0
                    </span>
                  </label>

                  {/* Kurir Instan Lokal */}
                  <label
                    className={`flex items-start justify-between gap-4 p-4 rounded-xl border transition ${
                      !isOpen
                        ? "border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed"
                        : deliveryMethod === "instant_courier"
                        ? "border-[#0B2545] bg-[#F4F8FB] cursor-pointer"
                        : "border-slate-200 hover:border-slate-300 bg-white cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="instant_courier"
                        disabled={!isOpen}
                        checked={deliveryMethod === "instant_courier"}
                        onChange={() => setDeliveryMethod("instant_courier")}
                        className="mt-1 accent-[#0B2545] h-4 w-4 shrink-0"
                      />
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#0B2545] text-sm">
                            Kurir Instan Lokal
                          </span>
                          {!isOpen && (
                            <span className="text-[11px] font-medium text-slate-500">
                              (Buka {openTime} WIB)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          Pengantaran langsung di hari yang sama (08:00 - 20:30 WIB)
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                          <span>Estimasi tiba 35 - 45 menit &bull; Radius maks. 12 km</span>
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-[#0B2545] text-sm tabular-nums whitespace-nowrap shrink-0">
                      Rp 15.000
                    </span>
                  </label>

                  {/* Pengiriman Terjadwal */}
                  <label
                    className={`flex items-start justify-between gap-4 p-4 rounded-xl border cursor-pointer transition ${
                      deliveryMethod === "scheduled"
                        ? "border-[#0B2545] bg-[#F4F8FB]"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="scheduled"
                        checked={deliveryMethod === "scheduled"}
                        onChange={() => setDeliveryMethod("scheduled")}
                        className="mt-1 accent-[#0B2545] h-4 w-4 shrink-0"
                      />
                      <div className="space-y-1 min-w-0">
                        <span className="font-semibold text-[#0B2545] text-sm block">
                          Pengiriman Terjadwal
                        </span>
                        <p className="text-xs text-slate-500">
                          Diproses pada jam buka berikutnya dan dikirim di slot pagi
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                          <span>Batch 1 ({openTime} - 10:00 WIB)</span>
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-[#0B2545] text-sm tabular-nums whitespace-nowrap shrink-0">
                      Rp 10.000
                    </span>
                  </label>
                </div>
              </section>

              {/* STEP 2: Informasi Penerima */}
              <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-[#00B4D8] text-[#0B2545] font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <h2 className="font-bold text-[#0B2545] text-base">
                      Informasi Penerima
                    </h2>
                    <p className="text-xs text-slate-500">
                      Untuk pencetakan etiket obat dan konfirmasi pengantaran
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-semibold text-[#0B2545] block mb-1.5">
                      Nama Lengkap Penerima *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-[#0B2545] block mb-1.5">
                      Nomor WhatsApp Aktif *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                      />
                    </div>
                  </div>

                  {deliveryMethod !== "pickup_store" && (
                    <div className="md:col-span-2">
                      <label className="font-semibold text-[#0B2545] block mb-1.5">
                        Alamat Lengkap Pengiriman *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <textarea
                          rows={2}
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="font-semibold text-[#0B2545] block mb-1.5">
                      Catatan untuk Apoteker (Opsional)
                    </label>
                    <input
                      type="text"
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      placeholder="Contoh: Riwayat alergi obat, atau sertakan sendok takar"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                    />
                  </div>
                </div>
              </section>

              {/* STEP 3: Metode Pembayaran */}
              <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-[#00B4D8] text-[#0B2545] font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <h2 className="font-bold text-[#0B2545] text-base">
                      Metode Pembayaran
                    </h2>
                    <p className="text-xs text-slate-500">
                      Pilih metode pembayaran yang paling nyaman untuk Anda
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label
                    className={`p-4 rounded-xl border cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "qris"
                        ? "border-[#0B2545] bg-[#F4F8FB]"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="qris"
                      checked={paymentMethod === "qris"}
                      onChange={() => setPaymentMethod("qris")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B2545]">QRIS</span>
                        <QrCode className="w-4 h-4 text-[#00B4D8]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Semua M-Banking &amp; E-Wallet
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-4 rounded-xl border cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "va_bank"
                        ? "border-[#0B2545] bg-[#F4F8FB]"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="va_bank"
                      checked={paymentMethod === "va_bank"}
                      onChange={() => setPaymentMethod("va_bank")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B2545]">
                          Virtual Account Bank
                        </span>
                        <Building2 className="w-4 h-4 text-[#00B4D8]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        BCA, Mandiri, BNI, BRI
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-4 rounded-xl border cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "e_wallet"
                        ? "border-[#0B2545] bg-[#F4F8FB]"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="e_wallet"
                      checked={paymentMethod === "e_wallet"}
                      onChange={() => setPaymentMethod("e_wallet")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B2545]">E-Wallet</span>
                        <Wallet className="w-4 h-4 text-[#00B4D8]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        GoPay, OVO, DANA, ShopeePay
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-4 rounded-xl border flex items-start gap-3 transition ${
                      deliveryMethod !== "pickup_store"
                        ? "border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed"
                        : paymentMethod === "cash_counter"
                        ? "border-[#0B2545] bg-[#F4F8FB] cursor-pointer"
                        : "border-slate-200 hover:border-slate-300 bg-white cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="cash_counter"
                      disabled={deliveryMethod !== "pickup_store"}
                      checked={paymentMethod === "cash_counter"}
                      onChange={() => setPaymentMethod("cash_counter")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B2545]">
                          Bayar di Kasir
                        </span>
                        <Banknote className="w-4 h-4 text-[#00B4D8]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Khusus metode Ambil di Apotek
                      </p>
                    </div>
                  </label>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Single Flat Clean Order Summary Card */}
            <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
              <div className="bg-white rounded-2xl border border-slate-200/80">
                {/* Summary Header */}
                <div className="p-5 border-b border-slate-100">
                  <h3 className="font-bold text-[#0B2545] text-base">
                    Ringkasan Pesanan
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cabang {activeBranch?.shortName ?? "Semarang Tengah"} &bull;{" "}
                    {cart.length} item
                  </p>
                </div>

                {/* Items List */}
                <div className="p-5 border-b border-slate-100 space-y-4 max-h-72 overflow-y-auto">
                  {cart.map((item) => {
                    const resolvedImageUrl =
                      item.imageUrl ??
                      products.find((p) => p.id === item.productId)?.imageUrl ??
                      null;

                    return (
                      <div
                        key={item.productId}
                        className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 text-xs"
                      >
                        <div className="w-11 h-11 rounded-lg bg-[#F4F8FB] flex items-center justify-center shrink-0 overflow-hidden">
                          {resolvedImageUrl && !failedImages[item.productId] ? (
                            <img
                              src={resolvedImageUrl}
                              alt={item.name}
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [item.productId]: true,
                                }))
                              }
                              className="w-full h-full object-contain p-1 bg-white"
                            />
                          ) : (
                            <Pill className="w-4 h-4 text-[#0B2545]/50" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-semibold text-[#0B2545] line-clamp-1">
                              {item.name}
                            </h4>
                            <span className="font-bold text-[#0B2545] shrink-0 tabular-nums whitespace-nowrap">
                              {formatIDR(item.sellPrice * item.qty)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatIDR(item.sellPrice)} / {item.unit.split(" ")[0]}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              Stok: {item.stockQty}
                            </span>
                            <div className="inline-flex items-center gap-1 bg-[#F4F8FB] rounded-lg px-1 py-0.5">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, -1)}
                                className="w-6 h-6 rounded hover:bg-slate-200/70 font-bold text-[#0B2545]"
                              >
                                -
                              </button>
                              <span className="w-5 text-center font-semibold text-[#0B2545] tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, 1)}
                                className="w-6 h-6 rounded hover:bg-slate-200/70 font-bold text-[#0B2545]"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Price Breakdown & CTA */}
                <div className="p-5 space-y-4">
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal Produk</span>
                      <span className="font-semibold text-[#0B2545] tabular-nums whitespace-nowrap">
                        {formatIDR(cartSubtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Ongkos Kirim</span>
                      <span className="font-semibold text-[#0B2545] tabular-nums whitespace-nowrap">
                        {formatIDR(shippingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Kemasan Farmasi</span>
                      <span className="font-semibold text-[#0B2545] tabular-nums whitespace-nowrap">
                        {formatIDR(packagingFee)}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-baseline pt-3 border-t border-slate-100">
                    <span className="font-bold text-[#0B2545] text-sm">
                      Total Pembayaran
                    </span>
                    <span className="text-xl font-extrabold text-[#0B2545] tabular-nums whitespace-nowrap">
                      {formatIDR(grandTotal)}
                    </span>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {submitError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                        {submitError}
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="cta"
                      size="lg"
                      disabled={submitting || cart.length === 0}
                      className="w-full py-3.5 h-auto rounded-xl text-sm"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Memproses Pembayaran...</span>
                        </>
                      ) : (
                        <span>Bayar Sekarang</span>
                      )}
                    </Button>

                    <p className="text-xs text-slate-500 text-center">
                      Pesanan diverifikasi oleh {pharmacistDisplay}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* POST-CHECKOUT CONFIRMATION MODAL (shadcn Dialog) */}
      <Dialog open={Boolean(invoice)} onOpenChange={(open) => !open && setInvoice(null)}>
        {invoice && (
          <DialogContent className="sm:max-w-md p-6 space-y-5">
            <DialogHeader className="text-center items-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <DialogTitle className="text-lg font-bold text-[#0B2545] text-center">
                Pesanan Dikonfirmasi
              </DialogTitle>
              <DialogDescription className="text-xs text-[#475569] text-center">
                Pesanan Anda telah diterima oleh cabang dan diteruskan ke tim apoteker.
              </DialogDescription>
            </DialogHeader>

            <div className="divide-y divide-slate-100 border-y border-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#475569]">Nomor Invoice</span>
                <span className="font-mono font-bold text-[#0B2545]">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#475569]">Cabang</span>
                <span className="font-semibold text-[#0B2545] text-right">
                  {invoice.branchName}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#475569]">Pengiriman</span>
                <span className="font-medium text-[#0B2545] text-right">
                  {invoice.deliveryLabel}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#475569]">Pembayaran</span>
                <span className="font-medium text-[#0B2545]">{invoice.paymentLabel}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-[#475569]">Total</span>
                <span className="font-bold text-[#0B2545] tabular-nums">
                  {formatIDR(invoice.totalSales)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2 text-[#047857]">
                <span>Status</span>
                <span className="font-semibold text-right">
                  {invoice.status === "scheduled_next_day"
                    ? `Terjadwal (Besok ${openTime} WIB)`
                    : "Diterima & Disiapkan Apoteker"}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button asChild variant="cta" className="flex-1 rounded-xl">
                <Link
                  href={`/pesanan?invoice=${encodeURIComponent(invoice.invoiceNumber)}`}
                  onClick={() => setInvoice(null)}
                >
                  Lacak Status Pesanan
                </Link>
              </Button>
              <Button asChild variant="default" className="flex-1 rounded-xl">
                <Link href="/katalog" onClick={() => setInvoice(null)}>
                  Kembali ke Katalog
                </Link>
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </main>
  );
}
