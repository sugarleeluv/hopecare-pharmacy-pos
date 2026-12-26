"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  X,
  SlidersHorizontal,
  Pill,
  Check,
  PackageSearch,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { matchesSymptomFilter } from "@/lib/catalog";
import { toProductSlug } from "@/lib/product-details";
import type { CatalogProductDTO } from "@/types/hopecare";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

type SortOption = "relevant" | "price_asc" | "price_desc";

const CATALOG_SYMPTOM_ITEMS = [
  { key: "demam", label: "Demam & Nyeri" },
  { key: "batuk", label: "Batuk & Flu" },
  { key: "maag", label: "Lambung & Pencernaan" },
  { key: "alergi", label: "Alergi" },
  { key: "vitamin", label: "Vitamin & Suplemen" },
  { key: "hipertensi", label: "Hipertensi" },
] as const;

export function CatalogView() {
  const searchParams = useSearchParams();
  const {
    products,
    loadingProducts,
    addToCart,
    catalogSearch,
    setCatalogSearch,
  } = useHopeCare();

  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("relevant");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach(clearTimeout);
    };
  }, []);

  // Sync URL query params (?q=, ?gejala=, ?kategori=)
  const qParam = searchParams.get("q");
  const gejalaParam = searchParams.get("gejala");
  const kategoriParam = searchParams.get("kategori");

  useEffect(() => {
    if (qParam !== null) {
      setCatalogSearch(qParam);
    }
  }, [qParam, setCatalogSearch]);

  useEffect(() => {
    if (gejalaParam) {
      const parsed = gejalaParam
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => CATALOG_SYMPTOM_ITEMS.some((f) => f.key === s));
      setSelectedSymptoms(parsed);
    } else if (gejalaParam === null && kategoriParam) {
      setSelectedSymptoms([]);
    }
  }, [gejalaParam, kategoriParam]);

  useEffect(() => {
    if (kategoriParam && kategoriParam !== "Semua Produk") {
      setSelectedCategory(kategoriParam);
    } else if (kategoriParam === null && gejalaParam) {
      setSelectedCategory(null);
    }
  }, [kategoriParam, gejalaParam]);

  const toggleSymptom = (key: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleResetAll = () => {
    setCatalogSearch("");
    setSelectedSymptoms([]);
    setSelectedCategory(null);
    setOnlyInStock(false);
    setSortBy("relevant");
  };

  const filteredAndSortedProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();

    const filtered = products.filter((item) => {
      if (onlyInStock && item.stockQty <= 0) {
        return false;
      }

      if (selectedCategory && item.category !== selectedCategory) {
        return false;
      }

      if (
        selectedSymptoms.length > 0 &&
        !selectedSymptoms.some((sym) => matchesSymptomFilter(item, sym))
      ) {
        return false;
      }

      if (q) {
        const matchesText =
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.indication.toLowerCase().includes(q) ||
          item.symptomTags.some((t) => t.toLowerCase().includes(q));
        if (!matchesText) return false;
      }

      return true;
    });

    if (sortBy === "price_asc") {
      return [...filtered].sort((a, b) => a.sellPrice - b.sellPrice);
    }
    if (sortBy === "price_desc") {
      return [...filtered].sort((a, b) => b.sellPrice - a.sellPrice);
    }

    if (q) {
      return [...filtered].sort((a, b) => {
        const aNameMatch = a.name.toLowerCase().includes(q) ? 1 : 0;
        const bNameMatch = b.name.toLowerCase().includes(q) ? 1 : 0;
        if (bNameMatch !== aNameMatch) return bNameMatch - aNameMatch;
        return b.stockQty - a.stockQty;
      });
    }

    return filtered;
  }, [
    products,
    catalogSearch,
    selectedCategory,
    selectedSymptoms,
    onlyInStock,
    sortBy,
  ]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];

    if (catalogSearch.trim()) {
      chips.push({
        id: "q",
        label: `Cari: "${catalogSearch.trim()}"`,
        onRemove: () => setCatalogSearch(""),
      });
    }

    if (selectedCategory) {
      chips.push({
        id: `cat-${selectedCategory}`,
        label: selectedCategory,
        onRemove: () => setSelectedCategory(null),
      });
    }

    for (const symKey of selectedSymptoms) {
      const symLabel =
        CATALOG_SYMPTOM_ITEMS.find((s) => s.key === symKey)?.label ?? symKey;
      chips.push({
        id: `sym-${symKey}`,
        label: symLabel,
        onRemove: () => toggleSymptom(symKey),
      });
    }

    if (onlyInStock) {
      chips.push({
        id: "in-stock",
        label: "Hanya stok tersedia",
        onRemove: () => setOnlyInStock(false),
      });
    }

    return chips;
  }, [
    catalogSearch,
    selectedCategory,
    selectedSymptoms,
    onlyInStock,
    setCatalogSearch,
  ]);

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

  const renderFilterSections = () => (
    <div>
      {/* 1. KELUHAN / GEJALA */}
      <div>
        <h2 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-2.5">
          KELUHAN / GEJALA
        </h2>
        <div className="space-y-2">
          {CATALOG_SYMPTOM_ITEMS.map((sym) => {
            const checked = selectedSymptoms.includes(sym.key);
            return (
              <label
                key={sym.key}
                className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSymptom(sym.key)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-white/20 accent-[#0B57D0] cursor-pointer"
                />
                <span
                  className={
                    checked
                      ? "font-semibold text-[#0B57D0] dark:text-blue-400"
                      : ""
                  }
                >
                  {sym.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2. KETERSEDIAAN */}
      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10">
        <h2 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-2">
          KETERSEDIAAN
        </h2>
        <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
          <span className="text-xs text-slate-600 dark:text-slate-300">
            Hanya stok tersedia
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={onlyInStock}
            onClick={() => setOnlyInStock((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              onlyInStock
                ? "bg-[#0B57D0]"
                : "bg-slate-200 dark:bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                onlyInStock ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </button>
        </label>
      </div>
    </div>
  );

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C]">
      {/* ============================================================ */}
      {/* 1. HEADER KATALOG MENYATU & RINGKAS                          */}
      {/* ============================================================ */}
      <section className="bg-[#F4F8FF] dark:bg-[#0D1526] border-b border-slate-200/50 dark:border-white/5 py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-2">
          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"
          >
            <Link
              href="/"
              className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
            >
              Beranda
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Katalog Obat
            </span>
          </nav>

          {/* Single-Row Title + Search + Sort */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Katalog Obat &amp; Suplemen
              <span className="text-xs text-slate-400 font-normal ml-1.5 tabular-nums">
                ({filteredAndSortedProducts.length} Produk)
              </span>
            </h1>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              {/* Search Bar Compact */}
              <div className="w-full sm:w-80 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3.5 py-1.5 text-xs focus-within:border-[#0B57D0] flex items-center gap-2 transition-colors">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Cari nama obat, merek, atau gejala"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cari nama obat, merek, atau gejala..."
                  className="flex-1 min-w-0 bg-transparent border-0 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch("")}
                    aria-label="Hapus pencarian"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Mobile Filter Button */}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal
                  className="w-3.5 h-3.5 text-[#0B57D0]"
                  aria-hidden="true"
                />
                <span>Filter</span>
                {activeFilterChips.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#0B57D0] text-white text-[10px] font-bold">
                    {activeFilterChips.length}
                  </span>
                )}
              </button>

              {/* Sort Dropdown */}
              <select
                aria-label="Urutkan produk"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium focus:border-[#0B57D0] !outline-none cursor-pointer"
              >
                <option value="relevant">Urutkan: Paling Sesuai</option>
                <option value="price_asc">Urutkan: Harga Terendah</option>
                <option value="price_desc">Urutkan: Harga Tertinggi</option>
              </select>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/15 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`Hapus filter ${chip.label}`}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={handleResetAll}
                className="text-[11px] font-semibold text-[#0B57D0] dark:text-blue-400 hover:underline px-1.5 py-0.5"
              >
                Reset Semua
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Mobile Filter Drawer */}
      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="left" className="p-0 flex flex-col">
          <SheetHeader className="p-5 border-b border-slate-200/80 dark:border-white/10">
            <SheetTitle className="text-sm font-bold text-slate-900 dark:text-white">
              Filter Katalog
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-500">
              Saring berdasarkan keluhan dan ketersediaan stok
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-5">
            {renderFilterSections()}
          </div>
        </SheetContent>
      </Sheet>

      {/* ============================================================ */}
      {/* 2. BODY: SIDEBAR (~185px) + 5-COLUMN COMPACT PRODUCT GRID    */}
      {/* ============================================================ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Minimalist Desktop Sidebar (~185px) */}
          <aside className="hidden lg:block w-[185px] shrink-0 sticky top-24 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)]">
            {renderFilterSections()}
          </aside>

          {/* Compact 5-Column Product Grid */}
          <div className="flex-1 w-full min-w-0">
            {loadingProducts ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5 mt-2">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10 p-2.5 animate-pulse space-y-2"
                  >
                    <div className="h-[85px] bg-slate-100 dark:bg-white/5 rounded-lg" />
                    <div className="h-3.5 bg-slate-200 dark:bg-white/10 rounded w-4/5" />
                    <div className="h-2.5 bg-slate-100 dark:bg-white/5 rounded w-1/2" />
                    <div className="h-4 bg-slate-200 dark:bg-white/10 rounded w-2/3" />
                    <div className="h-7 bg-slate-100 dark:bg-white/5 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : filteredAndSortedProducts.length === 0 ? (
              <div className="py-14 text-center rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10 p-8 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-[#0B57D0] dark:text-blue-400 mx-auto flex items-center justify-center">
                  <PackageSearch className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                  Tidak ada obat yang cocok
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Ubah kata kunci pencarian atau reset filter keluhan yang
                  dipilih.
                </p>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center justify-center rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold px-5 py-2 transition-colors"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5 mt-2">
                {filteredAndSortedProducts.map((item) => {
                  const isRx = item.drugClassification === "keras";
                  const isOutOfStock = item.stockQty <= 0;
                  const justAdded = Boolean(addedIds[item.id]);
                  const detailHref = `/katalog/${toProductSlug(item.name)}`;

                  return (
                    <article
                      key={item.id}
                      className="group rounded-xl bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10 p-2.5 shadow-[0_2px_8px_rgba(15,23,42,0.03)] hover:shadow-[0_8px_20px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:border-[#0B57D0]/30 transition-all flex flex-col justify-between"
                    >
                      <div>
                        {/* Foto Produk Compact (h-[85px]) — Klik ke Detail Produk */}
                        <Link
                          href={detailHref}
                          className="relative rounded-lg bg-slate-50/80 dark:bg-white/5 p-2 flex items-center justify-center overflow-hidden h-[85px]"
                        >
                          {item.imageUrl && !failedImages[item.id] ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="object-contain max-h-full w-auto group-hover:scale-[1.03] transition-transform duration-200"
                            />
                          ) : (
                            <Pill
                              className="w-6 h-6 text-slate-300 dark:text-slate-600"
                              aria-hidden="true"
                            />
                          )}

                          {/* Badge Rx HANYA untuk Obat Keras */}
                          {isRx && (
                            <span className="absolute top-1.5 left-1.5 rounded bg-rose-50 dark:bg-rose-950/70 border border-rose-100 dark:border-rose-800/60 text-rose-600 dark:text-rose-300 text-[9px] font-bold px-1.5 py-0.5 leading-none">
                              Rx
                            </span>
                          )}
                        </Link>

                        {/* Detail Produk Padat */}
                        <Link href={detailHref} className="block mt-1.5">
                          <h3 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#0B57D0] dark:group-hover:text-blue-400 line-clamp-1 leading-snug transition-colors">
                            {item.name}
                          </h3>
                        </Link>
                        <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                          {item.unit}
                        </p>
                        {isOutOfStock && (
                          <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                            Stok habis
                          </p>
                        )}
                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                          {formatIDR(item.sellPrice)}
                        </p>
                      </div>

                      {/* Tombol Aksi Compact (~32px) */}
                      {isRx ? (
                        isOutOfStock ? (
                          <button
                            type="button"
                            disabled
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 w-full rounded-lg py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
                          >
                            Unggah Resep
                          </button>
                        ) : (
                          <Link
                            href={`/unggah-resep?sku=${encodeURIComponent(item.sku)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 w-full rounded-lg py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 bg-blue-50/40 dark:bg-blue-500/10 border border-[#0B57D0]/30 hover:bg-[#0B57D0] text-[#0B57D0] dark:text-blue-400 hover:text-white transition-colors"
                          >
                            Unggah Resep
                          </Link>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddProduct(item);
                          }}
                          className={`mt-2 w-full rounded-lg py-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                            isOutOfStock
                              ? "bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
                              : justAdded
                              ? "bg-emerald-600 text-white"
                              : "bg-[#0B57D0] hover:bg-[#0947AD] text-white"
                          }`}
                        >
                          {justAdded ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Ditambahkan</span>
                            </>
                          ) : (
                            <span>+ Keranjang</span>
                          )}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
