"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Link2,
  MessageCircle,
  Minus,
  PackageSearch,
  Pill,
  Plus,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import {
  findProductBySlug,
  getProductDetailMeta,
  toProductSlug,
} from "@/lib/product-details";

interface ProductDetailViewProps {
  slug: string;
}

export function ProductDetailView({ slug }: ProductDetailViewProps) {
  const router = useRouter();
  const {
    products,
    loadingProducts,
    activeBranch,
    addToCart,
    showToast,
  } = useHopeCare();

  const product = useMemo(
    () => findProductBySlug(products, slug),
    [products, slug]
  );

  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Reset qty when switching product or active branch stock changes
  useEffect(() => {
    setQty(1);
    setImageError(false);
  }, [slug, activeBranch?.id]);

  useEffect(() => {
    if (product && product.stockQty > 0 && qty > product.stockQty) {
      setQty(product.stockQty);
    }
  }, [product, qty]);

  if (loadingProducts && !product) {
    return (
      <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-white/10 animate-pulse mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 aspect-square rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 animate-pulse" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-7 w-3/4 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
              <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
              <div className="h-8 w-1/3 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
              <div className="h-32 w-full rounded-xl bg-slate-200/60 dark:bg-white/5 animate-pulse" />
            </div>
            <div className="lg:col-span-3 h-64 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-16 px-4">
        <div className="max-w-md mx-auto rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-[#0B57D0] dark:text-blue-400 mx-auto flex items-center justify-center">
            <PackageSearch className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white">
            Produk tidak ditemukan
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Produk yang Anda cari tidak tersedia di katalog cabang aktif.
          </p>
          <div className="pt-2">
            <Link
              href="/katalog"
              className="inline-flex items-center justify-center rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold px-5 py-2.5 transition-colors"
            >
              Kembali ke Katalog
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const meta = getProductDetailMeta(product);
  const canonicalSlug = toProductSlug(product.name);
  const isOutOfStock = product.stockQty <= 0;
  const subtotal = product.sellPrice * qty;

  const handleAddToCart = () => {
    if (isOutOfStock || meta.isRx) return;
    const ok = addToCart(
      {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        brand: product.brand,
        unit: product.unit,
        drugClassification: product.drugClassification,
        imageUrl: product.imageUrl,
        sellPrice: product.sellPrice,
        stockQty: product.stockQty,
      },
      qty,
      { openDrawer: false }
    );
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
    }
  };

  const handleBuyNow = () => {
    if (isOutOfStock || meta.isRx) return;
    const ok = addToCart(
      {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        brand: product.brand,
        unit: product.unit,
        drugClassification: product.drugClassification,
        imageUrl: product.imageUrl,
        sellPrice: product.sellPrice,
        stockQty: product.stockQty,
      },
      qty,
      { openDrawer: false }
    );
    if (ok) {
      router.push("/checkout");
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Tautan produk disalin", "success");
    } catch {
      showToast("Gagal menyalin tautan produk", "error");
    }
  };

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-slate-500 dark:text-slate-400 mb-6 flex items-center flex-wrap gap-1.5"
        >
          <Link
            href="/"
            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
          >
            Beranda
          </Link>
          <span>/</span>
          <Link
            href="/katalog"
            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
          >
            Katalog
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {product.name}
          </span>
        </nav>

        {/* 3-Column Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT (lg:col-span-4): Square Product Image Card */}
          <div className="lg:col-span-4">
            <div className="aspect-square rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-6 flex items-center justify-center relative overflow-hidden">
              {meta.isRx && (
                <span className="absolute top-3.5 left-3.5 rounded-md bg-rose-50 dark:bg-rose-950/70 border border-rose-100 dark:border-rose-800/60 text-rose-600 dark:text-rose-300 text-[11px] font-bold px-2 py-0.5 leading-none">
                  Rx
                </span>
              )}

              {product.imageUrl && !imageError ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  onError={() => setImageError(true)}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <Pill
                  className="w-14 h-14 text-slate-300 dark:text-slate-600"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          {/* CENTER (lg:col-span-5): Product Info & Detail */}
          <div className="lg:col-span-5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
              {product.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {meta.kemasan} · {meta.kategori}
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-4 tabular-nums">
              {formatIDR(product.sellPrice)}
            </p>

            {/* Single Tab: Detail Produk */}
            <div className="mt-6 border-b border-slate-200/80 dark:border-white/10">
              <span className="inline-block border-b-2 border-[#0B57D0] text-sm font-semibold text-[#0B57D0] dark:text-blue-400 pb-2.5 -mb-px">
                Detail Produk
              </span>
            </div>

            {/* Key-Value Details */}
            <dl className="mt-5 space-y-3 text-sm">
              <div className="grid grid-cols-12 gap-3">
                <dt className="col-span-4 text-slate-500 dark:text-slate-400">
                  {meta.isMedicalDevice ? "Satuan" : "Kemasan"}
                </dt>
                <dd className="col-span-8 font-medium text-slate-900 dark:text-slate-100">
                  {meta.kemasan}
                </dd>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <dt className="col-span-4 text-slate-500 dark:text-slate-400">
                  {meta.isMedicalDevice ? "Cara Penggunaan" : "Dosis"}
                </dt>
                <dd className="col-span-8 font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  {meta.isMedicalDevice
                    ? meta.caraPenggunaan
                    : meta.aturanPakai}
                </dd>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <dt className="col-span-4 text-slate-500 dark:text-slate-400">
                  {meta.isMedicalDevice ? "Kategori" : "Golongan"}
                </dt>
                <dd className="col-span-8 font-medium text-slate-900 dark:text-slate-100">
                  {meta.golonganLabel}
                </dd>
              </div>
            </dl>

            {/* Deskripsi */}
            <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-white/10">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Deskripsi
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-2">
                {meta.deskripsi}
              </p>
            </div>
          </div>

          {/* RIGHT (lg:col-span-3): Sticky Action Card */}
          <aside className="lg:col-span-3">
            <div className="sticky top-28 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
              {meta.isRx ? (
                /* KONDISI RX */
                <div className="space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Obat Resep Dokter
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1.5">
                      Produk ini memerlukan resep dokter yang valid.
                    </p>
                  </div>

                  {isOutOfStock ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-slate-100 dark:bg-white/5 text-slate-400 text-sm font-semibold py-2.5 cursor-not-allowed"
                    >
                      Stok Habis
                    </button>
                  ) : (
                    <Link
                      href={`/unggah-resep?sku=${encodeURIComponent(product.sku)}`}
                      className="w-full rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-sm font-semibold py-2.5 px-4 flex items-center justify-center transition-colors"
                    >
                      Unggah Resep
                    </Link>
                  )}
                </div>
              ) : (
                /* KONDISI NON-RX */
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Atur Jumlah
                  </h2>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-3 rounded-lg bg-slate-100/90 dark:bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <button
                        type="button"
                        disabled={isOutOfStock || qty <= 1}
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Kurangi jumlah"
                        className="disabled:opacity-35 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="tabular-nums min-w-[18px] text-center font-semibold text-slate-900 dark:text-white">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={isOutOfStock || qty >= product.stockQty}
                        onClick={() =>
                          setQty((q) => Math.min(product.stockQty, q + 1))
                        }
                        aria-label="Tambah jumlah"
                        className="disabled:opacity-35 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <span
                      className={`text-xs tabular-nums ${
                        isOutOfStock
                          ? "font-semibold text-rose-600 dark:text-rose-400"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {isOutOfStock ? "Stok habis" : `Stok: ${product.stockQty}`}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Subtotal
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatIDR(subtotal)}
                    </span>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={handleAddToCart}
                      className={`w-full rounded-xl py-2.5 px-4 text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        isOutOfStock
                          ? "bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
                          : justAdded
                          ? "bg-emerald-600 text-white"
                          : "bg-[#0B57D0] hover:bg-[#0947AD] text-white cursor-pointer"
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Ditambahkan</span>
                        </>
                      ) : (
                        <span>+ Keranjang</span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={handleBuyNow}
                      className={`w-full rounded-xl py-2.5 px-4 text-sm font-semibold border transition-colors ${
                        isOutOfStock
                          ? "border-slate-200 dark:border-white/10 text-slate-400 cursor-not-allowed"
                          : "border-[#0B57D0] text-[#0B57D0] dark:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-[#0B57D0]/15 cursor-pointer"
                      }`}
                    >
                      Beli Langsung
                    </button>
                  </div>
                </div>
              )}

              {/* Footer Card: Tanya Apoteker & Bagikan */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/10 grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-white/10 text-xs">
                <Link
                  href={`/konsultasi?produk=${encodeURIComponent(canonicalSlug)}`}
                  className="inline-flex items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0B57D0] dark:hover:text-blue-400 font-medium transition-colors pr-2"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Tanya Apoteker</span>
                </Link>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0B57D0] dark:hover:text-blue-400 font-medium transition-colors pl-2 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Bagikan</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
