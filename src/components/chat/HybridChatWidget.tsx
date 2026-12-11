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
  const [inputText, setInputText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  const fetchOrCreateConsultation = useCallback(async () => {
    if (!activeBranch) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        setConsultation(null);
        showToast(
          "Silakan masuk akun pasien terlebih dahulu untuk menggunakan konsultasi.",
          "info"
        );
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
        body: JSON.stringify({
          branchId: activeBranch.id,
          customerName: "Bpk. Hendra Darmadi",
          customerPhone: "0812-3456-7890",
          mode: chatInitialMode,
        }),
      });
      if (createRes.ok) {
        const created = await createRes.json();
        setConsultation(created.consultation);
        setActiveConsultationId(created.consultation.id);
      }
    } catch (err) {
      console.error("Error loading consultation", err);
    } finally {
      setLoading(false);
    }
  }, [activeBranch, activeConsultationId, chatInitialMode, setActiveConsultationId, showToast]);

  useEffect(() => {
    if (isChatOpen && activeBranch) {
      fetchOrCreateConsultation();
    }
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

  const reloadCurrent = async () => {
    if (!activeBranch || !consultation) return;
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
      {/* FLOATING LAUNCHER BUTTON */}
      {!isChatOpen && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => openChat("chatbot")}
          className="fixed right-5 bottom-5 z-50 px-5 py-3.5 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-bold shadow-[0_14px_30px_-6px_rgba(11,59,96,0.45)] flex items-center gap-3 transition border border-white/20"
        >
          <div className="relative w-8 h-8 rounded-full bg-[#00A8C6]/20 border border-[#00A8C6]/40 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-[#38BDF8]" />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0B3B60] ${
                isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
          </div>
          <div className="text-left">
            <div className="text-xs font-bold leading-tight">
              Tanya Apoteker &amp; AI
            </div>
            <div className="text-[10px] text-sky-200 font-medium leading-tight">
              {isOpen ? "Online • Respons < 3 Menit" : "Chatbot AI 24 Jam Aktif"}
            </div>
          </div>
        </motion.button>
      )}

      {/* SLIDE-OVER CHAT DRAWER (FROM RIGHT) */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            {/* Light Backdrop Blur */}
            <motion.div
              key="chat-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closeChat}
              className="fixed inset-0 z-[54] bg-[#0B3B60]/35 backdrop-blur-sm"
            />

            {/* Slide-Over Panel */}
            <motion.aside
              key="chat-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="fixed right-0 top-0 bottom-0 z-[55] w-full sm:w-[450px] bg-white shadow-2xl border-l border-slate-200/80 flex flex-col overflow-hidden"
            >
              {/* 1. HEADER DUAL-MODE */}
              <header className="bg-gradient-to-br from-[#082F4E] via-[#0B3B60] to-[#0A4D7C] p-4 sm:p-5 text-white shadow-sm select-none shrink-0">
                <div className="flex items-center justify-between mb-3.5">
                  <div className="inline-flex p-1 bg-white/10 rounded-full backdrop-blur-sm border border-white/15">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("chatbot")}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition ${
                        currentMode === "chatbot"
                          ? "bg-white text-[#0B3B60] shadow-sm"
                          : "text-white/85 hover:text-white"
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>Asisten AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("pharmacist_live")}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition ${
                        currentMode === "pharmacist_live"
                          ? "bg-white text-[#0B3B60] shadow-sm"
                          : "text-white/85 hover:text-white"
                      }`}
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>Apoteker SIPA</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={closeChat}
                    aria-label="Tutup Panel Chat"
                    className="p-1.5 rounded-full hover:bg-white/15 text-white transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Identity Strip */}
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-2xl bg-white text-[#0B3B60] flex items-center justify-center font-extrabold text-xs shadow">
                      {currentMode === "chatbot" ? (
                        <Bot className="w-6 h-6 text-[#0A4D7C]" />
                      ) : (
                        <span>APT</span>
                      )}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0B3B60] ${
                        currentMode === "chatbot" || isOpen
                          ? "bg-emerald-400"
                          : "bg-amber-400"
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-sm text-white truncate">
                        {currentMode === "chatbot"
                          ? "Asisten Kesehatan HopeCare AI"
                          : activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
                      </h4>
                      <ShieldCheck className="w-4 h-4 text-[#00A8C6] shrink-0" />
                    </div>
                    <p className="text-[11px] text-sky-100/90 truncate">
                      {currentMode === "chatbot"
                        ? `Rekomendasi Obat Bebas Real-Time • ${activeBranch?.shortName ?? ""}`
                        : `Apoteker PJ • ${activeBranch?.shortName ?? ""} • SIPA Aktif`}
                    </p>
                  </div>
                </div>

                {/* Operational Status & Handover Trigger */}
                <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] text-sky-100">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                      }`}
                    />
                    {isOpen
                      ? `Apoteker Aktif (${activeBranch?.openTime}-${activeBranch?.closeTime} WIB)`
                      : "Cabang Tutup • AI Siaga 24 Jam"}
                  </span>
                  <span className="bg-white/15 text-white px-2.5 py-0.5 rounded-full font-semibold text-[10px]">
                    {isOpen ? "Respons < 3 Mnt" : "Scheduled"}
                  </span>
                </div>

                {currentMode === "chatbot" && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleSwitchMode("pharmacist_live")}
                    className="w-full mt-3 py-2 px-3 rounded-full bg-[#38BDF8] hover:bg-sky-300 text-[#082F4E] font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Tanya Apoteker Sekarang (Teruskan Riwayat)</span>
                  </button>
                )}
              </header>

              {/* 2. CHAT BODY */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F8FAFC] text-xs">
                <div className="text-center">
                  <span className="px-3 py-1 rounded-full bg-white text-[10px] font-semibold text-slate-500 border border-slate-200/80 shadow-sm">
                    Enkripsi Farmasi End-to-End &bull; {activeBranch?.shortName}
                  </span>
                </div>

                {loading && !consultation ? (
                  <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0A4D7C]" />
                    <span>Menghubungkan layanan farmasi...</span>
                  </div>
                ) : (
                  consultation?.messages.map((msg) => {
                    if (msg.sender === "system") {
                      return (
                        <div
                          key={msg.id}
                          className="p-3 rounded-2xl bg-white border border-sky-200/80 shadow-sm flex items-start gap-2.5"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#0A4D7C] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <div className="font-bold text-[#0B3B60] text-[11px] flex items-center gap-1.5">
                              <span>Info Sistem Tele-Farmasi</span>
                              <span className="w-1.5 h-1.5 rounded-full bg-[#00A8C6] animate-pulse" />
                            </div>
                            <p className="text-slate-600 text-[11px] leading-relaxed mt-0.5">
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
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-[11px] ${
                              isPharmacist
                                ? "bg-[#0B3B60] text-white"
                                : "bg-sky-100 text-[#0A4D7C] border border-sky-200"
                            }`}
                          >
                            {isPharmacist ? "Apt" : <Bot className="w-4 h-4" />}
                          </div>
                        )}

                        <div className="max-w-[85%] space-y-1.5">
                          {isPharmacist && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-[#0B3B60]">
                                {activeBranch?.pharmacistName ?? "Apoteker PJ"}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-full bg-sky-100 text-[#0A4D7C] text-[9px] font-bold">
                                Apoteker SIPA
                              </span>
                            </div>
                          )}

                          <div
                            className={`p-3 rounded-2xl shadow-sm ${
                              isUser
                                ? "rounded-tr-sm bg-[#0B3B60] text-white"
                                : "rounded-tl-sm bg-white text-slate-800 border border-slate-200/80"
                            }`}
                          >
                            <p className="leading-relaxed whitespace-pre-line">
                              {msg.content}
                            </p>

                            {msg.attachmentUrl && (
                              <div className="mt-2 p-2 rounded-xl bg-white/10 border border-white/20 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#38BDF8] shrink-0" />
                                <a
                                  href={msg.attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline text-[11px] truncate"
                                >
                                  Lampiran Foto Resep Dokter
                                </a>
                              </div>
                            )}

                            {/* OFFICIAL APPROVED RX CARD FROM PHARMACIST */}
                            {prod && msg.isRxApproved && (
                              <div className="mt-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-sky-200 shadow-sm space-y-2.5">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                                  <span className="text-[11px] font-bold text-[#0B3B60] flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    Verifikasi Resep Apoteker
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                    Validasi SIPA
                                  </span>
                                </div>
                                <div>
                                  <h5 className="font-bold text-[#0B3B60] text-xs">
                                    {prod.name}
                                  </h5>
                                  <p className="text-[11px] text-slate-500">
                                    {prod.brand} &bull; {prod.unit}
                                  </p>
                                  {msg.signaNote && (
                                    <p className="mt-1.5 text-[11px] text-[#0A4D7C] font-semibold bg-white px-2.5 py-1 rounded-xl border border-slate-200/70">
                                      Signa: {msg.signaNote}
                                    </p>
                                  )}
                                </div>
                                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">
                                      Harga &amp; Stok ({prod.stockQty}):
                                    </span>
                                    <span className="font-bold text-[#0B3B60] text-sm tabular-nums">
                                      {formatIDR(prod.sellPrice)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleAddRecommendedToCart(prod, true)}
                                    className="px-3.5 py-2 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-semibold text-[11px] flex items-center gap-1.5 shadow-sm transition"
                                  >
                                    <ShoppingCart className="w-3.5 h-3.5 text-[#00A8C6]" />
                                    <span>Tebus</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* MINI OTC RECOMMENDATION CARD FROM CHATBOT AI */}
                            {prod && !msg.isRxApproved && (
                              <div className="mt-2.5 p-2.5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-[#0A4D7C] flex items-center justify-center shrink-0">
                                    <Pill className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <h5 className="font-bold text-[#0B3B60] text-[11px] truncate">
                                      {prod.name}
                                    </h5>
                                    <div className="text-[10px] text-slate-500 truncate">
                                      {prod.brand} &bull; {prod.unit}
                                    </div>
                                    <div className="text-[11px] font-bold text-[#0A4D7C] tabular-nums">
                                      {formatIDR(prod.sellPrice)}{" "}
                                      <span className="font-medium text-emerald-700 text-[10px]">
                                        | Stok: {prod.stockQty}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddRecommendedToCart(prod, false)}
                                  className="px-3 py-1.5 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-semibold text-[11px] shrink-0 flex items-center gap-1 shadow-sm transition"
                                >
                                  <ShoppingCart className="w-3 h-3 text-[#00A8C6]" />
                                  <span>+ Keranjang</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div
                            className={`text-[10px] text-slate-400 ${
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
              <div className="px-4 py-2.5 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
                {QUICK_REPLIES.map((qr) => {
                  const Icon = qr.icon;
                  return (
                    <button
                      key={qr.label}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend(qr.text)}
                      className="px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 text-[#0B3B60] font-semibold text-[11px] border border-slate-200/80 hover:border-[#00A8C6]/50 shrink-0 inline-flex items-center gap-1.5 transition"
                    >
                      <Icon className="w-3 h-3 text-[#0A4D7C]" />
                      <span>{qr.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 3. INPUT AREA + UPLOAD FOTO RESEP */}
              <footer className="p-3.5 bg-white border-t border-slate-200/80 shrink-0 space-y-2">
                {pendingFile && (
                  <div className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between text-[11px]">
                    <span className="text-[#0B3B60] font-semibold truncate inline-flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#00A8C6] shrink-0" />
                      <span className="truncate">
                        {pendingFile.name} ({(pendingFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingFile(null)}
                      aria-label="Hapus lampiran"
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label
                    title="Unggah Foto Resep Dokter"
                    className="p-2.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 text-[#0A4D7C] border border-slate-200/80 cursor-pointer transition shrink-0"
                  >
                    <Camera className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  <input
                    type="text"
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
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-[#F8FAFC] focus:bg-white text-[#0B3B60] placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#00A8C6]/30 border border-slate-200/90 focus:border-[#00A8C6]"
                  />

                  <button
                    type="button"
                    disabled={sending || (!inputText.trim() && !pendingFile)}
                    onClick={() => handleSend()}
                    aria-label="Kirim Pesan"
                    className="w-10 h-10 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white flex items-center justify-center shrink-0 shadow-sm transition disabled:opacity-45"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 text-[#38BDF8]" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#0A4D7C]" />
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
