"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Pill,
  ShoppingCart,
  Check,
  ExternalLink,
  ArrowRight,
  Loader2,
  ShieldAlert,
  FileUp,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import type { ChatRecommendationItemDTO } from "@/lib/consultation-hydration";

interface ChatProductRecommendationCardsProps {
  branchId: string;
  consultationId?: string | null;
  items: ChatRecommendationItemDTO[];
  isStaffView?: boolean;
  isRxApproved?: boolean;
  variant?: "default" | "hopy";
  onBeforeNavigate?: () => void;
}

function getDrugBadge(classification: string) {
  if (classification === "keras") {
    return {
      label: "Rx • Obat Keras",
      className: "bg-rose-100 text-rose-800 border-rose-200",
    };
  }
  if (classification === "bebas_terbatas") {
    return {
      label: "Bebas Terbatas",
      className: "bg-sky-100 text-sky-800 border-sky-200",
    };
  }
  return {
    label: "Obat Bebas",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

export function ChatProductRecommendationCards({
  branchId,
  consultationId,
  items,
  isStaffView = false,
  isRxApproved = false,
  variant = "default",
  onBeforeNavigate,
}: ChatProductRecommendationCardsProps) {
  const router = useRouter();
  const { activeBranchId, setActiveBranchId, addToCart, showToast } = useHopeCare();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  if (!items || items.length === 0) return null;

  const fetchLatestBranchProduct = async (item: ChatRecommendationItemDTO) => {
    const res = await fetch(
      `/api/products?branchId=${encodeURIComponent(branchId)}&q=${encodeURIComponent(
        item.sku || item.name
      )}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const list = (data.products ?? []) as Array<{
      id: string;
      sku: string;
      name: string;
      brand: string;
      unit: string;
      drugClassification: "bebas" | "bebas_terbatas" | "keras";
      imageUrl: string | null;
      sellPrice: number;
      stockQty: number;
    }>;
    return list.find((p) => p.id === item.productId) ?? null;
  };

  const handleAction = async (
    item: ChatRecommendationItemDTO,
    mode: "cart" | "checkout"
  ) => {
    if (busyId === item.productId) return;
    if (mode === "cart" && addedIds[item.productId]) return;

    setBusyId(item.productId);
    try {
      const fresh = await fetchLatestBranchProduct(item);
      const liveStock = fresh ? fresh.stockQty : item.stockQty;
      const livePrice = fresh ? fresh.sellPrice : item.sellPrice;
      const liveImage = fresh ? fresh.imageUrl : item.imageUrl;
      const liveClass = fresh ? fresh.drugClassification : item.drugClassification;

      if (liveStock <= 0) {
        showToast(`Maaf, stok ${item.name} di cabang ini sedang habis.`, "error");
        return;
      }

      if (liveClass === "keras" && !isRxApproved) {
        showToast(
          "Obat keras (Rx) memerlukan verifikasi resep apoteker terlebih dahulu.",
          "error"
        );
        return;
      }

      if (branchId && activeBranchId !== branchId) {
        setActiveBranchId(branchId);
      }

      const qtyToAdd = Math.min(item.qty || 1, liveStock);
      const ok = addToCart(
        {
          productId: item.productId,
          sku: fresh?.sku ?? item.sku,
          name: fresh?.name ?? item.name,
          brand: fresh?.brand ?? item.brand,
          unit: fresh?.unit ?? item.unit,
          drugClassification: liveClass,
          imageUrl: liveImage,
          sellPrice: livePrice,
          stockQty: liveStock,
          consultationId: consultationId ?? undefined,
        },
        qtyToAdd,
        { openDrawer: false }
      );

      if (!ok) return;

      if (mode === "cart") {
        setAddedIds((prev) => ({ ...prev, [item.productId]: true }));
        setTimeout(() => {
          setAddedIds((prev) => ({ ...prev, [item.productId]: false }));
        }, 2000);
      } else {
        onBeforeNavigate?.();
        router.push("/checkout");
      }
    } catch {
      showToast("Gagal memvalidasi stok & harga terbaru.", "error");
    } finally {
      setBusyId(null);
    }
  };

  if (variant === "hopy") {
    return (
      <div className="mt-2.5 space-y-2.5">
        {items.map((item) => {
          const isOutOfStock = item.stockQty <= 0;
          const requiresRx = item.drugClassification === "keras" && !isRxApproved;
          const isBusy = busyId === item.productId;
          const isAdded = Boolean(addedIds[item.productId]);

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#11192B] p-3 flex items-center gap-3.5"
            >
              <div className="w-16 h-16 rounded-xl bg-slate-50 dark:bg-white/5 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Pill
                    className="w-6 h-6 text-[#0B57D0] dark:text-blue-400"
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-1">
                  {item.name}
                </h5>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {item.brand} · {item.category}
                </p>
                <p className="text-sm font-bold text-[#0B57D0] dark:text-blue-400 tabular-nums mt-1">
                  {formatIDR(item.sellPrice)}
                </p>

                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  {requiresRx ? (
                    <Link
                      href="/unggah-resep"
                      onClick={() => onBeforeNavigate?.()}
                      className="inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-medium rounded-full px-3.5 py-1.5 transition-colors"
                    >
                      <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unggah Resep</span>
                    </Link>
                  ) : isOutOfStock ? (
                    <span className="inline-flex items-center bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 text-xs font-medium rounded-full px-3.5 py-1.5">
                      Stok Habis
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy || isAdded}
                      onClick={() => handleAction(item, "cart")}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-4 py-1.5 transition-colors disabled:opacity-70 ${
                        isAdded
                          ? "bg-emerald-600 text-white"
                          : "bg-[#0B57D0] hover:bg-[#0947AD] text-white"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isAdded ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : null}
                      <span>{isAdded ? "Ditambahkan" : "+ Keranjang"}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mt-2.5 space-y-2">
      {items.map((item) => {
        const badge = getDrugBadge(item.drugClassification);
        const isOutOfStock = item.stockQty <= 0;
        const requiresRx = item.drugClassification === "keras" && !isRxApproved;
        const isBusy = busyId === item.productId;
        const isAdded = Boolean(addedIds[item.productId]);

        return (
          <div
            key={item.id}
            className="p-3 rounded-xl bg-[#F4F9FC] border border-[#CBD5E1] text-[#0B2545] space-y-2.5"
          >
            {/* Header + Product Info */}
            <div className="flex items-start gap-2.5">
              <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Pill className="w-5 h-5 text-[#0077B6]" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <span className="text-[10px] text-[#64748B] font-medium truncate">
                    {item.category}
                  </span>
                </div>

                <h5 className="font-bold text-xs text-[#0B2545] leading-snug line-clamp-2">
                  {item.name}
                </h5>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-extrabold text-xs text-[#0077B6] tabular-nums">
                    {formatIDR(item.sellPrice)}{" "}
                    <span className="font-normal text-[10px] text-[#64748B]">
                      / {item.unit}
                    </span>
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                      isOutOfStock
                        ? "bg-rose-100 text-rose-700"
                        : item.stockQty <= 5
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {isOutOfStock ? "Stok Habis" : `Stok: ${item.stockQty}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Qty & Note */}
            <div className="bg-white rounded-lg border border-slate-200/80 px-2.5 py-2 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Jumlah Direkomendasikan:</span>
                <span className="font-bold text-[#0B2545] tabular-nums">
                  {item.qty} {item.unit}
                </span>
              </div>
              {item.note && (
                <p className="text-[#005F94] font-medium leading-snug pt-0.5 border-t border-slate-100">
                  Catatan: {item.note}
                </p>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
              <Link
                href={`/katalog?q=${encodeURIComponent(item.name)}`}
                onClick={() => onBeforeNavigate?.()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0077B6] hover:text-[#0B2545] underline underline-offset-2"
              >
                <span>Lihat Produk</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </Link>

              {!isStaffView && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {requiresRx ? (
                    <Link
                      href="/unggah-resep"
                      onClick={() => onBeforeNavigate?.()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-bold text-[10px]"
                    >
                      <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      <span>Perlu Resep (Unggah)</span>
                      <FileUp className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  ) : isOutOfStock ? (
                    <button
                      type="button"
                      disabled
                      className="px-3 py-1.5 rounded-full bg-slate-200 text-slate-500 font-bold text-[11px] cursor-not-allowed"
                    >
                      Stok Habis
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy || isAdded}
                        onClick={() => handleAction(item, "cart")}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-bold text-[11px] transition disabled:opacity-70 ${
                          isAdded
                            ? "bg-emerald-600 text-white"
                            : "bg-white hover:bg-sky-50 border border-[#0077B6]/40 text-[#0B2545]"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : isAdded ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <ShoppingCart className="w-3 h-3 text-[#0077B6]" />
                        )}
                        <span>{isAdded ? "Ditambahkan" : "+ Keranjang"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(item, "checkout")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#00B4D8] hover:bg-[#0096B4] text-[#0B2545] font-bold text-[11px] transition disabled:opacity-60"
                      >
                        <span>Checkout Sekarang</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
