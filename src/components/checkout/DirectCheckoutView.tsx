"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Store,
  MapPin,
  QrCode,
  Banknote,
  CheckCircle2,
  ShoppingCart,
  Loader2,
  AlertTriangle,
  Plus,
  Minus,
  Trash2,
  Pill,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { evaluatePromoCode } from "@/lib/promo";
import {
  calculateGoSendShippingFee,
  isFreeShippingEligible,
} from "@/lib/shipping";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const AddressMapPicker = dynamic(
  () => import("./AddressMapPicker").then((m) => m.AddressMapPicker),
  {
    ssr: false,
    loading: () => (
      <div className="h-44 w-full rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 animate-pulse flex items-center justify-center text-xs text-slate-400">
        Memuat peta lokasi...
      </div>
    ),
  }
);

type DeliveryMethod = "PICKUP" | "GOSEND";
type PaymentMethod = "QRIS" | "CASH";

interface ShippingAddressInfo {
  label: string;
  namaPenerima: string;
  noWa: string;
  jalan: string;
  rtRw: string;
  kecamatan: string;
  kota: string;
  provinsi: string;
  kodePos: string;
  patokan: string;
  lat: number | null;
  lng: number | null;
}

const DEFAULT_COORDS = { lat: -7.0517, lng: 110.4328 };

function formatStructuredAddress(addr: ShippingAddressInfo): string {
  const parts: string[] = [];
  if (addr.jalan) {
    parts.push(
      `${addr.jalan}${addr.rtRw ? `, RT/RW ${addr.rtRw}` : ""}`
    );
  }
  if (addr.kecamatan) {
    const cleanKec = addr.kecamatan.replace(/^kec\.?\s*/i, "").trim();
    parts.push(`Kec. ${cleanKec}`);
  }
  if (addr.kota) parts.push(addr.kota);
  if (addr.provinsi || addr.kodePos) {
    parts.push(`${addr.provinsi}${addr.kodePos ? ` ${addr.kodePos}` : ""}`.trim());
  }
  const base = parts.join(", ");
  return addr.patokan ? `${base} (${addr.patokan})` : base;
}

interface CompletedInvoice {
  invoiceNumber: string;
  branchName: string;
  deliveryLabel: string;
  paymentLabel: string;
  totalSales: number;
  status: string;
}

interface DirectCheckoutViewProps {
  gosendFlatFee?: number;
}

const ADDRESS_LABELS = ["Rumah", "Kos", "Kantor"] as const;

export function DirectCheckoutView({
  gosendFlatFee = 10000,
}: DirectCheckoutViewProps) {
  const router = useRouter();
  const {
    user,
    activeBranch,
    products,
    cart,
    cartCount,
    cartSubtotal,
    appliedPromoCode,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    refreshProducts,
    showToast,
  } = useHopeCare();

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openTime = activeBranch?.openTime ?? "08:00";

  // Default to GoSend as specified
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("GOSEND");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");

  const [address, setAddress] = useState<ShippingAddressInfo | null>(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  // Modal draft fields
  const [draftLabel, setDraftLabel] = useState("Kos");
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftJalan, setDraftJalan] = useState("");
  const [draftRtRw, setDraftRtRw] = useState("");
  const [draftKecamatan, setDraftKecamatan] = useState("");
  const [draftKota, setDraftKota] = useState("");
  const [draftProvinsi, setDraftProvinsi] = useState("");
  const [draftKodePos, setDraftKodePos] = useState("");
  const [draftPatokan, setDraftPatokan] = useState("");
  const [draftLat, setDraftLat] = useState<number>(DEFAULT_COORDS.lat);
  const [draftLng, setDraftLng] = useState<number>(DEFAULT_COORDS.lng);
  const [pinSelected, setPinSelected] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [draftError, setDraftError] = useState("");
  const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [clinicalNotes, setClinicalNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<CompletedInvoice | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const storageKey = `hopecare_checkout_address_${user?.id || "guest"}`;

  // Load saved address from localStorage (supports migration from legacy format)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ShippingAddressInfo> & {
          recipientName?: string;
          phone?: string;
          fullAddress?: string;
          landmark?: string;
        };
        if (parsed?.jalan && parsed?.namaPenerima) {
          setAddress({
            label: parsed.label || "Rumah",
            namaPenerima: parsed.namaPenerima,
            noWa: parsed.noWa || "",
            jalan: parsed.jalan,
            rtRw: parsed.rtRw || "",
            kecamatan: parsed.kecamatan || "",
            kota: parsed.kota || "",
            provinsi: parsed.provinsi || "",
            kodePos: parsed.kodePos || "",
            patokan: parsed.patokan || "",
            lat: typeof parsed.lat === "number" ? parsed.lat : null,
            lng: typeof parsed.lng === "number" ? parsed.lng : null,
          });
        } else if (parsed?.fullAddress && parsed?.recipientName) {
          setAddress({
            label: parsed.label || "Rumah",
            namaPenerima: parsed.recipientName,
            noWa: parsed.phone || "",
            jalan: parsed.fullAddress,
            rtRw: "",
            kecamatan: "",
            kota: "",
            provinsi: "",
            kodePos: "",
            patokan: parsed.landmark || "",
            lat: null,
            lng: null,
          });
        }
      }
    } catch {
      // ignore storage error
    }
  }, [storageKey]);

  useEffect(() => {
    return () => {
      if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    };
  }, []);

  // Pre-fill delivery & payment preferences if checking out an approved Rx consultation
  const linkedConsultationId = cart.find((ci) => ci.consultationId)?.consultationId;
  useEffect(() => {
    if (!linkedConsultationId) return;
    let active = true;
    fetch("/api/consultations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.consultations) return;
        const match = (
          data.consultations as Array<{
            id: string;
            deliveryMethod?: string;
            shippingAddress?: string | null;
            paymentMethod?: string;
          }>
        ).find((c) => c.id === linkedConsultationId);
        if (!match) return;
        if (match.deliveryMethod === "GOSEND" || match.deliveryMethod === "PICKUP") {
          setDeliveryMethod(match.deliveryMethod);
        }
        if (match.shippingAddress) {
          setAddress((prev) => ({
            label: prev?.label || "Utama",
            namaPenerima: prev?.namaPenerima || user?.name || "Pasien HopeCare",
            noWa: prev?.noWa || user?.phone || "",
            jalan: match.shippingAddress || "",
            rtRw: prev?.rtRw || "",
            kecamatan: prev?.kecamatan || "",
            kota: prev?.kota || "",
            provinsi: prev?.provinsi || "",
            kodePos: prev?.kodePos || "",
            patokan: prev?.patokan || "",
            lat: prev?.lat ?? null,
            lng: prev?.lng ?? null,
          }));
        }
        if (match.paymentMethod === "CASH" || match.paymentMethod === "QRIS") {
          setPaymentMethod(match.paymentMethod);
        }
      })
      .catch(() => {
        // Ignore non-critical prefill failure
      });
    return () => {
      active = false;
    };
  }, [linkedConsultationId, user?.name, user?.phone]);

  const triggerReverseGeocode = (lat: number, lng: number) => {
    if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    setGeocoding(true);
    geocodeTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
            lat
          )}&lon=${encodeURIComponent(lng)}&addressdetails=1&accept-language=id`,
          {
            headers: { Accept: "application/json" },
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          address?: {
            road?: string;
            pedestrian?: string;
            house_number?: string;
            residential?: string;
            neighbourhood?: string;
            suburb?: string;
            village?: string;
            city_district?: string;
            district?: string;
            county?: string;
            city?: string;
            town?: string;
            municipality?: string;
            state?: string;
            postcode?: string;
          };
        };
        const a = data.address;
        if (!a) return;

        const roadPart = [a.road || a.pedestrian || a.residential, a.house_number]
          .filter(Boolean)
          .join(" ");
        const kelurahan = a.village || a.neighbourhood || "";
        const computedJalan = [roadPart, kelurahan].filter(Boolean).join(", ");
        const computedKec =
          a.city_district || a.suburb || a.district || a.village || "";
        const computedKota = a.city || a.town || a.municipality || a.county || "";
        const computedProv = a.state || "";
        const computedPos = a.postcode || "";

        if (computedJalan) setDraftJalan(computedJalan);
        if (computedKec) setDraftKecamatan(computedKec);
        if (computedKota) setDraftKota(computedKota);
        if (computedProv) setDraftProvinsi(computedProv);
        if (computedPos) setDraftKodePos(computedPos);
      } catch {
        // Ignore transient geocode failure; user can still edit fields manually
      } finally {
        setGeocoding(false);
      }
    }, 500);
  };

  const handleMapPositionChange = (lat: number, lng: number) => {
    setDraftLat(lat);
    setDraftLng(lng);
    setPinSelected(true);
    triggerReverseGeocode(lat, lng);
  };

  const openAddressModal = () => {
    setDraftError("");
    if (address) {
      setDraftLabel(address.label || "Kos");
      setDraftName(address.namaPenerima);
      setDraftPhone(address.noWa);
      setDraftJalan(address.jalan);
      setDraftRtRw(address.rtRw || "");
      setDraftKecamatan(address.kecamatan || "");
      setDraftKota(address.kota || "");
      setDraftProvinsi(address.provinsi || "");
      setDraftKodePos(address.kodePos || "");
      setDraftPatokan(address.patokan || "");
      setDraftLat(address.lat ?? DEFAULT_COORDS.lat);
      setDraftLng(address.lng ?? DEFAULT_COORDS.lng);
      setPinSelected(address.lat !== null && address.lng !== null);
    } else {
      setDraftLabel("Kos");
      setDraftName(user?.name || "");
      setDraftPhone(user?.phone || "");
      setDraftJalan("");
      setDraftRtRw("");
      setDraftKecamatan("");
      setDraftKota("");
      setDraftProvinsi("");
      setDraftKodePos("");
      setDraftPatokan("");
      setDraftLat(DEFAULT_COORDS.lat);
      setDraftLng(DEFAULT_COORDS.lng);
      setPinSelected(false);
    }
    setAddressModalOpen(true);
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) {
      setDraftError("Nama penerima wajib diisi.");
      return;
    }
    if (!draftPhone.trim()) {
      setDraftError("Nomor WhatsApp wajib diisi.");
      return;
    }
    if (!draftJalan.trim()) {
      setDraftError("Nama jalan / nomor rumah wajib diisi.");
      return;
    }
    if (!draftKecamatan.trim() || !draftKota.trim() || !draftProvinsi.trim()) {
      setDraftError("Kecamatan, Kota/Kabupaten, dan Provinsi wajib diisi.");
      return;
    }
    if (!draftKodePos.trim()) {
      setDraftError("Kode pos wajib diisi.");
      return;
    }

    const nextAddress: ShippingAddressInfo = {
      label: draftLabel.trim() || "Rumah",
      namaPenerima: draftName.trim(),
      noWa: draftPhone.trim(),
      jalan: draftJalan.trim(),
      rtRw: draftRtRw.trim(),
      kecamatan: draftKecamatan.trim(),
      kota: draftKota.trim(),
      provinsi: draftProvinsi.trim(),
      kodePos: draftKodePos.trim(),
      patokan: draftPatokan.trim(),
      lat: pinSelected ? draftLat : address?.lat ?? draftLat,
      lng: pinSelected ? draftLng : address?.lng ?? draftLng,
    };

    setAddress(nextAddress);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextAddress));
    } catch {
      // ignore storage error
    }
    setAddressModalOpen(false);
    showToast("Alamat pengiriman berhasil disimpan.", "success");
  };

  const freeShippingUnlocked = isFreeShippingEligible(cartSubtotal);
  const shippingFee =
    deliveryMethod === "GOSEND"
      ? calculateGoSendShippingFee(cartSubtotal, gosendFlatFee)
      : 0;
  const appliedPromo =
    appliedPromoCode && cartSubtotal > 0
      ? evaluatePromoCode(appliedPromoCode, cartSubtotal).promo ?? null
      : null;
  const promoDiscount = appliedPromo ? Math.min(appliedPromo.discount, cartSubtotal) : 0;
  const grandTotal = Math.max(0, cartSubtotal - promoDiscount) + shippingFee;
  const needsAddress = deliveryMethod === "GOSEND" && !address;
  const isPayDisabled = submitting || cart.length === 0 || needsAddress;

  const formattedFullAddress = address ? formatStructuredAddress(address) : "";

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch || isPayDisabled || submittingRef.current) return;

    const finalCustomerName =
      address?.namaPenerima || user?.name || "Pasien HopeCare";
    const finalCustomerPhone = address?.noWa || user?.phone || "-";

    submittingRef.current = true;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          consultationId:
            cart.find((ci) => ci.consultationId)?.consultationId ?? null,
          promoCode: appliedPromo?.code ?? null,
          customerName: finalCustomerName,
          customerPhone: finalCustomerPhone,
          shippingAddress:
            deliveryMethod === "GOSEND" ? formattedFullAddress : null,
          deliveryAddress:
            deliveryMethod === "PICKUP"
              ? `Pick Up - ${activeBranch.address}`
              : formattedFullAddress,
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
        PICKUP: "Pick Up — Ambil di Apotek",
        GOSEND: "GoSend — Kirim ke Alamat",
      };
      const paymentLabels: Record<PaymentMethod, string> = {
        QRIS: "QRIS",
        CASH: "Cash / Tunai",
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
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleBackToCart = () => {
    router.push("/katalog");
    setTimeout(() => setIsCartOpen(true), 120);
  };

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Header Halaman */}
        <div className="mb-4">
          <button
            type="button"
            onClick={handleBackToCart}
            className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-[#0B57D0] dark:hover:text-blue-400 mb-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Keranjang</span>
          </button>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Checkout
          </h1>
        </div>

        <form
          onSubmit={handleCheckoutSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4 items-start"
        >
            {/* ============================================================ */}
            {/* KOLOM KIRI (col-span-8)                                      */}
            {/* ============================================================ */}
            <div className="lg:col-span-8 space-y-4">
              {/* 1. Metode Pengiriman */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-3.5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Metode Pengiriman
                </h2>

                {!isOpen && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 text-xs flex items-start gap-2">
                    <AlertTriangle
                      className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Cabang sedang tutup. Pesanan akan diproses besok pukul{" "}
                      {openTime} WIB.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Pick Up */}
                  <label
                    className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      deliveryMethod === "PICKUP"
                        ? "border-[#0B57D0] bg-[#F4F8FF] dark:bg-[#0B57D0]/10 ring-1 ring-[#0B57D0]/20"
                        : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.02] hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="PICKUP"
                        checked={deliveryMethod === "PICKUP"}
                        onChange={() => setDeliveryMethod("PICKUP")}
                        className="mt-0.5 accent-[#0B57D0] h-4 w-4 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                          Pick Up — Ambil di Apotek
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Ambil langsung di kasir cabang{" "}
                          {activeBranch?.shortName ?? "Banyumanik"}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap shrink-0">
                      Gratis (Rp 0)
                    </span>
                  </label>

                  {/* GoSend */}
                  <label
                    className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      deliveryMethod === "GOSEND"
                        ? "border-[#0B57D0] bg-[#F4F8FF] dark:bg-[#0B57D0]/10 ring-1 ring-[#0B57D0]/20"
                        : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.02] hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="radio"
                        name="delivery_method"
                        value="GOSEND"
                        checked={deliveryMethod === "GOSEND"}
                        onChange={() => setDeliveryMethod("GOSEND")}
                        className="mt-0.5 accent-[#0B57D0] h-4 w-4 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                          GoSend — Kirim ke Alamat
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Pengantaran oleh kurir GoSend ke alamat Anda
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 whitespace-nowrap">
                      {freeShippingUnlocked ? (
                        <div className="flex flex-col items-end">
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            Gratis
                          </span>
                          <span className="text-[10px] text-slate-400 line-through tabular-nums">
                            {formatIDR(gosendFlatFee)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-[#0B57D0] dark:text-blue-400 tabular-nums">
                          {formatIDR(gosendFlatFee)}
                        </span>
                      )}
                    </div>
                  </label>
                </div>
              </section>

              {/* 2. Alamat Pengiriman (GoSend) ATAU Titik Pengambilan (Pick Up) */}
              {deliveryMethod === "PICKUP" ? (
                <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Titik Pengambilan
                  </h2>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/60 dark:border-white/10 p-4 mt-3 flex items-start gap-3">
                    <Store
                      className="w-5 h-5 text-[#0B57D0] dark:text-blue-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-xs">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {activeBranch?.name ?? "Apt. HopeCare Banyumanik"}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                        {activeBranch?.address}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Jam operasional:{" "}
                        {activeBranch?.operationalHours ?? "08:00 - 21:00 WIB"}
                      </p>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Alamat Pengiriman
                  </h2>

                  {address === null ? (
                    /* KONDISI 1: Empty State (Solid Halus, TANPA dashed border) */
                    <div className="mt-3 rounded-2xl bg-[#F8FAFC] dark:bg-white/5 p-6 flex flex-col items-center justify-center text-center border-0">
                      <MapPin
                        className="w-6 h-6 text-slate-400"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mt-2">
                        Belum ada alamat pengiriman
                      </p>
                      <button
                        type="button"
                        onClick={openAddressModal}
                        className="mt-3 rounded-xl border border-[#0B57D0] text-[#0B57D0] dark:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-[#0B57D0]/15 bg-white dark:bg-transparent px-4 py-2 text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Tambah Alamat</span>
                      </button>
                    </div>
                  ) : (
                    /* KONDISI 2: Card Alamat Utama */
                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/60 dark:border-white/10 p-4 mt-3 flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="bg-[#EBF2FF] dark:bg-[#0B57D0]/20 text-[#0B57D0] dark:text-blue-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          Utama
                        </span>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {address.label}
                        </span>
                        <button
                          type="button"
                          onClick={openAddressModal}
                          className="text-xs font-medium text-slate-500 dark:text-slate-300 hover:text-[#0B57D0] dark:hover:text-blue-400 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1 bg-white dark:bg-white/5 cursor-pointer ml-auto transition-colors"
                        >
                          Ganti
                        </button>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {address.namaPenerima}{" "}
                        <span className="text-slate-400 font-normal">·</span>{" "}
                        <span className="tabular-nums font-normal text-slate-600 dark:text-slate-300">
                          {address.noWa}
                        </span>
                      </p>

                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                        {formattedFullAddress}
                      </p>

                      {address.lat !== null && address.lng !== null && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B57D0] dark:text-blue-400 mt-0.5">
                          <MapPin
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Titik lokasi peta sudah ditentukan</span>
                        </p>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* 3. Produk yang Dibeli (Editable Flat List) */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Produk yang Dibeli
                    {cartCount > 0 && (
                      <span className="text-xs text-slate-400 font-normal ml-1.5 tabular-nums">
                        ({cartCount} item)
                      </span>
                    )}
                  </h2>
                  <Link
                    href="/katalog"
                    className="text-xs font-semibold text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] transition-colors"
                  >
                    + Tambah Produk
                  </Link>
                </div>

                {cart.length === 0 ? (
                  <div className="py-6 text-center space-y-2.5">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-white/5 text-slate-400 mx-auto flex items-center justify-center">
                      <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Belum ada produk dipilih
                    </p>
                    <Link
                      href="/katalog"
                      className="inline-flex items-center justify-center rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold px-4 py-2 transition-colors"
                    >
                      Kembali ke Katalog
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/10">
                    {cart.map((item) => {
                      const liveProduct = products.find(
                        (p) => p.id === item.productId
                      );
                      const resolvedImageUrl =
                        item.imageUrl ?? liveProduct?.imageUrl ?? null;
                      const liveStock = liveProduct?.stockQty ?? item.stockQty;

                      return (
                        <div
                          key={item.productId}
                          className="py-3.5 first:pt-1 last:pb-0 flex items-center gap-3.5"
                        >
                          {/* Thumbnail kiri */}
                          <div className="w-14 h-14 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-1.5 flex items-center justify-center shrink-0">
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
                                className="object-contain max-h-full w-auto"
                              />
                            ) : (
                              <Pill
                                className="w-5 h-5 text-slate-300 dark:text-slate-600"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          {/* Info tengah */}
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                              {item.name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                              {formatIDR(item.sellPrice)} · {item.unit}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              Stok: {liveStock}
                            </p>
                          </div>

                          {/* Kontrol kanan */}
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                              {formatIDR(item.sellPrice * item.qty)}
                            </span>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.productId)}
                                aria-label={`Hapus ${item.name}`}
                                className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer p-1"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>

                              <div className="inline-flex items-center gap-2.5 rounded-lg bg-slate-100/90 dark:bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.productId, -1)}
                                  aria-label="Kurangi jumlah"
                                  className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <span className="tabular-nums min-w-[14px] text-center">
                                  {item.qty}
                                </span>
                                <button
                                  type="button"
                                  disabled={item.qty >= liveStock}
                                  onClick={() => updateCartQty(item.productId, 1)}
                                  aria-label="Tambah jumlah"
                                  className="disabled:opacity-35 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 4. Catatan untuk Apoteker */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-2.5">
                <label
                  htmlFor="checkout-notes"
                  className="text-sm font-bold text-slate-900 dark:text-white block"
                >
                  Catatan untuk Apoteker
                </label>
                <textarea
                  id="checkout-notes"
                  rows={2}
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Opsional: riwayat alergi obat, sertakan sendok takar..."
                  className="w-full rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] focus:bg-white dark:focus:bg-[#0A0F1C] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors resize-none"
                />
              </section>

              {/* 4. Metode Pembayaran */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Metode Pembayaran
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-all ${
                      paymentMethod === "QRIS"
                        ? "border-[#0B57D0] bg-[#F4F8FF] dark:bg-[#0B57D0]/10 ring-1 ring-[#0B57D0]/20"
                        : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.02] hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="QRIS"
                      checked={paymentMethod === "QRIS"}
                      onChange={() => setPaymentMethod("QRIS")}
                      className="mt-0.5 accent-[#0B57D0] h-4 w-4 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          QRIS
                        </span>
                        <QrCode
                          className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Scan QRIS via semua M-Banking &amp; E-Wallet
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-all ${
                      paymentMethod === "CASH"
                        ? "border-[#0B57D0] bg-[#F4F8FF] dark:bg-[#0B57D0]/10 ring-1 ring-[#0B57D0]/20"
                        : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.02] hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="CASH"
                      checked={paymentMethod === "CASH"}
                      onChange={() => setPaymentMethod("CASH")}
                      className="mt-0.5 accent-[#0B57D0] h-4 w-4 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          Cash / Tunai
                        </span>
                        <Banknote
                          className="w-4 h-4 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Pembayaran tunai saat pengantaran atau pengambilan
                      </p>
                    </div>
                  </label>
                </div>
              </section>
            </div>

            {/* ============================================================ */}
            {/* KOLOM KANAN (col-span-4): RINGKASAN PESANAN (STICKY)         */}
            {/* ============================================================ */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ringkasan Pesanan
                </h2>

                  {/* Read-Only Item List */}
                <div className="space-y-2.5 text-xs">
                  {cart.length === 0 ? (
                    <p className="text-slate-400">Belum ada produk dipilih</p>
                  ) : (
                    cart.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-start justify-between gap-3"
                      >
                        <span className="text-slate-700 dark:text-slate-300 leading-snug">
                          {item.name}{" "}
                          <span className="text-slate-400">· {item.qty}x</span>
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap shrink-0">
                          {formatIDR(item.sellPrice * item.qty)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="pt-3.5 border-t border-slate-100 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>Subtotal Produk</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {formatIDR(cartSubtotal)}
                    </span>
                  </div>
                  {appliedPromo && promoDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Diskon Promo ({appliedPromo.code})</span>
                      <span className="font-semibold tabular-nums whitespace-nowrap">
                        -{formatIDR(promoDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>
                      Ongkos Kirim (
                      {deliveryMethod === "PICKUP" ? "Pick Up" : "GoSend"})
                    </span>
                    {deliveryMethod === "GOSEND" && freeShippingUnlocked ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatIDR(gosendFlatFee)}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Gratis
                        </span>
                      </span>
                    ) : (
                      <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {formatIDR(shippingFee)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Grand Total */}
                <div className="pt-3.5 border-t border-slate-100 dark:border-white/10 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Total Pembayaran
                  </span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {formatIDR(grandTotal)}
                  </span>
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-medium">
                    {submitError}
                  </div>
                )}

                {/* Pay CTA Button */}
                <div>
                  <button
                    type="submit"
                    disabled={isPayDisabled}
                    className={
                      isPayDisabled
                        ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 font-semibold py-3 rounded-xl w-full text-center text-sm cursor-not-allowed flex items-center justify-center gap-2"
                        : "bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold py-3 rounded-xl w-full text-center text-sm shadow-[0_4px_12px_rgba(11,87,208,0.2)] transition-all cursor-pointer flex items-center justify-center gap-2"
                    }
                  >
                    {submitting ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      <span>Bayar Sekarang</span>
                    )}
                  </button>

                  {needsAddress && (
                    <p className="text-[11px] text-slate-400 text-center mt-2">
                      Tambahkan alamat pengiriman terlebih dahulu
                    </p>
                  )}

                  <p className="text-[11px] text-slate-400 text-center mt-3">
                    Barang yang sudah di beli tidak dapat di kembalikan.
                  </p>
                </div>
              </div>
            </aside>
          </form>
      </div>

      {/* ================================================================== */}
      {/* MODAL INPUT ALAMAT + PETA PINPOINT INTERAKTIF                      */}
      {/* ================================================================== */}
      <Dialog open={addressModalOpen} onOpenChange={setAddressModalOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-w-lg sm:max-w-lg w-full max-h-[90vh] flex flex-col rounded-2xl p-0 gap-0 bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-xl overflow-hidden"
        >
          {/* Sticky Header */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                {address ? "Ganti Alamat Pengiriman" : "Tambah Alamat Pengiriman"}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pastikan titik peta dan detail alamat sesuai untuk pengantaran
                GoSend
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setAddressModalOpen(false)}
              aria-label="Tutup modal alamat"
              className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleSaveAddress}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 py-4 space-y-4 flex-1">
              {draftError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {draftError}
                </div>
              )}

              {/* 1. Peta Pinpoint */}
              <div>
                {addressModalOpen && (
                  <AddressMapPicker
                    lat={draftLat}
                    lng={draftLng}
                    onChange={handleMapPositionChange}
                    onGeolocationError={(msg) => showToast(msg, "error")}
                  />
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5 tabular-nums">
                  {geocoding ? (
                    <>
                      <Loader2
                        className="w-3 h-3 animate-spin text-[#0B57D0]"
                        aria-hidden="true"
                      />
                      <span>Mengambil detail alamat dari titik peta...</span>
                    </>
                  ) : (
                    <>
                      <MapPin
                        className="w-3 h-3 text-[#0B57D0] shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Titik lokasi terpilih ({draftLat.toFixed(5)},{" "}
                        {draftLng.toFixed(5)}) — klik atau geser pin untuk
                        menyesuaikan
                      </span>
                    </>
                  )}
                </p>
              </div>

              {/* 2. Label Alamat */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Label Alamat
                </label>
                <div className="flex items-center gap-2 mb-2">
                  {ADDRESS_LABELS.map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setDraftLabel(lbl)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        draftLabel === lbl
                          ? "border-[#0B57D0] bg-[#EBF2FF] dark:bg-[#0B57D0]/20 text-[#0B57D0] dark:text-blue-300"
                          : "border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder="Contoh: Rumah, Kos, Kantor"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                />
              </div>

              {/* 3. Nama Penerima & No. WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nama Penerima *
                  </label>
                  <input
                    type="text"
                    required
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Contoh: Eka Aprilia"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    No. WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={draftPhone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                    placeholder="0812-3456-7890"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                  />
                </div>
              </div>

              {/* 4. Nama Jalan, No. Rumah / Gedung */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nama Jalan, No. Rumah / Gedung *
                </label>
                <input
                  type="text"
                  required
                  value={draftJalan}
                  onChange={(e) => setDraftJalan(e.target.value)}
                  placeholder="Contoh: Jl. Prof. Soedarto No. 12, Tembalang"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                />
              </div>

              {/* 5. RT / RW & Kode Pos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    RT / RW
                  </label>
                  <input
                    type="text"
                    value={draftRtRw}
                    onChange={(e) => setDraftRtRw(e.target.value)}
                    placeholder="Contoh: 003 / 005"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Kode Pos *
                  </label>
                  <input
                    type="text"
                    required
                    value={draftKodePos}
                    onChange={(e) => setDraftKodePos(e.target.value)}
                    placeholder="50275"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 tabular-nums"
                  />
                </div>
              </div>

              {/* 6. Kecamatan & Kota / Kabupaten */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Kecamatan *
                  </label>
                  <input
                    type="text"
                    required
                    value={draftKecamatan}
                    onChange={(e) => setDraftKecamatan(e.target.value)}
                    placeholder="Tembalang"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Kota / Kabupaten *
                  </label>
                  <input
                    type="text"
                    required
                    value={draftKota}
                    onChange={(e) => setDraftKota(e.target.value)}
                    placeholder="Kota Semarang"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                  />
                </div>
              </div>

              {/* 7. Provinsi */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Provinsi *
                </label>
                <input
                  type="text"
                  required
                  value={draftProvinsi}
                  onChange={(e) => setDraftProvinsi(e.target.value)}
                  placeholder="Jawa Tengah"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                />
              </div>

              {/* 8. Patokan */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Patokan (Opsional)
                </label>
                <input
                  type="text"
                  value={draftPatokan}
                  onChange={(e) => setDraftPatokan(e.target.value)}
                  placeholder="Contoh: Gerbang putih dekat minimarket"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                />
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="border-t border-slate-100 dark:border-white/10 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] flex justify-end gap-2.5 shrink-0 bg-white dark:bg-[#11192B]">
              <button
                type="button"
                onClick={() => setAddressModalOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-white/15 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
              >
                Simpan Alamat
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================== */}
      {/* POST-CHECKOUT CONFIRMATION MODAL                                   */}
      {/* ================================================================== */}
      <Dialog
        open={Boolean(invoice)}
        onOpenChange={(open) => !open && setInvoice(null)}
      >
        {invoice && (
          <DialogContent className="sm:max-w-md p-6 space-y-5 rounded-2xl bg-white dark:bg-[#11192B]">
            <DialogHeader className="text-center items-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white text-center">
                Pesanan Dikonfirmasi
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Pesanan Anda telah diterima oleh cabang dan diteruskan ke tim
                apoteker.
              </DialogDescription>
            </DialogHeader>

            <div className="divide-y divide-slate-100 dark:divide-white/10 border-y border-slate-100 dark:border-white/10 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500">Nomor Invoice</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500">Cabang</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {invoice.branchName}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500">Pengiriman</span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {invoice.deliveryLabel}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500">Pembayaran</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {invoice.paymentLabel}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500">Total</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatIDR(invoice.totalSales)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2 text-emerald-700 dark:text-emerald-400">
                <span>Status</span>
                <span className="font-semibold text-right">
                  {invoice.status === "scheduled_next_day"
                    ? `Terjadwal (Besok ${openTime} WIB)`
                    : "Diterima & Disiapkan Apoteker"}
                </span>
              </div>
            </div>

            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 text-center">
              Barang yang sudah di beli tidak dapat di kembalikan.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                href={`/pesanan?invoice=${encodeURIComponent(invoice.invoiceNumber)}`}
                onClick={() => setInvoice(null)}
                className="flex-1 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-xs py-2.5 text-center transition-colors"
              >
                Lacak Status Pesanan
              </Link>
              <Link
                href="/katalog"
                onClick={() => setInvoice(null)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 font-semibold text-xs py-2.5 text-center transition-colors"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </main>
  );
}
