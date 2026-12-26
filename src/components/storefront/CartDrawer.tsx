"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  ArrowRight,
  Trash2,
  Pill,
  Minus,
  Plus,
  MapPin,
  Truck,
  Ticket,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/shipping";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

interface AppliedPromo {
  code: string;
  discount: number;
}

function evaluatePromoCode(codeRaw: string, subtotal: number): {
  promo?: AppliedPromo;
  error?: string;
} {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { error: "Masukkan kode promo terlebih dahulu." };
  if (subtotal <= 0) return { error: "Keranjang Anda masih kosong." };

  if (code === "HOPECARE10") {
    return {
      promo: {
        code,
        discount: Math.min(Math.round(subtotal * 0.1), 25000),
      },
    };
  }
  if (code === "SEHAT15") {
    if (subtotal < 100000) {
      return { error: "Minimal belanja Rp 100.000 untuk kode SEHAT15." };
    }
    return { promo: { code, discount: 15000 } };
  }
  if (code === "GRATISONGKIR") {
    return { promo: { code, discount: Math.min(10000, subtotal) } };
  }

  return { error: "Kode promo tidak valid atau sudah kedaluwarsa." };
}

export function CartDrawer() {
  const {
    user,
    activeBranch,
    products,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
  } = useHopeCare();

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [promoError, setPromoError] = useState("");

  const checkoutHref = user
    ? "/checkout"
    : "/login?callbackUrl=%2Fcheckout&reason=checkout";

  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - cartSubtotal
  );
  const freeShippingPct = Math.min(
    100,
    Math.round((cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  const activeDiscount =
    appliedPromo && cartSubtotal > 0
      ? Math.min(appliedPromo.discount, cartSubtotal)
      : 0;
  const finalSubtotal = Math.max(0, cartSubtotal - activeDiscount);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluatePromoCode(promoInput, cartSubtotal);
    if (res.error) {
      setPromoError(res.error);
      setAppliedPromo(null);
      return;
    }
    if (res.promo) {
      setAppliedPromo(res.promo);
      setPromoError("");
      setPromoInput("");
    }
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="p-0 flex flex-col justify-between gap-0 bg-white dark:bg-[#0A0F1C] border-l border-slate-200/80 dark:border-white/10"
      >
        {/* 1. HEADER DRAWER BERAKSEN HOPECARE */}
        <div className="bg-[#F4F8FF] dark:bg-[#0D1526] border-b border-slate-200/70 dark:border-white/10 px-5 py-4 flex items-start justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <SheetTitle className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Keranjang
              </SheetTitle>
              {cartCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#0B57D0] text-white text-xs font-bold tabular-nums">
                  {cartCount}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <MapPin
                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                aria-hidden="true"
              />
              <SheetDescription className="text-xs text-slate-500 dark:text-slate-400">
                Cabang {activeBranch?.shortName ?? "Semarang Tengah"}
              </SheetDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Tutup keranjang"
            className="w-8 h-8 rounded-full bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 shadow-xs flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* BODY: PROGRESS BAR + FLAT PRODUCT LIST */}
        <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0A0F1C]">
          {/* 2. BAR PROGRESS GRATIS ONGKIR */}
          {cart.length > 0 && (
            <div className="mx-5 mt-4 rounded-xl bg-[#F0F6FF] dark:bg-[#0B57D0]/10 border border-[#0B57D0]/15 px-3.5 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#0B57D0] dark:text-blue-300">
                <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {remainingForFreeShipping > 0
                    ? `Tambah ${formatIDR(remainingForFreeShipping)} lagi untuk Gratis Ongkir`
                    : "Selamat! Pesanan Anda Gratis Ongkir"}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[#0B57D0]/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0B57D0] transition-all duration-300"
                  style={{ width: `${freeShippingPct}%` }}
                />
              </div>
            </div>
          )}

          {/* 3. DAFTAR PRODUK (FLAT LIST BERSIH) */}
          {cart.length === 0 ? (
            <div className="py-20 px-6 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-300 dark:text-slate-600 flex items-center justify-center mx-auto">
                <ShoppingCart className="w-6 h-6" aria-hidden="true" />
              </div>
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm">
                Keranjang masih kosong
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Pilih obat atau suplemen dari halaman Katalog untuk mulai
                berbelanja.
              </p>
            </div>
          ) : (
            <div className="px-5 mt-1 divide-y divide-slate-100 dark:divide-white/10">
              {cart.map((item) => {
                const resolvedImageUrl =
                  item.imageUrl ??
                  products.find((p) => p.id === item.productId)?.imageUrl ??
                  null;

                return (
                  <div
                    key={item.productId}
                    className="py-4 flex items-start gap-3.5"
                  >
                    {/* Thumbnail Kiri */}
                    <div className="w-16 h-16 rounded-xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-1.5 flex items-center justify-center shrink-0">
                      {resolvedImageUrl && !failedImages[item.productId] ? (
                        <img
                          src={resolvedImageUrl}
                          alt={item.name}
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [item.productId]: true,
                            }))
                          }
                          className="object-contain max-h-full w-auto"
                        />
                      ) : (
                        <Pill
                          className="w-6 h-6 text-slate-300 dark:text-slate-600"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {/* Konten Kanan */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {item.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Hapus ${item.name}`}
                          className="text-slate-400 hover:text-rose-500 transition-colors shrink-0 p-0.5"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {item.unit}
                      </p>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center gap-3 rounded-lg bg-slate-100/90 dark:bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, -1)}
                            aria-label="Kurangi jumlah"
                            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span className="tabular-nums min-w-[14px] text-center">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, 1)}
                            aria-label="Tambah jumlah"
                            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>

                        <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatIDR(item.sellPrice * item.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. STICKY FOOTER CHECKOUT */}
        <div className="border-t border-slate-200/70 dark:border-white/10 bg-white dark:bg-[#11192B] px-5 pt-4 pb-5 space-y-3.5 shrink-0">
          {/* Input Kode Promo */}
          <div className="space-y-1.5">
            <form
              onSubmit={handleApplyPromo}
              className="flex items-center gap-2 rounded-xl border border-slate-200/90 dark:border-white/15 bg-slate-50/60 dark:bg-white/5 px-3 py-2 focus-within:border-[#0B57D0] focus-within:bg-white dark:focus-within:bg-[#11192B] transition-colors"
            >
              <Ticket
                className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value);
                  if (promoError) setPromoError("");
                }}
                placeholder="Masukkan kode promo..."
                className="flex-1 min-w-0 bg-transparent border-0 text-xs text-slate-800 dark:text-white placeholder:text-slate-400 !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
              />
              <button
                type="submit"
                className="text-xs font-semibold text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] cursor-pointer shrink-0"
              >
                Pakai
              </button>
            </form>

            {promoError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 px-1">
                {promoError}
              </p>
            )}

            {appliedPromo && activeDiscount > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400 px-1">
                <span className="font-medium">
                  Promo {appliedPromo.code}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold tabular-nums">
                    -{formatIDR(activeDiscount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAppliedPromo(null)}
                    aria-label="Hapus kode promo"
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Subtotal Ringkas */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Subtotal
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatIDR(finalSubtotal)}
            </span>
          </div>

          {/* Tombol Checkout Utama */}
          {cart.length > 0 ? (
            <Link
              href={checkoutHref}
              onClick={() => setIsCartOpen(false)}
              className="w-full rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-sm font-semibold py-3 shadow-[0_6px_18px_rgba(11,87,208,0.22)] transition-all flex items-center justify-center gap-2"
            >
              <span>Lanjut ke Checkout</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="w-full rounded-xl bg-slate-100 dark:bg-white/5 text-slate-400 text-sm font-semibold py-3 cursor-not-allowed"
            >
              Lanjut ke Checkout
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
