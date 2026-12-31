"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Stethoscope,
  Send,
  Paperclip,
  FileText,
  ExternalLink,
  CheckCircle2,
  ShoppingCart,
  Loader2,
  RefreshCw,
  ShieldAlert,
  FileUp,
  Store,
  MessageCircle,
  X,
  Plus,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatFullDateTimeWIB } from "@/lib/format";
import {
  getPrescriptionStatusMeta,
  isPdfAttachmentUrl,
  normalizePrescriptionStatus,
} from "@/lib/prescription-status";
import { isStaffRole } from "@/lib/session-token";
import { Button } from "@/components/ui/button";
import { ChatProductRecommendationCards } from "./ChatProductRecommendationCards";
import { PharmacistProductPickerModal } from "./PharmacistProductPickerModal";
import type { ChatRecommendationItemDTO } from "@/lib/consultation-hydration";

interface RecommendedProductSnap {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  sellPrice: number;
  stockQty: number;
}

interface ChatMessageDTO {
  id: string;
  sender: "user" | "ai" | "pharmacist" | "system";
  messageType?: string;
  content: string;
  recommendedProductId?: string | null;
  recommendedProduct?: RecommendedProductSnap | null;
  recommendationItems?: ChatRecommendationItemDTO[];
  isRxApproved: boolean;
  signaNote?: string | null;
  attachmentUrl?: string | null;
  createdAt: string;
}

interface ConsultationDTO {
  id: string;
  rxCode?: string | null;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  branchId: string;
  mode: string;
  status: string;
  prescriptionImageUrl?: string | null;
  prescriptionNotes?: string | null;
  prescriptionStatus: string;
  pharmacistNote?: string | null;
  deliveryMethod?: string;
  shippingAddress?: string | null;
  shippingFee?: number;
  paymentMethod?: string;
  updatedAt: string;
  transactions?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalSales: number;
    deliveryMethod: string;
    paymentMethod: string;
  }>;
  branch: {
    id: string;
    shortName: string;
    name: string;
    pharmacistName: string;
    sipaNumber: string;
    isCurrentlyOpen: boolean;
  };
  messages: ChatMessageDTO[];
}

export function PrescriptionChatPageView() {
  const searchParams = useSearchParams();
  const targetConsultationId = searchParams.get("consultationId");
  const targetRxCode = searchParams.get("rxCode");

  const { user, products, showToast } = useHopeCare();
  const isStaff = isStaffRole(user?.role);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [consultations, setConsultations] = useState<ConsultationDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    targetConsultationId
  );
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accessErrorStatus, setAccessErrorStatus] = useState<number | null>(null);
  const [messageText, setMessageText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [reuploadOpen, setReuploadOpen] = useState(false);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploadPreviewUrl, setReuploadPreviewUrl] = useState<string | null>(null);
  const [reuploading, setReuploading] = useState(false);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  const loadConsultations = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch("/api/consultations", { cache: "no-store" });
        if (!res.ok) {
          if (silent && res.status >= 500) {
            return;
          }
          const err = await res.json().catch(() => ({}));
          setAccessErrorStatus(res.status);
          setAccessError(
            err.error || "Gagal memuat ruang chat apoteker."
          );
          return;
        }
        const data = await res.json();
        const list: ConsultationDTO[] = data.consultations || [];
        setConsultations(list);

        if (targetConsultationId) {
          const found = list.find((c) => c.id === targetConsultationId);
          if (!found) {
            setAccessErrorStatus(404);
            setAccessError(
              "Ruang chat resep tidak ditemukan atau Anda tidak berwenang mengakses sesi ini."
            );
            setSelectedId(null);
            return;
          }
          setAccessError(null);
          setAccessErrorStatus(null);
          setSelectedId(found.id);
        } else if (targetRxCode) {
          const foundByCode = list.find(
            (c) => c.rxCode?.toLowerCase() === targetRxCode.toLowerCase()
          );
          if (foundByCode) {
            setAccessError(null);
            setAccessErrorStatus(null);
            setSelectedId(foundByCode.id);
          } else if (list.length > 0) {
            setAccessError(null);
            setAccessErrorStatus(null);
            setSelectedId((prev) => prev || list[0].id);
          }
        } else {
          setAccessError(null);
          setAccessErrorStatus(null);
          setSelectedId((prev) => {
            if (prev && list.some((c) => c.id === prev)) return prev;
            const rxFirst = list.find(
              (c) => c.prescriptionImageUrl || c.rxCode
            );
            return rxFirst?.id ?? list[0]?.id ?? null;
          });
        }
      } catch {
        if (!silent) {
          setAccessErrorStatus(0);
          setAccessError("Gagal terhubung ke server. Silakan coba lagi.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [targetConsultationId, targetRxCode]
  );

  useEffect(() => {
    void loadConsultations(false);
  }, [loadConsultations]);

  useEffect(() => {
    const timer = setInterval(() => {
      void loadConsultations(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [loadConsultations]);

  const activeSession =
    consultations.find((c) => c.id === selectedId) ?? null;

  useEffect(() => {
    setPreviewError(false);
    setReuploadOpen(false);
    setReuploadFile(null);
  }, [activeSession?.id, activeSession?.prescriptionImageUrl]);

  useEffect(() => {
    if (
      !reuploadFile ||
      reuploadFile.type === "application/pdf" ||
      reuploadFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setReuploadPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(reuploadFile);
    setReuploadPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [reuploadFile]);

  const handleReuploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !reuploadFile || reuploading) return;

    const ext = reuploadFile.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["jpg", "jpeg", "png", "webp", "pdf"].includes(ext)) {
      showToast("Format file hanya mendukung JPG, JPEG, PNG, WEBP, atau PDF.", "error");
      return;
    }
    if (reuploadFile.size > 5 * 1024 * 1024) {
      showToast("Ukuran file maksimal 5 MB.", "error");
      return;
    }

    setReuploading(true);
    try {
      const fd = new FormData();
      fd.append("file", reuploadFile);
      const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
      if (!upRes.ok) {
        const upErr = await upRes.json().catch(() => ({}));
        showToast(upErr.error || "Gagal mengunggah ulang file resep", "error");
        return;
      }
      const upJson = await upRes.json();

      const patchRes = await fetch(`/api/consultations/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upload_rx",
          prescriptionImageUrl: upJson.url,
        }),
      });

      if (!patchRes.ok) {
        const err = await patchRes.json().catch(() => ({}));
        showToast(err.error || "Gagal mengirim ulang resep", "error");
        return;
      }

      setReuploadOpen(false);
      setReuploadFile(null);
      await loadConsultations(true);
      showToast(
        "Resep ulang berhasil dikirim! Status kembali ke Menunggu Approval Apoteker.",
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan saat mengunggah ulang resep.", "error");
    } finally {
      setReuploading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || sending) return;
    if (!messageText.trim() && !pendingFile) return;

    setSending(true);
    try {
      let attachmentUrl: string | null = null;
      if (pendingFile) {
        const fd = new FormData();
        fd.append("file", pendingFile);
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        if (!upRes.ok) {
          const upErr = await upRes.json().catch(() => ({}));
          showToast(upErr.error || "Gagal mengunggah lampiran", "error");
          return;
        }
        const upJson = await upRes.json();
        attachmentUrl = upJson.url;
      }

      // Ensure session is in live pharmacist mode so customer messages don't trigger chatbot auto-reply
      if (!isStaff && activeSession.mode !== "pharmacist_live") {
        await fetch(`/api/consultations/${activeSession.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "escalate" }),
        });
      }

      const content =
        messageText.trim() || "Mengunggah lampiran tambahan untuk apoteker.";

      const res = await fetch(
        `/api/consultations/${activeSession.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: isStaff ? "pharmacist" : "user",
            content,
            attachmentUrl,
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal mengirim pesan", "error");
        return;
      }

      setMessageText("");
      setPendingFile(null);
      await loadConsultations(true);
      setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } catch {
      showToast("Terjadi kesalahan saat mengirim pesan.", "error");
    } finally {
      setSending(false);
    }
  };

  const handleSendRecommendations = async (
    items: Array<{ productId: string; qty: number; note?: string }>,
    introMessage?: string
  ): Promise<boolean> => {
    if (!activeSession) return false;
    const res = await fetch(`/api/consultations/${activeSession.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: "pharmacist",
        messageType: "PRODUCT_RECOMMENDATION",
        content: introMessage || "",
        recommendationItems: items,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || "Gagal mengirim rekomendasi obat", "error");
      return false;
    }
    await loadConsultations(true);
    setTimeout(() => {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
    showToast(`${items.length} rekomendasi obat terkirim ke chat pasien`, "success");
    return true;
  };

  if (loading) {
    return (
      <main className="flex-1 bg-[#F4F9FC] py-16 px-4 flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <Loader2 className="w-4 h-4 animate-spin text-[#0077B6]" />
          <span>Memuat ruang chat apoteker...</span>
        </div>
      </main>
    );
  }

  if (accessError) {
    const isAuthOrAccessError =
      accessErrorStatus === 401 ||
      accessErrorStatus === 403 ||
      accessErrorStatus === 404;

    return (
      <main className="flex-1 bg-[#F4F9FC] py-12 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#FECACA] p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-base font-extrabold text-[#0B2545]">
            {isAuthOrAccessError
              ? "Akses Ruang Chat Dibatasi"
              : "Gagal Memuat Ruang Chat"}
          </h1>
          <p className="text-xs text-[#475569] leading-relaxed">
            {accessError}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAccessError(null);
                setAccessErrorStatus(null);
                void loadConsultations(false);
              }}
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Coba Muat Ulang
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/">Kembali ke Beranda</Link>
            </Button>
            <Button asChild variant="cta" size="sm">
              <Link href="/unggah-resep">Unggah Resep Baru</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-[#F4F9FC] py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
              Chat Langsung dengan Apoteker
            </h1>
            <p className="text-xs text-[#475569]">
              Pantau persetujuan resep dokter, klarifikasi dosis, dan konsultasi
              langsung dengan apoteker berlisensi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadConsultations(false)}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Segarkan</span>
            </Button>
            {!isStaff && (
              <Button asChild variant="cta" size="sm">
                <Link href="/unggah-resep">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Unggah Resep Baru</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        {consultations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center space-y-3">
            <MessageCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="text-sm font-bold text-[#0B2545]">
              Belum Ada Riwayat Resep atau Konsultasi
            </h2>
            <p className="text-xs text-[#475569] max-w-sm mx-auto">
              Unggah foto atau PDF resep dokter terlebih dahulu untuk memulai
              proses verifikasi dan chat langsung dengan Apoteker.
            </p>
            <Button asChild variant="cta" size="sm">
              <Link href="/unggah-resep">Unggah Resep Sekarang</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: SESSION LIST */}
            <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-[#0B2545] uppercase tracking-wider">
                  Daftar Resep &amp; Sesi ({consultations.length})
                </h2>
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {consultations.map((c) => {
                  const isActive = c.id === activeSession?.id;
                  const meta = getPrescriptionStatusMeta(c.prescriptionStatus);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left p-3 rounded-xl border transition space-y-1.5 ${
                        isActive
                          ? "bg-sky-50/70 border-[#0077B6]"
                          : "bg-[#F4F9FC]/60 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0B2545] truncate">
                          {c.rxCode || c.customerName}
                        </span>
                        <span className="text-[10px] text-[#64748B] shrink-0">
                          {formatFullDateTimeWIB(c.updatedAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] flex items-center gap-1">
                        <Store className="w-3 h-3 text-[#0077B6]" />
                        <span>{c.branch.shortName}</span>
                        {isStaff && (
                          <span className="truncate">&bull; {c.customerName}</span>
                        )}
                      </p>
                      {meta.status !== "NONE" && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* RIGHT: CHATBOX & PRESCRIPTION PREVIEW */}
            <section className="lg:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] flex flex-col h-[640px] overflow-hidden">
              {activeSession ? (
                <>
                  {/* Chat Header */}
                  <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-[#F4F9FC]/50">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#0B2545] text-[#00B4D8] flex items-center justify-center shrink-0">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm font-extrabold text-[#0B2545] truncate">
                            {isStaff
                              ? activeSession.customerName
                              : activeSession.branch.pharmacistName}
                          </h2>
                          {activeSession.rxCode && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-[#0077B6]">
                              {activeSession.rxCode}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#475569] truncate">
                          Cabang {activeSession.branch.shortName} &bull; SIPA{" "}
                          {activeSession.branch.sipaNumber}
                        </p>
                      </div>
                    </div>

                    {(() => {
                      const meta = getPrescriptionStatusMeta(
                        activeSession.prescriptionStatus
                      );
                      if (meta.status === "NONE") return null;
                      return (
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Prescription File Preview Strip */}
                  {activeSession.prescriptionImageUrl && (
                    <div className="px-4 py-3 border-b border-[#E2E8F0] bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {isPdfAttachmentUrl(
                          activeSession.prescriptionImageUrl
                        ) ? (
                          <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0077B6] shrink-0">
                            <FileText className="w-6 h-6" />
                          </div>
                        ) : !previewError ? (
                          <img
                            src={activeSession.prescriptionImageUrl}
                            alt="Dokumen Resep"
                            onError={() => setPreviewError(true)}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 text-xs">
                          <p className="font-bold text-[#0B2545]">
                            Lampiran Resep Dokter
                          </p>
                          <p className="text-[11px] text-[#475569] line-clamp-1">
                            {activeSession.prescriptionNotes ||
                              "Dokumen resep terunggah"}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-[#0B2545]">
                              {activeSession.deliveryMethod === "GOSEND"
                                ? `GoSend (${formatIDR(activeSession.shippingFee ?? 10000)})`
                                : "Pick Up (Rp 0)"}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-[#0B2545]">
                              {activeSession.paymentMethod === "CASH"
                                ? "Cash / Tunai"
                                : "QRIS"}
                            </span>
                          </div>
                          {activeSession.deliveryMethod === "GOSEND" &&
                            activeSession.shippingAddress && (
                              <p className="text-[11px] text-[#475569] mt-1 line-clamp-2 leading-snug">
                                Alamat GoSend: {activeSession.shippingAddress}
                              </p>
                            )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0077B6] text-xs font-semibold text-[#0077B6]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Lihat Resep</span>
                        </a>
                        {!isStaff &&
                          normalizePrescriptionStatus(
                            activeSession.prescriptionStatus
                          ) === "APPROVED" && (
                            <Link
                              href={
                                activeSession.transactions?.[0]?.invoiceNumber
                                  ? `/pesanan?invoice=${encodeURIComponent(activeSession.transactions[0].invoiceNumber)}`
                                  : "/profile?tab=transactions"
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Lihat Status Pesanan</span>
                            </Link>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Pharmacist Rejection / Discussion Notice + Inline Re-upload */}
                  {!isStaff &&
                    (normalizePrescriptionStatus(
                      activeSession.prescriptionStatus
                    ) === "REJECTED" ||
                      normalizePrescriptionStatus(
                        activeSession.prescriptionStatus
                      ) === "NEED_DISCUSSION") && (
                      <div
                        className={`px-4 py-3 border-b text-xs space-y-2.5 ${
                          normalizePrescriptionStatus(
                            activeSession.prescriptionStatus
                          ) === "REJECTED"
                            ? "bg-rose-50 border-rose-200 text-rose-950"
                            : "bg-sky-50 border-sky-200 text-[#0B2545]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 flex-1 min-w-0">
                            <p className="font-bold">
                              {normalizePrescriptionStatus(
                                activeSession.prescriptionStatus
                              ) === "REJECTED"
                                ? "Resep Ditolak — Perlu Upload Ulang"
                                : "Apoteker Memerlukan Klarifikasi / Foto Lebih Jelas"}
                            </p>
                            {activeSession.pharmacistNote && (
                              <p className="text-[11px] leading-relaxed">
                                Catatan Apoteker:{" "}
                                <strong>{activeSession.pharmacistNote}</strong>
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setReuploadOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-white font-semibold text-[11px] shrink-0"
                          >
                            <FileUp className="w-3.5 h-3.5 text-[#00B4D8]" />
                            <span>
                              {reuploadOpen ? "Tutup Form" : "Upload Ulang Resep"}
                            </span>
                          </button>
                        </div>

                        {reuploadOpen && (
                          <form
                            onSubmit={handleReuploadSubmit}
                            className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5"
                          >
                            <label className="block text-[11px] font-semibold text-[#0B2545]">
                              Pilih Foto / PDF Resep Baru (JPG, JPEG, PNG, WEBP, PDF &bull; maks. 5 MB):
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                                onChange={(e) =>
                                  setReuploadFile(e.target.files?.[0] || null)
                                }
                                className="text-[11px] text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#F4F9FC] file:text-[#0B2545] hover:file:bg-sky-100"
                              />
                              <Button
                                type="submit"
                                variant="cta"
                                size="sm"
                                disabled={!reuploadFile || reuploading}
                              >
                                {reuploading && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                <span>
                                  {reuploading
                                    ? "Mengunggah..."
                                    : "Kirim Ulang Resep"}
                                </span>
                              </Button>
                            </div>
                            {reuploadPreviewUrl && (
                              <img
                                src={reuploadPreviewUrl}
                                alt="Pratinjau Resep Baru"
                                className="w-24 h-24 rounded-lg object-cover border border-slate-200"
                              />
                            )}
                          </form>
                        )}
                      </div>
                    )}

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F9FC]/60 text-xs">
                    {activeSession.messages.map((msg) => {
                      if (msg.sender === "system") {
                        return (
                          <div
                            key={msg.id}
                            className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center text-[11px]"
                          >
                            {msg.content}
                          </div>
                        );
                      }

                      const isCustomerMsg = msg.sender === "user";
                      const alignRight = isStaff
                        ? !isCustomerMsg
                        : isCustomerMsg;

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            alignRight ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-2 shadow-2xs ${
                              alignRight
                                ? "bg-[#0B2545] text-white rounded-br-sm"
                                : "bg-white border border-slate-200 text-[#0B2545] rounded-bl-sm"
                            }`}
                          >
                            <div className="flex items-center gap-2 text-[10px] opacity-80">
                              <span className="font-bold">
                                {msg.sender === "user"
                                  ? activeSession.customerName
                                  : msg.sender === "pharmacist"
                                  ? activeSession.branch.pharmacistName
                                  : "Asisten AI"}
                              </span>
                              <span>&bull;</span>
                              <span>{formatFullDateTimeWIB(msg.createdAt)}</span>
                            </div>

                            <p className="leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>

                            {msg.attachmentUrl && (
                              <a
                                href={msg.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold ${
                                  alignRight
                                    ? "bg-white/15 text-white hover:bg-white/25"
                                    : "bg-[#F4F9FC] text-[#0077B6] border border-slate-200"
                                }`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Buka Lampiran</span>
                              </a>
                            )}

                            {msg.recommendationItems &&
                            msg.recommendationItems.length > 0 &&
                            !msg.isRxApproved ? (
                              <ChatProductRecommendationCards
                                branchId={activeSession.branchId}
                                consultationId={activeSession.id}
                                items={msg.recommendationItems}
                                isStaffView={isStaff}
                                isRxApproved={msg.isRxApproved}
                              />
                            ) : (
                              msg.recommendedProduct &&
                              (() => {
                                const prod = msg.recommendedProduct;
                                if (!msg.isRxApproved) {
                                  const matchedImage =
                                    products.find((p) => p.id === prod.productId)
                                      ?.imageUrl ?? null;
                                  return (
                                    <ChatProductRecommendationCards
                                      branchId={activeSession.branchId}
                                      consultationId={activeSession.id}
                                      items={[
                                        {
                                          id: `${msg.id}-${prod.productId}`,
                                          productId: prod.productId,
                                          sku: prod.sku,
                                          name: prod.name,
                                          brand: prod.brand,
                                          unit: prod.unit,
                                          category: "Obat & Kesehatan",
                                          drugClassification: prod.drugClassification,
                                          imageUrl: matchedImage,
                                          snapshotName: prod.name,
                                          snapshotPrice: prod.sellPrice,
                                          sellPrice: prod.sellPrice,
                                          stockQty: prod.stockQty,
                                          qty: 1,
                                          note: msg.signaNote ?? null,
                                        },
                                      ]}
                                      isStaffView={isStaff}
                                      isRxApproved={false}
                                    />
                                  );
                                }
                                const isApprovedRx =
                                  msg.isRxApproved &&
                                  normalizePrescriptionStatus(
                                    activeSession.prescriptionStatus
                                  ) === "APPROVED";
                                const linkedTx = activeSession.transactions?.[0];

                              return (
                                <div className="p-3 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] text-[#0B2545] space-y-2">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    {msg.isRxApproved ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Disetujui Apotek &mdash; Dalam Antrean Obat
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold text-[#0077B6]">
                                        Rekomendasi Produk
                                      </span>
                                    )}
                                    {activeSession.rxCode && msg.isRxApproved && (
                                      <span className="font-mono text-[10px] font-bold text-[#0077B6] bg-white px-2 py-0.5 rounded border border-slate-200">
                                        {activeSession.rxCode}
                                      </span>
                                    )}
                                  </div>

                                  <div>
                                    <p className="font-bold text-xs">{prod.name}</p>
                                    <p className="text-[11px] text-[#475569]">
                                      {prod.brand} &bull; {prod.unit}
                                    </p>
                                  </div>

                                  {msg.signaNote && (
                                    <p className="text-[11px] text-[#005F94] font-semibold bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                                      Aturan pakai: {msg.signaNote}
                                    </p>
                                  )}

                                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 flex-wrap">
                                    <div>
                                      <span className="text-[10px] text-[#64748B] block tabular-nums">
                                        {linkedTx
                                          ? `Total Pesanan (${linkedTx.invoiceNumber})`
                                          : `Stok cabang: ${prod.stockQty}`}
                                      </span>
                                      <span className="font-extrabold tabular-nums text-[#0077B6]">
                                        {formatIDR(
                                          linkedTx ? linkedTx.totalSales : prod.sellPrice
                                        )}
                                      </span>
                                    </div>

                                    {!isStaff &&
                                      (isApprovedRx ? (
                                        <Link
                                          href={
                                            linkedTx
                                              ? `/pesanan?invoice=${encodeURIComponent(linkedTx.invoiceNumber)}`
                                              : "/profile?tab=transactions"
                                          }
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Sedang Diproses Apotek</span>
                                        </Link>
                                      ) : (
                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                          Menunggu Approval
                                        </span>
                                      ))}
                                  </div>
                                </div>
                              );
                            })()
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatBottomRef} />
                  </div>

                  {/* Message Input */}
                  <form
                    onSubmit={handleSendMessage}
                    className="p-3.5 border-t border-[#E2E8F0] bg-white space-y-2"
                  >
                    {pendingFile && (
                      <div className="px-3 py-1.5 rounded-lg bg-[#F4F9FC] border border-slate-200 flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-[#0B2545]">
                          Lampiran: {pendingFile.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingFile(null)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      {isStaff && (
                        <button
                          type="button"
                          title="Tambah Rekomendasi Obat"
                          aria-label="Tambah Rekomendasi Obat"
                          onClick={() => setPickerOpen(true)}
                          className="p-2.5 rounded-xl border border-slate-200 bg-[#F4F9FC] hover:border-[#0077B6] text-[#0B2545] shrink-0"
                        >
                          <Plus className="w-4 h-4 text-[#0077B6]" />
                        </button>
                      )}
                      <label
                        title="Lampirkan foto/PDF resep"
                        className="p-2.5 rounded-xl border border-slate-200 bg-[#F4F9FC] hover:border-[#0077B6] text-[#0077B6] cursor-pointer shrink-0"
                      >
                        <Paperclip className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                          className="hidden"
                          onChange={(e) =>
                            setPendingFile(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      <input
                        type="text"
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder={
                          isStaff
                            ? "Tulis balasan atau klarifikasi resep untuk pasien..."
                            : "Tulis pesan atau klarifikasi untuk Apoteker..."
                        }
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F4F9FC] border border-slate-200 text-xs text-[#0B2545] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0077B6]/25 focus:border-[#0077B6]"
                      />
                      <Button
                        type="submit"
                        variant="cta"
                        disabled={
                          sending || (!messageText.trim() && !pendingFile)
                        }
                        className="h-10 px-4 rounded-xl"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span className="hidden sm:inline">Kirim</span>
                      </Button>
                    </div>
                  </form>
                </>
              ) : null}
            </section>
          </div>
        )}
      </div>

      {isStaff && activeSession && (
        <PharmacistProductPickerModal
          open={pickerOpen}
          branchId={activeSession.branchId}
          branchLabel={activeSession.branch.shortName}
          onClose={() => setPickerOpen(false)}
          onSend={handleSendRecommendations}
        />
      )}
    </main>
  );
}
