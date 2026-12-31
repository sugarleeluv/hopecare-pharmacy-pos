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
import { formatIDR } from "@/lib/format";

function formatShortTimeWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const timeZone = "Asia/Jakarta";
  const todayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const dateKey = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  })
    .format(date)
    .replace(".", ":");
  if (dateKey === todayKey) return timePart;
  const dayMonth = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
  }).format(date);
  return `${dayMonth} ${timePart}`;
}

function getPharmacistPhotoUrl(c: ConsultationDTO): string | null {
  if (c.pharmacist?.avatarUrl) return c.pharmacist.avatarUrl;
  const code = (c.branch.code || "").toUpperCase();
  const pharmName = (c.branch.pharmacistName || "").toLowerCase();
  const shortName = (c.branch.shortName || "").toLowerCase();
  if (code === "SMG" || pharmName.includes("nadia") || shortName.includes("semarang")) {
    return "/images/pharmacists/nadia.webp";
  }
  if (code === "BYM" || pharmName.includes("dimas") || shortName.includes("banyumanik")) {
    return "/images/pharmacists/dimas.webp";
  }
  if (code === "YK" || pharmName.includes("ratna") || shortName.includes("yogyakarta")) {
    return "/images/pharmacists/ratna.webp";
  }
  return null;
}

function getInitials(name: string): string {
  const parts = (name || "HC").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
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
  customer?: {
    avatarUrl?: string | null;
  } | null;
  pharmacist?: {
    avatarUrl?: string | null;
  } | null;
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
    code?: string;
    shortName: string;
    name: string;
    pharmacistName: string;
    sipaNumber: string;
    isCurrentlyOpen: boolean;
  };
  messages: ChatMessageDTO[];
}

interface PrescriptionChatPageViewProps {
  embedded?: boolean;
}

export function PrescriptionChatPageView({
  embedded = false,
}: PrescriptionChatPageViewProps = {}) {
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
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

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
    const loader = (
      <div className="flex items-center justify-center gap-2 text-xs text-slate-500 py-14">
        <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
        <span>Memuat ruang chat apoteker...</span>
      </div>
    );
    return embedded ? (
      loader
    ) : (
      <main className="flex-1 bg-[#F4F9FC] py-16 px-4 flex items-center justify-center">
        {loader}
      </main>
    );
  }

  if (accessError) {
    const isAuthOrAccessError =
      accessErrorStatus === 401 ||
      accessErrorStatus === 403 ||
      accessErrorStatus === 404;

    const errorCard = (
      <div className="max-w-md w-full bg-white rounded-2xl border border-[#FECACA] p-7 text-center space-y-4 mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-base font-extrabold text-slate-900">
          {isAuthOrAccessError
            ? "Akses Ruang Chat Dibatasi"
            : "Gagal Memuat Ruang Chat"}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">{accessError}</p>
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
          {!embedded && (
            <Button asChild variant="outline" size="sm">
              <Link href="/">Kembali ke Beranda</Link>
            </Button>
          )}
          <Button asChild variant="cta" size="sm">
            <Link href="/unggah-resep">Unggah Resep Baru</Link>
          </Button>
        </div>
      </div>
    );

    return embedded ? (
      <div className="py-8">{errorCard}</div>
    ) : (
      <main className="flex-1 bg-[#F4F9FC] py-12 px-4 flex items-center justify-center">
        {errorCard}
      </main>
    );
  }

  const renderAvatar = (c: ConsultationDTO, sizeClass = "w-9 h-9", showOnline = false) => {
    const avatarKey = isStaff ? `cust-${c.id}` : `pharm-${c.branch.id}`;
    const src = isStaff
      ? c.customer?.avatarUrl ?? null
      : getPharmacistPhotoUrl(c);
    const failed = Boolean(failedAvatars[avatarKey]);

    return (
      <div className={`relative ${sizeClass} shrink-0`}>
        <div className="w-full h-full rounded-full overflow-hidden border border-slate-200 bg-[#EFF6FF] text-[#0B57D0] flex items-center justify-center">
          {src && !failed ? (
            <img
              src={src}
              alt={isStaff ? c.customerName : c.branch.pharmacistName}
              onError={() =>
                setFailedAvatars((prev) => ({ ...prev, [avatarKey]: true }))
              }
              className="w-full h-full object-cover object-top"
              referrerPolicy="no-referrer"
            />
          ) : isStaff ? (
            <span className="text-[11px] font-bold">
              {getInitials(c.customerName)}
            </span>
          ) : (
            <Stethoscope className="w-4 h-4" />
          )}
        </div>
        {showOnline && !isStaff && c.branch.isCurrentlyOpen && (
          <span
            aria-hidden="true"
            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
          />
        )}
      </div>
    );
  };

  const renderSessionListItem = (c: ConsultationDTO) => {
    const isActive = c.id === activeSession?.id;
    const meta = getPrescriptionStatusMeta(c.prescriptionStatus);
    const lastUserOrPharm = [...c.messages]
      .reverse()
      .find((m) => m.sender !== "system" && m.sender !== "ai");
    const previewText = lastUserOrPharm?.content?.trim()
      ? lastUserOrPharm.content.trim()
      : c.branch.shortName;

    return (
      <button
        key={c.id}
        type="button"
        onClick={() => setSelectedId(c.id)}
        className={`w-full text-left px-3.5 py-3 flex items-center gap-2.5 transition-colors cursor-pointer border-l-2 ${
          isActive
            ? "bg-[#EFF6FF]/80 border-l-[#0B57D0]"
            : "bg-white border-l-transparent hover:bg-slate-50"
        }`}
      >
        {renderAvatar(c, "w-9 h-9", true)}
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 truncate">
              {c.rxCode || (isStaff ? c.customerName : c.branch.shortName)}
            </span>
            <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
              {formatShortTimeWIB(c.updatedAt)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 truncate">{previewText}</p>
          {meta.status !== "NONE" && (
            <span
              className={`block text-[10px] font-semibold truncate ${
                meta.status === "APPROVED"
                  ? "text-emerald-600"
                  : meta.status === "REJECTED"
                  ? "text-rose-600"
                  : "text-amber-600"
              }`}
            >
              {meta.label}
            </span>
          )}
        </div>
      </button>
    );
  };

  const renderChatPane = () => {
    if (!activeSession) return null;
    const activeMeta = getPrescriptionStatusMeta(activeSession.prescriptionStatus);
    const normalizedStatus = normalizePrescriptionStatus(
      activeSession.prescriptionStatus
    );
    const orderTrackingHref = activeSession.transactions?.[0]?.invoiceNumber
      ? `/profile?tab=orders&invoice=${encodeURIComponent(
          activeSession.transactions[0].invoiceNumber
        )}`
      : "/profile?tab=orders";

    return (
      <>
        {/* Chat Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {renderAvatar(activeSession, "w-10 h-10", true)}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate leading-tight">
                {isStaff
                  ? activeSession.customerName
                  : activeSession.branch.pharmacistName}
              </h3>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                Cabang {activeSession.branch.shortName}
                {activeSession.rxCode ? ` · ${activeSession.rxCode}` : ""}
              </p>
            </div>
          </div>

          {activeMeta.status !== "NONE" && (
            <span
              className={`px-2.5 py-1 rounded-full border text-[10px] font-semibold shrink-0 ${activeMeta.badgeClass}`}
            >
              {activeMeta.label}
            </span>
          )}
        </div>

        {/* Compact Prescription Preview Strip */}
        {activeSession.prescriptionImageUrl && (
          <div className="px-4 py-2 border-b border-slate-100 bg-[#FAFCFF] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {isPdfAttachmentUrl(activeSession.prescriptionImageUrl) ? (
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0B57D0] shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
              ) : !previewError ? (
                <img
                  src={activeSession.prescriptionImageUrl}
                  alt="Dokumen Resep"
                  onError={() => setPreviewError(true)}
                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-slate-900 truncate leading-tight">
                  Lampiran Resep Dokter
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {activeSession.deliveryMethod === "GOSEND"
                    ? `GoSend (${formatIDR(activeSession.shippingFee ?? 10000)})`
                    : "Pick Up"}{" "}
                  &middot;{" "}
                  {activeSession.paymentMethod === "CASH"
                    ? "Cash / Tunai"
                    : "QRIS"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={activeSession.prescriptionImageUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#0B57D0]/50 text-[11px] font-semibold text-[#0B57D0] transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Lihat Resep</span>
              </a>
              {!isStaff && normalizedStatus === "APPROVED" && (
                <Link
                  href={orderTrackingHref}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Status Pesanan</span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Pharmacist Rejection / Discussion Notice + Inline Re-upload */}
        {!isStaff &&
          (normalizedStatus === "REJECTED" ||
            normalizedStatus === "NEED_DISCUSSION") && (
            <div
              className={`px-4 py-2.5 border-b text-xs space-y-2 shrink-0 ${
                normalizedStatus === "REJECTED"
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : "bg-[#EFF6FF] border-[#BFDBFE] text-slate-800"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[11px]">
                    {normalizedStatus === "REJECTED"
                      ? "Resep ditolak — silakan unggah ulang"
                      : "Apoteker meminta klarifikasi atau foto lebih jelas"}
                  </p>
                  {activeSession.pharmacistNote && (
                    <p className="text-[11px] opacity-90 truncate mt-0.5">
                      {activeSession.pharmacistNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setReuploadOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold text-[11px] shrink-0 cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>
                    {reuploadOpen ? "Tutup" : "Upload Ulang"}
                  </span>
                </button>
              </div>

              {reuploadOpen && (
                <form
                  onSubmit={handleReuploadSubmit}
                  className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                      onChange={(e) =>
                        setReuploadFile(e.target.files?.[0] || null)
                      }
                      className="text-[11px] text-slate-600 file:mr-2.5 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#EFF6FF] file:text-[#0B57D0] hover:file:bg-blue-100"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!reuploadFile || reuploading}
                      className="bg-[#0B57D0] hover:bg-[#0842A0] text-white h-8 rounded-lg"
                    >
                      {reuploading && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>
                        {reuploading ? "Mengunggah..." : "Kirim Ulang"}
                      </span>
                    </Button>
                  </div>
                  {reuploadPreviewUrl && (
                    <img
                      src={reuploadPreviewUrl}
                      alt="Pratinjau Resep Baru"
                      className="w-20 h-20 rounded-lg object-cover border border-slate-200"
                    />
                  )}
                </form>
              )}
            </div>
          )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#F8FAFC] text-xs">
          {activeSession.messages.map((msg) => {
            if (msg.sender === "system") {
              return (
                <div key={msg.id} className="flex justify-center py-0.5">
                  <span className="px-3 py-1 rounded-full bg-slate-200/70 text-slate-600 text-[11px] text-center max-w-[90%]">
                    {msg.content}
                  </span>
                </div>
              );
            }

            const isCustomerMsg = msg.sender === "user";
            const alignRight = isStaff ? !isCustomerMsg : isCustomerMsg;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  alignRight ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-1.5 ${
                    alignRight
                      ? "bg-[#0B57D0] text-white rounded-br-sm"
                      : "bg-white border border-slate-200/80 text-slate-800 rounded-bl-sm"
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 text-[10px] ${
                      alignRight ? "text-blue-100" : "text-slate-400"
                    }`}
                  >
                    <span className="font-semibold truncate">
                      {msg.sender === "user"
                        ? activeSession.customerName
                        : msg.sender === "pharmacist"
                        ? activeSession.branch.pharmacistName
                        : "Asisten AI"}
                    </span>
                    <span className="tabular-nums shrink-0">
                      {formatShortTimeWIB(msg.createdAt)}
                    </span>
                  </div>

                  {msg.content && (
                    <p className="leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  )}

                  {msg.attachmentUrl && (
                    <a
                      href={msg.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        alignRight
                          ? "bg-white/15 text-white hover:bg-white/25"
                          : "bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE]"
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
                        msg.isRxApproved && normalizedStatus === "APPROVED";
                      const linkedTx = activeSession.transactions?.[0];

                      return (
                        <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-900 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Disetujui Apoteker
                            </span>
                            {activeSession.rxCode && (
                              <span className="font-mono text-[10px] font-semibold text-[#0B57D0]">
                                {activeSession.rxCode}
                              </span>
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-xs">{prod.name}</p>
                            {msg.signaNote && (
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                Aturan: {msg.signaNote}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 flex-wrap">
                            <span className="font-bold tabular-nums text-[#0B57D0]">
                              {formatIDR(
                                linkedTx ? linkedTx.totalSales : prod.sellPrice
                              )}
                            </span>

                            {!isStaff &&
                              (isApprovedRx ? (
                                <Link
                                  href={
                                    linkedTx
                                      ? `/profile?tab=orders&invoice=${encodeURIComponent(
                                          linkedTx.invoiceNumber
                                        )}`
                                      : "/profile?tab=orders"
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px]"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Lihat Status</span>
                                </Link>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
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

        {/* Message Composer */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 border-t border-slate-100 bg-white space-y-2 shrink-0"
        >
          {pendingFile && (
            <div className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between text-xs">
              <span className="truncate font-medium text-slate-800">
                Lampiran: {pendingFile.name}
              </span>
              <button
                type="button"
                onClick={() => setPendingFile(null)}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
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
                className="w-9 h-9 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-[#0B57D0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            <label
              title="Lampirkan foto/PDF resep"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-[#0B57D0] flex items-center justify-center cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                className="hidden"
                onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
              />
            </label>
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder={
                isStaff
                  ? "Tulis balasan untuk pasien..."
                  : "Tulis pesan untuk Apoteker..."
              }
              className="flex-1 h-9 px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#0B57D0]"
            />
            <Button
              type="submit"
              disabled={sending || (!messageText.trim() && !pendingFile)}
              className="h-9 px-3.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white"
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
    );
  };

  const chatContent = (
    <>
      <div
        className={
          embedded
            ? "space-y-4"
            : "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4"
        }
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 ${
            embedded ? "pb-3 border-b border-slate-100" : ""
          }`}
        >
          <div>
            {embedded ? (
              <h2 className="text-base font-bold text-slate-900">
                Chat &amp; Resep Apoteker
              </h2>
            ) : (
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Chat Langsung dengan Apoteker
              </h1>
            )}
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau verifikasi resep dan konsultasi langsung dengan apoteker.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadConsultations(false)}
              title="Segarkan chat"
              aria-label="Segarkan chat"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-slate-600 hover:text-[#0B57D0] flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {!isStaff && (
              <Link
                href="/unggah-resep"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold transition-colors"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Unggah Resep</span>
              </Link>
            )}
          </div>
        </div>

        {consultations.length === 0 ? (
          <div className="bg-[#F8FAFC] rounded-xl border border-slate-200/80 p-12 text-center space-y-3">
            <MessageCircle className="w-9 h-9 text-slate-300 mx-auto" />
            <h2 className="text-sm font-bold text-slate-900">
              Belum Ada Riwayat Resep atau Konsultasi
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Unggah foto atau PDF resep dokter untuk memulai verifikasi dan
              chat langsung dengan Apoteker.
            </p>
            <Button
              asChild
              size="sm"
              className="rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white"
            >
              <Link href="/unggah-resep">Unggah Resep Sekarang</Link>
            </Button>
          </div>
        ) : (
          <div
            className={`bg-white border border-slate-200/90 flex flex-col md:flex-row overflow-hidden ${
              embedded
                ? "rounded-xl h-[540px] sm:h-[580px]"
                : "rounded-2xl h-[640px]"
            }`}
          >
            {/* Unified Left Messenger Inbox List */}
            <aside className="md:w-[235px] lg:w-[250px] shrink-0 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col max-h-44 md:max-h-none overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 border-b border-slate-100 shrink-0">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Pesan &amp; Resep ({consultations.length})
                </p>
              </div>
              <div className="divide-y divide-slate-100/80 overflow-y-auto flex-1">
                {consultations.map(renderSessionListItem)}
              </div>
            </aside>

            {/* Right Chat Room */}
            <section className="flex-1 min-w-0 flex flex-col overflow-hidden">
              {renderChatPane()}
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
    </>
  );

  if (embedded) {
    return chatContent;
  }

  return (
    <main className="flex-1 bg-[#F4F9FC] py-6 sm:py-8">{chatContent}</main>
  );
}
