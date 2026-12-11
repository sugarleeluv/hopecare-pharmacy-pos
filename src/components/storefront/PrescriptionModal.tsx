"use client";

import React, { useState } from "react";
import { FileUp, X, UploadCloud, ShieldCheck, Loader2 } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function PrescriptionModal() {
  const {
    activeBranch,
    isRxModalOpen,
    rxModalProduct,
    closeRxModal,
    openChat,
    setActiveConsultationId,
    showToast,
  } = useHopeCare();

  const [patientName, setPatientName] = useState("Bpk. Hendra Darmadi");
  const [phone, setPhone] = useState("0812-3456-7890");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isRxModalOpen) return null;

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
        rxModalProduct ? `Permintaan Obat Keras (Rx): ${rxModalProduct.name}` : null,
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
      closeRxModal();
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
    <div className="fixed inset-0 z-[65] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-cleanwhite rounded-3xl shadow-2xl max-w-lg w-full border border-royal/20 p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan text-navy flex items-center justify-center font-bold">
              <FileUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-navy text-base">Unggah Resep Dokter (Rx)</h3>
              <p className="text-xs text-slate-500">
                Verifikasi legalitas &amp; dosis oleh {activeBranch?.pharmacistName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeRxModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-navy"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {rxModalProduct && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
            <strong>{rxModalProduct.name}</strong> tergolong{" "}
            <strong>Obat Keras (Wajib Resep Dokter)</strong>. Unggah foto resep atau
            konsultasi dengan Apoteker cabang untuk penebusan resmi.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-navy block mb-1">
                Nama Pasien Sesuai Resep *
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </div>
            <div>
              <label className="font-bold text-navy block mb-1">No. WhatsApp Aktif</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-navy block mb-1">
              Foto / Scan Lembar Resep Dokter (JPG/PNG/PDF, maks. 5MB)
            </label>
            <label className="block border-2 border-dashed border-royal/30 hover:border-cyan bg-softblue rounded-2xl p-5 text-center cursor-pointer transition">
              <UploadCloud className="w-8 h-8 mx-auto text-royal mb-2" />
              <span className="font-bold text-navy block">
                {file
                  ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                  : "Klik untuk pilih foto resep dokter"}
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Terenkripsi &amp; hanya dilihat oleh Apoteker PJ cabang{" "}
                {activeBranch?.shortName}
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
            <label className="font-bold text-navy block mb-1">
              Catatan Klinis / Nama Dokter / Alergi Obat
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Resep dari dr. Hartono Sp.PD, tidak ada alergi antibiotik..."
              className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy focus:outline-none focus:ring-2 focus:ring-cyan"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-royal bg-softblue p-2.5 rounded-xl">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Resep akan langsung tampil di Dashboard Apoteker cabang{" "}
              <strong>{activeBranch?.shortName}</strong> untuk verifikasi &amp; injeksi
              obat ke keranjang Anda.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mengirim ke Apoteker...</span>
              </>
            ) : (
              <>
                <FileUp className="w-4 h-4" />
                <span>Kirim Resep &amp; Hubungi Apoteker</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
