"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowUp,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Paperclip,
  Pill,
  Plus,
  Receipt,
  Stethoscope,
  Thermometer,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatFullDateTimeWIB } from "@/lib/format";
import {
  LEAD_PHARMACIST,
  getPharmacistPhotoByName,
} from "@/lib/pharmacists-config";
import { ChatProductRecommendationCards } from "./ChatProductRecommendationCards";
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
  customerName: string;
  branchId: string;
  mode: "chatbot" | "pharmacist_live";
  status: string;
  prescriptionStatus: string;
  transactions?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalSales: number;
  }>;
  messages: ChatMessageDTO[];
}

type DrawerState = "welcome" | "hopy_chat" | "pharmacist_live";

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function HybridChatWidget() {
  const pathname = usePathname();
  const loginHref =
    pathname && pathname !== "/" && !pathname.startsWith("/login")
      ? `/login?callbackUrl=${encodeURIComponent(pathname)}`
      : "/login";

  const {
    user,
    activeBranch,
    products,
    isChatOpen,
    chatInitialMode,
    openChat,
    closeChat,
    openRxModal,
    activeConsultationId,
    setActiveConsultationId,
    showToast,
  } = useHopeCare();

  const [drawerState, setDrawerState] = useState<DrawerState>("welcome");
  const [consultation, setConsultation] = useState<ConsultationDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [inputText, setInputText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const consultationRef = useRef<ConsultationDTO | null>(null);
  consultationRef.current = consultation;

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  // Sync initial drawer state when opened
  useEffect(() => {
    if (!isChatOpen) {
      setAttachMenuOpen(false);
      return;
    }
    if (chatInitialMode === "pharmacist_live") {
      setDrawerState("pharmacist_live");
    } else {
      setDrawerState("welcome");
    }
  }, [isChatOpen, chatInitialMode]);

  // Close attach menu on outside click
  useEffect(() => {
    if (!attachMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(e.target as Node)
      ) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [attachMenuOpen]);

  const fetchOrCreateConsultation = useCallback(
    async (
      desiredMode: "chatbot" | "pharmacist_live" = chatInitialMode,
      signal?: AbortSignal
    ): Promise<ConsultationDTO | null> => {
      if (!activeBranch) return null;
      if (
        consultationRef.current &&
        consultationRef.current.id === activeConsultationId &&
        consultationRef.current.branchId === activeBranch.id
      ) {
        return consultationRef.current;
      }

      setLoading(true);
      setFetchError(null);
      setAuthRequired(false);
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store", signal }
        );
        if (res.status === 401) {
          setConsultation(null);
          setAuthRequired(true);
          return null;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setFetchError(
            errData.error || "Layanan konsultasi sedang tidak tersedia."
          );
          return null;
        }

        const data = await res.json();
        const list: ConsultationDTO[] = data.consultations || [];

        if (activeConsultationId) {
          const found = list.find((c) => c.id === activeConsultationId);
          if (found) {
            setConsultation(found);
            return found;
          }
        }

        if (list.length > 0 && desiredMode === "pharmacist_live") {
          setConsultation(list[0]);
          setActiveConsultationId(list[0].id);
          return list[0];
        }

        const createRes = await fetch("/api/consultations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({
            branchId: activeBranch.id,
            customerName: user?.name || "Pasien HopeCare",
            customerPhone: user?.phone || "",
            mode: desiredMode,
          }),
        });
        if (createRes.status === 401) {
          setConsultation(null);
          setAuthRequired(true);
          return null;
        }
        if (!createRes.ok) {
          const errData = await createRes.json().catch(() => ({}));
          setFetchError(errData.error || "Gagal memulai sesi konsultasi baru.");
          return null;
        }
        const created = await createRes.json();
        setConsultation(created.consultation);
        setActiveConsultationId(created.consultation.id);
        return created.consultation as ConsultationDTO;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return null;
        }
        setFetchError(
          "Koneksi ke server konsultasi terputus. Pastikan server berjalan lalu coba lagi."
        );
        return null;
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      activeBranch,
      activeConsultationId,
      chatInitialMode,
      setActiveConsultationId,
      user?.name,
      user?.phone,
    ]
  );

  // Load consultation when drawer is open (and automatically follow activeBranch changes)
  useEffect(() => {
    if (!isChatOpen || !activeBranch) return;
    const controller = new AbortController();
    fetchOrCreateConsultation(
      drawerState === "pharmacist_live" ? "pharmacist_live" : "chatbot",
      controller.signal
    );
    return () => controller.abort();
  }, [isChatOpen, activeBranch, fetchOrCreateConsultation, drawerState]);

  // Poll for new messages every 5s when in active chat or pharmacist state
  useEffect(() => {
    if (
      !isChatOpen ||
      !activeBranch ||
      !activeConsultationId ||
      drawerState === "welcome"
    ) {
      return;
    }
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        const found = (data.consultations || []).find(
          (c: ConsultationDTO) => c.id === activeConsultationId
        );
        if (found) setConsultation(found);
      } catch {
        // ignore silent poll error
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isChatOpen, activeBranch, activeConsultationId, drawerState]);

  useEffect(() => {
    if (isChatOpen && drawerState !== "welcome") scrollToBottom();
  }, [consultation?.messages.length, isChatOpen, drawerState, scrollToBottom]);

  useEffect(() => {
    if (!isChatOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isChatOpen, closeChat]);

  const reloadCurrent = async (consultId?: string) => {
    const targetId = consultId || consultationRef.current?.id;
    if (!activeBranch || !targetId) return;
    try {
      const res = await fetch(
        `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const found = (data.consultations || []).find(
          (c: ConsultationDTO) => c.id === targetId
        );
        if (found) setConsultation(found);
      }
    } catch {
      // ignore transient reload failure
    }
  };

  const handleEscalateToPharmacist = async () => {
    setDrawerState("pharmacist_live");
    const active =
      consultationRef.current ||
      (await fetchOrCreateConsultation("pharmacist_live"));
    if (!active) return;
    if (active.mode === "pharmacist_live") return;

    setSending(true);
    try {
      const res = await fetch(`/api/consultations/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "escalate" }),
      });
      if (res.ok) {
        await reloadCurrent(active.id);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (
    presetText?: string,
    targetState?: DrawerState
  ) => {
    if (sending) return;
    const text = (presetText ?? inputText).trim();
    if (!text && !pendingFile) return;

    const nextState: DrawerState =
      targetState ??
      (drawerState === "welcome" ? "hopy_chat" : drawerState);
    if (drawerState === "welcome") {
      setDrawerState(nextState);
    }

    const active =
      consultationRef.current ||
      (await fetchOrCreateConsultation(
        nextState === "pharmacist_live" ? "pharmacist_live" : "chatbot"
      ));
    if (!active) return;

    setSending(true);
    try {
      if (pendingFile) {
        const fd = new FormData();
        fd.append("file", pendingFile);
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        if (!upRes.ok) {
          const upErr = await upRes.json().catch(() => ({}));
          showToast(upErr.error || "Gagal mengunggah foto resep", "error");
          return;
        }
        const upJson = await upRes.json();
        const uploadedUrl = upJson.url;

        await fetch(`/api/consultations/${active.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "upload_rx",
            prescriptionImageUrl: uploadedUrl,
            prescriptionNotes: text || `Foto resep: ${pendingFile.name}`,
          }),
        });
        setPendingFile(null);
        setInputText("");
        setDrawerState("pharmacist_live");
        await reloadCurrent(active.id);
        showToast("Foto resep berhasil dikirim ke Apoteker cabang", "success");
        return;
      }

      if (!presetText) setInputText("");
      const res = await fetch(`/api/consultations/${active.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: "user",
          content: text,
        }),
      });
      if (res.ok) {
        await reloadCurrent(active.id);
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || "Gagal mengirim pesan", "error");
      }
    } catch {
      showToast("Gagal mengirim pesan", "error");
    } finally {
      setSending(false);
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Input suara belum didukung pada browser ini.", "info");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "id-ID";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setIsListening(false);
    };
    rec.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  // Extract latest discussed product for State 3 "Konsultasi Terkait" context card
  const latestContextProduct = useMemo(() => {
    const msgs = consultation?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i];
      if (m.recommendationItems && m.recommendationItems.length > 0) {
        const item = m.recommendationItems[0];
        return {
          name: item.name,
          sellPrice: item.sellPrice,
          imageUrl:
            item.imageUrl ??
            products.find((p) => p.id === item.productId)?.imageUrl ??
            null,
        };
      }
      if (m.recommendedProduct) {
        const p = m.recommendedProduct;
        return {
          name: p.name,
          sellPrice: p.sellPrice,
          imageUrl:
            products.find((prod) => prod.id === p.productId)?.imageUrl ?? null,
        };
      }
    }
    return null;
  }, [consultation?.messages, products]);

  const pharmacistName =
    activeBranch?.pharmacistName ?? LEAD_PHARMACIST.name;
  const pharmacistPhoto = getPharmacistPhotoByName(pharmacistName);
  const branchShortName = activeBranch?.shortName ?? "Banyumanik";

  const hasChatMessages = (consultation?.messages?.length ?? 0) > 0;

  return (
    <>
      {/* FLOATING CHAT TOGGLE — HOPY (Desktop Pill + Mobile Compact Circle) */}
      {!isChatOpen && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => openChat("chatbot")}
          aria-label="Tanya Hopy"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-6 sm:right-6 z-40 print-hidden group flex items-center gap-3 rounded-full bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/15 p-1.5 sm:pr-5 shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:shadow-[0_12px_30px_rgba(15,23,42,0.14)] active:scale-[0.98] transition-all cursor-pointer"
        >
          <span className="relative w-11 h-11 sm:w-10 sm:h-10 shrink-0">
            <img
              src="/images/maskot.webp"
              alt="Hopy"
              className="w-full h-full rounded-full object-cover bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#11192B]"
            />
          </span>
          <span className="hidden sm:inline text-sm font-bold text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
            Tanya Hopy
          </span>
        </motion.button>
      )}

      {/* SLIDE-OVER CHAT DRAWER (3 STATES IN 1 DRAWER) */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              key="chat-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={closeChat}
              className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[2px] print-hidden"
            />

            {/* Drawer Container */}
            <motion.aside
              key="chat-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Konsultasi Hopy dan Apoteker HopeCare"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="fixed right-0 top-0 bottom-0 z-[60] w-full sm:w-[430px] bg-white dark:bg-[#0A0F1C] border-l border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden print-hidden"
            >
              {/* ============================================================ */}
              {/* HEADER — ADAPTIVE PER STATE (NO BRANCH DROPDOWN!)            */}
              {/* ============================================================ */}
              {drawerState === "welcome" && (
                <header className="px-5 py-4 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full overflow-hidden bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
                      <img
                        src="/logo-hopecare.jpeg"
                        alt="HopeCare Apotek"
                        className="w-full h-full object-cover scale-125"
                      />
                    </span>
                    <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                      hopecare
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={closeChat}
                    aria-label="Tutup panel chat"
                    className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </header>
              )}

              {drawerState === "hopy_chat" && (
                <header className="px-5 py-3.5 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDrawerState("welcome")}
                      aria-label="Kembali ke beranda Hopy"
                      className="w-8 h-8 -ml-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <img
                      src="/images/maskot.webp"
                      alt="Hopy"
                      className="w-9 h-9 rounded-full object-contain bg-slate-50 dark:bg-white/10 border border-slate-200 dark:border-white/15 shrink-0"
                    />
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      Hopy
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={closeChat}
                    aria-label="Tutup panel chat"
                    className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </header>
              )}

              {drawerState === "pharmacist_live" && (
                <header className="px-5 py-3.5 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDrawerState(hasChatMessages ? "hopy_chat" : "welcome")
                      }
                      aria-label="Kembali"
                      className="w-8 h-8 -ml-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="relative shrink-0">
                      <img
                        src={pharmacistPhoto}
                        alt={pharmacistName}
                        className="w-9 h-9 aspect-square rounded-full object-cover object-top border border-slate-200/80 dark:border-white/15 bg-slate-100"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0A0F1C]"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {pharmacistName}
                        </h4>
                        <BadgeCheck
                          className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Apoteker PJ · Cabang {branchShortName}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeChat}
                    aria-label="Tutup panel chat"
                    className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </header>
              )}

              {/* ============================================================ */}
              {/* BODY — STATE 1: WELCOME HOPY                                 */}
              {/* ============================================================ */}
              {drawerState === "welcome" ? (
                <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-5 py-6">
                  <img
                    src="/images/maskot.webp"
                    alt="Maskot Hopy HopeCare"
                    className="w-44 h-44 sm:w-48 sm:h-48 object-contain select-none pointer-events-none"
                  />
                  <p className="text-sm font-semibold text-[#0B57D0] dark:text-blue-400 mt-3">
                    Halo, aku Hopy
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-1 text-center leading-snug">
                    Ada keluhan atau obat yang dicari?
                  </h3>

                  {/* Grid 2x2 Kartu Aksi Cepat */}
                  <div className="grid grid-cols-2 gap-3 w-full mt-6">
                    <button
                      type="button"
                      onClick={() =>
                        handleSend(
                          "Saya butuh rekomendasi obat untuk demam, batuk, atau maag.",
                          "hopy_chat"
                        )
                      }
                      className="text-left rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-3.5 hover:border-[#0B57D0]/40 transition-colors"
                    >
                      <Thermometer
                        className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 mb-2"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        Cek Gejala &amp; Obat
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1 line-clamp-2">
                        Rekomendasi obat untuk demam, batuk, atau maag.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        closeChat();
                        openRxModal(null);
                      }}
                      className="text-left rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-3.5 hover:border-[#0B57D0]/40 transition-colors"
                    >
                      <ClipboardList
                        className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 mb-2"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        Tebus Resep
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1 line-clamp-2">
                        Unggah foto resep untuk verifikasi apoteker.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSend(
                          "Tolong bantu cek aturan pakai, dosis aman, dan interaksi obat.",
                          "hopy_chat"
                        )
                      }
                      className="text-left rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-3.5 hover:border-[#0B57D0]/40 transition-colors"
                    >
                      <Pill
                        className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 mb-2"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        Aturan Pakai
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1 line-clamp-2">
                        Cek dosis aman dan interaksi antar obat.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={handleEscalateToPharmacist}
                      className="text-left rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-3.5 hover:border-[#0B57D0]/40 transition-colors"
                    >
                      <Stethoscope
                        className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 mb-2"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        Apoteker SIPA
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1 line-clamp-2">
                        Konsultasi langsung dengan apoteker berlisensi.
                      </p>
                    </button>
                  </div>

                  {hasChatMessages && (
                    <button
                      type="button"
                      onClick={() => setDrawerState("hopy_chat")}
                      className="mt-5 text-xs font-medium text-[#0B57D0] dark:text-blue-400 hover:underline"
                    >
                      Lanjutkan percakapan sebelumnya
                    </button>
                  )}
                </div>
              ) : (
                /* ============================================================ */
                /* BODY — STATE 2 (HOPY CHAT) & STATE 3 (APOTEKER SIPA)        */
                /* ============================================================ */
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-white dark:bg-[#0A0F1C]">
                  {/* State 3 subtle connection indicator & context card */}
                  {drawerState === "pharmacist_live" && (
                    <div className="space-y-2.5 pb-1">
                      <p className="text-center text-xs text-slate-400 py-1">
                        Terhubung dengan {pharmacistName}
                      </p>

                      {latestContextProduct && (
                        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#11192B] px-3 py-2 flex items-center gap-2.5 text-xs">
                          <div className="w-9 h-9 rounded-lg bg-white dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            {latestContextProduct.imageUrl ? (
                              <img
                                src={latestContextProduct.imageUrl}
                                alt={latestContextProduct.name}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <Pill
                                className="w-4 h-4 text-[#0B57D0]"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[11px] text-slate-400 block">
                              Konsultasi Terkait
                            </span>
                            <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {latestContextProduct.name}{" "}
                              <span className="text-[#0B57D0] dark:text-blue-400 tabular-nums">
                                · {formatIDR(latestContextProduct.sellPrice)}
                              </span>
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {loading && !consultation ? (
                    <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2 text-xs">
                      <Loader2
                        className="w-5 h-5 animate-spin text-[#0B57D0]"
                        aria-hidden="true"
                      />
                      <span>Menyiapkan ruang konsultasi...</span>
                    </div>
                  ) : authRequired ? (
                    <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-[#11192B] text-center space-y-2.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Masuk Akun Diperlukan
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        Masuk terlebih dahulu agar riwayat konsultasi, resep
                        dokter, dan rekomendasi cabang {branchShortName}{" "}
                        tersimpan di akun Anda.
                      </p>
                      <Link
                        href={loginHref}
                        onClick={() => closeChat()}
                        className="inline-flex items-center justify-center px-5 py-2 rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white font-medium text-xs transition-colors"
                      >
                        Masuk / Daftar
                      </Link>
                    </div>
                  ) : fetchError && !consultation ? (
                    <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 text-center space-y-2.5">
                      <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        Gagal Memuat Konsultasi
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {fetchError}
                      </p>
                      <button
                        type="button"
                        onClick={() => fetchOrCreateConsultation()}
                        className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#0B57D0] text-white font-medium text-xs"
                      >
                        Coba Lagi
                      </button>
                    </div>
                  ) : (
                    <>
                      {consultation?.messages[0] && (
                        <p className="text-center text-[11px] text-slate-400 tabular-nums">
                          {formatFullDateTimeWIB(
                            consultation.messages[0].createdAt
                          )}
                        </p>
                      )}

                      {consultation?.messages.map((msg) => {
                        if (msg.sender === "system") {
                          return (
                            <p
                              key={msg.id}
                              className="text-center text-[11px] text-slate-400 px-4 py-1 leading-relaxed"
                            >
                              {msg.content}
                            </p>
                          );
                        }

                        const isUser = msg.sender === "user";
                        const prod = msg.recommendedProduct;

                        const recItems: ChatRecommendationItemDTO[] =
                          msg.recommendationItems &&
                          msg.recommendationItems.length > 0
                            ? msg.recommendationItems
                            : prod && !msg.isRxApproved
                            ? [
                                {
                                  id: `${msg.id}-${prod.productId}`,
                                  productId: prod.productId,
                                  sku: prod.sku,
                                  name: prod.name,
                                  brand: prod.brand,
                                  unit: prod.unit,
                                  category: prod.unit,
                                  drugClassification: prod.drugClassification,
                                  imageUrl:
                                    products.find(
                                      (p) => p.id === prod.productId
                                    )?.imageUrl ?? null,
                                  snapshotName: prod.name,
                                  snapshotPrice: prod.sellPrice,
                                  sellPrice: prod.sellPrice,
                                  stockQty: prod.stockQty,
                                  qty: 1,
                                  note: msg.signaNote ?? null,
                                },
                              ]
                            : [];

                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${
                              isUser ? "items-end" : "items-start"
                            }`}
                          >
                            <div
                              className={
                                isUser
                                  ? "bg-[#EFF6FF] dark:bg-blue-500/15 text-slate-900 dark:text-slate-100 rounded-2xl rounded-br-sm px-4 py-2.5 text-sm max-w-[82%] leading-relaxed"
                                  : "bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm max-w-[85%] leading-relaxed"
                              }
                            >
                              <p className="whitespace-pre-line">
                                {msg.content}
                              </p>

                              {msg.attachmentUrl && (
                                <a
                                  href={msg.attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0] dark:text-blue-400 underline"
                                >
                                  <FileText
                                    className="w-3.5 h-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>Lampiran Foto Resep</span>
                                </a>
                              )}

                              {/* Official Approved Rx Card (direct pharmacy queue) */}
                              {prod && msg.isRxApproved && (
                                <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-2">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1">
                                      <CheckCircle2
                                        className="w-3.5 h-3.5 text-emerald-600"
                                        aria-hidden="true"
                                      />
                                      Resep Disetujui Apoteker
                                    </span>
                                  </div>
                                  <div className="text-xs">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {prod.name}
                                    </p>
                                    {msg.signaNote && (
                                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                        Signa: {msg.signaNote}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                                    <span className="text-sm font-bold text-[#0B57D0] dark:text-blue-400 tabular-nums">
                                      {formatIDR(
                                        consultation?.transactions?.[0]
                                          ? consultation.transactions[0]
                                              .totalSales
                                          : prod.sellPrice
                                      )}
                                    </span>
                                    <Link
                                      href={
                                        consultation?.transactions?.[0]
                                          ?.invoiceNumber
                                          ? `/pesanan?invoice=${encodeURIComponent(
                                              consultation.transactions[0]
                                                .invoiceNumber
                                            )}`
                                          : "/profile?tab=transactions"
                                      }
                                      onClick={() => closeChat()}
                                      className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1"
                                    >
                                      <span>Dalam Antrean Obat</span>
                                    </Link>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Clean Minimalist Product Recommendation Card */}
                            {recItems.length > 0 && (
                              <div className="w-full max-w-[92%]">
                                <ChatProductRecommendationCards
                                  branchId={
                                    consultation?.branchId ||
                                    activeBranch?.id ||
                                    ""
                                  }
                                  consultationId={consultation?.id ?? null}
                                  items={recItems}
                                  isRxApproved={msg.isRxApproved}
                                  variant="hopy"
                                  onBeforeNavigate={closeChat}
                                />
                              </div>
                            )}

                            <span className="mt-1 px-1 text-[10px] text-slate-400 tabular-nums">
                              {formatFullDateTimeWIB(msg.createdAt)}
                            </span>
                          </div>
                        );
                      })}
                    </>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}

              {/* ============================================================ */}
              {/* QUICK CHIPS ABOVE COMPOSER (STATE 2 & STATE 3)               */}
              {/* ============================================================ */}
              {drawerState === "hopy_chat" && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 pt-2 pb-2.5 bg-white dark:bg-[#0A0F1C] shrink-0">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleEscalateToPharmacist}
                    className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Stethoscope
                      className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Hubungkan ke Apoteker SIPA</span>
                  </button>

                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      handleSend("Bagaimana aturan pakai dan dosis amannya?")
                    }
                    className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
                  >
                    Aturan Pakai
                  </button>
                </div>
              )}

              {drawerState === "pharmacist_live" && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 pt-2 pb-2.5 bg-white dark:bg-[#0A0F1C] shrink-0">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      handleSend(
                        "Halo apt., saya ingin konfirmasi ketersediaan dan pesanan saya."
                      )
                    }
                    className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
                  >
                    Konfirmasi Pesanan
                  </button>

                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      handleSend(
                        "Bagaimana cara pembayaran dan opsi pengiriman dari cabang ini?"
                      )
                    }
                    className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
                  >
                    Cara Pembayaran
                  </button>
                </div>
              )}

              {/* ============================================================ */}
              {/* CONSISTENT COMPOSER BAR (ALL 3 STATES)                       */}
              {/* ============================================================ */}
              <footer className="px-4 pt-2 pb-[calc(0.875rem+env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-white/5 bg-white dark:bg-[#0A0F1C] shrink-0">
                {pendingFile && (
                  <div className="mb-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Paperclip
                        className="w-3.5 h-3.5 text-[#0B57D0] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{pendingFile.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingFile(null)}
                      aria-label="Hapus lampiran"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="relative" ref={attachMenuRef}>
                  {attachMenuOpen && (
                    <div className="absolute left-0 bottom-12 w-52 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-lg py-1.5 z-20">
                      <button
                        type="button"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
                      >
                        <FileText
                          className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>Foto Resep Dokter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          handleSend(
                            "Saya ingin menanyakan status pesanan terakhir saya."
                          );
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
                      >
                        <Receipt
                          className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>Pesanan Terakhir</span>
                      </button>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setPendingFile(f);
                      e.target.value = "";
                    }}
                  />

                  <div className="flex items-center gap-2 rounded-full border border-slate-200/90 dark:border-white/15 bg-white dark:bg-[#11192B] pl-2.5 pr-1.5 py-1.5 focus-within:border-[#0B57D0] transition-colors">
                    <button
                      type="button"
                      onClick={() => setAttachMenuOpen((prev) => !prev)}
                      aria-label="Lampirkan foto resep atau pesanan"
                      className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0 transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <input
                      type="text"
                      aria-label="Ketik pesan"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSend();
                      }}
                      placeholder={
                        drawerState === "pharmacist_live"
                          ? "Ketik pesan ke apoteker..."
                          : "Tanya Hopy tentang obat..."
                      }
                      className="flex-1 min-w-0 bg-transparent border-0 text-base sm:text-sm text-slate-900 dark:text-slate-100 !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 focus-visible:ring-0 placeholder:text-slate-400"
                    />

                    <button
                      type="button"
                      onClick={handleToggleVoice}
                      aria-label={
                        isListening ? "Hentikan input suara" : "Input suara"
                      }
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isListening
                          ? "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
                          : "hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={sending || (!inputText.trim() && !pendingFile)}
                      aria-busy={sending}
                      onClick={() => handleSend()}
                      aria-label="Kirim pesan"
                      className="w-8 h-8 rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                    >
                      {sending ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Micro-Footer */}
                <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Terenkripsi · Standar CDOB</span>
                </div>
              </footer>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
