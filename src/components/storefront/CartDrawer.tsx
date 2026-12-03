"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, X, ShoppingCart, ArrowRight, Trash2, ShieldCheck } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";

export function CartDrawer() {
  const {
    activeBranch,
    cart,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
  } = useHopeCare();

  return (
    <div
      className={`fixed inset-0 z-[60] transition-all ${
        isCartOpen ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className={`absolute inset-0 bg-navy/45 backdrop-blur-sm transition-opacity duration-300 ${
          isCartOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Drawer Panel */}
      <aside
        className={`absolute right-0 top-0 bottom-0 w-full sm:w-[440px] bg-cleanwhite shadow-2xl transition-transform duration-300 flex flex-col justify-between ${
          isCartOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div>
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-softblue text-royal flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-navy text-base">
                  Keranjang Belanja Farmasi
                </h3>
                <p className="text-[11px] text-slate-500">
                  Validasi stok cabang real-time
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-navy hover:bg-softblue transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Active Branch Strip */}
          <div className="px-5 py-2.5 bg-softblue border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Cabang Pengirim:</span>
            <strong className="text-royal flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {activeBranch?.shortName ?? "Semarang Tengah"}
            </strong>
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {cart.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2.5">
              <ShoppingCart className="w-12 h-12 mx-auto text-slate-300" />
              <h4 className="font-bold text-navy text-sm">Keranjang Anda Kosong</h4>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Pilih obat bebas di katalog, rekomendasi Chatbot AI, atau tebus resep
                dokter melalui Apoteker.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="p-3.5 bg-softblue rounded-2xl border border-royal/15 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {item.isRxApproved && (
                      <span className="inline-block mb-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ✓ Resep Diverifikasi Apoteker
                      </span>
                    )}
                    <h4 className="font-extrabold text-navy truncate">{item.name}</h4>
                    <p className="text-[11px] text-slate-500">
                      {item.brand} &bull; {formatIDR(item.sellPrice)} / {item.unit.split(" ")[0]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    aria-label={`Hapus ${item.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                  <span className="text-[10px] text-slate-500 tabular-nums">
                    Maks. {item.stockQty} tersedia di cabang
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 bg-cleanwhite px-1.5 py-0.5 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, -1)}
                        className="w-6 h-6 rounded-lg bg-softblue hover:bg-slate-200 font-bold text-navy flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-extrabold text-navy tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, 1)}
                        className="w-6 h-6 rounded-lg bg-softblue hover:bg-slate-200 font-bold text-navy flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                    <span className="font-black text-royal tabular-nums min-w-[76px] text-right">
                      {formatIDR(item.sellPrice * item.qty)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-softblue/80 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-slate-600 font-medium">Subtotal Produk:</span>
            <span className="text-lg font-black text-navy tabular-nums">
              {formatIDR(cartSubtotal)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            *Pilihan pengiriman (Click &amp; Collect / Kurir Instan / Scheduled Order) &amp;
            pembayaran tersedia pada halaman Direct Checkout.
          </p>
          {cart.length > 0 ? (
            <Link
              href="/checkout"
              onClick={() => setIsCartOpen(false)}
              className="w-full py-3.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95"
            >
              <span>Checkout Sekarang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3.5 rounded-xl bg-slate-200 text-slate-400 font-bold text-sm cursor-not-allowed"
            >
              Keranjang Masih Kosong
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
