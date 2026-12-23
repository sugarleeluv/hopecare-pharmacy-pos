"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FileUp,
  UploadCloud,
  ShieldCheck,
  Loader2,
  ChevronRight,
  Store,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  FileText,
  X,
  Truck,
  QrCode,
  Banknote,
  MapPin,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { PickupLocationBox } from "./PickupLocationBox";

const MAX_RX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_RX_EXTS = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);

function validateRxFile(selected: File): string | null {
  const ext = selected.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_RX_EXTS.has(ext)) {
    return "Format file tidak didukung. Gunakan JPG, JPEG, PNG, WEBP, atau PDF.";
  }
  if (selected.size <= 0 || selected.size > MAX_RX_FILE_BYTES) {
    return "Ukuran file resep maksimal 5 MB.";
  }
  return null;
}

interface UploadPrescriptionViewProps {
  gosendFlatFee?: number;
}

export function UploadPrescriptionView({
  gosendFlatFee = 10000,
}: UploadPrescriptionViewProps) {
  const searchParams = useSearchParams();
  const skuParam = searchParams.get("sku");

  const {
    user,
    activeBranch,
    products,
    openChat,
    setActiveConsultationId,
    showToast,
  } = useHopeCare();

  const selectedRxProduct = useMemo(() => {
    if (!skuParam) return null;
    return products.find((p) => p.sku === skuParam) ?? null;
  }, [products, skuParam]);

  const [patientName, setPatientName] = useState("Bpk. Hendra Darmadi");
  const [phone, setPhone] = useState("0812-3456-7890");
  const [notes, setNotes] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"PICKUP" | "GOSEND">("PICKUP");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "CASH">("QRIS");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    rxCode: string;
    consultationId: string;
  } | null>(null);

  useEffect(() => {
    if (!file || file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      setPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [file]);

  useEffect(() => {
    if (user?.name) {
      setPatientName(user.name);
    }
  }, [user]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;
    if (!patientName.trim()) {
      showToast("Nama pasien wajib diisi", "error");
      return;
    }
    if (!file) {
      const msg = "Silakan pilih foto atau PDF resep dokter terlebih dahulu.";
      setFileError(msg);
      showToast(msg, "error");
      return;
    }
    if (deliveryMethod === "GOSEND" && !shippingAddress.trim()) {
      showToast("Alamat lengkap pengiriman wajib diisi untuk metode GoSend.", "error");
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
          upErr.error || "Silakan masuk akun pasien untuk mengunggah resep dokter";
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
        notes.trim() || "Unggah lembar resep dokter untuk verifikasi SIPA",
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
            deliveryMethod === "GOSEND" ? shippingAddress.trim() : null,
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
        const errMsg = data.error || "Gagal mengirim resep dokter";
        setFileError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      setActiveConsultationId(data.consultation.id);
      setSubmittedInfo({
        rxCode: data.consultation.rxCode || "RX-TERKIRIM",
        consultationId: data.consultation.id,
      });
      setFile(null);
      setNotes("");
      showToast(
        `Resep ${data.consultation.rxCode || ""} dikirim ke ${activeBranch.pharmacistName} (Menunggu Approval Apoteker)!`,
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan saat mengunggah resep", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-[#F4F8FB] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-500"
        >
          <Link href="/" className="hover:text-[#0B2545] font-medium transition">
            Beranda
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <Link href="/katalog" className="hover:text-[#0B2545] font-medium transition">
            Katalog Obat
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-[#0B2545]">Unggah Resep</span>
        </nav>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0B2545] text-[#00B4D8] flex items-center justify-center shrink-0">
                <FileUp className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#0B2545]">
                  Unggah Resep Dokter (Rx)
                </h1>
                <p className="text-xs text-slate-500">
                  Verifikasi legalitas &amp; dosis oleh{" "}
                  {activeBranch?.pharmacistName ?? "Apoteker Penanggung Jawab"}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F8FB] border border-slate-200 text-xs font-semibold text-[#0B2545] self-start sm:self-auto">
              <Store className="w-3.5 h-3.5 text-[#00B4D8]" />
              <span>{activeBranch?.shortName ?? "Semarang Tengah"}</span>
            </div>
          </div>

          {!user && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                Untuk mengunggah foto/PDF resep dokter secara aman, pastikan Anda sudah{" "}
                <Link
                  href="/login?callbackUrl=/unggah-resep"
                  className="font-bold underline text-[#0B2545]"
                >
                  masuk ke akun pasien
                </Link>
                .
              </div>
            </div>
          )}

          {selectedRxProduct && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
              <strong className="font-bold">{selectedRxProduct.name}</strong> tergolong{" "}
              <strong>Obat Keras (Wajib Resep Dokter)</strong>. Unggah foto resep dokter
              Anda agar apoteker cabang dapat memverifikasi dan menyiapkan obat ke
              keranjang.
            </div>
          )}

          {submittedInfo && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Resep berhasil dikirim ({submittedInfo.rxCode})</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-900">
                  Menunggu Approval Apoteker
                </span>
              </div>
              <p className="text-amber-900">
                Resep Anda wajib disetujui Apoteker SIPA sebelum obat keras dapat
                ditebus. Anda dapat memantau status dan berdiskusi langsung di
                ruang chat apoteker.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/prescription-chat?consultationId=${encodeURIComponent(submittedInfo.consultationId)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0B2545] text-white font-semibold hover:bg-[#0A4D7C] transition"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#00B4D8]" />
                  <span>Buka Chat Apoteker</span>
                </Link>
                <button
                  type="button"
                  onClick={() => openChat("pharmacist_live")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-amber-300 text-[#0B2545] font-semibold hover:bg-amber-100/50 transition"
                >
                  <span>Buka Widget Chat Cepat</span>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-[#0B2545] block mb-1.5">
                  Nama Pasien Sesuai Resep *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#0B2545] block mb-1.5">
                  No. WhatsApp Aktif
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-[#0B2545] block mb-1.5">
                Foto / Scan Lembar Resep Dokter (JPG, JPEG, PNG, WEBP, PDF &bull; maks. 5 MB) *
              </label>
              <label className="block border-2 border-dashed border-slate-300 hover:border-[#00B4D8] bg-[#F4F8FB] rounded-2xl p-6 text-center cursor-pointer transition">
                <UploadCloud className="w-8 h-8 mx-auto text-[#00B4D8] mb-2" />
                <span className="font-semibold text-[#0B2545] block">
                  {file
                    ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                    : "Klik untuk pilih foto atau PDF resep dari perangkat Anda"}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Dokumen tersimpan aman dan diverifikasi manual oleh Apoteker SIPA
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                />
              </label>

              {fileError && (
                <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
                  {fileError}
                </p>
              )}

              {file && (
                <div className="mt-3 p-3 rounded-xl border border-slate-200 bg-[#F4F8FB] flex items-center justify-between gap-3">
                  {previewUrl ? (
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={previewUrl}
                        alt="Pratinjau Resep Dokter"
                        className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B2545] truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Pratinjau siap diunggah ({(file.size / 1024).toFixed(1)} KB)
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-6 h-6 text-[#0077B6] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B2545] truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Dokumen PDF ({(file.size / 1024).toFixed(1)} KB)
                        </p>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleFilePick(null)}
                    aria-label="Hapus file pilihan"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="font-semibold text-[#0B2545] block mb-1.5">
                Catatan untuk Apoteker (Alergi / Permintaan Khusus)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Riwayat alergi obat tertentu, atau minta versi generik/paten..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
              />
            </div>

            {/* Preferensi Pengiriman (Order Option) */}
            <div className="space-y-2.5">
              <label className="font-semibold text-[#0B2545] block">
                Opsi Pengambilan / Pengiriman *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-start justify-between gap-2 transition ${
                    deliveryMethod === "PICKUP"
                      ? "border-[#0B2545] bg-[#F4F8FB]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="rx_delivery"
                      checked={deliveryMethod === "PICKUP"}
                      onChange={() => setDeliveryMethod("PICKUP")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div>
                      <span className="font-bold text-[#0B2545] flex items-center gap-1">
                        <Store className="w-3.5 h-3.5 text-[#00B4D8]" />
                        Pick Up
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Ambil di apotek cabang
                      </span>
                    </div>
                  </div>
                  <span className="font-bold text-[#0B2545] tabular-nums shrink-0">
                    Rp 0
                  </span>
                </label>

                <label
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-start justify-between gap-2 transition ${
                    deliveryMethod === "GOSEND"
                      ? "border-[#0B2545] bg-[#F4F8FB]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="rx_delivery"
                      checked={deliveryMethod === "GOSEND"}
                      onChange={() => setDeliveryMethod("GOSEND")}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <div>
                      <span className="font-bold text-[#0B2545] flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-[#00B4D8]" />
                        GoSend
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Kirim ke alamat (Ongkir flat)
                      </span>
                    </div>
                  </div>
                  <span className="font-bold text-[#0B2545] tabular-nums shrink-0">
                    {formatIDR(gosendFlatFee)}
                  </span>
                </label>
              </div>

              {deliveryMethod === "PICKUP" && (
                <PickupLocationBox branch={activeBranch} />
              )}

              {deliveryMethod === "GOSEND" && (
                <div>
                  <label className="font-semibold text-[#0B2545] block mb-1.5">
                    Alamat Lengkap Pengiriman GoSend *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <textarea
                      rows={2}
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Contoh: Jl. Erlangga Raya No. 18B, Semarang Selatan"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Preferensi Pembayaran */}
            <div className="space-y-2.5">
              <label className="font-semibold text-[#0B2545] block">
                Metode Pembayaran *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-center gap-2.5 transition ${
                    paymentMethod === "QRIS"
                      ? "border-[#0B2545] bg-[#F4F8FB]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="rx_payment"
                    checked={paymentMethod === "QRIS"}
                    onChange={() => setPaymentMethod("QRIS")}
                    className="accent-[#0B2545]"
                  />
                  <QrCode className="w-4 h-4 text-[#00B4D8] shrink-0" />
                  <span className="font-bold text-[#0B2545]">QRIS</span>
                </label>

                <label
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-center gap-2.5 transition ${
                    paymentMethod === "CASH"
                      ? "border-[#0B2545] bg-[#F4F8FB]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="rx_payment"
                    checked={paymentMethod === "CASH"}
                    onChange={() => setPaymentMethod("CASH")}
                    className="accent-[#0B2545]"
                  />
                  <Banknote className="w-4 h-4 text-[#00B4D8] shrink-0" />
                  <span className="font-bold text-[#0B2545]">Cash / Tunai</span>
                </label>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F8FB] border border-slate-200/80 flex items-center gap-2 text-[11px] text-slate-600">
              <ShieldCheck className="w-4 h-4 text-[#00B4D8] shrink-0" />
              <span>
                Obat keras hanya diserahkan setelah verifikasi resep oleh Apoteker
                penanggung jawab ber-SIPA aktif.
              </span>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
              <Link
                href="/katalog"
                className="w-full sm:w-auto text-center px-5 py-2.5 rounded-full border border-slate-200 text-slate-600 hover:text-[#0B2545] font-semibold transition"
              >
                Kembali ke Katalog
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#0B2545] hover:bg-[#133B6B] text-white font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Resep...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4 text-[#00B4D8]" />
                    <span>Kirim ke Apoteker</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
