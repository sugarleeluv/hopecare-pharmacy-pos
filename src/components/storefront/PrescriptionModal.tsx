"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  BadgeCheck,
  Camera,
  Check,
  ClipboardList,
  FileText,
  Loader2,
  Lock,
  Phone,
  RefreshCw,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  LEAD_PHARMACIST,
  getPharmacistPhotoByName,
} from "@/lib/pharmacists-config";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function PrescriptionModal() {
  const {
    user,
    activeBranch,
    isRxModalOpen,
    rxModalProduct,
    closeRxModal,
    openChat,
    setActiveConsultationId,
    showToast,
  } = useHopeCare();

  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prefill from logged-in user when modal opens
  useEffect(() => {
    if (!isRxModalOpen) return;
    if (user) {
      setPatientName((prev) => prev || user.name || "");
      setPhone((prev) => prev || user.phone || "");
    }
  }, [isRxModalOpen, user]);

  // Create & cleanup image preview URL
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const validateAndSetFile = (selected: File | null) => {
    if (!selected) return;
    const ext = selected.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["jpg", "jpeg", "png", "webp", "pdf"].includes(ext)) {
      showToast(
        "Format file hanya mendukung JPG, JPEG, PNG, WEBP, atau PDF.",
        "error"
      );
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      showToast("Ukuran file resep maksimal 5 MB.", "error");
      return;
    }
    setFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] || null;
    validateAndSetFile(dropped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBranch) return;
    if (!patientName.trim()) {
      showToast("Nama pasien wajib diisi.", "error");
      return;
    }
    if (!phone.trim()) {
      showToast("No. WhatsApp aktif wajib diisi.", "error");
      return;
    }
    if (!file) {
      showToast(
        "Silakan pilih foto atau PDF resep dokter terlebih dahulu.",
        "error"
      );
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
          upErr.error ||
            "Silakan masuk akun pasien untuk mengunggah resep dokter",
          "error"
        );
        return;
      }
      const upJson = await upRes.json();
      const uploadedUrl: string = upJson.url;
      const uploadedPath: string = upJson.path;

      const combinedNotes = [
        rxModalProduct
          ? `Permintaan Obat Keras (Rx): ${rxModalProduct.name}`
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

  const pharmacistName =
    activeBranch?.pharmacistName ?? LEAD_PHARMACIST.name;
  const pharmacistSipa =
    activeBranch?.sipaNumber ?? LEAD_PHARMACIST.sipa;
  const pharmacistPhoto = getPharmacistPhotoByName(pharmacistName);
  const branchShortName = activeBranch?.shortName ?? "Banyumanik";

  return (
    <Dialog open={isRxModalOpen} onOpenChange={(open) => !open && closeRxModal()}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[540px] rounded-2xl p-0 gap-0 overflow-hidden bg-white dark:bg-[#0A0F1C] border border-slate-200/80 dark:border-white/10 shadow-2xl max-h-[92vh] flex flex-col"
      >
        {/* 1. HEADER MODAL */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="relative w-10 h-10 aspect-square rounded-full overflow-hidden border border-slate-200/80 dark:border-white/15 bg-slate-100">
                <Image
                  src={pharmacistPhoto}
                  alt={pharmacistName}
                  fill
                  sizes="40px"
                  unoptimized
                  className="object-cover object-top"
                />
              </div>
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0A0F1C]"
              />
            </div>

            <div className="min-w-0">
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span className="truncate">Unggah Resep Dokter (Rx)</span>
                <BadgeCheck
                  className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {LEAD_PHARMACIST.name} (SIPA: {pharmacistSipa}) · Cabang {branchShortName}
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={closeRxModal}
            aria-label="Tutup modal unggah resep"
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* BODY FORM */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto flex-1"
        >
          {rxModalProduct && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              <strong>{rxModalProduct.name}</strong> tergolong Obat Keras (Rx).
              Unggah foto resep dokter agar Apoteker dapat memverifikasi pesanan
              Anda.
            </div>
          )}

          {/* 2. AREA UPLOAD RESEP */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            className="sr-only"
            onChange={(e) => {
              validateAndSetFile(e.target.files?.[0] || null);
              e.target.value = "";
            }}
          />

          {file ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50/60 dark:bg-[#11192B] p-4 flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview foto resep"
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
                  {(file.size / 1024).toFixed(1)} KB · Siap dikirim ke Apoteker
                </p>

                <div className="flex items-center gap-2 pt-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ganti</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-rose-950/30 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors"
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
              className={`rounded-2xl border border-dashed p-5 flex flex-col items-center text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-[#0B57D0] bg-blue-50/50 dark:bg-blue-500/10"
                  : "border-slate-300 dark:border-white/20 bg-slate-50/50 dark:bg-white/5 hover:border-[#0B57D0]"
              }`}
            >
              <img
                src="/images/bento-resep.webp"
                alt="Ilustrasi 3D unggah resep dokter"
                className="w-20 h-20 object-contain mb-3 select-none pointer-events-none"
              />

              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Pilih atau seret foto resep dokter
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Format JPG, PNG, atau PDF · Maks. 5 MB
              </p>

              <span className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs">
                <Camera className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400" aria-hidden="true" />
                <span>Ambil / Pilih Foto Resep</span>
              </span>

              {/* Strip 3 Tips Foto */}
              <div className="mt-4 w-full rounded-xl bg-blue-50/60 dark:bg-blue-500/10 px-3 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#0B57D0] dark:text-blue-300">
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Tulisan Terbaca</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Seluruh Kertas Masuk</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Ada Paraf Dokter</span>
                </span>
              </div>
            </div>
          )}

          {/* 3. FORM DATA PASIEN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="rx-patient-name"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Nama Pasien Sesuai Resep *</span>
              </label>
              <input
                id="rx-patient-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Contoh: Hendra Darmadi"
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0B57D0] focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rx-patient-phone"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>No. WhatsApp Aktif *</span>
              </label>
              <input
                id="rx-patient-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 0812-xxxx-xxxx"
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0B57D0] focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rx-notes"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <ClipboardList
                className="w-3.5 h-3.5 text-slate-400"
                aria-hidden="true"
              />
              <span>Catatan Klinis / Alergi Obat (Opsional)</span>
            </label>
            <textarea
              id="rx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Alergi penisilin, resep dari dr. Hartono Sp.PD"
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0B57D0] focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors resize-none"
            />
          </div>

          {/* 4. FOOTER & CTA */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] active:scale-[0.99] text-white font-semibold text-sm py-3 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Mengirim Resep...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim Resep ke Apoteker</span>
                </>
              )}
            </button>

            <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                Resep terenkripsi &amp; langsung diterima Apoteker Cabang{" "}
                {branchShortName}
              </span>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
