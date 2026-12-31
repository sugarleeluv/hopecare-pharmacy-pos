"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UploadCloud,
  Loader2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  FileText,
  RefreshCw,
  Trash2,
  Clock,
  ArrowRight,
  Store,
  MapPin,
  QrCode,
  Banknote,
  Plus,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { LEAD_PHARMACIST } from "@/lib/pharmacists-config";
import { formatIDR } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const AddressMapPicker = dynamic(
  () =>
    import("@/components/checkout/AddressMapPicker").then(
      (m) => m.AddressMapPicker
    ),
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
const ADDRESS_LABELS = ["Rumah", "Kos", "Kantor"] as const;

function formatStructuredAddress(addr: ShippingAddressInfo): string {
  const parts: string[] = [];
  if (addr.jalan) {
    parts.push(`${addr.jalan}${addr.rtRw ? `, RT/RW ${addr.rtRw}` : ""}`);
  }
  if (addr.kecamatan) {
    const cleanKec = addr.kecamatan.replace(/^kec\.?\s*/i, "").trim();
    parts.push(`Kec. ${cleanKec}`);
  }
  if (addr.kota) parts.push(addr.kota);
  if (addr.provinsi || addr.kodePos) {
    parts.push(
      `${addr.provinsi}${addr.kodePos ? ` ${addr.kodePos}` : ""}`.trim()
    );
  }
  const base = parts.join(", ");
  return addr.patokan ? `${base} (${addr.patokan})` : base;
}

const MAX_RX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_RX_EXTS = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);
const DRAFT_STORAGE_KEY = "hopecare_rx_upload_draft";

function validateRxFile(selected: File): string | null {
  const ext = selected.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_RX_EXTS.has(ext)) {
    return "Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.";
  }
  if (selected.size <= 0 || selected.size > MAX_RX_FILE_BYTES) {
    return "Ukuran file resep maksimal 5 MB.";
  }
  return null;
}

interface UploadDraft {
  patientName?: string;
  phone?: string;
  notes?: string;
  branchId?: string;
  deliveryMethod?: DeliveryMethod;
  paymentMethod?: PaymentMethod;
}

interface UploadPrescriptionViewProps {
  gosendFlatFee?: number;
}

export function UploadPrescriptionView({
  gosendFlatFee = 10000,
}: UploadPrescriptionViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const skuParam = searchParams.get("sku");

  const {
    user,
    activeBranch,
    setActiveBranchId,
    products,
    setActiveConsultationId,
    showToast,
  } = useHopeCare();

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openTime = activeBranch?.openTime ?? "08:00";

  const selectedRxProduct = useMemo(() => {
    if (!skuParam) return null;
    return products.find((p) => p.sku === skuParam) ?? null;
  }, [products, skuParam]);

  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState("");

  // Same delivery, address & payment preferences as /checkout
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("GOSEND");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [address, setAddress] = useState<ShippingAddressInfo | null>(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  // Address modal draft fields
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

  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    rxCode: string;
    consultationId: string;
    branchName: string;
    pharmacistName: string;
    deliveryLabel: string;
    paymentLabel: string;
    shippingAddress: string | null;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageKey = `hopecare_checkout_address_${user?.id || "guest"}`;

  // Load saved address shared with /checkout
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

  // Restore saved draft if returning from login
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as UploadDraft;
        if (draft.patientName) setPatientName(draft.patientName);
        if (draft.phone) setPhone(draft.phone);
        if (draft.notes) setNotes(draft.notes);
        if (draft.branchId) setActiveBranchId(draft.branchId);
        if (draft.deliveryMethod === "PICKUP" || draft.deliveryMethod === "GOSEND") {
          setDeliveryMethod(draft.deliveryMethod);
        }
        if (draft.paymentMethod === "CASH" || draft.paymentMethod === "QRIS") {
          setPaymentMethod(draft.paymentMethod);
        }
      }
    } catch {
      // ignore storage error
    }
  }, [setActiveBranchId]);

  // Prefill from logged-in user if fields are empty
  useEffect(() => {
    if (!user) return;
    setPatientName((prev) => prev || user.name || "");
    setPhone((prev) => prev || user.phone || "");
  }, [user]);

  // Manage image thumbnail preview URL
  useEffect(() => {
    if (
      !file ||
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf")
    ) {
      setPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [file]);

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
      setDraftName(patientName.trim() || user?.name || "");
      setDraftPhone(phone.trim() || user?.phone || "");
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
    setPatientName((prev) => prev || nextAddress.namaPenerima);
    setPhone((prev) => prev || nextAddress.noWa);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextAddress));
    } catch {
      // ignore storage error
    }
    setAddressModalOpen(false);
    showToast("Alamat pengiriman berhasil disimpan.", "success");
  };

  const handleFilePick = (selected: File | null) => {
    setFileError("");
    if (!selected) {
      setFile(null);
      return;
    }
    const err = validateRxFile(selected);
    if (err) {
      setFileError(err);
      setFile(null);
      showToast(err, "error");
      return;
    }
    setFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFilePick(e.dataTransfer.files?.[0] || null);
  };

  const formattedFullAddress = address ? formatStructuredAddress(address) : "";
  const estimatedShippingFee = deliveryMethod === "GOSEND" ? gosendFlatFee : 0;
  const needsAddress = deliveryMethod === "GOSEND" && !address;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;

    if (!patientName.trim()) {
      showToast("Nama pasien sesuai resep wajib diisi.", "error");
      return;
    }
    if (!phone.trim()) {
      showToast("No. WhatsApp aktif wajib diisi.", "error");
      return;
    }

    // If not logged in, save draft and redirect to login
    if (!user) {
      try {
        const draft: UploadDraft = {
          patientName: patientName.trim(),
          phone: phone.trim(),
          notes: notes.trim(),
          branchId: activeBranch.id,
          deliveryMethod,
          paymentMethod,
        };
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // ignore storage error
      }
      const callbackPath = skuParam
        ? `/unggah-resep?sku=${encodeURIComponent(skuParam)}`
        : "/unggah-resep";
      showToast("Silakan masuk ke akun pasien untuk mengirim resep.", "info");
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
      return;
    }

    if (deliveryMethod === "GOSEND" && !address) {
      const msg = "Tambahkan alamat pengiriman GoSend terlebih dahulu.";
      setFileError(msg);
      showToast(msg, "error");
      return;
    }

    if (!file) {
      const msg = "Silakan pilih foto atau PDF resep dokter terlebih dahulu.";
      setFileError(msg);
      showToast(msg, "error");
      return;
    }

    setSubmitting(true);
    setFileError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
      if (!upRes.ok) {
        const upErr = await upRes.json().catch(() => ({}));
        const errMsg =
          upErr.error ||
          "Silakan masuk akun pasien untuk mengunggah resep dokter.";
        setFileError(errMsg);
        showToast(errMsg, "error");
        return;
      }
      const upJson = await upRes.json();
      const uploadedUrl: string = upJson.url;
      const uploadedPath: string = upJson.path;

      const combinedNotes = [
        selectedRxProduct
          ? `Permintaan Obat Keras (Rx): ${selectedRxProduct.name} (${selectedRxProduct.sku})`
          : null,
        notes.trim() || "Unggah lembar resep dokter untuk verifikasi Apoteker",
      ]
        .filter(Boolean)
        .join(" | ");

      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          customerName: patientName.trim(),
          customerPhone: phone.trim(),
          mode: "pharmacist_live",
          prescriptionImageUrl: uploadedUrl,
          prescriptionNotes: combinedNotes,
          deliveryMethod,
          shippingAddress:
            deliveryMethod === "GOSEND" ? formattedFullAddress : null,
          paymentMethod,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (uploadedPath) {
          void fetch(
            `/api/uploads/file?path=${encodeURIComponent(uploadedPath)}`,
            { method: "DELETE" }
          );
        }
        const errMsg = data.error || "Gagal mengirim resep dokter.";
        setFileError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore storage error
      }

      setActiveConsultationId(data.consultation.id);
      setSubmittedInfo({
        rxCode: data.consultation.rxCode || "RX-HOPECARE",
        consultationId: data.consultation.id,
        branchName: activeBranch.shortName,
        pharmacistName: activeBranch.pharmacistName,
        deliveryLabel:
          deliveryMethod === "GOSEND"
            ? `GoSend — Kirim ke Alamat (${formatIDR(gosendFlatFee)})`
            : "Pick Up — Ambil di Apotek (Gratis)",
        paymentLabel:
          paymentMethod === "CASH" ? "Cash / Tunai" : "QRIS",
        shippingAddress:
          deliveryMethod === "GOSEND" ? formattedFullAddress : null,
      });
      setFile(null);
      setNotes("");
      showToast(
        `Resep ${data.consultation.rxCode || ""} dikirim ke Apoteker ${activeBranch.shortName}.`,
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan saat mengunggah resep.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const branchName = activeBranch?.shortName ?? "Banyumanik";

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex items-center flex-wrap gap-1.5"
        >
          <Link
            href="/"
            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
          >
            Beranda
          </Link>
          <span>/</span>
          <Link
            href="/panduan-resep"
            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
          >
            Panduan
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Unggah Resep
          </span>
        </nav>

        {/* Header */}
        <header className="mb-5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Unggah Resep Dokter
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Lengkapi file resep, alamat pengiriman, dan metode pembayaran. Bila
            disetujui Apoteker cabang {branchName}, resep otomatis menjadi
            pesanan; bila ditolak, alasannya tampil di halaman status resep.
          </p>
        </header>

        {/* ================================================================ */}
        {/* POST-SUBMIT STATE: MENUNGGU VERIFIKASI APOTEKER                  */}
        {/* ================================================================ */}
        {submittedInfo ? (
          <div className="max-w-xl rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/50 px-2.5 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <span>Menunggu Verifikasi Apoteker</span>
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                  Resep Berhasil Diajukan
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Apoteker {submittedInfo.pharmacistName} akan memeriksa resep
                  Anda. Jika disetujui, pesanan otomatis dibuat sesuai
                  pengiriman dan pembayaran di bawah; jika ditolak, keterangan
                  resmi akan muncul di ruang chat resep Anda.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Nomor Pengajuan
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {submittedInfo.rxCode}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Cabang
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {submittedInfo.branchName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Pengiriman
                </span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {submittedInfo.deliveryLabel}
                </span>
              </div>
              {submittedInfo.shippingAddress && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                    Alamat Pengiriman
                  </span>
                  <span className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {submittedInfo.shippingAddress}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Pembayaran
                </span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {submittedInfo.paymentLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <span className="text-slate-500 dark:text-slate-400">
                  Status
                </span>
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  Menunggu Verifikasi Apoteker
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                href={`/prescription-chat?consultationId=${encodeURIComponent(
                  submittedInfo.consultationId
                )}`}
                className="flex-1 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-sm font-semibold py-2.5 px-4 flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Pantau Status Resep Saya</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/katalog"
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-sm font-semibold py-2.5 px-4 flex items-center justify-center transition-colors"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </div>
        ) : (
          /* ================================================================ */
          /* 2-COLUMN CHECKOUT-STYLE FORM                                     */
          /* ================================================================ */
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4 items-start"
          >
            {/* KOLOM KIRI (lg:col-span-8) */}
            <div className="lg:col-span-8 space-y-4">
              {/* 1. Data Pasien & File Resep Dokter */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Data Pasien &amp; Lampiran Resep
                </h2>

                {selectedRxProduct && (
                  <div className="rounded-xl bg-blue-50/60 dark:bg-blue-500/10 border border-[#0B57D0]/20 px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
                    Pengajuan resep untuk{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {selectedRxProduct.name}
                    </strong>{" "}
                    (Obat Keras / Rx).
                  </div>
                )}

                {fileError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-start gap-2"
                  >
                    <AlertCircle
                      className="w-4 h-4 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{fileError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="rx-upload-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Nama Pasien Sesuai Resep *
                    </label>
                    <input
                      id="rx-upload-name"
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="Nama sesuai resep"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="rx-upload-phone"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      No. WhatsApp Aktif *
                    </label>
                    <input
                      id="rx-upload-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Foto / PDF Resep *
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      handleFilePick(e.target.files?.[0] || null);
                      e.target.value = "";
                    }}
                  />

                  {file ? (
                    <div className="rounded-xl border border-slate-200 dark:border-white/15 bg-[#F8FAFC] dark:bg-white/5 p-4 flex items-center gap-4">
                      <div className="w-20 h-20 rounded-xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt="Preview resep dokter"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileText
                            className="w-8 h-8 text-[#0B57D0] dark:text-blue-400"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {(file.size / 1024).toFixed(1)} KB
                        </p>
                        <div className="flex items-center gap-2 pt-1.5">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ganti</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setFile(null)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-rose-950/30 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`rounded-xl border border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                        isDragging
                          ? "border-[#0B57D0] bg-blue-50/50 dark:bg-blue-500/10"
                          : "border-[#0B57D0]/40 bg-[#F8FAFC] dark:bg-white/5 hover:border-[#0B57D0]"
                      }`}
                    >
                      <UploadCloud
                        className="w-8 h-8 text-[#0B57D0] dark:text-blue-400 mb-2.5"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Pilih atau seret file resep ke sini
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Format JPG, PNG, WEBP, atau PDF · Maks. 5 MB
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. Metode Pengiriman (Sama persis dengan /checkout) */}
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
                      Cabang sedang tutup. Resep akan diproses besok pukul{" "}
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
                        name="rx_delivery_method"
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
                          Ambil langsung di kasir cabang {branchName}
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
                        name="rx_delivery_method"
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
                    <span className="text-xs font-semibold text-[#0B57D0] dark:text-blue-400 tabular-nums whitespace-nowrap shrink-0">
                      {formatIDR(gosendFlatFee)}
                    </span>
                  </label>
                </div>
              </section>

              {/* 3. Alamat Pengiriman (GoSend) ATAU Titik Pengambilan (Pick Up) */}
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

              {/* 4. Catatan untuk Apoteker */}
              <section className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 space-y-2.5">
                <label
                  htmlFor="rx-upload-notes"
                  className="text-sm font-bold text-slate-900 dark:text-white block"
                >
                  Catatan untuk Apoteker
                </label>
                <textarea
                  id="rx-upload-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opsional: riwayat alergi obat, sertakan sendok takar, atau permintaan khusus..."
                  className="w-full rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] focus:bg-white dark:focus:bg-[#0A0F1C] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors resize-none"
                />
              </section>

              {/* 5. Metode Pembayaran (Sama persis dengan /checkout) */}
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
                      name="rx_payment_method"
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
                      name="rx_payment_method"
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

            {/* KOLOM KANAN (lg:col-span-4): KARTU STICKY RINGKASAN PENGAJUAN */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#11192B] p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ringkasan Pengajuan
                </h2>

                {/* Verifikasi Apoteker Penanggung Jawab */}
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <div className="relative w-11 h-11 aspect-square rounded-xl overflow-hidden shrink-0 border border-slate-200/70 dark:border-white/10">
                    <Image
                      src={LEAD_PHARMACIST.photo}
                      alt={LEAD_PHARMACIST.name}
                      fill
                      sizes="44px"
                      unoptimized
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#0B57D0] dark:text-blue-400">
                      {LEAD_PHARMACIST.roleTitle}
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {LEAD_PHARMACIST.name}
                    </p>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      SIPA: {LEAD_PHARMACIST.sipa}
                    </p>
                  </div>
                </div>

                {/* Live Summary Rows */}
                <div className="py-3.5 border-y border-slate-100 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Cabang
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {branchName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Pengiriman
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {deliveryMethod === "GOSEND" ? "GoSend" : "Pick Up"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Estimasi Ongkir
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {formatIDR(estimatedShippingFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Pembayaran
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {paymentMethod === "CASH" ? "Cash / Tunai" : "QRIS"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Status Awal
                    </span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      Menunggu Verifikasi
                    </span>
                  </div>
                </div>

                {/* Alur Persetujuan / Penolakan */}
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-3 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed space-y-1">
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">
                      Jika disetujui:
                    </strong>{" "}
                    resep otomatis masuk ke pesanan sesuai pengiriman &amp;
                    pembayaran di atas.
                  </p>
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">
                      Jika ditolak:
                    </strong>{" "}
                    Apoteker menyertakan alasan penolakan di ruang chat agar
                    Anda bisa mengunggah ulang.
                  </p>
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={submitting || needsAddress}
                    className={
                      submitting || needsAddress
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
                        <span>Mengirim Resep...</span>
                      </>
                    ) : (
                      <span>Kirim Resep untuk Diverifikasi</span>
                    )}
                  </button>

                  {needsAddress && (
                    <p className="text-[11px] text-slate-400 text-center mt-2">
                      Tambahkan alamat pengiriman terlebih dahulu
                    </p>
                  )}

                  <p className="text-[11px] text-slate-400 text-center mt-3 leading-relaxed">
                    Notifikasi hasil verifikasi dikirim ke akun dan WhatsApp
                    Anda.
                  </p>
                </div>
              </div>
            </aside>
          </form>
        )}
      </div>

      {/* ================================================================== */}
      {/* MODAL INPUT ALAMAT + PETA PINPOINT INTERAKTIF (Identik /checkout)  */}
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
                {address
                  ? "Ganti Alamat Pengiriman"
                  : "Tambah Alamat Pengiriman"}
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
    </main>
  );
}
