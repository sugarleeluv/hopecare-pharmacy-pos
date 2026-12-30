"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  Search,
  X,
  SlidersHorizontal,
  Pill,
  LayoutGrid,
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
    <div className="space-y-5">
      {/* 1. KELUHAN / GEJALA */}
      <div>
        <h2 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-3">
          Keluhan / Gejala
        </h2>
        <div className="space-y-1.5">
          {CATALOG_SYMPTOM_ITEMS.map((sym) => {
            const checked = selectedSymptoms.includes(sym.key);
            return (
              <label
                key={sym.key}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs cursor-pointer select-none transition-all ${
                  checked
                    ? "bg-[#EBF2FE] dark:bg-blue-500/20 text-[#0B57D0] dark:text-blue-300 font-bold shadow-[inset_0_2px_5px_rgba(11,87,208,0.14),0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]"
                    : "text-slate-600 dark:text-slate-300 hover:bg-[#F4F8FF] dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white font-medium"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSymptom(sym.key)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-white/20 accent-[#0B57D0] cursor-pointer"
                />
                <span>{sym.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2. KETERSEDIAAN */}
      <div className="pt-4 border-t border-slate-200/70 dark:border-white/10">
        <h2 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-3">
          Ketersediaan
        </h2>
        <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#F4F8FF] dark:bg-white/5 shadow-[inset_0_2px_4px_rgba(11,87,208,0.08)] cursor-pointer select-none">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Hanya stok tersedia
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={onlyInStock}
            onClick={() => setOnlyInStock((v) => !v)}
            className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-all shadow-[inset_0_2px_4px_rgba(15,23,42,0.18)] ${
              onlyInStock
                ? "bg-[#0B57D0]"
                : "bg-slate-200 dark:bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-[0_2px_5px_rgba(15,23,42,0.22)] transition-transform ${
                onlyInStock ? "translate-x-5" : "translate-x-1"
              }`}
            />
          </button>
        </label>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex-1 flex flex-col bg-[var(--surface-canvas)] dark:bg-[#0A0F1C]">
        {/* ============================================================ */}
        {/* 1. 3D CLAYMORPHISM HERO HEADER BAND                          */}
        {/* ============================================================ */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0B3D91] via-[#0B57D0] to-[#1D6FF2] dark:from-[#071633] dark:via-[#0B234D] dark:to-[#10306B] text-white pt-8 sm:pt-10 pb-14 px-4 sm:px-6 lg:px-8">
          {/* Soft Tactile Clay Ambient Highlights */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full bg-sky-300/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 right-10 w-80 h-80 rounded-full bg-white/15 blur-3xl"
          />

          <div className="relative z-10 max-w-7xl mx-auto space-y-4">
            {/* Breadcrumbs */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-white/75"
            >
              <Link
                href="/"
                className="hover:text-white transition-colors font-medium"
              >
                Beranda
              </Link>
              <span>/</span>
              <span className="font-semibold text-white">Katalog Obat</span>
            </nav>

            {/* Title + Controls + Floating 3D Clay Illustration */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-center gap-3.5 sm:gap-4">
                <motion.div
                  animate={{ y: [0, -5, 0] }}
                  transition={{
                    duration: 4.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="flex w-12 h-12 sm:w-14 sm:h-14 rounded-[18px] sm:rounded-[20px] bg-white/15 backdrop-blur-md border border-white/25 text-white items-center justify-center shrink-0 shadow-[0_14px_28px_-8px_rgba(7,22,51,0.45),inset_0_2px_4px_rgba(255,255,255,0.35)]"
                >
                  <LayoutGrid className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-xs" aria-hidden="true" />
                </motion.div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-[0_2px_8px_rgba(7,22,51,0.28)]">
                    Katalog Obat &amp; Suplemen
                  </h1>
                  <p className="text-xs sm:text-sm text-white/85 mt-1">
                    Obat asli berizin BPOM dengan stok real-time dari cabang HopeCare pilihan Anda.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                {/* Tactile Clay Search Pill */}
                <div className="w-full sm:w-80 rounded-full bg-white/95 dark:bg-[#11192B]/95 border border-white/80 dark:border-white/15 px-4 py-2.5 text-xs shadow-[0_12px_26px_-8px_rgba(7,22,51,0.38),inset_0_2px_4px_rgba(255,255,255,0.9)] flex items-center gap-2 transition-all focus-within:ring-2 focus-within:ring-white/70">
                  <Search
                    className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Cari nama obat, merek, atau gejala"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Cari nama obat, merek, atau gejala..."
                    className="flex-1 min-w-0 bg-transparent border-0 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0"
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
                  className="lg:hidden rounded-full bg-white/95 dark:bg-[#11192B]/95 border border-white/80 dark:border-white/15 px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 shadow-[0_10px_22px_-8px_rgba(7,22,51,0.35),inset_0_2px_4px_rgba(255,255,255,0.9)] inline-flex items-center gap-1.5"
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

                {/* Tactile Clay Sort Pill */}
                <select
                  aria-label="Urutkan produk"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-full bg-white/95 dark:bg-[#11192B]/95 border border-white/80 dark:border-white/15 px-4 py-2.5 text-base sm:text-xs text-slate-800 dark:text-slate-100 font-semibold shadow-[0_12px_26px_-8px_rgba(7,22,51,0.35),inset_0_2px_4px_rgba(255,255,255,0.9)] !outline-none cursor-pointer"
                >
                  <option value="relevant">Urutkan: Paling Sesuai</option>
                  <option value="price_asc">Urutkan: Harga Terendah</option>
                  <option value="price_desc">Urutkan: Harga Tertinggi</option>
                </select>
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeFilterChips.map((chip) => (
                  <span
                    key={chip.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 text-[11px] font-semibold text-white"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`Hapus filter ${chip.label}`}
                      className="text-white/80 hover:text-white"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="text-[11px] font-bold text-white/90 hover:text-white underline px-2 py-1"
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
        {/* 2. ROUNDED CLAY SHEET: SCULPTED SIDEBAR + 3D CLAY GRID       */}
        {/* ============================================================ */}
        <div className="-mt-7 relative z-10 flex-1 rounded-t-[28px] bg-[#F3F6FB] dark:bg-[#0A0F1C] border-t border-white/70 dark:border-white/10 shadow-[0_-10px_30px_-10px_rgba(7,22,51,0.16)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col lg:flex-row gap-6 items-start">
              {/* Sculpted 3D Clay Sidebar */}
              <aside className="hidden lg:block w-[220px] shrink-0 sticky top-24 rounded-[26px] bg-white dark:bg-[#11192B] border border-white/90 dark:border-white/10 p-5 shadow-[0_14px_32px_-12px_rgba(11,87,208,0.14),0_4px_12px_-4px_rgba(15,23,42,0.05),inset_0_2px_4px_rgba(255,255,255,0.95)] dark:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.08)]">
                {renderFilterSections()}
              </aside>

              {/* 5-Column Tactile 3D Clay Product Grid */}
              <div className="flex-1 w-full min-w-0">
                {loadingProducts ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="rounded-[24px] bg-white dark:bg-[#11192B] border border-white/90 dark:border-white/10 p-3.5 shadow-[0_10px_24px_-10px_rgba(11,87,208,0.1)] animate-pulse space-y-2.5"
                      >
                        <div className="h-[104px] bg-[#EBF2FE] dark:bg-white/5 rounded-2xl" />
                        <div className="h-3.5 bg-slate-200 dark:bg-white/10 rounded-full w-4/5" />
                        <div className="h-2.5 bg-slate-100 dark:bg-white/5 rounded-full w-1/2" />
                        <div className="h-4 bg-slate-200 dark:bg-white/10 rounded-full w-2/3" />
                        <div className="h-8 bg-slate-100 dark:bg-white/5 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : filteredAndSortedProducts.length === 0 ? (
                  <div className="py-16 text-center rounded-[28px] bg-white dark:bg-[#11192B] border border-white/90 dark:border-white/10 p-8 space-y-3 shadow-[0_16px_36px_-14px_rgba(11,87,208,0.14),inset_0_2px_4px_rgba(255,255,255,0.95)]">
                    <div className="w-14 h-14 rounded-[20px] bg-[#EBF2FE] dark:bg-blue-500/15 text-[#0B57D0] dark:text-blue-400 mx-auto flex items-center justify-center shadow-[inset_0_3px_6px_rgba(11,87,208,0.12)]">
                      <PackageSearch className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                      Tidak ada obat yang cocok
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      Ubah kata kunci pencarian atau reset filter keluhan yang
                      dipilih.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="inline-flex items-center justify-center rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold px-6 py-2.5 shadow-[0_8px_18px_-6px_rgba(11,87,208,0.5),inset_0_2px_3px_rgba(255,255,255,0.3)] transition-all active:scale-[0.97]"
                    >
                      Reset Filter
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
                    {filteredAndSortedProducts.map((item) => {
                      const isRx = item.drugClassification === "keras";
                      const isOutOfStock = item.stockQty <= 0;
                      const justAdded = Boolean(addedIds[item.id]);
                      const detailHref = `/katalog/${toProductSlug(item.name)}`;

                      return (
                        <motion.article
                          key={item.id}
                          whileHover={{ y: -5 }}
                          transition={{
                            duration: 0.18,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="group rounded-[24px] bg-white dark:bg-[#11192B] border border-white/90 dark:border-white/10 p-3 shadow-[0_12px_28px_-12px_rgba(11,87,208,0.14),0_4px_10px_-4px_rgba(15,23,42,0.05),inset_0_2px_4px_rgba(255,255,255,0.95)] hover:shadow-[0_20px_38px_-12px_rgba(11,87,208,0.22),inset_0_2px_6px_rgba(255,255,255,1)] dark:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.08)] hover:border-[#0B57D0]/30 transition-colors flex flex-col justify-between"
                        >
                          <div>
                            {/* Recessed 3D Clay Image Well */}
                            <Link
                              href={detailHref}
                              prefetch={true}
                              className="relative rounded-[18px] bg-gradient-to-b from-[#F4F8FF] to-[#EBF2FE] dark:from-[#192338] dark:to-[#131C2E] shadow-[inset_0_3px_8px_rgba(11,87,208,0.09),inset_0_-2px_4px_rgba(255,255,255,0.85)] dark:shadow-[inset_0_3px_8px_rgba(0,0,0,0.35)] p-3 flex items-center justify-center overflow-hidden h-[106px]"
                            >
                              {item.imageUrl && !failedImages[item.id] ? (
                                <Image
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fill
                                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                                  onError={() =>
                                    setFailedImages((prev) => ({
                                      ...prev,
                                      [item.id]: true,
                                    }))
                                  }
                                  className="object-contain p-2.5 drop-shadow-[0_6px_10px_rgba(15,23,42,0.12)] group-hover:scale-105 transition-transform duration-200"
                                />
                              ) : (
                                <Pill
                                  className="w-7 h-7 text-slate-300 dark:text-slate-600"
                                  aria-hidden="true"
                                />
                              )}

                              {/* Tactile Clay Rx Pill */}
                              {isRx && (
                                <span className="absolute top-2 left-2 rounded-full bg-rose-600 text-white text-[9.5px] font-extrabold px-2 py-0.5 leading-none shadow-[0_4px_10px_-2px_rgba(225,29,72,0.45),inset_0_1px_2px_rgba(255,255,255,0.35)]">
                                  Rx
                                </span>
                              )}
                            </Link>

                            {/* Product Copy */}
                            <Link href={detailHref} prefetch={true} className="block mt-2.5 px-0.5">
                              <h3 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B57D0] dark:group-hover:text-blue-400 line-clamp-1 leading-snug transition-colors">
                                {item.name}
                              </h3>
                            </Link>
                            <p className="text-[10.5px] text-slate-400 mt-0.5 px-0.5 truncate">
                              {item.unit}
                            </p>
                            {isOutOfStock && (
                              <p className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5 px-0.5">
                                Stok habis
                              </p>
                            )}
                            <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5 px-0.5 tabular-nums">
                              {formatIDR(item.sellPrice)}
                            </p>
                          </div>

                          {/* Tactile 3D Clay Pill Action Button */}
                          {isRx ? (
                            isOutOfStock ? (
                              <button
                                type="button"
                                disabled
                                onClick={(e) => e.stopPropagation()}
                                className="mt-3 w-full rounded-full py-2 text-[11px] font-bold flex items-center justify-center gap-1 bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
                              >
                                Unggah Resep
                              </button>
                            ) : (
                              <Link
                                href={`/unggah-resep?sku=${encodeURIComponent(item.sku)}`}
                                prefetch={true}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-3 w-full rounded-full py-2 text-[11px] font-bold flex items-center justify-center gap-1 bg-[#EBF2FE] dark:bg-blue-500/15 hover:bg-[#0B57D0] text-[#0B57D0] dark:text-blue-300 hover:text-white shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_4px_10px_-4px_rgba(11,87,208,0.22)] hover:shadow-[0_8px_16px_-4px_rgba(11,87,208,0.45)] active:scale-[0.97] transition-all"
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
                              className={`mt-3 w-full rounded-full py-2 text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-[0.97] ${
                                isOutOfStock
                                  ? "bg-slate-100 dark:bg-white/5 text-slate-400 cursor-not-allowed"
                                  : justAdded
                                  ? "bg-emerald-600 text-white shadow-[0_8px_16px_-4px_rgba(5,150,105,0.45),inset_0_2px_3px_rgba(255,255,255,0.3)]"
                                  : "bg-[#0B57D0] hover:bg-[#0947AD] text-white shadow-[0_8px_16px_-5px_rgba(11,87,208,0.48),inset_0_2px_3px_rgba(255,255,255,0.3)]"
                              }`}
                            >
                              {justAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Ditambahkan</span>
                                </>
                              ) : (
                                <span>+ Keranjang</span>
                              )}
                            </button>
                          )}
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
