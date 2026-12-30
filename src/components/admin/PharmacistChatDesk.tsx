"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MessageSquareText,
  Send,
  CheckCircle2,
  XCircle,
  FileText,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Pill,
  MessageCircle,
  ExternalLink,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Check,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatFullDateTimeWIB } from "@/lib/format";
import {
  ADMIN_MODAL_BACKDROP_VARIANTS,
  ADMIN_MODAL_CONTENT_VARIANTS,
  ADMIN_SESSION_VARIANTS,
  IOS_EASE,
} from "@/lib/admin-motion";
import {
  getPrescriptionStatusMeta,
  isPdfAttachmentUrl,
} from "@/lib/prescription-status";
import { ChatProductRecommendationCards } from "@/components/chat/ChatProductRecommendationCards";
import { PharmacistProductPickerModal } from "@/components/chat/PharmacistProductPickerModal";
import type { ChatRecommendationItemDTO } from "@/lib/consultation-hydration";

interface RecommendedProdSnap {
  productId: string;
  name: string;
  sellPrice: number;
  stockQty: number;
}

interface MessageDTO {
  id: string;
  sender: "user" | "ai" | "pharmacist" | "system";
  messageType?: string;
  content: string;
  isRxApproved: boolean;
  signaNote?: string | null;
  attachmentUrl?: string | null;
  recommendedProduct?: RecommendedProdSnap | null;
  recommendationItems?: ChatRecommendationItemDTO[];
  createdAt: string;
}

interface ConsultationDTO {
  id: string;
  rxCode?: string | null;
  branchId: string;
  customerName: string;
  customerPhone?: string | null;
  customer?: { avatarUrl?: string | null } | null;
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
  messages: MessageDTO[];
}

interface PharmacistChatDeskProps {
  mode?: "consultation" | "prescriptions";
  onPendingCountChange?: (count: number) => void;
  onCountsChange?: (counts: { consultation: number; prescription: number }) => void;
}

const READ_COUNTS_STORAGE_KEY = "hopecare_pharmacist_read_counts_v1";

function isPrescriptionSession(c: ConsultationDTO): boolean {
  const status = (c.prescriptionStatus || "").toUpperCase();
  return Boolean(
    c.rxCode ||
      c.prescriptionImageUrl ||
      (status && status !== "NONE")
  );
}

function stripSipa(name?: string | null): string {
  return (name || "Apoteker").replace(/\s*\(SIPA[^)]*\)/gi, "").trim();
}

function getInitials(name: string): string {
  const parts = (name || "Pasien").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function hasRealConversation(c: ConsultationDTO): boolean {
  return (
    c.mode === "pharmacist_live" ||
    c.messages.some((m) => m.sender === "user" || m.sender === "pharmacist")
  );
}

function getLastChatPreview(c: ConsultationDTO): string {
  const msgs = c.messages || [];
  let msg: MessageDTO | undefined;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].sender !== "system" && msgs[i].sender !== "ai") {
      msg = msgs[i];
      break;
    }
  }
  if (!msg) return "Belum ada pesan pasien";

  const text = msg.content?.trim()
    ? stripSipa(msg.content.trim())
    : msg.recommendationItems?.length || msg.recommendedProduct
    ? "Rekomendasi obat"
    : msg.attachmentUrl
    ? "Lampiran resep"
    : "Pesan baru";

  return msg.sender === "pharmacist" ? `Anda: ${text}` : text;
}

function formatCompactTimeWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const dateKey = getDateKeyWIB(iso);
  const now = new Date();
  const todayKey = getDateKeyWIB(now.toISOString());
  const yesterdayKey = getDateKeyWIB(new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());

  if (dateKey === todayKey) {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(date);
  }

  if (dateKey === yesterdayKey) {
    return "Yesterday";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

function formatDateDividerWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function getDateKeyWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getQueueStatusBadge(
  c: ConsultationDTO,
  mode: "consultation" | "prescriptions"
): { label: string; className: string } {
  if (mode === "consultation") {
    return { label: "Konsultasi", className: "bg-slate-100 text-slate-700" };
  }
  const rxMeta = getPrescriptionStatusMeta(c.prescriptionStatus);
  switch (rxMeta.status) {
    case "APPROVED":
      return { label: "Disetujui", className: "bg-emerald-50 text-emerald-700" };
    case "PENDING_APPROVAL":
      return { label: "Menunggu", className: "bg-amber-50 text-amber-700" };
    case "NEED_DISCUSSION":
      return { label: "Perlu Diskusi", className: "bg-amber-50 text-amber-700" };
    case "REJECTED":
      return { label: "Ditolak", className: "bg-rose-50 text-rose-700" };
    default:
      return { label: "Menunggu", className: "bg-amber-50 text-amber-700" };
  }
}

function countIncomingMessages(c: ConsultationDTO): number {
  return c.messages.filter((m) => m.sender === "user").length;
}

function getDefaultUnreadCount(c: ConsultationDTO): number {
  let lastPharmacistIdx = -1;
  for (let i = c.messages.length - 1; i >= 0; i--) {
    if (c.messages[i].sender === "pharmacist") {
      lastPharmacistIdx = i;
      break;
    }
  }
  const trailingUserMsgs = c.messages
    .slice(lastPharmacistIdx + 1)
    .filter((m) => m.sender === "user").length;
  return trailingUserMsgs;
}

export function PharmacistChatDesk({
  mode = "consultation",
  onPendingCountChange,
  onCountsChange,
}: PharmacistChatDeskProps) {
  const { user, activeBranch, products, showToast } = useHopeCare();
  const isPharmacist = user?.role === "pharmacist";

  const [consultations, setConsultations] = useState<ConsultationDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rxModalMode, setRxModalMode] = useState<"all" | "approve" | "discuss" | "reject" | null>(
    null
  );
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageRotation, setImageRotation] = useState(0);

  const openDetailModal = useCallback(() => {
    setImageZoom(1);
    setImageRotation(0);
    setDetailModalOpen(true);
  }, []);

  useEffect(() => {
    if (!detailModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailModalOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailModalOpen]);

  // WhatsApp-style unread counter tracking (persisted in localStorage)
  const [readCountsById, setReadCountsById] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(READ_COUNTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  // Rx Verification Form
  const [rxProductId, setRxProductId] = useState<string>("");
  const [signaNote, setSignaNote] = useState("3 x sehari 1 kaplet sesudah makan (dihabiskan)");
  const [pharmacistNote, setPharmacistNote] = useState("");
  const [imageLoadError, setImageLoadError] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const rxActionLockRef = useRef(false);

  const markSessionRead = useCallback((session: ConsultationDTO) => {
    const totalIncoming = countIncomingMessages(session);
    setReadCountsById((prev) => {
      if (prev[session.id] === totalIncoming) return prev;
      const next = { ...prev, [session.id]: totalIncoming };
      try {
        window.localStorage.setItem(READ_COUNTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const getUnreadCount = useCallback(
    (c: ConsultationDTO): number => {
      const stored = readCountsById[c.id];
      if (typeof stored === "number") {
        const diff = countIncomingMessages(c) - stored;
        return diff > 0 ? diff : 0;
      }
      return getDefaultUnreadCount(c);
    },
    [readCountsById]
  );

  const loadConsultations = useCallback(async (silent = false) => {
    if (!activeBranch) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(
        `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      const list: ConsultationDTO[] = data.consultations || [];
      setConsultations(list);

      const rxList = list.filter(isPrescriptionSession);
      const consultList = list.filter(
        (c) => !isPrescriptionSession(c) && hasRealConversation(c)
      );
      onCountsChange?.({
        consultation: consultList.length,
        prescription: rxList.length,
      });

      const pendingCount = list.filter(
        (c) =>
          c.mode === "pharmacist_live" ||
          c.prescriptionStatus === "PENDING_APPROVAL" ||
          c.prescriptionStatus === "pending" ||
          c.prescriptionStatus === "NEED_DISCUSSION"
      ).length;
      onPendingCountChange?.(pendingCount);
    } catch {
      // Abaikan error jaringan/HMR sementara agar polling 10 detik tidak memicu runtime error
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBranch, onPendingCountChange, onCountsChange]);

  useEffect(() => {
    loadConsultations();
  }, [loadConsultations]);

  // Light 10s polling so new patient messages & Rx uploads appear automatically
  useEffect(() => {
    if (!activeBranch) return;
    const timer = setInterval(() => {
      loadConsultations(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [activeBranch, loadConsultations]);

  // Default selected Rx product to first keras product (Amoxicillin)
  useEffect(() => {
    if (!rxProductId && products.length > 0) {
      const firstRx = products.find((p) => p.drugClassification === "keras") || products[0];
      setRxProductId(firstRx.id);
    }
  }, [products, rxProductId]);

  const visibleConsultations = consultations.filter((c) =>
    mode === "prescriptions"
      ? isPrescriptionSession(c)
      : !isPrescriptionSession(c) && hasRealConversation(c)
  );

  useEffect(() => {
    setSelectedId((prev) => {
      if (prev && visibleConsultations.some((c) => c.id === prev)) return prev;
      return visibleConsultations[0]?.id ?? null;
    });
  }, [mode, consultations]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeSession = visibleConsultations.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    setImageLoadError(false);
  }, [activeSession?.id, activeSession?.prescriptionImageUrl]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.id, activeSession?.messages.length]);

  const handleSelectSession = (session: ConsultationDTO) => {
    setSelectedId(session.id);
    markSessionRead(session);
  };

  const handleSendReply = async () => {
    if (!activeSession || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/consultations/${activeSession.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: "pharmacist",
          content: replyText.trim(),
        }),
      });
      if (res.ok) {
        setReplyText("");
        markSessionRead(activeSession);
        await loadConsultations(true);
        showToast("Balasan terkirim ke pasien", "success");
      }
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
    markSessionRead(activeSession);
    await loadConsultations(true);
    showToast(`${items.length} rekomendasi obat terkirim ke chat pasien`, "success");
    return true;
  };

  const handleApproveAndInjectRx = async () => {
    if (!activeSession || !rxProductId || sending || rxActionLockRef.current) return;
    rxActionLockRef.current = true;
    setSending(true);
    try {
      const res = await fetch(`/api/consultations/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve_rx",
          productId: rxProductId,
          signaNote: signaNote.trim() || "3 x sehari 1 tablet sesudah makan",
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPharmacistNote("");
        setRxModalMode(null);
        markSessionRead(activeSession);
        await loadConsultations(true);
        showToast(
          data.transaction?.invoiceNumber
            ? `Resep disetujui! Pesanan ${data.transaction.invoiceNumber} masuk ke Antrean Obat.`
            : "Resep disetujui dan masuk ke antrean apotek.",
          "success"
        );
      } else {
        showToast(data.error || "Gagal menyetujui resep", "error");
      }
    } finally {
      rxActionLockRef.current = false;
      setSending(false);
    }
  };

  const handleRequestDiscussion = async () => {
    if (!activeSession || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/consultations/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_discussion",
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      if (res.ok) {
        setPharmacistNote("");
        setRxModalMode(null);
        markSessionRead(activeSession);
        await loadConsultations(true);
        showToast("Status diubah ke Perlu Diskusi dan pesan klarifikasi terkirim.", "info");
      }
    } finally {
      setSending(false);
    }
  };

  const handleRejectRx = async () => {
    if (!activeSession || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/consultations/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject_rx",
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      if (res.ok) {
        setPharmacistNote("");
        setRxModalMode(null);
        markSessionRead(activeSession);
        await loadConsultations(true);
        showToast("Resep ditolak dan notifikasi dikirim ke pasien.", "info");
      }
    } finally {
      setSending(false);
    }
  };

  const activeBadge = activeSession ? getQueueStatusBadge(activeSession, mode) : null;
  const selectedRxProduct =
    products.find((p) => p.id === rxProductId) ||
    products.find((p) => p.drugClassification === "keras") ||
    products[0] ||
    null;

  // Exclude AI bot messages & deduplicate consecutive identical system handover messages
  const dedupedMessages = activeSession
    ? activeSession.messages
        .filter((m) => m.sender !== "ai")
        .filter((m, idx, arr) => {
          if (m.sender !== "system") return true;
          const prev = idx > 0 ? arr[idx - 1] : null;
          if (prev && prev.sender === "system" && prev.content.trim() === m.content.trim()) {
            return false;
          }
          return true;
        })
    : [];

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-row h-[calc(100dvh-148px)] min-h-[520px] max-h-[760px] overflow-hidden">
      {/* LEFT: CLEAN WHATSAPP-STYLE PATIENT QUEUE (Always Side-by-Side) */}
      <div className="w-[165px] sm:w-[225px] md:w-[235px] lg:w-[290px] xl:w-[320px] shrink-0 border-r border-slate-200/80 bg-white flex flex-col min-h-0 overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center">
              <span>Antrean</span>
              <span className="ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-50/90 text-blue-600 border border-blue-100/80 text-[11px] font-medium tabular-nums">
                {visibleConsultations.length}
              </span>
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">
              {activeBranch?.shortName || "Cabang"} &middot; {visibleConsultations.length} sesi
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadConsultations(false)}
            className="w-8 h-8 rounded-full border border-slate-200 bg-[#F8FAFC] hover:bg-blue-50 text-slate-600 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Refresh antrean"
            aria-label="Refresh antrean"
          >
            <RefreshCw strokeWidth={1.75} className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-1 bg-white [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {visibleConsultations.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-400">
              <MessageSquareText className="w-8 h-8 text-slate-300 mb-2" />
              <span>
                {mode === "prescriptions"
                  ? "Belum ada resep yang perlu ditinjau di cabang ini."
                  : "Belum ada antrean konsultasi di cabang ini."}
              </span>
            </div>
          ) : (
            visibleConsultations.map((c) => {
              const isSelected = c.id === selectedId;
              const unreadCount = getUnreadCount(c);
              const badge = getQueueStatusBadge(c, mode);
              const lastChatPreview = getLastChatPreview(c);

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectSession(c)}
                  className={`w-full text-left px-2.5 sm:px-3.5 py-2.5 transition-colors cursor-pointer flex items-center gap-2.5 sm:gap-3 ${
                    isSelected ? "bg-blue-50/90" : "hover:bg-slate-50"
                  }`}
                >
                  {/* Customer Profile Avatar */}
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                    {c.customer?.avatarUrl ? (
                      <img
                        src={c.customer.avatarUrl}
                        alt={c.customerName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      getInitials(c.customerName)
                    )}
                  </div>

                  {/* Compact WhatsApp-Style 2-Line Body */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13.5px] text-slate-900 truncate">
                        {c.customerName}
                      </span>
                      <span
                        className={`text-[11px] shrink-0 tabular-nums ${
                          unreadCount > 0
                            ? "text-[#16A34A] font-semibold"
                            : "text-slate-400"
                        }`}
                      >
                        {formatCompactTimeWIB(c.updatedAt)}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className={`text-xs truncate ${
                          unreadCount > 0
                            ? "font-semibold text-slate-800"
                            : "text-slate-500"
                        }`}
                      >
                        {lastChatPreview}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {mode === "prescriptions" && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        {unreadCount > 0 && (
                          <span
                            aria-label={`${unreadCount} pesan belum dibaca`}
                            title={`${unreadCount} pesan belum dibaca`}
                            className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#25D366] text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums leading-none"
                          >
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT: WORKSPACE (Chat Murni for Konsultasi | Verifikasi + Chat for Persetujuan Resep) */}
      <div className="flex-1 min-w-0 bg-white flex flex-col min-h-0 overflow-hidden">
        {!activeSession ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2 text-xs bg-[#F8FAFC] px-4 text-center">
            <MessageSquareText className="w-10 h-10 text-slate-300" />
            <span>
              {mode === "prescriptions"
                ? "Pilih sesi resep di sebelah kiri untuk mulai meninjau."
                : "Pilih sesi konsultasi di sebelah kiri untuk mulai membalas."}
            </span>
          </div>
        ) : (
          <motion.div
            key={`${mode}-${activeSession.id}`}
            initial={{ opacity: 0.92, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.09, ease: IOS_EASE }}
            className="flex-1 flex flex-col min-h-0 overflow-hidden"
          >
            {/* HEADER SESI PASIEN (Paling Atas di Kedua Mode) */}
            <div className="px-3.5 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2.5 sm:gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0 shadow-[0_6px_14px_-4px_rgba(11,87,208,0.45),inset_0_2px_3px_rgba(255,255,255,0.4)]">
                  {activeSession.customer?.avatarUrl ? (
                    <img
                      src={activeSession.customer.avatarUrl}
                      alt={activeSession.customerName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    getInitials(activeSession.customerName)
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="font-semibold text-slate-900 text-sm truncate">
                    {activeSession.customerName}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {mode === "prescriptions" && activeBadge && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${activeBadge.className}`}
                  >
                    {activeBadge.label}
                  </span>
                )}
                {isPharmacist && (
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="px-2.5 sm:px-3.5 py-1.5 rounded-full border border-blue-100/80 bg-blue-50/90 hover:bg-blue-100/80 text-blue-600 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Plus strokeWidth={1.75} className="w-3.5 h-3.5 text-blue-600" />
                    <span className="hidden sm:inline">Rekomendasi Obat</span>
                    <span className="sm:hidden">Obat</span>
                  </button>
                )}
              </div>
            </div>

            {mode === "prescriptions" && (
              <>
                {/* PANEL ATAS — TINJAU RESEP DOKTER (Adaptif terhadap foto resep) */}
                <div className="px-5 py-3.5 border-b border-slate-100 bg-[#F8FAFC]/60">
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase mb-2">
                    Tinjau Resep Dokter
                  </p>
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row gap-4">
                    {/* Only show photo thumbnail container if patient actually uploaded a prescription file */}
                    {activeSession.prescriptionImageUrl && (
                      <div className="w-full sm:w-32 shrink-0 flex flex-col">
                        <div className="relative w-full h-36 sm:h-32 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group">
                          {isPdfAttachmentUrl(activeSession.prescriptionImageUrl) ? (
                            <>
                              <iframe
                                src={`${activeSession.prescriptionImageUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                                title="Pratinjau Dokumen PDF"
                                className="w-full h-full border-0 bg-white pointer-events-none"
                              />
                              <button
                                type="button"
                                onClick={openDetailModal}
                                aria-label="Lihat pratinjau dokumen PDF"
                                className="absolute inset-0 bg-transparent hover:bg-slate-900/5 transition-colors cursor-pointer"
                              />
                              <button
                                type="button"
                                onClick={openDetailModal}
                                title="Lihat Detail Resep"
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 shadow-xs border border-slate-200 text-slate-700 hover:text-[#0B57D0] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : !imageLoadError ? (
                            <>
                              <img
                                src={activeSession.prescriptionImageUrl}
                                alt="Foto Resep Pasien"
                                onError={() => setImageLoadError(true)}
                                onClick={openDetailModal}
                                className="w-full h-full object-cover cursor-pointer group-hover:scale-[1.03] transition-transform duration-200"
                              />
                              <button
                                type="button"
                                onClick={openDetailModal}
                                title="Lihat Detail Resep"
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 shadow-xs border border-slate-200 text-slate-700 hover:text-[#0B57D0] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-center p-2 text-[11px] text-rose-600 bg-rose-50/50">
                              <FileText className="w-5 h-5 mb-1" />
                              <span>Gagal memuat foto</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={openDetailModal}
                          className="mt-1.5 w-full py-1.5 px-2 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-blue-50 text-[11px] font-semibold text-[#0B57D0] transition-colors cursor-pointer text-center"
                        >
                          Lihat Detail Resep
                        </button>
                      </div>
                    )}

                    {/* Right / Full-width: Data Sesi, Obat & Stok (tanpa harga), Signa, dan 3 Tombol Aksi */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {activeSession.rxCode
                                ? `Resep #${activeSession.rxCode}`
                                : `Sesi #${activeSession.id.slice(0, 8).toUpperCase()}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {!activeSession.prescriptionImageUrl && (
                            <button
                              type="button"
                              onClick={openDetailModal}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B57D0] transition-colors cursor-pointer"
                            >
                              Lihat Detail Resep
                            </button>
                          )}
                          {isPharmacist && (
                            <button
                              type="button"
                              onClick={() => setRxModalMode("approve")}
                              className="text-xs font-semibold text-[#0B57D0] hover:underline cursor-pointer"
                            >
                              Ubah Obat
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Drug & Stock (TANPA rincian harga) */}
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 min-w-0">
                        <Pill className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />
                        <span className="truncate">
                          {selectedRxProduct
                            ? `${selectedRxProduct.name}, Stok: ${selectedRxProduct.stockQty}`
                            : "Pilih obat untuk persetujuan resep"}
                        </span>
                      </div>

                      {/* Aturan Pakai (Signa) */}
                      <div>
                        <span className="inline-block bg-slate-50 border border-slate-200/70 px-2.5 py-1 rounded-md text-xs text-slate-700 max-w-full truncate">
                          Aturan: {signaNote}
                        </span>
                      </div>

                      {/* 3 Action Buttons: strictly pharmacist only (SoD) */}
                      {isPharmacist ? (
                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => setRxModalMode("approve")}
                            className="bg-[#0B57D0] hover:bg-[#0947AD] text-white px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Setujui (Approve)</span>
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => setRxModalMode("discuss")}
                            className="border border-amber-200 text-amber-700 bg-amber-50/40 hover:bg-amber-100/70 px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Perlu Diskusi</span>
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => setRxModalMode("reject")}
                            className="border border-red-200 text-red-600 bg-red-50/40 hover:bg-red-100/70 px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                          <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Mode Pantau (Read-Only): Persetujuan resep khusus Apoteker (SIPA).</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* RIWAYAT CHAT (Scrollable, Deduplicated, Short Pharmacist Name without SIPA) */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-white">
              {dedupedMessages.map((m, idx) => {
                const prevMsg = idx > 0 ? dedupedMessages[idx - 1] : null;
                const showDateDivider =
                  !prevMsg || getDateKeyWIB(m.createdAt) !== getDateKeyWIB(prevMsg.createdAt);

                const dateDividerEl = showDateDivider ? (
                  <div className="flex items-center justify-center py-1">
                    <span className="text-[11px] font-medium text-slate-400">
                      {formatDateDividerWIB(m.createdAt)}
                    </span>
                  </div>
                ) : null;

                if (m.sender === "system") {
                  return (
                    <React.Fragment key={m.id}>
                      {dateDividerEl}
                      <div className="flex items-center justify-center py-0.5">
                        <span className="px-3.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-semibold text-center shadow-[0_1px_3px_rgba(180,83,9,0.12)]">
                          {stripSipa(m.content)}
                        </span>
                      </div>
                    </React.Fragment>
                  );
                }

                const isPharmacist = m.sender === "pharmacist";
                const senderLabel = isPharmacist
                  ? stripSipa(activeBranch?.pharmacistName)
                  : activeSession.customerName;

                return (
                  <React.Fragment key={m.id}>
                    {dateDividerEl}
                    <div
                      className={`flex flex-col ${isPharmacist ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1.5 ${
                          isPharmacist
                            ? "bg-[#0B57D0] text-white rounded-tr-sm"
                            : "bg-slate-100 text-slate-800 rounded-tl-sm"
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between gap-4 text-[10px] font-medium ${
                            isPharmacist ? "text-blue-100/90" : "text-slate-500"
                          }`}
                        >
                          <span>{senderLabel}</span>
                          <span className="tabular-nums">{formatFullDateTimeWIB(m.createdAt)}</span>
                        </div>

                        <div className="flex items-start gap-2.5">
                          {m.content && (
                            <p className="leading-relaxed whitespace-pre-wrap flex-1">
                              {m.content}
                            </p>
                          )}
                          {m.attachmentUrl && (
                            <button
                              type="button"
                              onClick={() => setZoomImageUrl(m.attachmentUrl || null)}
                              className="w-12 h-14 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
                              title="Lihat foto lampiran"
                            >
                              {isPdfAttachmentUrl(m.attachmentUrl) ? (
                                <div className="w-full h-full flex items-center justify-center text-[#0B57D0]">
                                  <FileText className="w-5 h-5" />
                                </div>
                              ) : (
                                <img
                                  src={m.attachmentUrl}
                                  alt="Lampiran resep"
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </button>
                          )}
                        </div>

                        {m.recommendationItems && m.recommendationItems.length > 0 ? (
                          <ChatProductRecommendationCards
                            branchId={activeSession.branchId || activeBranch?.id || ""}
                            consultationId={activeSession.id}
                            items={m.recommendationItems}
                            isStaffView
                            isRxApproved={m.isRxApproved}
                          />
                        ) : (
                          m.recommendedProduct && (
                            <div
                              className={`mt-1.5 p-2.5 rounded-xl text-[11px] font-semibold flex items-center gap-2 ${
                                isPharmacist
                                  ? "bg-white/15 text-white"
                                  : "bg-white text-slate-900 border border-slate-200"
                              }`}
                            >
                              <Pill className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {m.recommendedProduct.name} ({formatIDR(m.recommendedProduct.sellPrice)})
                                {m.signaNote ? ` · ${m.signaNote}` : ""}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Composer (Pharmacist Only — SoD) */}
            {isPharmacist ? (
              <div className="px-4 py-3 border-t border-slate-100 bg-white flex items-center gap-2">
                <button
                  type="button"
                  title="Tambah Rekomendasi Obat"
                  aria-label="Tambah Rekomendasi Obat"
                  onClick={() => setPickerOpen(true)}
                  className="w-10 h-10 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 hover:border-[#0B57D0]/40 text-[#0B57D0] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendReply()}
                  placeholder="Ketik balasan..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8FAFC] text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:outline-none focus:border-[#0B57D0] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  disabled={sending || !replyText.trim()}
                  onClick={handleSendReply}
                  className="px-4 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Kirim</span>
                </button>
              </div>
            ) : (
              <div className="px-4 py-3 border-t border-slate-100 bg-[#F8FAFC] flex items-center justify-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  Balasan klinis &amp; rekomendasi obat hanya dapat dikirim oleh Apoteker (SIPA).
                </span>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* RX VERIFICATION MODAL (Approve / Perlu Diskusi / Tolak) */}
      <AnimatePresence>
      {rxModalMode && activeSession && (
        <motion.div
          key="rx-modal-backdrop"
          variants={ADMIN_MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.16, ease: IOS_EASE }}
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setRxModalMode(null)}
        >
          <motion.div
            key="rx-modal-content"
            variants={ADMIN_MODAL_CONTENT_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="w-full max-w-lg max-h-[88vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0B57D0]" />
                <h4 className="font-bold text-slate-900 text-sm">
                  {rxModalMode === "approve"
                    ? "Approve Resep Dokter"
                    : rxModalMode === "reject"
                    ? "Tolak Resep Dokter"
                    : rxModalMode === "discuss"
                    ? "Minta Klarifikasi / Diskusi"
                    : "Verifikasi Resep Dokter"}
                </h4>
                {activeSession.rxCode && (
                  <span className="font-mono text-[10px] font-semibold text-[#0B57D0] bg-blue-50 px-2 py-0.5 rounded-full">
                    {activeSession.rxCode}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRxModalMode(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition-colors"
                aria-label="Tutup modal verifikasi resep"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {(activeSession.prescriptionImageUrl || activeSession.prescriptionNotes) && (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-700 space-y-3">
                  {activeSession.prescriptionNotes && (
                    <div>
                      <span className="font-semibold text-slate-900 block mb-0.5">
                        Catatan / Isi Resep
                      </span>
                      <p className="text-slate-600">{activeSession.prescriptionNotes}</p>
                    </div>
                  )}

                  {activeSession.prescriptionImageUrl && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">Lampiran Resep</span>
                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0B57D0] font-semibold hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Buka Dokumen</span>
                        </a>
                      </div>

                      {isPdfAttachmentUrl(activeSession.prescriptionImageUrl) ? (
                        <iframe
                          src={activeSession.prescriptionImageUrl}
                          title="Pratinjau Resep PDF"
                          className="w-full h-56 rounded-xl border border-slate-200 bg-white"
                        />
                      ) : !imageLoadError ? (
                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl overflow-hidden border border-slate-200 bg-white"
                        >
                          <img
                            src={activeSession.prescriptionImageUrl}
                            alt="Lampiran Resep Dokter"
                            onError={() => setImageLoadError(true)}
                            className="w-full max-h-60 object-contain bg-white"
                          />
                        </a>
                      ) : (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                          <FileText className="w-4 h-4 shrink-0" />
                          <span>
                            Pratinjau gambar tidak dapat dimuat. Klik &ldquo;Buka Dokumen&rdquo; di atas.
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-slate-800">
                      {activeSession.deliveryMethod === "GOSEND" ? "GoSend" : "Pick Up"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-slate-800">
                      {activeSession.paymentMethod === "CASH" ? "Cash / Tunai" : "QRIS"}
                    </span>
                    {activeSession.deliveryMethod === "GOSEND" && activeSession.shippingAddress && (
                      <span className="text-slate-600 block w-full">
                        Alamat GoSend: <strong>{activeSession.shippingAddress}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {(rxModalMode === "approve" || rxModalMode === "all") && (
                <>
                  <div>
                    <label className="font-semibold text-slate-900 block mb-1.5">
                      Pilih Obat untuk Di-Approve ke Antrean
                    </label>
                    <select
                      value={rxProductId}
                      onChange={(e) => setRxProductId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.drugClassification === "keras" ? "Rx" : "OTC"}] {p.name} (Stok:{" "}
                          {p.stockQty})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-900 block mb-1.5">
                      Aturan Pakai (Signa Etiket)
                    </label>
                    <input
                      type="text"
                      value={signaNote}
                      onChange={(e) => setSignaNote(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="font-semibold text-slate-900 block mb-1.5">
                  {rxModalMode === "reject"
                    ? "Alasan Penolakan"
                    : rxModalMode === "discuss"
                    ? "Catatan Klarifikasi untuk Pasien"
                    : "Catatan Apoteker (Opsional)"}
                </label>
                {rxModalMode !== "approve" && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      "Foto buram / tidak terbaca",
                      "Foto resep terpotong",
                      "Tulisan / dosis kurang jelas",
                    ].map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setPharmacistNote(tpl)}
                        className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
                      >
                        + {tpl}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={pharmacistNote}
                  onChange={(e) => setPharmacistNote(e.target.value)}
                  placeholder={
                    rxModalMode === "reject"
                      ? "Tuliskan alasan penolakan agar pasien dapat mengunggah ulang..."
                      : rxModalMode === "discuss"
                      ? "Tuliskan pertanyaan atau klarifikasi untuk pasien..."
                      : "Catatan persetujuan (opsional)..."
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FAFC] text-xs">
              {rxModalMode === "all" ? (
                <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleApproveAndInjectRx}
                      className="py-2.5 px-3 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Setujui (Approve)</span>
                    </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleRequestDiscussion}
                    className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold border border-amber-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Perlu Diskusi</span>
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleRejectRx}
                    className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Tolak</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRxModalMode(null)}
                    className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  {rxModalMode === "approve" && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleApproveAndInjectRx}
                      className="py-2.5 px-5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Konfirmasi Approve</span>
                    </button>
                  )}
                  {rxModalMode === "discuss" && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleRequestDiscussion}
                      className="py-2.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Kirim Permintaan Diskusi</span>
                    </button>
                  )}
                  {rxModalMode === "reject" && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleRejectRx}
                      className="py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Konfirmasi Tolak</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* DETAIL RESEP MODAL (Preview + Zoom/Rotate Controls + Ringkasan Tanpa Harga) */}
      <AnimatePresence>
      {detailModalOpen && activeSession && (
        <motion.div
          key="detail-modal-backdrop"
          variants={ADMIN_MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.16, ease: IOS_EASE }}
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDetailModalOpen(false)}
        >
          <motion.div
            key="detail-modal-content"
            variants={ADMIN_MODAL_CONTENT_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <h4 className="font-bold text-slate-900 text-sm">Detail Resep</h4>
                <span className="font-mono text-xs font-semibold text-[#0B57D0] bg-[#0B57D0]/10 px-2.5 py-0.5 rounded-full">
                  #{activeSession.rxCode || activeSession.id.slice(0, 8).toUpperCase()}
                </span>
                {activeBadge && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${activeBadge.className}`}
                  >
                    {activeBadge.label}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Tutup modal detail resep"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal (2 Kolom Desktop, Stack Mobile) */}
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5 bg-[#F8FAFC]">
              {/* Kolom Kiri: Preview Foto Resep + Toolbar Zoom/Rotate */}
              <div className="md:col-span-7 flex flex-col">
                {activeSession.prescriptionImageUrl ? (
                  isPdfAttachmentUrl(activeSession.prescriptionImageUrl) ? (
                    <div className="flex flex-col gap-2.5">
                      <iframe
                        src={activeSession.prescriptionImageUrl}
                        title="Pratinjau Dokumen Resep PDF"
                        className="w-full h-80 sm:h-96 rounded-xl border border-slate-200 bg-white"
                      />
                      <div className="flex justify-end">
                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B57D0] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka Dokumen PDF di Tab Baru</span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      <div className="h-80 sm:h-96 rounded-xl border border-slate-200 bg-white overflow-auto flex items-center justify-center p-4">
                        <img
                          src={activeSession.prescriptionImageUrl}
                          alt="Foto Resep Pasien"
                          style={{
                            transform: `scale(${imageZoom}) rotate(${imageRotation}deg)`,
                          }}
                          className="max-h-full max-w-full object-contain transition-transform duration-150 origin-center"
                        />
                      </div>

                      {/* Toolbar Kontrol Zoom & Putar */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setImageZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                            }
                            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                            title="Perkecil"
                            aria-label="Perkecil"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-[11px] font-semibold text-slate-700 tabular-nums min-w-[44px] text-center">
                            {Math.round(imageZoom * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setImageZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
                            }
                            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                            title="Perbesar"
                            aria-label="Perbesar"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                          <div className="w-px h-4 bg-slate-200 mx-0.5" />
                          <button
                            type="button"
                            onClick={() => {
                              setImageZoom(1);
                              setImageRotation(0);
                            }}
                            className="px-2 h-7 rounded-lg hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => setImageRotation((r) => (r + 90) % 360)}
                            className="px-2 h-7 rounded-lg hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
                            title="Putar 90 derajat"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>Putar 90&deg;</span>
                          </button>
                        </div>

                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B57D0] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Tab Baru</span>
                        </a>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center text-center min-h-[220px]">
                    <FileText className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-xs font-medium text-slate-500">
                      Tidak ada lampiran foto resep (input manual)
                    </p>
                  </div>
                )}
              </div>

              {/* Kolom Kanan: Ringkasan Resep (TANPA harga/price) */}
              <div className="md:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5 text-xs">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Pasien &amp; Waktu Pengajuan
                    </span>
                    <p className="font-bold text-slate-900 mt-0.5">{activeSession.customerName}</p>
                    <p className="text-slate-500 mt-0.5 tabular-nums">
                      {formatFullDateTimeWIB(activeSession.updatedAt)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Pengambilan &amp; Pembayaran
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 font-semibold text-slate-800">
                        {activeSession.deliveryMethod === "GOSEND" ? "GoSend" : "Pick Up"}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 font-semibold text-slate-800">
                        {activeSession.paymentMethod === "CASH" ? "Cash / Tunai" : "QRIS"}
                      </span>
                    </div>
                    {activeSession.deliveryMethod === "GOSEND" && activeSession.shippingAddress && (
                      <p className="text-slate-600 mt-2 leading-relaxed">
                        {activeSession.shippingAddress}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Obat &amp; Status Stok
                    </span>
                    {selectedRxProduct ? (
                      <div className="mt-1 space-y-1">
                        <p className="font-bold text-slate-900">{selectedRxProduct.name}</p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            selectedRxProduct.stockQty > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {selectedRxProduct.stockQty > 0
                            ? `Tersedia · Stok: ${selectedRxProduct.stockQty}`
                            : "Stok Habis"}
                        </span>
                      </div>
                    ) : (
                      <p className="text-slate-500 mt-1">Belum ada obat dipilih</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Aturan Pakai (Signa)
                    </span>
                    <p className="mt-1 text-slate-800 font-medium bg-[#F8FAFC] border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                      {signaNote}
                    </p>
                  </div>

                  {(activeSession.prescriptionNotes ||
                    activeSession.messages.find((m) => m.sender === "user")?.content) && (
                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Catatan Pasien / Keluhan
                      </span>
                      <p className="mt-1 text-slate-700 leading-relaxed">
                        {activeSession.prescriptionNotes ||
                          activeSession.messages.find((m) => m.sender === "user")?.content}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-end">
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* FULL-SCREEN PHOTO / PDF LIGHTBOX (for chat attachment thumbnails) */}
      <AnimatePresence>
      {zoomImageUrl && (
        <motion.div
          key="lightbox-backdrop"
          variants={ADMIN_MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.16, ease: IOS_EASE }}
          className="fixed inset-0 z-[60] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomImageUrl(null)}
        >
          <motion.div
            key="lightbox-content"
            variants={ADMIN_MODAL_CONTENT_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <FileText className="w-4 h-4 text-[#0B57D0]" />
                <span>Pratinjau Penuh Foto Resep</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={zoomImageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B57D0] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Tab Baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => setZoomImageUrl(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Tutup pratinjau penuh"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-950/5 p-4 flex items-center justify-center">
              {isPdfAttachmentUrl(zoomImageUrl) ? (
                <iframe
                  src={zoomImageUrl}
                  title="Pratinjau Penuh Resep PDF"
                  className="w-full h-[75vh] rounded-xl border border-slate-200 bg-white"
                />
              ) : (
                <img
                  src={zoomImageUrl}
                  alt="Foto Resep Penuh"
                  className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-sm bg-white"
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      <PharmacistProductPickerModal
        open={pickerOpen}
        branchId={activeSession?.branchId || activeBranch?.id || ""}
        branchLabel={activeBranch?.shortName}
        onClose={() => setPickerOpen(false)}
        onSend={handleSendRecommendations}
      />
    </div>
  );
}
