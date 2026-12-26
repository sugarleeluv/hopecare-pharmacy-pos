"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Search,
  Pill,
  Plus,
  Minus,
  Loader2,
  Send,
  Check,
} from "lucide-react";
import { formatIDR } from "@/lib/format";

export interface StaffSearchProduct {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  category: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  imageUrl: string | null;
  sellPrice: number;
  stockQty: number;
}

export interface SelectedRecommendationInput {
  product: StaffSearchProduct;
  qty: number;
  note: string;
}

interface PharmacistProductPickerModalProps {
  open: boolean;
  branchId: string;
  branchLabel?: string;
  onClose: () => void;
  onSend: (
    items: Array<{ productId: string; qty: number; note?: string }>,
    introMessage?: string
  ) => Promise<boolean>;
}

export function PharmacistProductPickerModal({
  open,
  branchId,
  branchLabel,
  onClose,
  onSend,
}: PharmacistProductPickerModalProps) {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<StaffSearchProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Record<string, SelectedRecommendationInput>>({});
  const [introMessage, setIntroMessage] = useState("");
  const [sending, setSending] = useState(false);

  const searchProducts = useCallback(async () => {
    if (!open || !branchId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ branchId });
      if (query.trim()) qs.set("q", query.trim());
      const res = await fetch(`/api/staff/products/search?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setProducts(data.products ?? []);
    } finally {
      setLoading(false);
    }
  }, [open, branchId, query]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      searchProducts();
    }, 220);
    return () => clearTimeout(t);
  }, [open, searchProducts]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelected({});
      setIntroMessage("");
    }
  }, [open]);

  if (!open) return null;

  const selectedList = Object.values(selected);

  const toggleProduct = (prod: StaffSearchProduct) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[prod.productId]) {
        delete next[prod.productId];
      } else {
        next[prod.productId] = { product: prod, qty: 1, note: "" };
      }
      return next;
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setSelected((prev) => {
      const cur = prev[productId];
      if (!cur) return prev;
      const maxQty = Math.max(1, cur.product.stockQty);
      const nextQty = Math.max(1, Math.min(maxQty, cur.qty + delta));
      return { ...prev, [productId]: { ...cur, qty: nextQty } };
    });
  };

  const updateNote = (productId: string, note: string) => {
    setSelected((prev) => {
      const cur = prev[productId];
      if (!cur) return prev;
      return { ...prev, [productId]: { ...cur, note } };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedList.length === 0 || sending) return;
    setSending(true);
    try {
      const ok = await onSend(
        selectedList.map((item) => ({
          productId: item.product.productId,
          qty: item.qty,
          note: item.note.trim() || undefined,
        })),
        introMessage.trim() || undefined
      );
      if (ok) onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#0B57D0] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="font-bold text-sm">Tambah Rekomendasi Obat ke Chat</h3>
            <p className="text-[11px] text-sky-200">
              Stok real-time {branchLabel ? `Cabang ${branchLabel}` : "cabang sesi"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Tutup modal rekomendasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-4 border-b border-slate-100 bg-[#F8FAFC] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama obat, zat aktif, SKU, atau kategori..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/25"
            />
          </div>
        </div>

        {/* Product List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-[200px]">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
              <span>Memuat katalog cabang...</span>
            </div>
          ) : products.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ada produk yang cocok dengan pencarian Anda.
            </div>
          ) : (
            products.map((prod) => {
              const isSelected = Boolean(selected[prod.productId]);
              const isOutOfStock = prod.stockQty <= 0;
              return (
                <div
                  key={prod.productId}
                  onClick={() => !isOutOfStock && toggleProduct(prod)}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 transition ${
                    isOutOfStock
                      ? "bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed"
                      : isSelected
                      ? "bg-sky-50/80 border-[#0B57D0] cursor-pointer"
                      : "bg-white border-slate-200 hover:border-sky-300 cursor-pointer"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                      {prod.imageUrl ? (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Pill className="w-4 h-4 text-[#0B57D0]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 truncate">
                          {prod.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                            prod.drugClassification === "keras"
                              ? "bg-rose-100 text-rose-800"
                              : prod.drugClassification === "bebas_terbatas"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {prod.drugClassification === "keras"
                            ? "Rx"
                            : prod.drugClassification === "bebas_terbatas"
                            ? "Bebas Terbatas"
                            : "Bebas"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {prod.sku} &bull; {formatIDR(prod.sellPrice)} / {prod.unit}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                        isOutOfStock
                          ? "bg-rose-100 text-rose-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {isOutOfStock ? "Habis" : `Stok: ${prod.stockQty}`}
                    </span>
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center border ${
                        isSelected
                          ? "bg-[#0B57D0] border-[#0B57D0] text-white"
                          : "bg-white border-slate-300 text-slate-400"
                      }`}
                    >
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Tray */}
        {selectedList.length > 0 && (
          <div className="border-t border-slate-200 bg-[#F8FAFC] p-4 space-y-3 max-h-[38vh] overflow-y-auto shrink-0">
            <div className="flex items-center justify-between text-xs font-bold text-slate-900">
              <span>Produk Dipilih ({selectedList.length})</span>
              <button
                type="button"
                onClick={() => setSelected({})}
                className="text-[11px] text-rose-600 hover:underline font-semibold"
              >
                Reset Pilihan
              </button>
            </div>

            <div className="space-y-2">
              {selectedList.map(({ product, qty, note }) => (
                <div
                  key={product.productId}
                  className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">
                      {product.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(product.productId, -1)}
                        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-900"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(product.productId, 1)}
                        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-900"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => updateNote(product.productId, e.target.value)}
                    placeholder="Catatan aturan pakai / alasan rekomendasi (opsional)..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] text-slate-900"
                  />
                </div>
              ))}
            </div>

            <input
              type="text"
              value={introMessage}
              onChange={(e) => setIntroMessage(e.target.value)}
              placeholder="Pesan pengantar apoteker (opsional)..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={selectedList.length === 0 || sending}
            className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Kirim Rekomendasi ({selectedList.length})</span>
          </button>
        </div>
      </form>
    </div>
  );
}
