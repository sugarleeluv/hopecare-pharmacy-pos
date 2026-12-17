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
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function UploadPrescriptionView() {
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
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRxCode, setSubmittedRxCode] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name) {
      setPatientName(user.name);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;
    if (!patientName.trim()) {
      showToast("Nama pasien wajib diisi", "error");
      return;
    }

    setSubmitting(true);
    try {
      let uploadedUrl: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        if (!upRes.ok) {
          const upErr = await upRes.json().catch(() => ({}));
          showToast(
            upErr.error || "Silakan masuk akun pasien untuk mengunggah resep dokter",
            "error"
          );
          return;
        }
        const upJson = await upRes.json();
        uploadedUrl = upJson.url;
      }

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
          prescriptionImageUrl: uploadedUrl || "/logo-hopecare.jpeg",
          prescriptionNotes: combinedNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengirim resep dokter", "error");
        return;
      }

      setActiveConsultationId(data.consultation.id);
      setSubmittedRxCode(data.consultation.rxCode || "RX-TERKIRIM");
      setFile(null);
      setNotes("");
      openChat("pharmacist_live");
      showToast(
        `Resep ${data.consultation.rxCode || ""} dikirim ke ${activeBranch.pharmacistName}!`,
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
                <Link href="/login" className="font-bold underline text-[#0B2545]">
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

          {submittedRxCode && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Resep berhasil dikirim ({submittedRxCode})</span>
              </div>
              <p className="text-emerald-800">
                Apoteker cabang akan memeriksa resep Anda melalui ruang konsultasi.
              </p>
              <button
                type="button"
                onClick={() => openChat("pharmacist_live")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0B2545] text-white font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#00B4D8]" />
                <span>Lihat Status di Ruang Apoteker</span>
              </button>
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
                Foto / Scan Lembar Resep Dokter (JPG/PNG/WEBP/PDF, maks. 5MB)
              </label>
              <label className="block border-2 border-dashed border-slate-300 hover:border-[#00B4D8] bg-[#F4F8FB] rounded-2xl p-6 text-center cursor-pointer transition">
                <UploadCloud className="w-8 h-8 mx-auto text-[#00B4D8] mb-2" />
                <span className="font-semibold text-[#0B2545] block">
                  {file
                    ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                    : "Klik untuk pilih foto resep dari perangkat Anda"}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Dokumen tersimpan aman di bucket terenkripsi
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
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
