"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UploadCloud,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  RefreshCw,
  Trash2,
  Clock,
  ArrowRight,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { LEAD_PHARMACIST } from "@/lib/pharmacists-config";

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
}

export function UploadPrescriptionView() {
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
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    rxCode: string;
    consultationId: string;
    branchName: string;
    pharmacistName: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-24">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-slate-500 dark:text-slate-400 mb-4 flex items-center flex-wrap gap-1.5"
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
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Unggah Resep Dokter
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            Foto resep akan diperiksa Apoteker cabang {branchName} sebelum Anda
            memilih pengiriman dan pembayaran.
          </p>
        </header>

        {/* ================================================================ */}
        {/* POST-SUBMIT STATE: MENUNGGU VERIFIKASI APOTEKER                  */}
        {/* ================================================================ */}
        {submittedInfo ? (
          <div className="max-w-xl rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 p-6 sm:p-8 space-y-5">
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
                  Anda terlebih dahulu. Setelah disetujui, Anda dapat
                  melanjutkan pemilihan pengiriman dan pembayaran.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-4 space-y-2 text-xs">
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
          /* 2-COLUMN ASYMMETRIC FORM (TAHAP 1: UNGGAH RESEP)                 */
          /* ================================================================ */
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* KOLOM KIRI (lg:col-span-8) */}
            <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 p-6 sm:p-7 space-y-5">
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

              {/* 1. Nama Pasien & No. WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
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
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors tabular-nums"
                  />
                </div>
              </div>

              {/* 2. Foto / PDF Resep */}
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

              {/* 3. Catatan untuk Apoteker (Opsional) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="rx-upload-notes"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Catatan untuk Apoteker (Opsional)
                </label>
                <textarea
                  id="rx-upload-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Riwayat alergi obat atau permintaan khusus (opsional)"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors resize-none"
                />
              </div>

              {/* 4. Catatan Kaki Tipis */}
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 leading-relaxed">
                Resep diverifikasi manual oleh Apoteker ber-SIPA. Pilihan Pick
                Up/GoSend dan pembayaran muncul setelah resep disetujui.
              </p>
            </div>

            {/* KOLOM KANAN (lg:col-span-4): KARTU STICKY RINGKASAN PENGAJUAN */}
            <aside className="lg:col-span-4 lg:sticky lg:top-28">
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11192B] p-6">
                <span className="inline-block text-[11px] font-medium bg-[#0B57D0]/10 dark:bg-[#0B57D0]/20 text-[#0B57D0] dark:text-blue-300 px-2.5 py-1 rounded-full mb-3">
                  Tahap 1 dari 2
                </span>

                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Ringkasan Pengajuan
                </h2>

                {/* Verifikasi Apoteker Penanggung Jawab */}
                <div className="mt-4 flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <div className="relative w-12 h-12 aspect-square rounded-xl overflow-hidden shrink-0 border border-slate-200/70 dark:border-white/10">
                    <Image
                      src={LEAD_PHARMACIST.photo}
                      alt={LEAD_PHARMACIST.name}
                      fill
                      sizes="48px"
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

                <div className="mt-4 py-4 border-y border-slate-100 dark:border-white/10 space-y-2.5 text-xs">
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
                      Status
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Menunggu Verifikasi
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Pengiriman &amp; Bayar
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Setelah disetujui
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-5 bg-[#0B57D0] hover:bg-[#0947AD] text-white rounded-xl py-3 px-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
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
                    <span>Kirim untuk Diverifikasi</span>
                  )}
                </button>

                <p className="text-[11px] text-slate-400 text-center mt-3 leading-relaxed">
                  Notifikasi hasil verifikasi dikirim ke akun dan WhatsApp Anda.
                </p>
              </div>
            </aside>
          </form>
        )}
      </div>
    </main>
  );
}
