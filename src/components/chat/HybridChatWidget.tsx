"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Bot,
  Stethoscope,
  X,
  Minus,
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
  buyPriceHpp: number;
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
  { label: "🤒 Demam & Pusing", text: "Demam dan sakit kepala sejak semalam" },
  { label: "🤧 Batuk & Flu", text: "Batuk dan flu pilek" },
  { label: "💧 Maag / Lambung", text: "Nyeri lambung dan maag perih" },
  { label: "⚡ Vitamin", text: "Rekomendasi vitamin daya tahan tubuh" },
  { label: "⏰ Jam Buka", text: "Cek jam buka cabang apotek" },
];

export function HybridChatWidget() {
  const {
    activeBranch,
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
  const [isMinimized, setIsMinimized] = useState(false);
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

      // Create fresh session for active branch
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
  }, [activeBranch, activeConsultationId, chatInitialMode, setActiveConsultationId]);

  // Load consultation when widget opens or branch changes
  useEffect(() => {
    if (isChatOpen && activeBranch) {
      fetchOrCreateConsultation();
    }
  }, [isChatOpen, activeBranch, fetchOrCreateConsultation]);

  // Light polling when open in live pharmacist mode so Admin Desk replies appear in real time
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
    if (isChatOpen && !isMinimized) scrollToBottom();
  }, [consultation?.messages.length, isChatOpen, isMinimized, scrollToBottom]);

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
      // If user attached a prescription image inside chat
      if (pendingFile) {
        const fd = new FormData();
        fd.append("file", pendingFile);
        const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
        let uploadedUrl = "/logo-hopecare.jpeg";
        if (upRes.ok) {
          const upJson = await upRes.json();
          uploadedUrl = upJson.url;
        }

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
    addToCart(
      {
        productId: prod.productId,
        sku: prod.sku,
        name: prod.name,
        brand: prod.brand,
        unit: prod.unit,
        drugClassification: prod.drugClassification,
        sellPrice: prod.sellPrice,
        buyPriceHpp: prod.buyPriceHpp,
        stockQty: prod.stockQty,
        isRxApproved,
      },
      1,
      { openDrawer: false }
    );
  };

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const currentMode = consultation?.mode ?? chatInitialMode;

  return (
    <>
      {/* FLOATING LAUNCHER BUTTON (STITCH LEVEL 4 CYAN GLOW) */}
      {!isChatOpen && (
        <button
          type="button"
          onClick={() => openChat("chatbot")}
          className="fixed right-5 bottom-5 z-50 px-5 py-3.5 rounded-full bg-cyan hover:bg-cyan-hover text-navy font-extrabold shadow-[0_12px_28px_-4px_rgba(0,180,216,0.45)] flex items-center gap-3 transition transform hover:scale-105 active:scale-95 border-2 border-cleanwhite"
        >
          <div className="relative">
            <MessageCircle className="w-5 h-5 text-navy" />
            <span
              className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white ${
                isOpen ? "bg-emerald-500 animate-ping" : "bg-amber-500"
              }`}
            />
          </div>
          <div className="text-left">
            <div className="text-xs font-black leading-tight">
              Tanya Apoteker &amp; AI
            </div>
            <div className="text-[10px] text-navy/80 font-semibold leading-tight">
              {isOpen ? "Online • Respons < 3m" : "Chatbot AI 24 Jam Aktif"}
            </div>
          </div>
        </button>
      )}

      {/* FLOATING DRAWER PANEL (STITCH LAYAR 2: 428px x 660px) */}
      {isChatOpen && (
        <aside
          className={`fixed right-4 sm:right-6 bottom-4 z-50 w-[calc(100vw-2rem)] sm:w-[428px] bg-cleanwhite rounded-3xl shadow-2xl border border-royal/20 flex flex-col overflow-hidden transition-all duration-300 ${
            isMinimized ? "h-auto" : "h-[660px] max-h-[calc(100vh-5.5rem)]"
          }`}
        >
          {/* 1. HEADER DUAL-MODE (ROYAL BLUE / DEEP NAVY) */}
          <header className="bg-gradient-to-r from-navy via-royal to-royal p-4 text-white shadow-sm select-none shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div className="inline-flex p-0.5 bg-white/15 rounded-xl backdrop-blur">
                <button
                  type="button"
                  onClick={() => handleSwitchMode("chatbot")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition ${
                    currentMode === "chatbot"
                      ? "bg-cleanwhite text-royal shadow-sm"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Lapis 1: Asisten AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode("pharmacist_live")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition ${
                    currentMode === "pharmacist_live"
                      ? "bg-cleanwhite text-royal shadow-sm"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>Lapis 2: Apoteker SIPA</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsMinimized((v) => !v)}
                  title="Perkecil / Perbesar"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white transition"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closeChat}
                  title="Tutup Chat"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Identity Strip */}
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-11 h-11 rounded-2xl bg-cleanwhite text-royal flex items-center justify-center font-black text-sm shadow">
                  {currentMode === "chatbot" ? (
                    <Bot className="w-6 h-6 text-royal" />
                  ) : (
                    <span>APT</span>
                  )}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-royal ${
                    currentMode === "chatbot" || isOpen ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-extrabold text-sm text-white truncate">
                    {currentMode === "chatbot"
                      ? "Asisten Kesehatan HopeCare AI"
                      : activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
                  </h4>
                  <ShieldCheck className="w-4 h-4 text-cyan-light shrink-0" />
                </div>
                <p className="text-[11px] text-cyan-light truncate">
                  {currentMode === "chatbot"
                    ? `Rekomendasi Obat Bebas Real-Time • ${activeBranch?.shortName ?? ""}`
                    : `Apoteker PJ • ${activeBranch?.shortName ?? ""} • SIPA Aktif`}
                </p>
              </div>
            </div>

            {/* Operational Status & Handover Trigger */}
            <div className="mt-3 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-cyan-light">
              <span className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                {isOpen
                  ? `Apoteker Aktif (${activeBranch?.openTime}-${activeBranch?.closeTime} WIB)`
                  : `Cabang Tutup • AI Siaga 24 Jam`}
              </span>
              <span className="bg-white/15 text-white px-2 py-0.5 rounded font-semibold">
                {isOpen ? "Respons < 3 Mnt" : "Scheduled"}
              </span>
            </div>

            {currentMode === "chatbot" && (
              <button
                type="button"
                disabled={sending}
                onClick={() => handleSwitchMode("pharmacist_live")}
                className="w-full mt-2.5 py-2 px-3 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Tanya Apoteker Sekarang (Teruskan Riwayat Chat)</span>
              </button>
            )}
          </header>

          {/* 2. CHAT BODY */}
          {!isMinimized && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-cleanwhite text-xs">
                <div className="text-center">
                  <span className="px-3 py-0.5 rounded-full bg-softblue text-[10px] font-semibold text-slate-500 border border-slate-200">
                    Enkripsi Farmasi End-to-End &bull; {activeBranch?.shortName}
                  </span>
                </div>

                {loading && !consultation ? (
                  <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-royal" />
                    <span>Menghubungkan layanan farmasi...</span>
                  </div>
                ) : (
                  consultation?.messages.map((msg) => {
                    // System Handover / Status Banner
                    if (msg.sender === "system") {
                      return (
                        <div
                          key={msg.id}
                          className="p-3 rounded-2xl bg-softblue border border-royal/20 shadow-sm flex items-start gap-2.5"
                        >
                          <div className="w-7 h-7 rounded-full bg-royal text-white flex items-center justify-center shrink-0 mt-0.5">
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <div className="font-bold text-royal text-[11px] flex items-center gap-1.5">
                              <span>Info Sistem Tele-Farmasi</span>
                              <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-pulse" />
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
                                ? "bg-royal text-white"
                                : "bg-cyan text-navy"
                            }`}
                          >
                            {isPharmacist ? "Apt" : <Bot className="w-4 h-4" />}
                          </div>
                        )}

                        <div className="max-w-[85%] space-y-1.5">
                          {isPharmacist && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-royal">
                                {activeBranch?.pharmacistName ?? "Apoteker PJ"}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-cyan/20 text-navy text-[9px] font-extrabold">
                                Apoteker SIPA
                              </span>
                            </div>
                          )}

                          <div
                            className={`p-3 rounded-2xl shadow-sm ${
                              isUser
                                ? "rounded-tr-none bg-navy text-white"
                                : "rounded-tl-none bg-softblue text-slate-800 border border-royal/10"
                            }`}
                          >
                            <p className="leading-relaxed whitespace-pre-line">
                              {msg.content}
                            </p>

                            {/* Uploaded Rx Attachment Preview */}
                            {msg.attachmentUrl && (
                              <div className="mt-2 p-2 rounded-xl bg-white/10 border border-white/20 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-cyan shrink-0" />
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
                              <div className="mt-3 p-3.5 rounded-xl bg-cleanwhite border-2 border-royal/25 shadow-md space-y-2.5">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                  <span className="text-[11px] font-extrabold text-royal flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    Verifikasi Resep Apoteker Resmi
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                    Validasi SIPA
                                  </span>
                                </div>
                                <div>
                                  <h5 className="font-extrabold text-navy text-xs">
                                    {prod.name}
                                  </h5>
                                  <p className="text-[11px] text-slate-500">
                                    {prod.brand} &bull; {prod.unit}
                                  </p>
                                  {msg.signaNote && (
                                    <p className="mt-1 text-[11px] text-royal font-semibold bg-softblue px-2 py-1 rounded-lg">
                                      Signa: {msg.signaNote}
                                    </p>
                                  )}
                                </div>
                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">
                                      Harga &amp; Stok ({prod.stockQty}):
                                    </span>
                                    <span className="font-black text-navy text-sm tabular-nums">
                                      {formatIDR(prod.sellPrice)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleAddRecommendedToCart(prod, true)}
                                    className="px-3 py-2 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition"
                                  >
                                    <ShoppingCart className="w-3.5 h-3.5" />
                                    <span>Tebus &amp; + Keranjang</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* MINI OTC RECOMMENDATION CARD FROM CHATBOT AI */}
                            {prod && !msg.isRxApproved && (
                              <div className="mt-2.5 p-2.5 rounded-xl bg-cleanwhite border border-royal/20 shadow-sm flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-softblue text-royal flex items-center justify-center shrink-0">
                                    <Pill className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <h5 className="font-extrabold text-navy text-[11px] truncate">
                                      {prod.name}
                                    </h5>
                                    <div className="text-[10px] text-slate-500 truncate">
                                      {prod.brand} &bull; {prod.unit}
                                    </div>
                                    <div className="text-[11px] font-black text-royal tabular-nums">
                                      {formatIDR(prod.sellPrice)}{" "}
                                      <span className="font-semibold text-emerald-700 text-[10px]">
                                        | Stok: {prod.stockQty}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddRecommendedToCart(prod, false)}
                                  className="px-2.5 py-1.5 rounded-lg bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-[11px] shrink-0 flex items-center gap-1 shadow-sm transition"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5" />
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

              {/* QUICK REPLY CHIPS (LAYER 1) */}
              <div className="px-3.5 py-2 bg-softblue border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr.label}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(qr.text)}
                    className="px-2.5 py-1 rounded-full bg-cleanwhite hover:bg-cyan/20 text-navy font-semibold text-[11px] border border-royal/15 shrink-0 transition shadow-sm"
                  >
                    {qr.label}
                  </button>
                ))}
              </div>

              {/* 3. INPUT AREA + UPLOAD FOTO RESEP */}
              <footer className="p-3 bg-cleanwhite border-t border-slate-200 shrink-0 space-y-2">
                {pendingFile && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-softblue border border-royal/20 flex items-center justify-between text-[11px]">
                    <span className="text-royal font-bold truncate">
                      📎 {pendingFile.name} ({(pendingFile.size / 1024).toFixed(1)} KB)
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
                  <label
                    title="Unggah Foto Resep Dokter"
                    className="p-2 rounded-xl bg-softblue hover:bg-royal/10 text-royal cursor-pointer transition shrink-0"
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
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-softblue text-navy placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-cyan border border-slate-200"
                  />

                  <button
                    type="button"
                    disabled={sending || (!inputText.trim() && !pendingFile)}
                    onClick={() => handleSend()}
                    className="w-9 h-9 rounded-xl bg-cyan hover:bg-cyan-hover text-navy flex items-center justify-center shrink-0 shadow-sm transition disabled:opacity-50"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3 text-royal" />
                    Konsultasi terenkripsi &amp; diawasi Kemenkes RI
                  </span>
                  <span>Standar CDOB</span>
                </div>
              </footer>
            </>
          )}
        </aside>
      )}
    </>
  );
}
