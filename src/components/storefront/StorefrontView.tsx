"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Pill,
  Check,
  CheckCircle2,
  FileText,
  ArrowRight,
  Store,
  ShieldAlert,
  FileSignature,
  Plus,
  Thermometer,
  Wind,
  Droplets,
  Zap,
  Baby,
  Stethoscope,
  ShieldCheck,
  FileUp,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { getProductDisplayMeta, getStockDisplayMeta } from "@/lib/catalog";
import type { CatalogProductDTO } from "@/types/hopecare";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface ShopCategoryLink {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SHOP_CATEGORIES: ShopCategoryLink[] = [
  { id: "tebus-resep", label: "Tebus Resep", href: "/unggah-resep", icon: FileText },
  { id: "demam", label: "Demam & Nyeri", href: "/katalog?gejala=demam", icon: Thermometer },
  { id: "batuk", label: "Batuk & Flu", href: "/katalog?gejala=batuk", icon: Wind },
  { id: "maag", label: "Maag & Lambung", href: "/katalog?gejala=maag", icon: Droplets },
  { id: "vitamin", label: "Vitamin & Imunitas", href: "/katalog?gejala=vitamin", icon: Zap },
  { id: "ibu-anak", label: "Ibu & Anak", href: "/katalog?kategori=Ibu+%26+Anak", icon: Baby },
  { id: "obat-resep", label: "Obat Resep (Rx)", href: "/katalog?golongan=keras", icon: ShieldAlert },
  { id: "alkes", label: "Alat Kesehatan", href: "/katalog?kategori=Alat+Kesehatan", icon: Stethoscope },
];

export function StorefrontView() {
  const { activeBranch, products, loadingProducts, addToCart } = useHopeCare();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach(clearTimeout);
    };
  }, []);

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const pharmacistName = activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm.";

  const featuredProducts = useMemo(() => {
    const withImages = products.filter((p) => Boolean(p.imageUrl));
    return (withImages.length >= 2 ? withImages : products).slice(0, 2);
  }, [products]);

  // Cuplikan "Stok Populer" maksimal 8 produk (2 baris x 4 kolom di desktop)
  const popularProducts = useMemo(() => {
    const inStock = products.filter((p) => p.stockQty > 0);
    const outOfStock = products.filter((p) => p.stockQty <= 0);
    return [...inStock, ...outOfStock].slice(0, 8);
  }, [products]);

  const handleAddProduct = (item: CatalogProductDTO) => {
    const ok = addToCart({
      productId: item.id,
      sku: item.sku,
      name: item.name,
      brand: item.brand,
      unit: item.unit,
      drugClassification: item.drugClassification,
      imageUrl: item.imageUrl,
      sellPrice: item.sellPrice,
      stockQty: item.stockQty,
    });

    if (ok) {
      setAddedIds((prev) => ({ ...prev, [item.id]: true }));
      if (timersRef.current[item.id]) clearTimeout(timersRef.current[item.id]);
      timersRef.current[item.id] = setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [item.id]: false }));
      }, 1200);
    }
  };

  return (
    <main className="flex-1 flex flex-col bg-[#F4F8FB]">
      {/* ======================================================== */}
      {/* 1. CLINICAL PRECISION HERO (SOFT DEPTH + FLUID MOTION)   */}
      {/* ======================================================== */}
      <section className="pt-4 sm:pt-6 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-3xl overflow-hidden relative bg-gradient-to-br from-[#081C36] via-[#0B2545] to-[#10345F] border border-[#1A4373]/80 shadow-[0_20px_50px_-18px_rgba(11,37,69,0.45)]">
          {/* Restrained Clinical Ambient Light */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(0,180,216,0.16),_transparent_55%)] pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#00B4D8]/[0.06] blur-3xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[52%_48%] gap-8 lg:gap-6 items-center px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
            {/* Kolom Kiri (52%) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-200/95">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span>
                  HopeCare {activeBranch?.shortName ?? "Semarang Tengah"} &bull;{" "}
                  {isOpen ? "Apoteker SIPA Aktif" : "Mode Scheduled Order"}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight text-white leading-[1.15]">
                Obat Asli BPOM &amp; Tebus Resep dari Cabang Terdekat.
              </h1>

              <p className="text-slate-200/90 text-sm sm:text-base leading-relaxed max-w-xl">
                Cek stok real-time di Semarang dan Yogyakarta, kirim lewat kurir
                lokal atau ambil langsung tanpa antre.
              </p>

              {/* Tactile Pill CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  variant="cta"
                  size="lg"
                  className="group px-6 rounded-full shadow-md shadow-[#00B4D8]/20 hover:shadow-lg hover:shadow-[#00B4D8]/30"
                >
                  <Link href="/katalog">
                    <span>Belanja Sekarang</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="px-6 rounded-full border-white/35 bg-white/[0.08] hover:bg-white/[0.16] hover:border-white/55 text-white hover:text-white backdrop-blur-sm"
                >
                  <Link href="/unggah-resep">
                    <FileUp className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
                    <span>Unggah Resep Dokter</span>
                  </Link>
                </Button>
              </div>

              {/* Grounded Legal Trust Row */}
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-200/85">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#00B4D8]" />
                  <span>Terdaftar BPOM &amp; Distributor Resmi</span>
                </span>
                <span className="text-white/25 hidden sm:inline">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00B4D8]" />
                  <span>{pharmacistName}</span>
                </span>
              </div>
            </motion.div>

            {/* Kolom Kanan (48% - Layered Soft-Depth Showcase) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex items-center justify-center lg:justify-end py-2"
            >
              <div className="relative w-full max-w-[440px]">
                <div className="rounded-3xl bg-white/[0.08] backdrop-blur-md border border-white/15 shadow-2xl shadow-[#041225]/40 p-5 relative">
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/15">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#00B4D8]">
                        <FileSignature className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white leading-tight">
                          Ketersediaan Stok Cabang
                        </p>
                        <p className="text-[11px] text-slate-200/80">
                          {activeBranch?.shortName ?? "Semarang Tengah"}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-sky-200 tabular-nums">
                      {activeBranch?.openTime ?? "08:00"} - {activeBranch?.closeTime ?? "21:00"} WIB
                    </span>
                  </div>

                  {/* Interactive Featured Product Cards */}
                  <div className="grid grid-cols-2 gap-3 pt-4">
                    {(featuredProducts.length > 0
                      ? featuredProducts
                      : [
                          {
                            id: "placeholder-1",
                            name: "Paracetamol 500mg",
                            brand: "Kimia Farma",
                            sellPrice: 8500,
                            imageUrl: null,
                          },
                          {
                            id: "placeholder-2",
                            name: "Blackmores Multivitamin C 500",
                            brand: "Kalbe Blackmores",
                            sellPrice: 135000,
                            imageUrl: null,
                          },
                        ]
                    ).map((prod) => (
                      <Link
                        key={prod.id}
                        href={`/katalog?q=${encodeURIComponent(prod.name)}`}
                        className="group rounded-2xl bg-white p-3 border border-white/80 shadow-md shadow-[#041225]/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300 ease-out block"
                      >
                        <div className="aspect-square rounded-xl bg-white border border-slate-100 flex items-center justify-center overflow-hidden mb-2">
                          {prod.imageUrl && !failedImages[prod.id] ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [prod.id]: true,
                                }))
                              }
                              className="w-full h-full object-contain p-2 bg-white group-hover:scale-[1.05] transition-transform duration-300 ease-out"
                            />
                          ) : (
                            <Pill className="w-8 h-8 text-[#0B2545]" />
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-[#0B2545] line-clamp-1 group-hover:text-[#0077B6] transition-colors">
                          {prod.name}
                        </p>
                        <p className="text-xs font-bold text-[#0B2545] tabular-nums mt-0.5">
                          {formatIDR(prod.sellPrice)}
                        </p>
                      </Link>
                    ))}
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-slate-200/90">
                    <span>Click &amp; Collect atau Kurir Lokal</span>
                    <span className="font-semibold text-white">Stok Real-Time</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. KATEGORI PILIHAN -> SOFT ELEVATION CARDS              */}
      {/* ======================================================== */}
      <section className="py-7 px-4 sm:px-6 lg:px-8 bg-white border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0B2545] tracking-tight">
                Kategori Pilihan
              </h2>
              <p className="text-xs text-slate-500">
                Pilih kebutuhan kesehatan sesuai keluhan atau resep dokter
              </p>
            </div>

            <Link
              href="/katalog"
              className="group text-xs font-semibold text-[#0B2545] hover:text-[#00B4D8] inline-flex items-center gap-1 transition-colors"
            >
              <span>Jelajahi Katalog</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {SHOP_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className="rounded-2xl bg-[#F4F8FB] hover:bg-white border border-slate-200/80 hover:border-[#00B4D8]/60 shadow-[0_1px_2px_rgba(11,37,69,0.03)] hover:shadow-[0_10px_24px_-8px_rgba(11,37,69,0.12)] hover:-translate-y-0.5 transition-all duration-200 ease-out p-3.5 flex flex-col items-center justify-center text-center gap-2.5 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-white text-[#0B2545] border border-slate-200/80 group-hover:bg-[#0B2545] group-hover:text-white group-hover:border-[#0B2545] group-hover:scale-105 flex items-center justify-center transition-all duration-200">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-[#0B2545] leading-tight transition-colors">
                    {cat.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. CUPLIKAN STOK POPULER (SOFT DEPTH & MICRO-INTERACTION)*/}
      {/* ======================================================== */}
      <section id="catalog-section" className="py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B2545]/75">
                <Store className="w-4 h-4 text-[#00B4D8]" />
                <span>
                  Stok Cabang: {activeBranch?.shortName ?? "Semarang Tengah"}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0B2545] tracking-tight mt-0.5">
                Stok Populer
              </h2>
            </div>

            <Link
              href="/katalog"
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#0B2545] text-[#0B2545] hover:text-white border border-slate-200 hover:border-[#0B2545] shadow-sm hover:shadow-md font-semibold text-xs sm:text-sm transition-all duration-200 self-start sm:self-auto"
            >
              <span>Lihat Semua Katalog</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200/70 shadow-sm animate-pulse space-y-3"
                >
                  <div className="aspect-square bg-slate-100 rounded-xl" />
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                  <div className="h-9 bg-slate-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {popularProducts.map((item, idx) => {
                const classMeta = getProductDisplayMeta(item);
                const stockMeta = getStockDisplayMeta(item.stockQty, item.unit);
                const isOutOfStock = item.stockQty <= 0;
                const justAdded = Boolean(addedIds[item.id]);

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.28,
                      delay: Math.min(idx * 0.035, 0.24),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(11,37,69,0.06)] hover:shadow-[0_14px_30px_-10px_rgba(11,37,69,0.14)] hover:border-[#00B4D8]/60 hover:-translate-y-1 transition-all duration-300 ease-out p-3.5 flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      {/* 1. Foto 1:1 + Badge Golongan di Pojok Kiri Atas */}
                      <div className="relative aspect-square rounded-xl overflow-hidden bg-white border border-slate-100 flex items-center justify-center">
                        {item.imageUrl && !failedImages[item.id] ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-contain p-3 bg-white group-hover:scale-[1.04] transition-transform duration-300 ease-out"
                          />
                        ) : (
                          <Pill className="w-8 h-8 text-[#0B2545]/50" />
                        )}

                        <Badge
                          className={`absolute top-2.5 left-2.5 text-[10px] ${classMeta.badgeClass}`}
                        >
                          {classMeta.glyph ? (
                            <span className="w-3.5 h-3.5 rounded-full bg-[#B91C1C] text-white inline-flex items-center justify-center text-[9px] font-bold">
                              {classMeta.glyph}
                            </span>
                          ) : (
                            <span className={`w-1.5 h-1.5 rounded-full ${classMeta.dotClass}`} />
                          )}
                          {classMeta.label}
                        </Badge>
                      </div>

                      {/* 2 & 3. Nama (maks 2 baris), Kemasan & Info Stok */}
                      <div className="space-y-1">
                        <h3 className="text-xs sm:text-sm font-semibold text-[#0B2545] leading-snug line-clamp-2 min-h-[2.35rem] group-hover:text-[#0077B6] transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-[11px] text-[#475569] truncate">
                          {item.unit}
                        </p>
                        <p className={`text-xs tabular-nums ${stockMeta.className}`}>
                          {stockMeta.label}
                        </p>
                      </div>
                    </div>

                    {/* 4 & 5. Harga + Tombol Aksi Tactile */}
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="text-sm sm:text-base font-bold text-[#0B2545] tabular-nums">
                        {formatIDR(item.sellPrice)}
                      </div>

                      {classMeta.isRx ? (
                        isOutOfStock ? (
                          <Button
                            type="button"
                            disabled
                            className="w-full rounded-xl"
                          >
                            <FileSignature className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unggah Resep</span>
                          </Button>
                        ) : (
                          <Button
                            asChild
                            variant="default"
                            className="w-full rounded-xl"
                          >
                            <Link href={`/unggah-resep?sku=${encodeURIComponent(item.sku)}`}>
                              <FileSignature className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
                              <span>Unggah Resep</span>
                            </Link>
                          </Button>
                        )
                      ) : (
                        <motion.div whileTap={isOutOfStock ? undefined : { scale: 0.96 }}>
                          <Button
                            type="button"
                            disabled={isOutOfStock}
                            variant={justAdded ? "default" : "cta"}
                            onClick={() => handleAddProduct(item)}
                            className={`w-full rounded-xl ${
                              justAdded ? "bg-[#047857] hover:bg-[#047857] text-white" : ""
                            }`}
                          >
                            {justAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ditambahkan</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Keranjang</span>
                              </>
                            )}
                          </Button>
                        </motion.div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Bottom Centered CTA */}
          <div className="pt-2 flex justify-center">
            <Link
              href="/katalog"
              className="group px-6 py-3 rounded-full bg-[#0B2545] hover:bg-[#133B6B] text-white font-semibold text-xs sm:text-sm shadow-sm hover:shadow-md inline-flex items-center gap-2 transition-all duration-200 active:scale-[0.98]"
            >
              <span>Lihat Semua Katalog ({products.length} Produk)</span>
              <ArrowRight className="w-4 h-4 text-[#00B4D8] transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
