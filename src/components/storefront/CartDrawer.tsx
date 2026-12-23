"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export function CartDrawer() {
  const {
    user,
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

  const checkoutHref = user
    ? "/checkout"
    : "/login?callbackUrl=%2Fcheckout&reason=checkout";

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent side="right" className="p-0 flex flex-col justify-between gap-0">
        {/* Header */}
        <div>
          <SheetHeader className="p-5 border-b border-slate-100">
            <div className="flex items-center gap-3 pr-8">
              <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-100 text-[#0A4D7C] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <SheetTitle className="text-[#0B2545] text-base leading-tight">
                  Keranjang Farmasi
                </SheetTitle>
                <SheetDescription className="text-[11px] text-[#475569] mt-0.5">
                  Validasi stok cabang real-time
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Active Branch Strip */}
          <div className="px-5 py-2.5 bg-[#F4F9FC] border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="text-[#475569] font-medium">Cabang Pengirim:</span>
            <strong className="text-[#0A4D7C] flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
              {activeBranch?.shortName ?? "Semarang Tengah"}
            </strong>
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F4F9FC]/60">
          {cart.length === 0 ? (
            <div className="py-16 text-center text-[#64748B] space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 text-slate-300 flex items-center justify-center mx-auto">
                <ShoppingCart className="w-7 h-7" aria-hidden="true" />
              </div>
              <h4 className="font-bold text-[#0B2545] text-sm">
                Keranjang Anda Kosong
              </h4>
              <p className="text-xs text-[#475569] max-w-xs mx-auto leading-relaxed">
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
                <Card
                  key={item.productId}
                  className="p-3.5 rounded-2xl border-slate-200/80 shadow-sm space-y-2.5 text-xs"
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
                        <Pill className="w-5 h-5 text-[#0A4D7C]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      {item.isRxApproved && (
                        <Badge variant="success" className="mb-1 text-[10px]">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Resep Diverifikasi Apoteker
                        </Badge>
                      )}
                      <h4 className="font-bold text-[#0B2545] leading-snug">
                        {item.name}
                      </h4>
                      <p className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                        {item.brand} &bull; {formatIDR(item.sellPrice)} /{" "}
                        {item.unit.split(" ")[0]}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label={`Hapus ${item.name}`}
                      className="rounded-full text-slate-400 hover:text-[#B91C1C] hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[11px] text-[#475569] tabular-nums">
                      Maks. {item.stockQty} di cabang
                    </span>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 bg-[#F4F9FC] px-1.5 py-0.5 rounded-full border border-slate-200/80">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => updateCartQty(item.productId, -1)}
                          aria-label="Kurangi jumlah"
                          className="w-6 h-6 rounded-full"
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="w-6 text-center font-bold text-[#0B2545] tabular-nums">
                          {item.qty}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => updateCartQty(item.productId, 1)}
                          aria-label="Tambah jumlah"
                          className="w-6 h-6 rounded-full"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                      <span className="font-bold text-[#0B2545] tabular-nums min-w-[78px] text-right">
                        {formatIDR(item.sellPrice * item.qty)}
                      </span>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Footer */}
        <SheetFooter className="p-5 bg-white border-t border-slate-200/80 space-y-3 sm:flex-col">
          <div className="flex items-baseline justify-between w-full">
            <span className="text-xs text-[#475569] font-medium">
              Subtotal Produk
            </span>
            <span className="text-lg font-extrabold text-[#0B2545] tabular-nums">
              {formatIDR(cartSubtotal)}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            Pilihan pengiriman (Pick Up / GoSend) dan metode bayar tersedia di
            halaman Direct Checkout.
          </p>
          {cart.length > 0 ? (
            <Button
              asChild
              size="lg"
              className="w-full rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-white font-bold shadow-md"
            >
              <Link href={checkoutHref} onClick={() => setIsCartOpen(false)}>
                <span>{user ? "Checkout Sekarang" : "Masuk & Checkout"}</span>
                <ArrowRight className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              disabled
              size="lg"
              className="w-full rounded-full"
            >
              Keranjang Masih Kosong
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
