"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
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
  Archive,
  ArchiveRestore,
  Phone,
  Receipt,
  AlertCircle,
  Search,
  ChevronDown,
  MapPin,
  Truck,
  Store,
  Clock,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatFullDateTimeWIB } from "@/lib/format";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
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

interface RxProductOption {
  id: string;
  name: string;
  brand?: string;
  sku?: string;
  unit?: string;
  drugClassification: string;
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
  createdAt?: string;
  updatedAt: string;
  branch?: {
    shortName?: string | null;
    address?: string | null;
  } | null;
  messages: MessageDTO[];
  transactions?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalSales: number;
    deliveryMethod: string;
    paymentMethod: string;
    shippingAddress?: string | null;
    deliveryAddress?: string | null;
    shippingFee?: number;
  }>;
}

const CONSULTATIONS_UPDATED_EVENT = "hopecare:consultations-updated";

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

function isArchivedSession(c: ConsultationDTO): boolean {
  return (c.status || "").toLowerCase() === "archived";
}

function formatPharmacistNoteLines(rawNote: string): string[] {
  const trimmed = rawNote.trim();
  if (!trimmed) return [];
  const legacyMatch = trimmed.match(
    /^Resep\s+([A-Z0-9-]+)\s+DISETUJUI Apoteker untuk\s+(.+?)\.\s*Pesanan\s*\(([^)]+)\)\s*otomatis masuk ke antrean penyiapan obat/i
  );
  if (legacyMatch) {
    const [, , drugName, invoiceNo] = legacyMatch;
    return [
      "Resep telah disetujui Apoteker.",
      `Obat: ${drugName.trim()}`,
      `Pesanan ${invoiceNo.trim()} masuk antrean penyiapan obat.`,
    ];
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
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
  const { user, activeBranch, products, refreshProducts, showToast } = useHopeCare();
  const isPharmacist = user?.role === "pharmacist";
  const canArchive =
    user?.role === "pharmacist" || user?.role === "super_admin";

  const [consultations, setConsultations] = useState<ConsultationDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [archiveFilter, setArchiveFilter] = useState<"active" | "archived">("active");
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rxModalMode, setRxModalMode] = useState<"all" | "approve" | "discuss" | "reject" | null>(
    null
  );
  const [rxActionError, setRxActionError] = useState<string | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageRotation, setImageRotation] = useState(0);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const [modalImageError, setModalImageError] = useState(false);
  const [modalImageLoaded, setModalImageLoaded] = useState(false);
  const [modalImageRetry, setModalImageRetry] = useState(0);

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
  const [branchRxProducts, setBranchRxProducts] = useState<RxProductOption[]>([]);
  const [loadingRxProducts, setLoadingRxProducts] = useState(false);
  const [rxDropdownOpen, setRxDropdownOpen] = useState(false);
  const [rxProductSearch, setRxProductSearch] = useState("");
  const [rxClassFilter, setRxClassFilter] = useState<"all" | "keras" | "otc">("all");
  const [signaNote, setSignaNote] = useState("3 x sehari 1 kaplet sesudah makan (dihabiskan)");
  const [pharmacistNote, setPharmacistNote] = useState("");
  const [imageLoadError, setImageLoadError] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const rxActionLockRef = useRef(false);
  const loadSeqRef = useRef(0);

  const emitCounts = useCallback(
    (list: ConsultationDTO[]) => {
      const activeOnly = list.filter((c) => !isArchivedSession(c));
      const rxList = activeOnly.filter(isPrescriptionSession);
      const consultList = activeOnly.filter(
        (c) => !isPrescriptionSession(c) && hasRealConversation(c)
      );
      onCountsChange?.({
        consultation: consultList.length,
        prescription: rxList.length,
      });

      const pendingCount = activeOnly.filter(
        (c) =>
          c.mode === "pharmacist_live" ||
          c.prescriptionStatus === "PENDING_APPROVAL" ||
          c.prescriptionStatus === "pending" ||
          c.prescriptionStatus === "NEED_DISCUSSION"
      ).length;
      onPendingCountChange?.(pendingCount);
    },
    [onCountsChange, onPendingCountChange]
  );

  const applyConsultationList = useCallback(
    (branchId: string, nextList: ConsultationDTO[], broadcast = true) => {
      setConsultations(nextList);
      setSwrCache(`consultations:${branchId}`, nextList, { persist: true });
      emitCounts(nextList);
      if (broadcast && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(CONSULTATIONS_UPDATED_EVENT, {
            detail: { branchId, list: nextList },
          })
        );
      }
    },
    [emitCounts]
  );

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

  const loadConsultations = useCallback(
    async (silent = false) => {
      if (!activeBranch?.id) return;
      const targetBranchId = activeBranch.id;
      const seq = ++loadSeqRef.current;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(targetBranchId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (seq !== loadSeqRef.current) return;
        const list: ConsultationDTO[] = data.consultations || [];
        applyConsultationList(targetBranchId, list, true);
      } catch {
        // Abaikan error jaringan/HMR sementara agar polling 10 detik tidak memicu runtime error
      } finally {
        if (!silent && seq === loadSeqRef.current) setLoading(false);
      }
    },
    [activeBranch?.id, applyConsultationList]
  );

  // Hydrate synchronously from SWR cache for instant 0ms display on branch switch/mount
  useEffect(() => {
    if (!activeBranch?.id) return;
    const cached = getSwrCache<ConsultationDTO[]>(
      `consultations:${activeBranch.id}`,
      { persist: true, maxAgeMs: 5 * 60 * 1000 }
    );
    if (cached && cached.length > 0) {
      setConsultations(cached);
      emitCounts(cached);
      void loadConsultations(true);
    } else {
      void loadConsultations(false);
    }
  }, [activeBranch?.id, emitCounts, loadConsultations]);

  // Cross-tab instant sync between Konsultasi & Persetujuan Resep keep-alive desks
  useEffect(() => {
    if (typeof window === "undefined" || !activeBranch?.id) return;
    const handleSync = (event: Event) => {
      const customEvent = event as CustomEvent<{
        branchId: string;
        list: ConsultationDTO[];
      }>;
      if (customEvent.detail?.branchId !== activeBranch.id) return;
      loadSeqRef.current += 1;
      setConsultations(customEvent.detail.list);
      emitCounts(customEvent.detail.list);
    };
    window.addEventListener(CONSULTATIONS_UPDATED_EVENT, handleSync);
    return () =>
      window.removeEventListener(CONSULTATIONS_UPDATED_EVENT, handleSync);
  }, [activeBranch?.id, emitCounts]);

  // Light 10s polling so new patient messages & Rx uploads appear automatically
  useEffect(() => {
    if (!activeBranch?.id) return;
    const timer = setInterval(() => {
      void loadConsultations(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [activeBranch?.id, loadConsultations]);

  const modeConsultations = consultations.filter((c) =>
    mode === "prescriptions"
      ? isPrescriptionSession(c)
      : !isPrescriptionSession(c) && hasRealConversation(c)
  );
  const activeModeConsultations = modeConsultations.filter(
    (c) => !isArchivedSession(c)
  );
  const archivedModeConsultations = modeConsultations.filter(isArchivedSession);
  const visibleConsultations =
    archiveFilter === "archived"
      ? archivedModeConsultations
      : activeModeConsultations;

  useEffect(() => {
    setSelectedId((prev) => {
      if (prev && visibleConsultations.some((c) => c.id === prev)) return prev;
      return visibleConsultations[0]?.id ?? null;
    });
  }, [mode, archiveFilter, consultations]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeSession = visibleConsultations.find((c) => c.id === selectedId) || null;
  const rxTargetBranchId = activeSession?.branchId || activeBranch?.id || "";

  const loadBranchRxProducts = useCallback(async () => {
    if (!rxTargetBranchId) return;
    setLoadingRxProducts(true);
    try {
      const res = await fetch(
        `/api/staff/products/search?branchId=${encodeURIComponent(rxTargetBranchId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const mapped: RxProductOption[] = Array.isArray(data.products)
          ? data.products.map(
              (item: {
                productId: string;
                name: string;
                brand?: string;
                sku?: string;
                unit?: string;
                drugClassification: string;
                stockQty: number;
              }) => ({
                id: item.productId,
                name: item.name,
                brand: item.brand,
                sku: item.sku,
                unit: item.unit,
                drugClassification: item.drugClassification,
                stockQty: item.stockQty,
              })
            )
          : [];
        if (mapped.length > 0) {
          setBranchRxProducts(mapped);
          return;
        }
      }
      await refreshProducts();
    } catch {
      await refreshProducts();
    } finally {
      setLoadingRxProducts(false);
    }
  }, [rxTargetBranchId, refreshProducts]);

  useEffect(() => {
    setBranchRxProducts([]);
  }, [rxTargetBranchId]);

  useEffect(() => {
    if (
      mode === "prescriptions" &&
      rxTargetBranchId &&
      products.length === 0
    ) {
      void loadBranchRxProducts();
    }
  }, [mode, rxTargetBranchId, products.length, loadBranchRxProducts]);

  useEffect(() => {
    setRxActionError(null);
    if (rxModalMode === "approve" || rxModalMode === "all") {
      void loadBranchRxProducts();
    } else if (!rxModalMode) {
      setRxDropdownOpen(false);
      setRxProductSearch("");
      setRxClassFilter("all");
    }
  }, [rxModalMode, loadBranchRxProducts]);

  const availableRxProducts = useMemo<RxProductOption[]>(() => {
    if (branchRxProducts.length > 0) return branchRxProducts;
    return products.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      unit: p.unit,
      drugClassification: p.drugClassification,
      stockQty: p.stockQty,
    }));
  }, [branchRxProducts, products]);

  // Default selected Rx product to first available keras product
  useEffect(() => {
    if (availableRxProducts.length === 0) return;
    if (!rxProductId || !availableRxProducts.some((p) => p.id === rxProductId)) {
      const preferred =
        availableRxProducts.find(
          (p) => p.drugClassification === "keras" && p.stockQty > 0
        ) ||
        availableRxProducts.find((p) => p.drugClassification === "keras") ||
        availableRxProducts[0];
      if (preferred) setRxProductId(preferred.id);
    }
  }, [availableRxProducts, rxProductId]);

  const filteredRxProducts = useMemo(() => {
    const q = rxProductSearch.trim().toLowerCase();
    return availableRxProducts.filter((p) => {
      if (rxClassFilter === "keras" && p.drugClassification !== "keras") {
        return false;
      }
      if (rxClassFilter === "otc" && p.drugClassification === "keras") {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand?.toLowerCase().includes(q) ?? false) ||
        (p.sku?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [availableRxProducts, rxProductSearch, rxClassFilter]);

  useEffect(() => {
    setImageLoadError(false);
  }, [activeSession?.id, activeSession?.prescriptionImageUrl]);

  useEffect(() => {
    setModalImageError(false);
    setModalImageLoaded(false);
    setModalImageRetry(0);
    setPdfError(false);
    setPdfBlobUrl(null);
    setPdfLoading(false);

    const url = activeSession?.prescriptionImageUrl;
    if (!detailModalOpen || !url || !isPdfAttachmentUrl(url)) return;

    const controller = new AbortController();
    let createdObjectUrl: string | null = null;
    setPdfLoading(true);

    (async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (!res.ok || !contentType.includes("pdf")) {
          if (!controller.signal.aborted) setPdfError(true);
          return;
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(createdObjectUrl);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!controller.signal.aborted) setPdfError(true);
      } finally {
        if (!controller.signal.aborted) setPdfLoading(false);
      }
    })();

    return () => {
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [detailModalOpen, activeSession?.id, activeSession?.prescriptionImageUrl]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.id, activeSession?.messages.length]);

  const handleSelectSession = (session: ConsultationDTO) => {
    setSelectedId(session.id);
    markSessionRead(session);
  };

  const handleToggleArchive = async (session: ConsultationDTO) => {
    if (!canArchive || archivingId || !activeBranch?.id) return;
    const targetBranchId = activeBranch.id;
    const currentlyArchived = isArchivedSession(session);
    const nextAction = currentlyArchived ? "unarchive" : "archive";
    const nextStatus = currentlyArchived ? "active" : "archived";
    const previousList = consultations;
    const nextList = consultations.map((c) =>
      c.id === session.id ? { ...c, status: nextStatus } : c
    );

    // Cancel any in-flight poll response & update UI immediately (0ms)
    loadSeqRef.current += 1;
    setArchivingId(session.id);

    const remainingInView = visibleConsultations.filter(
      (c) => c.id !== session.id
    );
    applyConsultationList(targetBranchId, nextList, true);
    setSelectedId(remainingInView[0]?.id ?? null);

    try {
      const res = await fetch(`/api/consultations/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        loadSeqRef.current += 1;
        applyConsultationList(targetBranchId, previousList, true);
        setSelectedId(session.id);
        showToast(
          data.error ||
            (currentlyArchived
              ? "Gagal mengembalikan chat dari arsip"
              : "Gagal mengarsipkan chat"),
          "error"
        );
        return;
      }
      showToast(
        currentlyArchived
          ? "Chat dikembalikan ke daftar Aktif"
          : "Chat dipindahkan ke Arsip",
        "success"
      );
    } catch {
      loadSeqRef.current += 1;
      applyConsultationList(targetBranchId, previousList, true);
      setSelectedId(session.id);
      showToast("Gagal menghubungi server. Coba lagi.", "error");
    } finally {
      setArchivingId(null);
    }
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
    const targetBranchId = activeBranch?.id || activeSession.branchId;
    const targetSessionId = activeSession.id;
    const resolvedSigna =
      signaNote.trim() || "3 x sehari 1 tablet sesudah makan";
    const approvedProductSnap: RecommendedProdSnap | null = selectedRxProduct
      ? {
          productId: selectedRxProduct.id,
          name: selectedRxProduct.name,
          sellPrice: 0,
          stockQty: Math.max(0, selectedRxProduct.stockQty - 1),
        }
      : null;

    rxActionLockRef.current = true;
    setSending(true);
    setRxActionError(null);
    try {
      const res = await fetch(`/api/consultations/${targetSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve_rx",
          productId: rxProductId,
          signaNote: resolvedSigna,
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const returnedTx = data.transaction ?? data.consultation?.transactions?.[0] ?? null;
        const returnedNote: string =
          data.consultation?.pharmacistNote ||
          pharmacistNote.trim() ||
          (selectedRxProduct
            ? `Resep disetujui untuk ${selectedRxProduct.name}.`
            : "Resep telah disetujui Apoteker.");
        const returnedMessages: MessageDTO[] | undefined = Array.isArray(
          data.consultation?.messages
        )
          ? data.consultation.messages.map((m: MessageDTO) =>
              m.isRxApproved && !m.recommendedProduct && approvedProductSnap
                ? { ...m, recommendedProduct: approvedProductSnap }
                : m
            )
          : undefined;

        loadSeqRef.current += 1;
        const nextList = consultations.map((c) => {
          if (c.id !== targetSessionId) return c;
          const fallbackMsg: MessageDTO = {
            id: `local-approved-${Date.now()}`,
            sender: "pharmacist",
            content: returnedNote,
            isRxApproved: true,
            signaNote: resolvedSigna,
            recommendedProduct: approvedProductSnap,
            createdAt: new Date().toISOString(),
          };
          return {
            ...c,
            prescriptionStatus: "APPROVED",
            pharmacistNote: returnedNote,
            updatedAt: new Date().toISOString(),
            transactions: returnedTx
              ? [returnedTx]
              : c.transactions,
            messages: returnedMessages
              ? returnedMessages
              : [...c.messages, fallbackMsg],
          };
        });
        applyConsultationList(targetBranchId, nextList, true);

        setPharmacistNote("");
        setRxActionError(null);
        setRxModalMode(null);
        markSessionRead(activeSession);
        openDetailModal();

        if (data.alreadyApproved) {
          showToast(
            returnedTx?.invoiceNumber
              ? `Resep ini sudah disetujui sebelumnya (${returnedTx.invoiceNumber}).`
              : "Resep ini sudah disetujui sebelumnya.",
            "info"
          );
        } else {
          showToast(
            returnedTx?.invoiceNumber
              ? `Resep disetujui! Pesanan ${returnedTx.invoiceNumber} masuk ke Antrean Obat.`
              : "Resep disetujui dan masuk ke antrean apotek.",
            "success"
          );
        }

        void loadConsultations(true);
        void loadBranchRxProducts();
      } else {
        const errMsg = data.error || "Gagal menyetujui resep";
        setRxActionError(errMsg);
        showToast(errMsg, "error");
      }
    } catch {
      const errMsg = "Gagal menghubungi server. Periksa koneksi lalu coba lagi.";
      setRxActionError(errMsg);
      showToast(errMsg, "error");
    } finally {
      rxActionLockRef.current = false;
      setSending(false);
    }
  };

  const handleRequestDiscussion = async () => {
    if (!activeSession || sending) return;
    const targetBranchId = activeBranch?.id || activeSession.branchId;
    const targetSessionId = activeSession.id;
    setSending(true);
    setRxActionError(null);
    try {
      const res = await fetch(`/api/consultations/${targetSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_discussion",
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        loadSeqRef.current += 1;
        const nextList = consultations.map((c) => {
          if (c.id !== targetSessionId) return c;
          return {
            ...c,
            prescriptionStatus: "NEED_DISCUSSION",
            pharmacistNote:
              data.consultation?.pharmacistNote ??
              (pharmacistNote.trim() || c.pharmacistNote),
            updatedAt: new Date().toISOString(),
            messages: Array.isArray(data.consultation?.messages)
              ? data.consultation.messages
              : c.messages,
          };
        });
        applyConsultationList(targetBranchId, nextList, true);
        setPharmacistNote("");
        setRxActionError(null);
        setRxModalMode(null);
        markSessionRead(activeSession);
        showToast("Status diubah ke Perlu Diskusi dan pesan klarifikasi terkirim.", "info");
        void loadConsultations(true);
      } else {
        const errMsg = data.error || "Gagal mengirim permintaan diskusi";
        setRxActionError(errMsg);
        showToast(errMsg, "error");
      }
    } catch {
      const errMsg = "Gagal menghubungi server. Periksa koneksi lalu coba lagi.";
      setRxActionError(errMsg);
      showToast(errMsg, "error");
    } finally {
      setSending(false);
    }
  };

  const handleRejectRx = async () => {
    if (!activeSession || sending) return;
    const targetBranchId = activeBranch?.id || activeSession.branchId;
    const targetSessionId = activeSession.id;
    setSending(true);
    setRxActionError(null);
    try {
      const res = await fetch(`/api/consultations/${targetSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject_rx",
          pharmacistNote: pharmacistNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        loadSeqRef.current += 1;
        const nextList = consultations.map((c) => {
          if (c.id !== targetSessionId) return c;
          return {
            ...c,
            prescriptionStatus: "REJECTED",
            pharmacistNote:
              data.consultation?.pharmacistNote ??
              (pharmacistNote.trim() || c.pharmacistNote),
            updatedAt: new Date().toISOString(),
            messages: Array.isArray(data.consultation?.messages)
              ? data.consultation.messages
              : c.messages,
          };
        });
        applyConsultationList(targetBranchId, nextList, true);
        setPharmacistNote("");
        setRxActionError(null);
        setRxModalMode(null);
        markSessionRead(activeSession);
        showToast("Resep ditolak dan notifikasi dikirim ke pasien.", "info");
        void loadConsultations(true);
      } else {
        const errMsg = data.error || "Gagal menolak resep";
        setRxActionError(errMsg);
        showToast(errMsg, "error");
      }
    } catch {
      const errMsg = "Gagal menghubungi server. Periksa koneksi lalu coba lagi.";
      setRxActionError(errMsg);
      showToast(errMsg, "error");
    } finally {
      setSending(false);
    }
  };

  const activeBadge = activeSession ? getQueueStatusBadge(activeSession, mode) : null;
  const selectedRxProduct =
    availableRxProducts.find((p) => p.id === rxProductId) ||
    availableRxProducts.find((p) => p.drugClassification === "keras") ||
    availableRxProducts[0] ||
    null;
  const approvedMsg = activeSession
    ? activeSession.messages.find((m) => m.isRxApproved)
    : undefined;
  const linkedTx = activeSession?.transactions?.[0] ?? null;
  const effectiveDelivery = (
    linkedTx?.deliveryMethod ||
    activeSession?.deliveryMethod ||
    "PICKUP"
  ).toUpperCase();
  const effectivePayment = (
    linkedTx?.paymentMethod ||
    activeSession?.paymentMethod ||
    "QRIS"
  ).toUpperCase();
  const effectiveAddress =
    linkedTx?.shippingAddress || activeSession?.shippingAddress || null;
  const effectiveShippingFee =
    linkedTx?.shippingFee ?? activeSession?.shippingFee ?? 0;
  const effectiveBranchName =
    activeSession?.branch?.shortName || activeBranch?.shortName || "Apotek HopeCare";
  const rxStatusMeta = activeSession
    ? getPrescriptionStatusMeta(activeSession.prescriptionStatus)
    : null;
  const pharmacistNoteLines = activeSession?.pharmacistNote
    ? formatPharmacistNoteLines(activeSession.pharmacistNote)
    : [];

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
        <div className="px-3.5 sm:px-4 pt-3.5 pb-2.5 border-b border-slate-100 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center">
                <span>Antrean</span>
                <span className="ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-50/90 text-blue-600 border border-blue-100/80 text-[11px] font-medium tabular-nums">
                  {activeModeConsultations.length}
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setArchiveFilter("active")}
              className={`flex-1 py-1.5 px-2.5 rounded-full text-[11px] transition-colors cursor-pointer truncate ${
                archiveFilter === "active"
                  ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                  : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
              }`}
            >
              Aktif ({activeModeConsultations.length})
            </button>
            <button
              type="button"
              onClick={() => setArchiveFilter("archived")}
              className={`flex-1 py-1.5 px-2.5 rounded-full text-[11px] transition-colors cursor-pointer inline-flex items-center justify-center gap-1 truncate ${
                archiveFilter === "archived"
                  ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                  : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
              }`}
            >
              <Archive className="w-3 h-3 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Arsip ({archivedModeConsultations.length})</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-1 bg-white [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {visibleConsultations.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-400">
              {archiveFilter === "archived" ? (
                <>
                  <Archive className="w-8 h-8 text-slate-300 mb-2" />
                  <span>Belum ada chat yang diarsipkan.</span>
                </>
              ) : (
                <>
                  <MessageSquareText className="w-8 h-8 text-slate-300 mb-2" />
                  <span>
                    {mode === "prescriptions"
                      ? "Belum ada resep yang perlu ditinjau di cabang ini."
                      : "Belum ada antrean konsultasi di cabang ini."}
                  </span>
                </>
              )}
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
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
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
                {isArchivedSession(activeSession) && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200/80 shrink-0">
                    Diarsipkan
                  </span>
                )}
                {mode === "prescriptions" && activeBadge && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${activeBadge.className}`}
                  >
                    {activeBadge.label}
                  </span>
                )}
                {canArchive && (
                  <button
                    type="button"
                    disabled={archivingId === activeSession.id}
                    onClick={() => void handleToggleArchive(activeSession)}
                    title={
                      isArchivedSession(activeSession)
                        ? "Keluarkan dari Arsip"
                        : "Arsipkan chat ini"
                    }
                    className="px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {archivingId === activeSession.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isArchivedSession(activeSession) ? (
                      <ArchiveRestore strokeWidth={1.75} className="w-3.5 h-3.5" />
                    ) : (
                      <Archive strokeWidth={1.75} className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {isArchivedSession(activeSession) ? "Buka Arsip" : "Arsipkan"}
                    </span>
                  </button>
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
                            <button
                              type="button"
                              onClick={openDetailModal}
                              aria-label="Lihat detail dokumen PDF"
                              className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 bg-blue-50/60 hover:bg-blue-50 text-[#0B57D0] transition-colors cursor-pointer text-center"
                            >
                              <div className="w-10 h-10 rounded-xl bg-white border border-blue-100 flex items-center justify-center shadow-2xs">
                                <FileText className="w-5 h-5 text-[#0B57D0]" />
                              </div>
                              <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                                Dokumen PDF
                              </span>
                              <span className="text-[10px] text-slate-500 leading-tight">
                                Klik untuk detail
                              </span>
                              <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 shadow-xs border border-slate-200 text-slate-700 group-hover:text-[#0B57D0] flex items-center justify-center transition-colors">
                                <ZoomIn className="w-3.5 h-3.5" />
                              </span>
                            </button>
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
                            <button
                              type="button"
                              onClick={openDetailModal}
                              className="w-full h-full flex flex-col items-center justify-center text-center p-2 text-[11px] text-slate-500 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <FileText className="w-5 h-5 mb-1 text-slate-400" />
                              <span>Foto tidak tersedia</span>
                            </button>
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
                            <button
                              type="button"
                              onClick={openDetailModal}
                              className="text-xs font-bold text-slate-900 hover:text-[#0B57D0] truncate transition-colors cursor-pointer text-left"
                            >
                              {activeSession.rxCode
                                ? `Resep #${activeSession.rxCode}`
                                : `Sesi #${activeSession.id.slice(0, 8).toUpperCase()}`}
                            </button>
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
                          {isPharmacist && activeSession.prescriptionStatus !== "APPROVED" && (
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
                        activeSession.prescriptionStatus === "APPROVED" ? (
                          <div className="inline-flex items-center gap-2 flex-wrap px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Resep Sudah Disetujui</span>
                            {linkedTx && (
                              <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 font-mono text-[10px] text-emerald-800">
                                {linkedTx.invoiceNumber}
                              </span>
                            )}
                          </div>
                        ) : (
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
                        )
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
          </div>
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

                  <div className="pt-2.5 border-t border-slate-200/80 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-slate-800">
                        {effectiveDelivery === "GOSEND" ? (
                          <Truck className="w-3 h-3 text-[#0B57D0]" />
                        ) : (
                          <Store className="w-3 h-3 text-[#0B57D0]" />
                        )}
                        <span>
                          {effectiveDelivery === "GOSEND"
                            ? "GoSend — Kirim ke Alamat"
                            : "Pick Up — Ambil di Apotek"}
                        </span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-slate-800">
                        {effectivePayment === "CASH" ? "Cash / Tunai" : "QRIS"}
                      </span>
                    </div>
                    {effectiveDelivery === "GOSEND" && effectiveAddress && (
                      <div className="flex items-start gap-1.5 rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-[#0B57D0] shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{effectiveAddress}</span>
                      </div>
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
                    <button
                      type="button"
                      onClick={() => setRxDropdownOpen((prev) => !prev)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-white border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                        rxDropdownOpen
                          ? "border-[#0B57D0] ring-2 ring-blue-100 bg-white"
                          : "border-slate-200"
                      }`}
                    >
                      {loadingRxProducts && availableRxProducts.length === 0 ? (
                        <span className="inline-flex items-center gap-2 text-slate-500">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B57D0]" />
                          <span>Memuat daftar obat...</span>
                        </span>
                      ) : selectedRxProduct ? (
                        <span className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 border ${
                              selectedRxProduct.drugClassification === "keras"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {selectedRxProduct.drugClassification === "keras"
                              ? "Rx"
                              : "OTC"}
                          </span>
                          <span className="font-medium text-slate-900 truncate">
                            {selectedRxProduct.name}
                          </span>
                          <span
                            className={`text-[11px] shrink-0 tabular-nums font-medium ${
                              selectedRxProduct.stockQty > 0
                                ? "text-emerald-700"
                                : "text-rose-600"
                            }`}
                          >
                            Stok: {selectedRxProduct.stockQty}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Pilih obat...</span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          rxDropdownOpen ? "rotate-180 text-[#0B57D0]" : ""
                        }`}
                      />
                    </button>

                    {rxDropdownOpen && (
                      <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                        <div className="p-2.5 border-b border-slate-100 space-y-2 bg-[#F8FAFC]/80">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={rxProductSearch}
                              onChange={(e) => setRxProductSearch(e.target.value)}
                              placeholder="Cari nama obat, merek, atau SKU..."
                              className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(
                              [
                                { id: "all", label: "Semua" },
                                { id: "keras", label: "Obat Keras (Rx)" },
                                { id: "otc", label: "Bebas / OTC" },
                              ] as const
                            ).map((tab) => {
                              const active = rxClassFilter === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => setRxClassFilter(tab.id)}
                                  className={`px-2.5 py-1 rounded-full text-[11px] transition-colors cursor-pointer ${
                                    active
                                      ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                                      : "text-slate-600 border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                          {loadingRxProducts && availableRxProducts.length === 0 ? (
                            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
                              <span>Memuat daftar obat cabang...</span>
                            </div>
                          ) : availableRxProducts.length === 0 ? (
                            <div className="py-6 px-4 flex flex-col items-center justify-center text-center gap-2">
                              <p className="text-xs text-slate-500">
                                Daftar obat cabang belum tersedia.
                              </p>
                              <button
                                type="button"
                                onClick={() => void loadBranchRxProducts()}
                                className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-[#0B57D0] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Muat Ulang Daftar Obat</span>
                              </button>
                            </div>
                          ) : filteredRxProducts.length === 0 ? (
                            <div className="py-5 px-4 text-center text-xs text-slate-400">
                              Tidak ada obat yang cocok dengan pencarian.
                            </div>
                          ) : (
                            filteredRxProducts.map((p) => {
                              const isSelected = p.id === rxProductId;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    setRxProductId(p.id);
                                    setRxDropdownOpen(false);
                                    setRxProductSearch("");
                                  }}
                                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                                    isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                                  }`}
                                >
                                  <div className="flex items-start gap-2 min-w-0 flex-1">
                                    <span
                                      className={`mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 border ${
                                        p.drugClassification === "keras"
                                          ? "bg-rose-50 text-rose-700 border-rose-200"
                                          : "bg-blue-50 text-blue-700 border-blue-200"
                                      }`}
                                    >
                                      {p.drugClassification === "keras"
                                        ? "Rx"
                                        : "OTC"}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium text-slate-900 truncate">
                                        {p.name}
                                      </p>
                                      {(p.brand || p.unit) && (
                                        <p className="text-[11px] text-slate-500 truncate">
                                          {[p.brand, p.unit]
                                            .filter(Boolean)
                                            .join(" · ")}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                                        p.stockQty > 0
                                          ? "bg-emerald-50 text-emerald-700"
                                          : "bg-rose-50 text-rose-700"
                                      }`}
                                    >
                                      {p.stockQty > 0
                                        ? `Stok: ${p.stockQty}`
                                        : "Habis"}
                                    </span>
                                    {isSelected && (
                                      <Check className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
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
              {rxActionError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2 text-xs font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{rxActionError}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FAFC] text-xs">
              {rxModalMode === "all" ? (
                <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={sending || !rxProductId}
                      onClick={handleApproveAndInjectRx}
                      className="py-2.5 px-3 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      <span>{sending ? "Menyetujui..." : "Setujui (Approve)"}</span>
                    </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleRequestDiscussion}
                    className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold border border-amber-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <MessageCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{sending ? "Mengirim..." : "Perlu Diskusi"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleRejectRx}
                    className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{sending ? "Mengirim..." : "Tolak"}</span>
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
                      disabled={sending || !rxProductId}
                      onClick={handleApproveAndInjectRx}
                      className="py-2.5 px-5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      <span>{sending ? "Menyetujui..." : "Konfirmasi Approve"}</span>
                    </button>
                  )}
                  {rxModalMode === "discuss" && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleRequestDiscussion}
                      className="py-2.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <MessageCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{sending ? "Mengirim..." : "Kirim Permintaan Diskusi"}</span>
                    </button>
                  )}
                  {rxModalMode === "reject" && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleRejectRx}
                      className="py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{sending ? "Mengirim..." : "Konfirmasi Tolak"}</span>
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
                      {pdfLoading ? (
                        <div className="w-full h-80 sm:h-96 rounded-xl border border-slate-200 bg-white flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                          <Loader2 className="w-6 h-6 animate-spin text-[#0B57D0]" />
                          <span>Memuat dokumen PDF...</span>
                        </div>
                      ) : pdfBlobUrl ? (
                        <>
                          <iframe
                            src={pdfBlobUrl}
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
                        </>
                      ) : (
                        <div className="w-full h-80 sm:h-96 rounded-xl border border-amber-200 bg-amber-50/50 p-6 flex flex-col items-center justify-center text-center gap-2">
                          <AlertCircle className="w-8 h-8 text-amber-500" />
                          <p className="text-xs font-semibold text-slate-800">
                            {pdfError
                              ? "File dokumen PDF tidak ditemukan di server"
                              : "Pratinjau PDF tidak tersedia"}
                          </p>
                          <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                            Berkas mungkin telah terhapus, belum tersinkron, atau gagal diunggah. Anda dapat meminta pasien mengunggah ulang melalui chat.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : modalImageError ? (
                    <div className="w-full h-80 sm:h-96 rounded-xl border border-amber-200 bg-amber-50/50 p-6 flex flex-col items-center justify-center text-center gap-3">
                      <AlertCircle className="w-8 h-8 text-amber-500" />
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800">
                          Gambar resep tidak dapat dimuat
                        </p>
                        <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                          Koneksi ke server gambar mungkin terputus sementara atau berkas tidak ditemukan.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            setModalImageError(false);
                            setModalImageLoaded(false);
                            setModalImageRetry((n) => n + 1);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0B57D0] hover:bg-[#0947AD] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Coba Muat Ulang</span>
                        </button>
                        <a
                          href={activeSession.prescriptionImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Buka Tab Baru</span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      <div className="relative h-80 sm:h-96 rounded-xl border border-slate-200 bg-slate-50/70 overflow-auto flex items-center justify-center p-4">
                        {!modalImageLoaded && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 bg-slate-50/90 z-10">
                            <Loader2 className="w-6 h-6 animate-spin text-[#0B57D0]" />
                            <span>Memuat foto resep...</span>
                          </div>
                        )}
                        <img
                          key={`${activeSession.prescriptionImageUrl}-${modalImageRetry}`}
                          src={
                            modalImageRetry > 0
                              ? `${activeSession.prescriptionImageUrl}${activeSession.prescriptionImageUrl.includes("?") ? "&" : "?"}r=${modalImageRetry}`
                              : activeSession.prescriptionImageUrl
                          }
                          alt="Foto Resep Pasien"
                          onLoad={() => setModalImageLoaded(true)}
                          onError={() => {
                            setModalImageLoaded(true);
                            setModalImageError(true);
                          }}
                          style={{
                            transform: `scale(${imageZoom}) rotate(${imageRotation}deg)`,
                          }}
                          className={`w-full h-full object-contain transition-all duration-150 origin-center ${
                            modalImageLoaded ? "opacity-100" : "opacity-0"
                          }`}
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

              {/* Kolom Kanan: Ringkasan Resep Lengkap (TANPA harga/price) */}
              <div className="md:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5 text-xs">
                  {/* Status Approval Banner */}
                  {rxStatusMeta && (
                    <div
                      className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
                        rxStatusMeta.status === "APPROVED"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : rxStatusMeta.status === "REJECTED"
                          ? "bg-rose-50 border-rose-200 text-rose-800"
                          : "bg-amber-50 border-amber-200 text-amber-800"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {rxStatusMeta.status === "APPROVED" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : rxStatusMeta.status === "REJECTED" ? (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        ) : rxStatusMeta.status === "NEED_DISCUSSION" ? (
                          <MessageCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        <span className="font-semibold text-xs truncate">
                          {rxStatusMeta.status === "APPROVED"
                            ? "Resep Disetujui (Approved)"
                            : rxStatusMeta.status === "REJECTED"
                            ? "Resep Ditolak"
                            : rxStatusMeta.status === "NEED_DISCUSSION"
                            ? "Perlu Diskusi dengan Pasien"
                            : "Menunggu Persetujuan Apoteker"}
                        </span>
                      </div>
                      {linkedTx && rxStatusMeta.status === "APPROVED" && (
                        <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 font-mono text-[10px] font-semibold text-emerald-800 shrink-0">
                          {linkedTx.invoiceNumber}
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Pasien &amp; Pengajuan
                    </span>
                    <p className="font-bold text-slate-900 mt-0.5">{activeSession.customerName}</p>
                    {activeSession.customerPhone && (
                      <p className="text-slate-600 mt-0.5 inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{activeSession.customerPhone}</span>
                      </p>
                    )}
                    <p className="text-slate-500 mt-0.5 tabular-nums">
                      {formatFullDateTimeWIB(activeSession.createdAt || activeSession.updatedAt)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Obat &amp; Status Stok
                    </span>
                    {approvedMsg?.recommendedProduct ? (
                      <div className="mt-1 space-y-1.5">
                        <p className="font-bold text-slate-900">
                          {approvedMsg.recommendedProduct.name}
                        </p>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          Disetujui Apoteker
                        </span>
                        <p className="text-slate-700 font-medium bg-[#F8FAFC] border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                          Aturan: {approvedMsg.signaNote || signaNote}
                        </p>
                      </div>
                    ) : selectedRxProduct ? (
                      <div className="mt-1 space-y-1.5">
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
                        <p className="text-slate-700 font-medium bg-[#F8FAFC] border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                          Aturan: {signaNote}
                        </p>
                      </div>
                    ) : (
                      <p className="text-slate-500 mt-1">Belum ada obat dipilih</p>
                    )}
                  </div>

                  {(activeSession.prescriptionNotes ||
                    activeSession.messages.find((m) => m.sender === "user")?.content) && (
                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Catatan Resep Pasien
                      </span>
                      <p className="mt-1 text-slate-700 leading-relaxed">
                        {activeSession.prescriptionNotes ||
                          activeSession.messages.find((m) => m.sender === "user")?.content}
                      </p>
                    </div>
                  )}

                  {pharmacistNoteLines.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Catatan Apoteker
                      </span>
                      <div className="mt-1.5 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 space-y-1 text-slate-700 leading-relaxed">
                        {pharmacistNoteLines.map((line, i) => (
                          <p
                            key={`${i}-${line.slice(0, 12)}`}
                            className={
                              i === 0 && pharmacistNoteLines.length > 1
                                ? "font-semibold text-slate-900"
                                : "text-slate-700"
                            }
                          >
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Pengambilan &amp; Pembayaran
                    </span>
                    <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 px-3 py-2 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          {effectiveDelivery === "GOSEND" ? (
                            <Truck className="w-3.5 h-3.5 text-[#0B57D0] shrink-0 mt-0.5" />
                          ) : (
                            <Store className="w-3.5 h-3.5 text-[#0B57D0] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 leading-snug">
                              {effectiveDelivery === "GOSEND"
                                ? "GoSend — Kirim ke Alamat"
                                : "Pick Up — Ambil di Apotek"}
                            </p>
                            {effectiveDelivery === "PICKUP" && (
                              <p className="text-[11px] text-slate-500 truncate">
                                Cabang {effectiveBranchName}
                              </p>
                            )}
                          </div>
                        </div>
                        {effectiveDelivery === "GOSEND" && effectiveShippingFee > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-100 text-[10px] font-semibold text-[#0B57D0] tabular-nums shrink-0">
                            {formatIDR(effectiveShippingFee)}
                          </span>
                        )}
                      </div>
                      {effectiveDelivery === "GOSEND" && effectiveAddress && (
                        <div className="pt-1.5 border-t border-slate-200/70 flex items-start gap-1.5 text-[11px] text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                              Alamat Pengiriman
                            </span>
                            <p className="text-slate-700 leading-relaxed">
                              {effectiveAddress}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-[11px] text-slate-500">Pembayaran</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-slate-200 font-semibold text-slate-800 text-[11px]">
                        {effectivePayment === "CASH" ? "Cash / Tunai" : "QRIS"}
                      </span>
                    </div>
                  </div>

                  {linkedTx && (
                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Pesanan Terkait
                      </span>
                      <div className="mt-1.5 flex items-center justify-between gap-2 bg-[#F8FAFC] border border-slate-200 rounded-lg px-2.5 py-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0B57D0] truncate">
                          <Receipt className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{linkedTx.invoiceNumber}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0B57D0] border border-blue-100 shrink-0 uppercase">
                          {linkedTx.status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-2 flex-wrap">
              <div>
                {isPharmacist && activeSession.prescriptionStatus === "APPROVED" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Disetujui</span>
                  </span>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
                {isPharmacist && activeSession.prescriptionStatus !== "APPROVED" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailModalOpen(false);
                        setRxModalMode("reject");
                      }}
                      className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50/40 hover:bg-red-100/70 text-red-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tolak</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailModalOpen(false);
                        setRxModalMode("discuss");
                      }}
                      className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50/40 hover:bg-amber-100/70 text-amber-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Perlu Diskusi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailModalOpen(false);
                        setRxModalMode("approve");
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Setujui (Approve)</span>
                    </button>
                  </>
                )}
              </div>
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
