"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Store,
  Truck,
  CalendarClock,
  User,
  Phone,
  MapPin,
  FileHeart,
  QrCode,
  Building2,
  Wallet,
  Banknote,
  Lock,
  CheckCircle2,
  Pill,
  ShoppingCart,
  ArrowLeft,
  Loader2,
  ReceiptText,
  AlertTriangle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";

type DeliveryMethod = "pickup_store" | "instant_courier" | "scheduled";
type PaymentMethod = "qris" | "va_bank" | "e_wallet" | "cash_counter";

interface CompletedInvoice {
  invoiceNumber: string;
  branchName: string;
  deliveryLabel: string;
  paymentLabel: string;
  totalSales: number;
  status: string;
  journalsCount: number;
}

export function DirectCheckoutView() {
  const {
    activeBranch,
    products,
    cart,
    cartSubtotal,
    updateCartQty,
    clearCart,
    refreshProducts,
    openChat,
    showToast,
  } = useHopeCare();

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;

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
  const [invoice, setInvoice] = useState<CompletedInvoice | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
        showToast(data.error || "Gagal memproses pesanan", "error");
        return;
      }

      const deliveryLabels: Record<DeliveryMethod, string> = {
        pickup_store: "Ambil di Apotek (Click & Collect)",
        instant_courier: "Kurir Instan Medis Lokal (< 1 Jam)",
        scheduled: `Pengiriman Terjadwal (Besok ${activeBranch.openTime} WIB)`,
      };
      const paymentLabels: Record<PaymentMethod, string> = {
        qris: "QRIS Instan",
        va_bank: "Virtual Account Bank",
        e_wallet: "E-Wallet Digital",
        cash_counter: "Bayar di Kasir Cabang",
      };

      setInvoice({
        invoiceNumber: data.transaction.invoiceNumber,
        branchName: activeBranch.name,
        deliveryLabel: deliveryLabels[deliveryMethod],
        paymentLabel: paymentLabels[paymentMethod],
        totalSales: data.transaction.totalSales,
        status: data.transaction.status,
        journalsCount: data.journalsCount ?? 4,
      });

      clearCart();
      await refreshProducts();
      showToast(
        `Pesanan ${data.transaction.invoiceNumber} berhasil dikonfirmasi!`,
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan koneksi saat checkout", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-softblue/60">
      {/* Sub-Header Status Strip (Stitch Layar 3) */}
      <section className="bg-cleanwhite border-b border-slate-200/80 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-royal hover:text-navy font-bold mr-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Katalog</span>
            </Link>
            <span className="text-slate-300">|</span>
            <ShieldCheck className="w-4 h-4 text-royal" />
            <span className="font-bold text-navy">Checkout Aman &amp; Terenkripsi</span>
            <span className="text-slate-300">&bull;</span>
            <span className="font-semibold text-royal">
              Cabang {activeBranch?.shortName ?? "Semarang Tengah"}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                isOpen
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isOpen
                ? `Buka: ${activeBranch?.openTime}-${activeBranch?.closeTime} WIB`
                : `Tutup • Scheduled Order Besok ${activeBranch?.openTime} WIB`}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-softblue px-3 py-1 rounded-full border border-royal/15 text-[11px]">
            <span className="text-slate-500">Apoteker PJ:</span>
            <strong className="text-navy">
              {activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
            </strong>
            <span className="px-1.5 py-0.5 rounded bg-cyan/20 text-navy font-bold text-[10px]">
              SIPA Valid
            </span>
          </div>
        </div>
      </section>

      {/* Main Checkout Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {cart.length === 0 && !invoice ? (
          <div className="bg-cleanwhite rounded-3xl p-12 text-center border border-royal/15 shadow-sm max-w-xl mx-auto space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-softblue text-royal mx-auto flex items-center justify-center">
              <ShoppingCart className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-navy">Keranjang Belanja Masih Kosong</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tambahkan obat bebas dari katalog cabang{" "}
              <strong>{activeBranch?.shortName}</strong> atau minta rekomendasi melalui
              Chatbot &amp; Apoteker terlebih dahulu.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link
                href="/#catalog-section"
                className="px-6 py-3 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-xs shadow-sm transition"
              >
                Lihat Katalog Obat
              </Link>
              <button
                type="button"
                onClick={() => openChat("chatbot")}
                className="px-6 py-3 rounded-xl bg-softblue hover:bg-royal/10 text-royal font-bold text-xs border border-royal/20 transition"
              >
                Cek Gejala via AI
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleCheckoutSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* LEFT COLUMN: 3 Fulfillment Steps (Stitch Layar 3) */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {/* STEP 1: Pilihan Pengiriman Cabang */}
              <section className="bg-cleanwhite p-6 rounded-2xl shadow-sm border border-royal/15 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-cyan text-navy font-black text-sm flex items-center justify-center">
                      1
                    </span>
                    <div>
                      <h2 className="font-extrabold text-navy text-base">
                        Pilihan Pengiriman Cabang
                      </h2>
                      <p className="text-xs text-slate-500">
                        Pilih metode penanganan dan pengantaran dari{" "}
                        {activeBranch?.shortName}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-softblue text-royal text-[11px] font-bold border border-royal/15">
                    {isOpen ? "3 Metode Tersedia" : "Mode Tutup • Scheduled Aktif"}
                  </span>
                </div>

                {!isOpen && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Cabang sedang tutup operasional. <strong>Kurir Instan</strong>{" "}
                      dinonaktifkan sementara — pesanan Anda akan diproses melalui{" "}
                      <strong>Scheduled Order</strong> besok pukul{" "}
                      {activeBranch?.openTime ?? "08:00"} WIB.
                    </span>
                  </div>
                )}

                <div className="space-y-3">
                  {/* Click & Collect */}
                  <label
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition ${
                      deliveryMethod === "pickup_store"
                        ? "border-royal bg-softblue shadow-sm"
                        : "border-slate-200 hover:border-royal/40 bg-cleanwhite"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="pickup_store"
                        checked={deliveryMethod === "pickup_store"}
                        onChange={() => setDeliveryMethod("pickup_store")}
                        className="mt-1 accent-royal h-4 w-4"
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-navy text-sm">
                            Ambil di Apotek (Click &amp; Collect)
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Gratis Ongkir
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {isOpen
                            ? "Siap dalam 15 menit di kasir cabang • Bebas antre"
                            : `Siap diambil esok hari mulai pukul ${activeBranch?.openTime ?? "08:00"} WIB`}
                        </p>
                        <p className="text-[11px] text-royal font-medium flex items-center gap-1">
                          <Store className="w-3.5 h-3.5" />
                          {activeBranch?.address}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 sm:mt-0 text-right sm:pl-4">
                      <span className="font-black text-navy text-sm tabular-nums">
                        Rp 0
                      </span>
                    </div>
                  </label>

                  {/* Kurir Instan Lokal */}
                  <label
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border-2 transition ${
                      !isOpen
                        ? "border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed"
                        : deliveryMethod === "instant_courier"
                        ? "border-royal bg-softblue shadow-sm cursor-pointer"
                        : "border-slate-200 hover:border-royal/40 bg-cleanwhite cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="instant_courier"
                        disabled={!isOpen}
                        checked={deliveryMethod === "instant_courier"}
                        onChange={() => setDeliveryMethod("instant_courier")}
                        className="mt-1 accent-royal h-4 w-4"
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-navy text-sm">
                            Kurir Instan Medis Lokal (&lt; 1 Jam)
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isOpen
                                ? "bg-cyan text-navy"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {isOpen ? "Rekomendasi" : "Tutup Jam Operasional"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Kurir farmasi bersegel higienis &amp; cold-chain bersertifikasi
                          CDOB (Aktif 08:00 - 20:30 WIB)
                        </p>
                        <p className="text-[11px] text-royal font-medium flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          Estimasi tiba 35 - 45 menit &bull; Radius maks. 12 km
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 sm:mt-0 text-right sm:pl-4">
                      <span className="font-black text-royal text-sm tabular-nums">
                        Rp 15.000
                      </span>
                    </div>
                  </label>

                  {/* Scheduled Order */}
                  <label
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition ${
                      deliveryMethod === "scheduled"
                        ? "border-royal bg-softblue shadow-sm"
                        : "border-slate-200 hover:border-royal/40 bg-cleanwhite"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="scheduled"
                        checked={deliveryMethod === "scheduled"}
                        onChange={() => setDeliveryMethod("scheduled")}
                        className="mt-1 accent-royal h-4 w-4"
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-navy text-sm">
                            Pengiriman Terjadwal (Scheduled Order)
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Slot Besok Pagi 08:00 WIB
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Otomatis aktif di luar jam operasional; pesanan diprioritaskan
                          diproses saat apotek buka besok pagi.
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5 text-royal" />
                          Pengantaran Batch 1 (08:00 - 10:00 WIB)
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 sm:mt-0 text-right sm:pl-4">
                      <span className="font-black text-navy text-sm tabular-nums">
                        Rp 10.000
                      </span>
                    </div>
                  </label>
                </div>
              </section>

              {/* STEP 2: Informasi Pasien & Catatan Klinis */}
              <section className="bg-cleanwhite p-6 rounded-2xl shadow-sm border border-royal/15 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-cyan text-navy font-black text-sm flex items-center justify-center">
                    2
                  </span>
                  <div>
                    <h2 className="font-extrabold text-navy text-base">
                      Informasi Pasien / Penerima &amp; Catatan Medis
                    </h2>
                    <p className="text-xs text-slate-500">
                      Untuk pencetakan etiket aturan pakai obat &amp; koordinasi kurir
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-bold text-navy flex items-center justify-between mb-1.5">
                      <span>Nama Lengkap Penerima / Pasien</span>
                      <span className="text-rose-600 text-[11px]">*Wajib</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-navy flex items-center justify-between mb-1.5">
                      <span>Nomor WhatsApp Aktif</span>
                      <span className="text-rose-600 text-[11px]">*Wajib</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
                      />
                    </div>
                  </div>

                  {deliveryMethod !== "pickup_store" && (
                    <div className="md:col-span-2">
                      <label className="font-bold text-navy block mb-1.5">
                        Alamat Lengkap Pengiriman *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <textarea
                          rows={2}
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy focus:outline-none focus:ring-2 focus:ring-cyan"
                        />
                      </div>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="font-bold text-navy flex items-center gap-1.5 mb-1.5">
                      <FileHeart className="w-4 h-4 text-royal" />
                      <span>
                        Catatan untuk Apoteker (Opsional: Riwayat Alergi Obat / Kondisi
                        Khusus)
                      </span>
                    </label>
                    <input
                      type="text"
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      placeholder="Contoh: Riwayat alergi penisilin / sedang menyusui / sertakan sendok takar"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy focus:outline-none focus:ring-2 focus:ring-cyan"
                    />
                  </div>
                </div>
              </section>

              {/* STEP 3: Pilihan Metode Pembayaran */}
              <section className="bg-cleanwhite p-6 rounded-2xl shadow-sm border border-royal/15 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-cyan text-navy font-black text-sm flex items-center justify-center">
                      3
                    </span>
                    <div>
                      <h2 className="font-extrabold text-navy text-base">
                        Pilihan Metode Pembayaran
                      </h2>
                      <p className="text-xs text-slate-500">
                        Kanal pembayaran instan terverifikasi &amp; terenkripsi
                      </p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 font-semibold">
                    <Lock className="w-3.5 h-3.5 text-royal" /> 256-Bit SSL
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* QRIS */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "qris"
                        ? "border-royal bg-softblue shadow-sm"
                        : "border-slate-200 hover:border-royal/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="qris"
                      checked={paymentMethod === "qris"}
                      onChange={() => setPaymentMethod("qris")}
                      className="mt-1 accent-royal"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">QRIS Instan Otomatis</span>
                        <QrCode className="w-4 h-4 text-royal" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Semua M-Banking &amp; E-Wallet • Verifikasi &lt; 5 detik
                      </p>
                    </div>
                  </label>

                  {/* Virtual Account */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "va_bank"
                        ? "border-royal bg-softblue shadow-sm"
                        : "border-slate-200 hover:border-royal/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="va_bank"
                      checked={paymentMethod === "va_bank"}
                      onChange={() => setPaymentMethod("va_bank")}
                      className="mt-1 accent-royal"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">Virtual Account Bank</span>
                        <Building2 className="w-4 h-4 text-royal" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        BCA VA, Mandiri, BNI, BRI BRIVA (Otomatis)
                      </p>
                    </div>
                  </label>

                  {/* E-Wallet */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer flex items-start gap-3 transition ${
                      paymentMethod === "e_wallet"
                        ? "border-royal bg-softblue shadow-sm"
                        : "border-slate-200 hover:border-royal/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="e_wallet"
                      checked={paymentMethod === "e_wallet"}
                      onChange={() => setPaymentMethod("e_wallet")}
                      className="mt-1 accent-royal"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">E-Wallet Digital</span>
                        <Wallet className="w-4 h-4 text-royal" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        GoPay, OVO, DANA, ShopeePay
                      </p>
                    </div>
                  </label>

                  {/* Bayar di Kasir (Click & Collect only) */}
                  <label
                    className={`p-4 rounded-2xl border-2 flex items-start gap-3 transition ${
                      deliveryMethod !== "pickup_store"
                        ? "border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed"
                        : paymentMethod === "cash_counter"
                        ? "border-royal bg-softblue shadow-sm cursor-pointer"
                        : "border-slate-200 hover:border-royal/40 cursor-pointer"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="cash_counter"
                      disabled={deliveryMethod !== "pickup_store"}
                      checked={paymentMethod === "cash_counter"}
                      onChange={() => setPaymentMethod("cash_counter")}
                      className="mt-1 accent-royal"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">Bayar di Kasir</span>
                        <Banknote className="w-4 h-4 text-royal" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Khusus metode Ambil di Apotek (Click &amp; Collect)
                      </p>
                    </div>
                  </label>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Sticky Ringkasan Pesanan (Stitch Layar 3) */}
            <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-28 space-y-4">
              <div className="bg-cleanwhite rounded-2xl shadow-md border border-royal/20 overflow-hidden">
                <div className="bg-softblue p-4 border-b border-royal/10 space-y-2">
                  <h3 className="font-extrabold text-navy text-sm flex items-center gap-2">
                    <ReceiptText className="w-4 h-4 text-royal" />
                    <span>Ringkasan Pesanan &amp; Resep</span>
                  </h3>
                  <div className="flex items-center justify-between bg-cleanwhite px-3 py-1.5 rounded-xl border border-royal/15 text-[11px]">
                    <span className="text-navy font-semibold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-royal" />
                      {cart.length} SKU dari {activeBranch?.shortName}
                    </span>
                    <span className="text-emerald-700 font-bold">(Stok Terkunci)</span>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* Items with Qty Steppers */}
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {cart.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 text-xs"
                      >
                        <div className="w-11 h-11 rounded-xl bg-softblue border border-slate-200/80 text-royal flex items-center justify-center shrink-0 overflow-hidden">
                          {(() => {
                            const resolvedImageUrl =
                              item.imageUrl ??
                              products.find((p) => p.id === item.productId)?.imageUrl ??
                              null;
                            return resolvedImageUrl && !failedImages[item.productId] ? (
                              <img
                                src={resolvedImageUrl}
                                alt={item.name}
                                onError={() =>
                                  setFailedImages((prev) => ({
                                    ...prev,
                                    [item.productId]: true,
                                  }))
                                }
                                className="w-full h-full object-contain p-0.5 bg-cleanwhite"
                              />
                            ) : (
                              <Pill className="w-5 h-5" />
                            );
                          })()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-navy truncate">{item.name}</h4>
                            <span className="font-extrabold text-navy shrink-0 tabular-nums">
                              {formatIDR(item.sellPrice * item.qty)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {item.brand} &bull; {formatIDR(item.sellPrice)}
                          </p>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              Maks. {item.stockQty} tersedia
                            </span>
                            <div className="flex items-center gap-1 bg-softblue rounded-lg p-0.5 border border-slate-200">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, -1)}
                                className="w-6 h-6 rounded bg-cleanwhite hover:bg-slate-100 font-bold text-navy"
                              >
                                -
                              </button>
                              <span className="w-6 text-center font-extrabold text-navy tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, 1)}
                                className="w-6 h-6 rounded bg-cleanwhite hover:bg-slate-100 font-bold text-navy"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pharmacist Clinical Notice */}
                  <div className="p-3 bg-softblue rounded-xl border border-royal/15 flex items-start gap-2 text-[11px]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-slate-700 leading-relaxed">
                      <strong className="text-navy">
                        Diawasi {activeBranch?.pharmacistName}.
                      </strong>{" "}
                      Stok obat 100% asli BPOM diverifikasi real-time &amp; segera disiapkan
                      oleh cabang terpilih.
                    </p>
                  </div>

                  {/* Price Breakdown */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal Produk</span>
                      <span className="font-bold text-navy tabular-nums">
                        {formatIDR(cartSubtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Ongkos Kirim</span>
                      <span className="font-bold text-navy tabular-nums">
                        {formatIDR(shippingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Kemasan Higienis &amp; Segel Farmasi</span>
                      <span className="font-bold text-navy tabular-nums">
                        {formatIDR(packagingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline pt-3 mt-2 border-t border-slate-200">
                      <div>
                        <span className="font-extrabold text-navy text-sm block">
                          Total Pembayaran
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Termasuk PPN &amp; Segel BPOM
                        </span>
                      </div>
                      <span className="text-xl font-black text-royal tabular-nums">
                        {formatIDR(grandTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Primary Checkout CTA */}
                  <button
                    type="submit"
                    disabled={submitting || cart.length === 0}
                    className="w-full py-3.5 px-4 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memproses Transaksi &amp; Jurnal...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Bayar &amp; Checkout Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* OFFICIAL INVOICE MODAL (POST-CHECKOUT SUCCESS) */}
      {invoice && (
        <div className="fixed inset-0 z-[70] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-cleanwhite rounded-3xl shadow-2xl max-w-lg w-full border border-royal/20 p-6 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-navy">
                Pesanan Farmasi Terkonfirmasi!
              </h3>
              <p className="text-xs text-slate-500">
                Terima kasih telah berbelanja di HopeCare Apotek. Pesanan Anda telah
                diterima oleh cabang dan sedang diproses oleh tim Apoteker kami.
              </p>
            </div>

            <div className="p-4 bg-softblue rounded-2xl border border-royal/15 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Nomor Invoice:</span>
                <span className="font-mono font-bold text-navy">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Cabang Pengirim:</span>
                <span className="font-bold text-royal text-right">
                  {invoice.branchName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Metode Pengiriman:</span>
                <span className="font-semibold text-navy text-right">
                  {invoice.deliveryLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Metode Pembayaran:</span>
                <span className="font-semibold text-navy">{invoice.paymentLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Pembayaran:</span>
                <span className="font-black text-royal text-sm tabular-nums">
                  {formatIDR(invoice.totalSales)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-[11px] text-emerald-700">
                <span>Status Pesanan:</span>
                <span className="font-bold">
                  {invoice.status === "scheduled_next_day"
                    ? "Terjadwal (Diproses Besok 08:00 WIB)"
                    : "✓ Diterima & Sedang Disiapkan Apoteker"}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                href={`/pesanan?invoice=${encodeURIComponent(invoice.invoiceNumber)}`}
                onClick={() => setInvoice(null)}
                className="flex-1 py-3 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-xs text-center transition shadow-sm"
              >
                Lacak Status Pesanan
              </Link>
              <Link
                href="/"
                onClick={() => setInvoice(null)}
                className="flex-1 py-3 rounded-xl bg-navy hover:bg-navy-light text-cyan font-bold text-xs text-center transition"
              >
                Kembali Belanja
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
