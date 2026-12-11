"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingBag,
  X,
  ShoppingCart,
  ArrowRight,
  Trash2,
  ShieldCheck,
  Pill,
  CheckCircle2,
  Minus,
  Plus,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";

export function CartDrawer() {
  const {
    activeBranch,
    products,
    cart,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
  } = useHopeCare();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          {/* Light Backdrop Blur */}
          <motion.div
            key="cart-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 z-[60] bg-[#0B3B60]/35 backdrop-blur-sm"
          />

          {/* Slide-Over Cart Drawer */}
          <motion.aside
            key="cart-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            className="fixed right-0 top-0 bottom-0 z-[61] w-full sm:w-[440px] bg-white shadow-2xl border-l border-slate-200/80 flex flex-col justify-between"
          >
            {/* Header */}
            <div>
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-100 text-[#0A4D7C] flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#0B3B60] text-base leading-tight">
                      Keranjang Farmasi
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Validasi stok cabang real-time
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  aria-label="Tutup Keranjang"
                  className="p-2 rounded-full text-slate-400 hover:text-[#0B3B60] hover:bg-[#F8FAFC] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Active Branch Strip */}
              <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Cabang Pengirim:</span>
                <strong className="text-[#0A4D7C] flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00A8C6]" />
                  {activeBranch?.shortName ?? "Semarang Tengah"}
                </strong>
              </div>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC]/50">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-slate-400 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 text-slate-300 flex items-center justify-center mx-auto">
                    <ShoppingCart className="w-7 h-7" />
                  </div>
                  <h4 className="font-bold text-[#0B3B60] text-sm">
                    Keranjang Anda Kosong
                  </h4>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Pilih obat bebas di katalog, rekomendasi Chatbot AI, atau tebus resep
                    dokter melalui Apoteker.
                  </p>
                </div>
              ) : (
                cart.map((item) => {
                  const resolvedImageUrl =
                    item.imageUrl ??
                    products.find((p) => p.id === item.productId)?.imageUrl ??
                    null;

                  return (
                    <div
                      key={item.productId}
                      className="p-3.5 bg-white rounded-2xl border border-slate-200/70 shadow-sm space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="w-14 h-14 rounded-xl bg-white border border-slate-200/70 overflow-hidden flex items-center justify-center shrink-0">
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
                              className="w-full h-full object-contain p-1.5 bg-white"
                            />
                          ) : (
                            <Pill className="w-5 h-5 text-[#0A4D7C]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          {item.isRxApproved && (
                            <span className="inline-flex items-center gap-1 mb-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Resep Diverifikasi Apoteker
                            </span>
                          )}
                          <h4 className="font-bold text-[#0B3B60] truncate">
                            {item.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {item.brand} &bull; {formatIDR(item.sellPrice)} /{" "}
                            {item.unit.split(" ")[0]}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Hapus ${item.name}`}
                          className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="text-[10px] text-slate-500 tabular-nums">
                          Maks. {item.stockQty} di cabang
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 bg-[#F8FAFC] px-1.5 py-0.5 rounded-full border border-slate-200/80">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, -1)}
                              aria-label="Kurangi jumlah"
                              className="w-6 h-6 rounded-full bg-white hover:bg-slate-100 text-[#0B3B60] flex items-center justify-center border border-slate-200/70 transition"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-bold text-[#0B3B60] tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, 1)}
                              aria-label="Tambah jumlah"
                              className="w-6 h-6 rounded-full bg-white hover:bg-slate-100 text-[#0B3B60] flex items-center justify-center border border-slate-200/70 transition"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-bold text-[#0B3B60] tabular-nums min-w-[78px] text-right">
                            {formatIDR(item.sellPrice * item.qty)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-200/80 bg-white space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-600 font-medium">
                  Subtotal Produk
                </span>
                <span className="text-lg font-extrabold text-[#0B3B60] tabular-nums">
                  {formatIDR(cartSubtotal)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Pilihan pengiriman (Click &amp; Collect / Kurir Instan / Scheduled Order)
                dan metode bayar tersedia di halaman Direct Checkout.
              </p>
              {cart.length > 0 ? (
                <Link
                  href="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full py-3.5 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95"
                >
                  <span>Checkout Sekarang</span>
                  <ArrowRight className="w-4 h-4 text-[#00A8C6]" />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 rounded-full bg-slate-200 text-slate-400 font-bold text-sm cursor-not-allowed"
                >
                  Keranjang Masih Kosong
                </button>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
