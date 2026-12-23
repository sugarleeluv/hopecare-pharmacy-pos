"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  MessageSquareText,
  Send,
  CheckCircle2,
  XCircle,
  PlusCircle,
  FileText,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Pill,
  MessageCircle,
  ExternalLink,
  Plus,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatTimeWIB } from "@/lib/format";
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
  onPendingCountChange?: (count: number) => void;
}

export function PharmacistChatDesk({ onPendingCountChange }: PharmacistChatDeskProps) {
  const { activeBranch, products, showToast } = useHopeCare();

  const [consultations, setConsultations] = useState<ConsultationDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Rx Injection Form
  const [rxProductId, setRxProductId] = useState<string>("");
  const [signaNote, setSignaNote] = useState("3 x sehari 1 kaplet sesudah makan (dihabiskan)");
  const [pharmacistNote, setPharmacistNote] = useState("");
  const [imageLoadError, setImageLoadError] = useState(false);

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

      const pendingCount = list.filter(
        (c) =>
          c.mode === "pharmacist_live" ||
          c.prescriptionStatus === "PENDING_APPROVAL" ||
          c.prescriptionStatus === "pending" ||
          c.prescriptionStatus === "NEED_DISCUSSION"
      ).length;
      onPendingCountChange?.(pendingCount);

      setSelectedId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch {
      // Abaikan error jaringan/HMR sementara agar polling 10 detik tidak memicu runtime error
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBranch, onPendingCountChange]);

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

  const activeSession = consultations.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    setImageLoadError(false);
  }, [activeSession?.id, activeSession?.prescriptionImageUrl]);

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
        await loadConsultations();
        showToast("Balasan edukasi farmasi terkirim ke pasien", "success");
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
    await loadConsultations();
    showToast(`${items.length} rekomendasi obat terkirim ke chat pasien`, "success");
    return true;
  };

  const handleApproveAndInjectRx = async () => {
    if (!activeSession || !rxProductId || sending) return;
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
        await loadConsultations();
        showToast(
          data.transaction?.invoiceNumber
            ? `Resep disetujui! Pesanan ${data.transaction.invoiceNumber} otomatis masuk ke Antrean Obat.`
            : "Resep disetujui (APPROVED) dan masuk ke antrean apotek!",
          "success"
        );
      } else {
        showToast(data.error || "Gagal menyetujui resep", "error");
      }
    } finally {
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
        await loadConsultations();
        showToast(
          "Status diubah ke Perlu Diskusi (NEED_DISCUSSION) dan pesan klarifikasi terkirim.",
          "info"
        );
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
        await loadConsultations();
        showToast("Resep ditolak (REJECTED) dan notifikasi dikirim ke pasien.", "info");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: CONSULTATION QUEUE & PENDING RX */}
      <div className="lg:col-span-5 bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-black text-navy text-base">
              Antrean Konsultasi &amp; Resep Web
            </h3>
            <p className="text-xs text-slate-500">
              Cabang {activeBranch?.shortName} &bull; {consultations.length} sesi tercatat
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadConsultations(false)}
            className="p-2 rounded-xl bg-softblue hover:bg-royal/10 text-royal transition"
            title="Refresh sesi"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
          {consultations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 bg-softblue/60 rounded-2xl">
              Belum ada antrean konsultasi di cabang ini.
            </div>
          ) : (
            consultations.map((c) => {
              const lastMsg = c.messages[c.messages.length - 1];
              const isSelected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                    isSelected
                      ? "bg-royal/10 border-royal shadow-sm"
                      : "bg-softblue/60 border-slate-200 hover:border-royal/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-navy text-xs truncate">
                      {c.customerName}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {formatTimeWIB(c.updatedAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-2">
                    {lastMsg?.content || "Sesi konsultasi baru"}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.mode === "pharmacist_live"
                          ? "bg-cyan/25 text-navy"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {c.mode === "pharmacist_live" ? "Eskalasi Lapis 2" : "Chatbot Lapis 1"}
                    </span>
                    {(() => {
                      const rxMeta = getPrescriptionStatusMeta(c.prescriptionStatus);
                      if (rxMeta.status === "NONE") return null;
                      return (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 ${rxMeta.badgeClass}`}
                        >
                          {rxMeta.status === "APPROVED" && (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          <span>{rxMeta.label}</span>
                        </span>
                      );
                    })()}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* VERIFIKASI RESEP & INJEKSI OBAT RX */}
        {activeSession && (
          <div className="pt-4 border-t border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-navy flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-royal" />
                <span>Verifikasi &amp; Injeksi Kartu Obat Rx</span>
              </h4>
              {activeSession.rxCode && (
                <span className="font-mono text-[10px] font-bold text-royal bg-softblue px-2 py-0.5 rounded">
                  {activeSession.rxCode}
                </span>
              )}
            </div>

            {(activeSession.prescriptionImageUrl || activeSession.prescriptionNotes) && (
              <div className="p-3 rounded-xl bg-softblue border border-royal/15 text-[11px] text-slate-700 space-y-2.5">
                {activeSession.prescriptionNotes && (
                  <div>
                    <span className="font-bold text-navy block">Catatan / Isi Resep:</span>
                    <p>{activeSession.prescriptionNotes}</p>
                  </div>
                )}

                {activeSession.prescriptionImageUrl && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">Lampiran Resep Dokter:</span>
                      <a
                        href={activeSession.prescriptionImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-royal font-bold hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Buka Dokumen</span>
                      </a>
                    </div>

                    {isPdfAttachmentUrl(activeSession.prescriptionImageUrl) ? (
                      <iframe
                        src={activeSession.prescriptionImageUrl}
                        title="Pratinjau Resep PDF"
                        className="w-full h-52 rounded-xl border border-slate-200 bg-white"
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
                          className="w-full max-h-56 object-contain bg-white"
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

                <div className="pt-2 border-t border-royal/10 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-navy">
                    {activeSession.deliveryMethod === "GOSEND"
                      ? `GoSend (${formatIDR(activeSession.shippingFee ?? 10000)})`
                      : "Pick Up (Rp 0)"}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-navy">
                    {activeSession.paymentMethod === "CASH" ? "Cash / Tunai" : "QRIS"}
                  </span>
                  {activeSession.deliveryMethod === "GOSEND" &&
                    activeSession.shippingAddress && (
                      <span className="text-slate-600 block w-full">
                        Alamat GoSend: <strong>{activeSession.shippingAddress}</strong>
                      </span>
                    )}
                </div>
              </div>
            )}

            <div>
              <label className="font-bold text-navy block mb-1">
                Pilih Obat untuk Di-Inject ke Chat Pasien:
              </label>
              <select
                value={rxProductId}
                onChange={(e) => setRxProductId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-1 focus:ring-cyan"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.drugClassification === "keras" ? "Rx" : "OTC"}] {p.name} —{" "}
                    {formatIDR(p.sellPrice)} (Stok: {p.stockQty})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-navy block mb-1">
                Aturan Pakai (Signa Etiket):
              </label>
              <input
                type="text"
                value={signaNote}
                onChange={(e) => setSignaNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy focus:outline-none focus:ring-1 focus:ring-cyan"
              />
            </div>

            <div>
              <label className="font-bold text-navy block mb-1">
                Catatan Apoteker (Wajib untuk Penolakan / Diskusi):
              </label>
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
                    className="px-2 py-1 rounded-lg bg-softblue hover:bg-sky-100 border border-slate-200 text-[10px] font-semibold text-navy transition"
                  >
                    + {tpl}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={pharmacistNote}
                onChange={(e) => setPharmacistNote(e.target.value)}
                placeholder="Catatan persetujuan, permintaan klarifikasi, atau alasan penolakan..."
                className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy focus:outline-none focus:ring-1 focus:ring-cyan"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={handleApproveAndInjectRx}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-sm transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleRequestDiscussion}
                className="py-2.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0077B6] font-bold border border-sky-200 flex items-center justify-center gap-1.5 transition disabled:opacity-50"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Perlu Diskusi</span>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleRejectRx}
                className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                title="Tolak resep"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Tolak</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: LIVE PHARMACIST CHAT WORKSPACE */}
      <div className="lg:col-span-7 bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col h-[640px]">
        {!activeSession ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2 text-xs">
            <MessageSquareText className="w-10 h-10 text-slate-300" />
            <span>Pilih sesi konsultasi di sebelah kiri untuk mulai membalas.</span>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-navy text-cyan flex items-center justify-center font-black text-sm">
                  {activeSession.customerName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-extrabold text-navy text-sm">
                    {activeSession.customerName}
                  </h4>
                  <span className="text-[11px] text-emerald-600 font-semibold">
                    Konsultasi Pasien &bull; Sesi Aktif
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={sending}
                onClick={handleApproveAndInjectRx}
                className="px-3 py-1.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-bold text-xs flex items-center gap-1 shadow-sm transition"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Inject Obat ke Chat</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-softblue/50 rounded-xl my-3 text-xs">
              {activeSession.messages.map((m) => {
                if (m.sender === "system") {
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center text-[11px]"
                    >
                      {m.content}
                    </div>
                  );
                }

                const isPharmacist = m.sender === "pharmacist";
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl shadow-sm max-w-[82%] space-y-1 ${
                      isPharmacist
                        ? "bg-royal text-white ml-auto rounded-tr-none"
                        : "bg-cleanwhite text-slate-800 border border-slate-200 rounded-tl-none"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 font-bold">
                      <span>
                        {isPharmacist
                          ? `${activeBranch?.pharmacistName} (Anda)`
                          : m.sender === "ai"
                          ? "HopeCare AI (Riwayat Lapis 1)"
                          : `${activeSession.customerName} (Pasien)`}
                      </span>
                      <span>{formatTimeWIB(m.createdAt)}</span>
                    </div>
                    <p className="leading-relaxed">{m.content}</p>
                    {m.recommendationItems && m.recommendationItems.length > 0 ? (
                      <ChatProductRecommendationCards
                        branchId={activeSession.branchId || activeBranch?.id || ""}
                        items={m.recommendationItems}
                        isStaffView
                        isRxApproved={m.isRxApproved}
                      />
                    ) : (
                      m.recommendedProduct && (
                        <div
                          className={`mt-1.5 p-2 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                            isPharmacist
                              ? "bg-white/15 text-cyan-light"
                              : "bg-softblue text-navy border border-royal/15"
                          }`}
                        >
                          <Pill className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Kartu Obat: {m.recommendedProduct.name} (
                            {formatIDR(m.recommendedProduct.sellPrice)})
                            {m.signaNote ? ` — Signa: ${m.signaNote}` : ""}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                title="Tambah Rekomendasi Obat"
                aria-label="Tambah Rekomendasi Obat"
                onClick={() => setPickerOpen(true)}
                className="p-2.5 rounded-xl bg-softblue hover:bg-sky-100 border border-slate-200 hover:border-royal text-navy shrink-0 transition"
              >
                <Plus className="w-4 h-4 text-royal" />
              </button>
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendReply()}
                placeholder="Ketik saran klinis, edukasi dosis, atau konfirmasi alergi pasien..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-softblue text-xs text-navy focus:outline-none focus:ring-2 focus:ring-royal border border-slate-200"
              />
              <button
                type="button"
                disabled={sending || !replyText.trim()}
                onClick={handleSendReply}
                className="px-5 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-cyan font-bold text-xs transition flex items-center gap-1.5 disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Kirim</span>
              </button>
            </div>
          </>
        )}
      </div>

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
