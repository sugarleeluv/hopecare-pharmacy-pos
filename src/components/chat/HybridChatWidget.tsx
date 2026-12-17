"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Stethoscope,
  X,
  Send,
  Camera,
  ShoppingCart,
  ShieldCheck,
  CheckCircle2,
  ArrowRightLeft,
  MessageCircle,
  Loader2,
  Lock,
  Pill,
  FileText,
  Paperclip,
  Thermometer,
  Wind,
  Droplets,
  Zap,
  Clock,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatTimeWIB } from "@/lib/format";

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
  content: string;
  recommendedProductId?: string | null;
  recommendedProduct?: RecommendedProductSnap | null;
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
  messages: ChatMessageDTO[];
}

const QUICK_REPLIES = [
  { label: "Demam & Pusing", text: "Demam dan sakit kepala sejak semalam", icon: Thermometer },
  { label: "Batuk & Flu", text: "Batuk dan flu pilek", icon: Wind },
  { label: "Maag / Lambung", text: "Nyeri lambung dan maag perih", icon: Droplets },
  { label: "Vitamin", text: "Rekomendasi vitamin daya tahan tubuh", icon: Zap },
  { label: "Jam Buka", text: "Cek jam buka cabang apotek", icon: Clock },
];

export function HybridChatWidget() {
  const {
    activeBranch,
    products,
    isChatOpen,
    chatInitialMode,
    openChat,
    closeChat,
    activeConsultationId,
    setActiveConsultationId,
    addToCart,
    showToast,
  } = useHopeCare();

  const [consultation, setConsultation] = useState<ConsultationDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [inputText, setInputText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const consultationRef = useRef<ConsultationDTO | null>(null);
  consultationRef.current = consultation;

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  const fetchOrCreateConsultation = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeBranch) return;
      if (
        consultationRef.current &&
        consultationRef.current.id === activeConsultationId &&
        consultationRef.current.branchId === activeBranch.id
      ) {
        return;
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
          return;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setFetchError(errData.error || "Layanan konsultasi sedang tidak tersedia.");
          return;
        }

        const data = await res.json();
        const list: ConsultationDTO[] = data.consultations || [];

        if (activeConsultationId) {
          const found = list.find((c) => c.id === activeConsultationId);
          if (found) {
            setConsultation(found);
            return;
          }
        }

        if (list.length > 0 && chatInitialMode === "pharmacist_live") {
          setConsultation(list[0]);
          setActiveConsultationId(list[0].id);
          return;
        }

        const createRes = await fetch("/api/consultations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({
            branchId: activeBranch.id,
            customerName: "Bpk. Hendra Darmadi",
            customerPhone: "0812-3456-7890",
            mode: chatInitialMode,
          }),
        });
        if (createRes.status === 401) {
          setConsultation(null);
          setAuthRequired(true);
          return;
        }
        if (!createRes.ok) {
          const errData = await createRes.json().catch(() => ({}));
          setFetchError(errData.error || "Gagal memulai sesi konsultasi baru.");
          return;
        }
        const created = await createRes.json();
        setConsultation(created.consultation);
        setActiveConsultationId(created.consultation.id);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setFetchError(
          "Koneksi ke server konsultasi terputus. Pastikan server berjalan lalu coba lagi."
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [activeBranch, activeConsultationId, chatInitialMode, setActiveConsultationId]
  );

  useEffect(() => {
    if (!isChatOpen || !activeBranch) return;
    const controller = new AbortController();
    fetchOrCreateConsultation(controller.signal);
    return () => controller.abort();
  }, [isChatOpen, activeBranch, fetchOrCreateConsultation]);

  useEffect(() => {
    if (!isChatOpen || !activeBranch || !activeConsultationId) return;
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
  }, [isChatOpen, activeBranch, activeConsultationId]);

  useEffect(() => {
    if (isChatOpen) scrollToBottom();
  }, [consultation?.messages.length, isChatOpen, scrollToBottom]);

  useEffect(() => {
    if (!isChatOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isChatOpen, closeChat]);

  const reloadCurrent = async () => {
    if (!activeBranch || !consultation) return;
    try {
      const res = await fetch(
        `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const found = (data.consultations || []).find(
          (c: ConsultationDTO) => c.id === consultation.id
        );
        if (found) setConsultation(found);
      }
    } catch {
      // ignore transient reload failure
    }
  };

  const handleSwitchMode = async (targetMode: "chatbot" | "pharmacist_live") => {
    if (!consultation || consultation.mode === targetMode) return;
    setSending(true);
    try {
      const action = targetMode === "pharmacist_live" ? "escalate" : "switch_ai";
      const res = await fetch(`/api/consultations/${consultation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await reloadCurrent();
        if (targetMode === "pharmacist_live") {
          showToast(
            activeBranch?.isCurrentlyOpen
              ? `Terhubung dengan ${activeBranch.pharmacistName} — riwayat chat diteruskan!`
              : "Riwayat chat diteruskan ke antrean Apoteker cabang (buka besok 08:00 WIB)",
            "info"
          );
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (presetText?: string) => {
    if (!consultation || sending) return;
    const text = (presetText ?? inputText).trim();
    if (!text && !pendingFile) return;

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

        await fetch(`/api/consultations/${consultation.id}`, {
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
        await reloadCurrent();
        showToast("Foto resep berhasil dikirim ke Apoteker cabang", "success");
        return;
      }

      if (!presetText) setInputText("");
      const res = await fetch(`/api/consultations/${consultation.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: "user",
          content: text,
        }),
      });
      if (res.ok) {
        await reloadCurrent();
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

  const handleAddRecommendedToCart = (
    prod: RecommendedProductSnap,
    isRxApproved = false
  ) => {
    const matchedImage =
      products.find((p) => p.id === prod.productId)?.imageUrl ?? null;

    addToCart(
      {
        productId: prod.productId,
        sku: prod.sku,
        name: prod.name,
        brand: prod.brand,
        unit: prod.unit,
        drugClassification: prod.drugClassification,
        imageUrl: matchedImage,
        sellPrice: prod.sellPrice,
        stockQty: prod.stockQty,
        isRxApproved,
        consultationId: isRxApproved ? consultation?.id : undefined,
      },
      1,
      { openDrawer: false }
    );
  };

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const currentMode = consultation?.mode ?? chatInitialMode;

  return (
    <>
      {/* FLOATING LAUNCHER BUTTON (Primary Cyan #00B4D8 + Deep Navy #0B2545 Ink — 6.24:1) */}
      {!isChatOpen && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => openChat("chatbot")}
          aria-label="Buka Tanya Apoteker dan Asisten AI"
          className="fixed right-5 bottom-5 z-50 print-hidden min-h-[52px] px-5 py-3 rounded-full bg-[#00B4D8] hover:bg-[#22C6E5] text-[#0B2545] font-bold shadow-[0_14px_30px_-6px_rgba(11,37,69,0.35)] flex items-center gap-3 transition-colors duration-150 border border-[#0B2545]/15"
        >
          <div className="relative w-8 h-8 rounded-full bg-[#0B2545] text-[#FFFFFF] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
            <span
              aria-hidden="true"
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0B2545] ${
                isOpen ? "bg-[#06D6A0] animate-pulse" : "bg-[#FFB703]"
              }`}
            />
          </div>
          <div className="text-left">
            <div className="text-xs font-extrabold leading-tight text-[#0B2545]">
              Tanya Apoteker &amp; AI
            </div>
            <div className="text-[11px] text-[#0B2545]/85 font-semibold leading-tight">
              {isOpen ? "Online • Apoteker On-Duty" : "Chatbot AI 24 Jam Aktif"}
            </div>
          </div>
        </motion.button>
      )}

      {/* SLIDE-OVER CHAT DRAWER (FROM RIGHT, z-60) */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            {/* Light Backdrop Blur */}
            <motion.div
              key="chat-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={closeChat}
              className="fixed inset-0 z-[60] bg-[#0B2545]/45 backdrop-blur-sm print-hidden"
            />

            {/* Slide-Over Panel */}
            <motion.aside
              key="chat-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Konsultasi Asisten AI dan Apoteker SIPA"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="fixed right-0 top-0 bottom-0 z-[60] w-full sm:w-[450px] bg-[#FFFFFF] shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden print-hidden"
            >
              {/* 1. HEADER DUAL-MODE */}
              <header className="bg-[#0B2545] p-4 sm:p-5 text-white border-b border-white/10 select-none shrink-0">
                <div className="flex items-center justify-between mb-3.5">
                  <div className="inline-flex p-1 bg-white/10 rounded-full border border-white/15">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("chatbot")}
                      aria-pressed={currentMode === "chatbot"}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 ${
                        currentMode === "chatbot"
                          ? "bg-[#FFFFFF] text-[#0B2545] shadow-sm"
                          : "text-slate-100 hover:text-white"
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Asisten AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("pharmacist_live")}
                      aria-pressed={currentMode === "pharmacist_live"}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 ${
                        currentMode === "pharmacist_live"
                          ? "bg-[#FFFFFF] text-[#0B2545] shadow-sm"
                          : "text-slate-100 hover:text-white"
                      }`}
                    >
                      <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Apoteker SIPA</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={closeChat}
                    aria-label="Tutup Panel Chat"
                    className="w-11 h-11 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-colors duration-150"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Identity Strip */}
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-xl bg-[#FFFFFF] text-[#0B2545] flex items-center justify-center font-extrabold text-xs shadow">
                      {currentMode === "chatbot" ? (
                        <Bot className="w-6 h-6 text-[#0077B6]" aria-hidden="true" />
                      ) : (
                        <span>APT</span>
                      )}
                    </div>
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0B2545] ${
                        currentMode === "chatbot" || isOpen
                          ? "bg-[#06D6A0]"
                          : "bg-[#FFB703]"
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-sm text-white">
                        {currentMode === "chatbot"
                          ? "Asisten Kesehatan HopeCare AI"
                          : activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
                      </h4>
                      <ShieldCheck className="w-4 h-4 text-[#00B4D8] shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-[11px] text-[#E0F2FE]">
                      {currentMode === "chatbot"
                        ? `Rekomendasi Obat Bebas Real-Time • ${activeBranch?.shortName ?? ""}`
                        : `Apoteker PJ • ${activeBranch?.shortName ?? ""} • SIPA Aktif`}
                    </p>
                  </div>
                </div>

                {/* Operational Status & Handover Trigger */}
                <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] text-[#E0F2FE]">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full ${
                        isOpen ? "bg-[#06D6A0] animate-pulse" : "bg-[#FFB703]"
                      }`}
                    />
                    {isOpen
                      ? `Apoteker Aktif (${activeBranch?.openTime}-${activeBranch?.closeTime} WIB)`
                      : "Cabang Tutup • AI Siaga 24 Jam"}
                  </span>
                  <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full font-semibold text-[11px]">
                    {isOpen ? "Aktif" : "Scheduled"}
                  </span>
                </div>

                {currentMode === "chatbot" && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleSwitchMode("pharmacist_live")}
                    className="w-full mt-3 min-h-[44px] py-2 px-3 rounded-full bg-[#00B4D8] hover:bg-[#22C6E5] text-[#0B2545] font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors duration-150 disabled:opacity-50"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tanya Apoteker Sekarang (Teruskan Riwayat)</span>
                  </button>
                )}
              </header>

              {/* 2. CHAT BODY */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F4F9FC] text-xs">
                <div className="text-center">
                  <span className="px-3 py-1 rounded-full bg-[#FFFFFF] text-[11px] font-semibold text-[#475569] border border-[#E2E8F0]">
                    Enkripsi Farmasi End-to-End &bull; {activeBranch?.shortName}
                  </span>
                </div>

                {loading && !consultation ? (
                  <div className="py-12 flex flex-col items-center justify-center text-[#475569] gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0077B6]" aria-hidden="true" />
                    <span>Menghubungkan layanan farmasi...</span>
                  </div>
                ) : authRequired ? (
                  <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] text-center space-y-2.5">
                    <p className="font-bold text-[#0B2545]">
                      Masuk Akun Pasien Diperlukan
                    </p>
                    <p className="text-[11px] text-[#475569] leading-relaxed">
                      Silakan masuk terlebih dahulu agar riwayat chat AI, resep dokter,
                      dan verifikasi Apoteker tersimpan aman pada akun Anda.
                    </p>
                    <a
                      href="/login"
                      className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#00B4D8] hover:bg-[#22C6E5] text-[#0B2545] font-bold text-xs transition"
                    >
                      Masuk / Daftar Pasien
                    </a>
                  </div>
                ) : fetchError && !consultation ? (
                  <div className="p-4 rounded-2xl bg-[#FEE2E2]/60 border border-[#FECACA] text-center space-y-2.5">
                    <p className="font-bold text-[#B91C1C]">Gagal Memuat Konsultasi</p>
                    <p className="text-[11px] text-[#475569]">{fetchError}</p>
                    <button
                      type="button"
                      onClick={() => fetchOrCreateConsultation()}
                      className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-white font-semibold text-xs transition"
                    >
                      Coba Lagi
                    </button>
                  </div>
                ) : (
                  consultation?.messages.map((msg) => {
                    if (msg.sender === "system") {
                      return (
                        <div
                          key={msg.id}
                          className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#CBD5E1] flex items-start gap-2.5"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#0A4D7C] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </div>
                          <div>
                            <div className="font-bold text-[#0B2545] text-[11px] flex items-center gap-1.5">
                              <span>Info Sistem Tele-Farmasi</span>
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full bg-[#0077B6] animate-pulse"
                              />
                            </div>
                            <p className="text-[#475569] text-[11px] leading-relaxed mt-0.5">
                              {msg.content}
                            </p>
                          </div>
                        </div>
                      );
                    }

                    const isUser = msg.sender === "user";
                    const isPharmacist = msg.sender === "pharmacist";
                    const prod = msg.recommendedProduct;

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-2 ${
                          isUser ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isUser && (
                          <div
                            aria-hidden="true"
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-[11px] ${
                              isPharmacist
                                ? "bg-[#0B2545] text-white"
                                : "bg-[#E0F2FE] text-[#005F94] border border-[#BAE6FD]"
                            }`}
                          >
                            {isPharmacist ? "Apt" : <Bot className="w-4 h-4" />}
                          </div>
                        )}

                        <div className="max-w-[85%] space-y-1.5">
                          {isPharmacist && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-[#0B2545]">
                                {activeBranch?.pharmacistName ?? "Apoteker PJ"}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#005F94] text-[10px] font-bold">
                                Apoteker SIPA
                              </span>
                            </div>
                          )}

                          <div
                            className={`p-3 rounded-2xl ${
                              isUser
                                ? "rounded-tr-sm bg-[#0B2545] text-white"
                                : "rounded-tl-sm bg-[#FFFFFF] text-[#1E293B] border border-[#E2E8F0]"
                            }`}
                          >
                            <p className="leading-relaxed whitespace-pre-line">
                              {msg.content}
                            </p>

                            {msg.attachmentUrl && (
                              <div className="mt-2 p-2 rounded-xl bg-white/10 border border-white/20 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#22C6E5] shrink-0" aria-hidden="true" />
                                <a
                                  href={msg.attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline text-[11px]"
                                >
                                  Lampiran Foto Resep Dokter
                                </a>
                              </div>
                            )}

                            {/* OFFICIAL APPROVED RX CARD FROM PHARMACIST */}
                            {prod && msg.isRxApproved && (
                              <div className="mt-3 p-3.5 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] space-y-2.5">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                                  <span className="text-[11px] font-bold text-[#0B2545] flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                                    Verifikasi Resep Apoteker
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] text-[11px] font-semibold">
                                    Validasi SIPA
                                  </span>
                                </div>
                                <div>
                                  <h5 className="font-bold text-[#0B2545] text-xs leading-snug">
                                    {prod.name}
                                  </h5>
                                  <p className="text-[11px] text-[#475569]">
                                    {prod.brand} &bull; {prod.unit}
                                  </p>
                                  {msg.signaNote && (
                                    <p className="mt-1.5 text-[11px] text-[#005F94] font-semibold bg-[#FFFFFF] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
                                      Signa: {msg.signaNote}
                                    </p>
                                  )}
                                </div>
                                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                                  <div>
                                    <span className="text-[11px] text-[#475569] block tabular-nums">
                                      Harga &amp; Stok ({prod.stockQty}):
                                    </span>
                                    <span className="font-bold text-[#0B2545] text-sm tabular-nums">
                                      {formatIDR(prod.sellPrice)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleAddRecommendedToCart(prod, true)}
                                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#00B4D8] hover:bg-[#22C6E5] text-[#0B2545] font-bold text-xs flex items-center gap-1.5 transition-colors duration-150"
                                  >
                                    <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Tebus</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* MINI OTC RECOMMENDATION CARD FROM CHATBOT AI */}
                            {prod && !msg.isRxApproved && (
                              <div className="mt-2.5 p-3 rounded-xl bg-[#F4F9FC] border border-[#E2E8F0] flex items-start justify-between gap-2.5">
                                <div className="flex items-start gap-2 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-[#0077B6] flex items-center justify-center shrink-0 mt-0.5">
                                    <Pill className="w-4 h-4" aria-hidden="true" />
                                  </div>
                                  <div className="min-w-0">
                                    <h5 className="font-bold text-[#0B2545] text-xs leading-snug">
                                      {prod.name}
                                    </h5>
                                    <div className="text-[11px] text-[#475569]">
                                      {prod.brand} &bull; {prod.unit}
                                    </div>
                                    <div className="text-xs font-bold text-[#0B2545] tabular-nums mt-0.5">
                                      {formatIDR(prod.sellPrice)}{" "}
                                      <span className="font-semibold text-[#047857] text-[11px]">
                                        | Stok: {prod.stockQty}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddRecommendedToCart(prod, false)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-[#FFFFFF] font-semibold text-[11px] shrink-0 flex items-center gap-1 transition-colors duration-150"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
                                  <span>+ Keranjang</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div
                            className={`text-[11px] text-[#64748B] tabular-nums ${
                              isUser ? "text-right" : "text-left"
                            }`}
                          >
                            {formatTimeWIB(msg.createdAt)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* QUICK REPLY CHIPS */}
              <div className="px-4 py-2.5 bg-[#FFFFFF] border-t border-[#E2E8F0] flex items-center gap-1.5 overflow-x-auto shrink-0">
                {QUICK_REPLIES.map((qr) => {
                  const Icon = qr.icon;
                  return (
                    <button
                      key={qr.label}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend(qr.text)}
                      className="min-h-[38px] px-3 py-1.5 rounded-full bg-[#F4F9FC] hover:bg-[#E8F2F8] text-[#0B2545] font-semibold text-[11px] border border-[#CBD5E1] hover:border-[#0077B6] shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#0077B6]" aria-hidden="true" />
                      <span>{qr.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 3. INPUT AREA + UPLOAD FOTO RESEP */}
              <footer className="p-3.5 bg-[#FFFFFF] border-t border-[#E2E8F0] shrink-0 space-y-2">
                {pendingFile && (
                  <div className="px-3 py-2 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-between text-xs">
                    <span className="text-[#0B2545] font-semibold inline-flex items-center gap-1.5 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[#005F94] shrink-0" aria-hidden="true" />
                      <span className="break-all tabular-nums">
                        {pendingFile.name} ({(pendingFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingFile(null)}
                      aria-label="Hapus lampiran resep"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#475569] hover:text-[#B91C1C] shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label
                    title="Unggah Foto Resep Dokter"
                    aria-label="Unggah Foto Resep Dokter"
                    className="w-11 h-11 rounded-full bg-[#F4F9FC] hover:bg-[#E8F2F8] text-[#0077B6] border border-[#CBD5E1] flex items-center justify-center cursor-pointer transition-colors duration-150 shrink-0 focus-within:ring-2 focus-within:ring-[#0077B6]"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="sr-only"
                      onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  <input
                    type="text"
                    aria-label="Pesan konsultasi farmasi"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSend();
                    }}
                    placeholder={
                      currentMode === "chatbot"
                        ? "Ketik keluhan gejala atau nama obat..."
                        : `Ketik konsultasi ke ${activeBranch?.pharmacistName ?? "Apoteker"}...`
                    }
                    className="flex-1 min-w-0 min-h-[44px] px-4 py-2.5 rounded-full bg-[#F4F9FC] focus:bg-[#FFFFFF] text-[#0B2545] placeholder:text-[#64748B] text-xs border border-[#CBD5E1] focus:border-[#0077B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                  />

                  <button
                    type="button"
                    disabled={sending || (!inputText.trim() && !pendingFile)}
                    aria-busy={sending}
                    onClick={() => handleSend()}
                    aria-label="Kirim Pesan"
                    className="w-11 h-11 rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-white flex items-center justify-center shrink-0 transition-colors duration-150 disabled:opacity-45"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#64748B] px-1">
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#0077B6]" aria-hidden="true" />
                    Konsultasi terenkripsi &amp; diawasi Kemenkes RI
                  </span>
                  <span>Standar CDOB</span>
                </div>
              </footer>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
