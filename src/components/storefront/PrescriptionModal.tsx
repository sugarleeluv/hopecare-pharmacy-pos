"use client";

import React, { useState } from "react";
import { FileUp, UploadCloud, ShieldCheck, Loader2 } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;
    if (!patientName.trim()) {
      showToast("Nama pasien wajib diisi", "error");
      return;
    }
    if (!file) {
      showToast("Silakan pilih foto atau PDF resep dokter terlebih dahulu.", "error");
      return;
    }

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["jpg", "jpeg", "png", "webp", "pdf"].includes(ext)) {
      showToast("Format file hanya mendukung JPG, JPEG, PNG, WEBP, atau PDF.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran file resep maksimal 5 MB.", "error");
      return;
    }

    setSubmitting(true);
    try {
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
      const uploadedUrl: string = upJson.url;
      const uploadedPath: string = upJson.path;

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
          prescriptionImageUrl: uploadedUrl,
          prescriptionNotes: combinedNotes,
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
    <Dialog open={isRxModalOpen} onOpenChange={(open) => !open && closeRxModal()}>
      <DialogContent className="sm:max-w-lg rounded-3xl p-6 space-y-4">
        <DialogHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 pr-6">
            <div className="w-10 h-10 rounded-xl bg-[#00B4D8] text-[#0B2545] flex items-center justify-center font-bold shrink-0">
              <FileUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle className="text-base font-extrabold text-[#0B2545]">
                Unggah Resep Dokter (Rx)
              </DialogTitle>
              <DialogDescription className="text-xs text-[#475569]">
                Verifikasi legalitas &amp; dosis oleh {activeBranch?.pharmacistName}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {rxModalProduct && (
          <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
            <strong>{rxModalProduct.name}</strong> tergolong{" "}
            <strong>Obat Keras (Wajib Resep Dokter)</strong>. Unggah foto resep atau
            konsultasi dengan Apoteker cabang untuk penebusan resmi.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="rx-patient-name">Nama Pasien Sesuai Resep *</Label>
              <Input
                id="rx-patient-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="bg-[#F4F9FC] font-semibold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rx-patient-phone">No. WhatsApp Aktif</Label>
              <Input
                id="rx-patient-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="bg-[#F4F9FC] font-semibold"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Foto / Scan Lembar Resep Dokter (JPG/PNG/PDF, maks. 5MB)</Label>
            <label className="block border-2 border-dashed border-[#0077B6]/35 hover:border-[#00B4D8] bg-[#F4F9FC] rounded-2xl p-5 text-center cursor-pointer transition">
              <UploadCloud className="w-8 h-8 mx-auto text-[#0077B6] mb-2" aria-hidden="true" />
              <span className="font-bold text-[#0B2545] block">
                {file
                  ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                  : "Klik untuk pilih foto resep dokter"}
              </span>
              <span className="text-[11px] text-[#475569] mt-0.5 block">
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

          <div className="space-y-1.5">
            <Label htmlFor="rx-notes">Catatan Klinis / Nama Dokter / Alergi Obat</Label>
            <textarea
              id="rx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Resep dari dr. Hartono Sp.PD, tidak ada alergi antibiotik..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] text-xs text-[#0B2545] placeholder:text-[#64748B] focus-visible:border-[#0077B6] focus-visible:ring-2 focus-visible:ring-[#0077B6]/25 outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#005F94] bg-[#F4F9FC] p-3 rounded-xl border border-[#E2E8F0]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Resep akan langsung tampil di Dashboard Apoteker cabang{" "}
              <strong>{activeBranch?.shortName}</strong> untuk verifikasi &amp; injeksi
              obat ke keranjang Anda.
            </span>
          </div>

          <Button
            type="submit"
            variant="cta"
            size="lg"
            disabled={submitting}
            className="w-full rounded-xl shadow-md"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Mengirim ke Apoteker...</span>
              </>
            ) : (
              <>
                <FileUp className="w-4 h-4" aria-hidden="true" />
                <span>Kirim Resep &amp; Hubungi Apoteker</span>
              </>
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
