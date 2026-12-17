"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  X,
  Store,
  ChevronRight,
  SlidersHorizontal,
  Pill,
  Plus,
  Check,
  FileSignature,
  PackageSearch,
  ArrowUpDown,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import {
  SYMPTOM_FILTERS,
  CLASSIFICATION_FILTERS,
  matchesSymptomFilter,
  getProductDisplayMeta,
  getStockDisplayMeta,
  type DrugClassificationKey,
} from "@/lib/catalog";
import type { CatalogProductDTO } from "@/types/hopecare";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

type SortOption = "relevant" | "price_asc" | "price_desc";

export function CatalogView() {
  const searchParams = useSearchParams();
  const {
    activeBranch,
    products,
    loadingProducts,
    addToCart,
    catalogSearch,
    setCatalogSearch,
  } = useHopeCare();

  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [selectedClassifications, setSelectedClassifications] = useState<
    DrugClassificationKey[]
  >([]);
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

  // Sync URL query params (?q=, ?gejala=, ?kategori=, ?golongan=)
  const qParam = searchParams.get("q");
  const gejalaParam = searchParams.get("gejala");
  const kategoriParam = searchParams.get("kategori");
  const golonganParam = searchParams.get("golongan");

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
        .filter((s) => SYMPTOM_FILTERS.some((f) => f.key === s));
      setSelectedSymptoms(parsed);
    } else if (gejalaParam === null && (kategoriParam || golonganParam)) {
      setSelectedSymptoms([]);
    }
  }, [gejalaParam, kategoriParam, golonganParam]);

  useEffect(() => {
    if (kategoriParam && kategoriParam !== "Semua Produk") {
      setSelectedCategory(kategoriParam);
    } else if (kategoriParam === null && (gejalaParam || golonganParam)) {
      setSelectedCategory(null);
    }
  }, [kategoriParam, gejalaParam, golonganParam]);

  useEffect(() => {
    if (golonganParam) {
      const validKeys: DrugClassificationKey[] = ["bebas", "bebas_terbatas", "keras"];
      const parsed = golonganParam
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s): s is DrugClassificationKey =>
          validKeys.includes(s as DrugClassificationKey)
        );
      setSelectedClassifications(parsed);
    } else if (golonganParam === null && (gejalaParam || kategoriParam)) {
      setSelectedClassifications([]);
    }
  }, [golonganParam, gejalaParam, kategoriParam]);

  const toggleSymptom = (key: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const toggleClassification = (key: DrugClassificationKey) => {
    setSelectedClassifications((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleResetAll = () => {
    setCatalogSearch("");
    setSelectedSymptoms([]);
    setSelectedClassifications([]);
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
        selectedClassifications.length > 0 &&
        !selectedClassifications.includes(item.drugClassification)
      ) {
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

    // "relevant": keep in-stock items prioritized if query matches name first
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
    selectedClassifications,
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
        label: `Kategori: ${selectedCategory}`,
        onRemove: () => setSelectedCategory(null),
      });
    }

    for (const symKey of selectedSymptoms) {
      const symLabel =
        SYMPTOM_FILTERS.find((s) => s.key === symKey)?.label ?? symKey;
      chips.push({
        id: `sym-${symKey}`,
        label: symLabel,
        onRemove: () => toggleSymptom(symKey),
      });
    }

    for (const clsKey of selectedClassifications) {
      const clsLabel =
        CLASSIFICATION_FILTERS.find((c) => c.key === clsKey)?.label ?? clsKey;
      chips.push({
        id: `cls-${clsKey}`,
        label: clsLabel,
        onRemove: () => toggleClassification(clsKey),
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
    selectedClassifications,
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
    <div className="space-y-6">
      {/* 1. Keluhan / Gejala */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B2545]">
          Keluhan / Gejala
        </h3>
        <div className="space-y-2">
          {SYMPTOM_FILTERS.map((sym) => {
            const checked = selectedSymptoms.includes(sym.key);
            return (
              <label
                key={sym.key}
                className="flex items-center gap-2.5 text-xs text-slate-700 hover:text-[#0B2545] cursor-pointer select-none py-0.5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSymptom(sym.key)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B2545] focus:ring-[#00B4D8]"
                />
                <span className={checked ? "font-semibold text-[#0B2545]" : ""}>
                  {sym.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2. Golongan Obat */}
      <div className="pt-5 border-t border-slate-200/80 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B2545]">
          Golongan Obat
        </h3>
        <div className="space-y-2">
          {CLASSIFICATION_FILTERS.map((cls) => {
            const checked = selectedClassifications.includes(cls.key);
            return (
              <label
                key={cls.key}
                className="flex items-center gap-2.5 text-xs text-slate-700 hover:text-[#0B2545] cursor-pointer select-none py-0.5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleClassification(cls.key)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B2545] focus:ring-[#00B4D8]"
                />
                <span className={`w-2 h-2 rounded-full shrink-0 ${cls.dotClass}`} />
                <span className={checked ? "font-semibold text-[#0B2545]" : ""}>
                  {cls.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 3. Ketersediaan */}
      <div className="pt-5 border-t border-slate-200/80 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B2545]">
          Ketersediaan
        </h3>
        <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
          <span className="text-xs text-slate-700 font-medium">
            Hanya tampilkan stok tersedia
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={onlyInStock}
            onClick={() => setOnlyInStock((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              onlyInStock ? "bg-[#00B4D8]" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                onlyInStock ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </label>
      </div>
    </div>
  );

  return (
    <main className="flex-1 bg-[#F4F8FB] py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* ======================================================== */}
        {/* HEADER KATALOG                                           */}
        {/* ======================================================== */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4">
          {/* Top Bar: Breadcrumb & Active Branch Badge */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-slate-500"
            >
              <Link href="/" className="hover:text-[#0B2545] font-medium transition">
                Beranda
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-semibold text-[#0B2545]">Katalog Obat</span>
            </nav>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F8FB] border border-slate-200 text-xs font-semibold text-[#0B2545]">
              <Store className="w-3.5 h-3.5 text-[#00B4D8]" />
              <span>
                Stok Cabang: {activeBranch?.shortName ?? "Semarang Tengah"}
              </span>
            </div>
          </div>

          {/* Search Bar + Sort Dropdown + Mobile Filter Toggle */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#0B2545]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <Input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Cari nama obat, merek, atau gejala di katalog..."
                className="pl-10 pr-9 h-10 bg-[#F4F9FC] focus:bg-white text-xs sm:text-sm"
              />
              {catalogSearch && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch("")}
                  aria-label="Hapus kata kunci"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0B2545]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {/* Mobile Filter Toggle */}
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden flex-1 sm:flex-none h-10 px-3.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>Filter</span>
                {activeFilterChips.length > 0 && (
                  <Badge className="px-1.5 py-0 text-[10px]">
                    {activeFilterChips.length}
                  </Badge>
                )}
              </Button>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-xs flex-1 sm:flex-none">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                <select
                  aria-label="Urutkan produk"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-[#0B2545] font-semibold focus:outline-none cursor-pointer w-full sm:w-auto"
                >
                  <option value="relevant">Paling Relevan</option>
                  <option value="price_asc">Harga Terendah</option>
                  <option value="price_desc">Harga Tertinggi</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Filter Chips (Only visible when active) */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-500">
                Filter aktif:
              </span>
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F8FB] border border-slate-200 text-[11px] font-medium text-[#0B2545]"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`Hapus filter ${chip.label}`}
                    className="text-slate-400 hover:text-rose-600 transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={handleResetAll}
                className="text-[11px] font-semibold text-[#00B4D8] hover:text-[#0B2545] px-2 py-1 transition"
              >
                Reset Semua
              </button>
            </div>
          )}
        </section>

        {/* Mobile Filter Drawer (shadcn Sheet) */}
        <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
          <SheetContent side="left" className="p-0 flex flex-col">
            <SheetHeader className="p-5 border-b border-[#E2E8F0]">
              <SheetTitle className="text-sm font-bold text-[#0B2545]">
                Filter Katalog Obat
              </SheetTitle>
              <SheetDescription className="text-xs text-[#475569]">
                Saring berdasarkan keluhan, golongan BPOM, dan ketersediaan cabang
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto p-5">
              {renderFilterSections()}
            </div>
          </SheetContent>
        </Sheet>

        {/* ======================================================== */}
        {/* 2-COLUMN BODY: STICKY SIDEBAR + PRODUCT GRID             */}
        {/* ======================================================== */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Sticky Desktop Sidebar (~260px) */}
          <aside className="hidden lg:block w-[260px] shrink-0 sticky top-[128px] bg-white rounded-2xl border border-slate-200/80 p-5">
            {renderFilterSections()}
          </aside>

          {/* Right Product Grid Column */}
          <div className="flex-1 w-full min-w-0 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Menampilkan{" "}
                <strong className="text-[#0B2545]">
                  {filteredAndSortedProducts.length}
                </strong>{" "}
                produk
              </span>
            </div>

            {loadingProducts ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl p-4 border border-slate-200/70 animate-pulse space-y-3"
                  >
                    <div className="aspect-square bg-slate-100 rounded-xl" />
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                    <div className="h-10 bg-slate-100 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : filteredAndSortedProducts.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-2xl border border-slate-200/80 p-8 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545] mx-auto flex items-center justify-center">
                  <PackageSearch className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-[#0B2545] text-base">
                  Tidak ada obat yang cocok
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Coba ubah kata kunci pencarian atau longgarkan filter keluhan dan
                  golongan obat yang dipilih.
                </p>
                <div className="pt-1">
                  <Button
                    type="button"
                    onClick={handleResetAll}
                    className="px-5 rounded-full"
                  >
                    Reset Filter
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredAndSortedProducts.map((item) => {
                  const classMeta = getProductDisplayMeta(item);
                  const stockMeta = getStockDisplayMeta(item.stockQty, item.unit);
                  const isOutOfStock = item.stockQty <= 0;
                  const justAdded = Boolean(addedIds[item.id]);

                  return (
                    <motion.div
                      layout
                      key={item.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(11,37,69,0.06)] hover:shadow-[0_14px_30px_-10px_rgba(11,37,69,0.14)] hover:border-[#00B4D8]/60 hover:-translate-y-1 transition-all duration-300 ease-out p-4 flex flex-col justify-between group"
                    >
                      <div className="space-y-3">
                        {/* 1. Foto Rasio 1:1 + Badge Golongan di Pojok Kiri Atas */}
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
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${classMeta.dotClass}`}
                              />
                            )}
                            {classMeta.label}
                          </Badge>
                        </div>

                        {/* 2 & 3. Nama Obat (maks 2 baris) + Kemasan + Info Stok */}
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-[#0B2545] leading-snug line-clamp-2 min-h-[2.5rem] group-hover:text-[#0077B6] transition-colors">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[#475569] truncate">
                            {item.unit}
                          </p>
                          <p className={`text-xs tabular-nums ${stockMeta.className}`}>
                            {stockMeta.label}
                          </p>
                        </div>
                      </div>

                      {/* 4 & 5. Harga Rupiah + Satu Tombol Aksi Kontekstual */}
                      <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                        <div className="text-base font-bold text-[#0B2545] tabular-nums">
                          {formatIDR(item.sellPrice)}
                        </div>

                        {classMeta.isRx ? (
                          isOutOfStock ? (
                            <Button
                              type="button"
                              disabled
                              className="w-full rounded-xl"
                            >
                              <FileSignature className="w-4 h-4" aria-hidden="true" />
                              <span>Unggah Resep</span>
                            </Button>
                          ) : (
                            <Button
                              asChild
                              variant="default"
                              className="w-full rounded-xl"
                            >
                              <Link href={`/unggah-resep?sku=${encodeURIComponent(item.sku)}`}>
                                <FileSignature className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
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
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                  <span>Ditambahkan</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-4 h-4" aria-hidden="true" />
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
          </div>
        </div>
      </div>
    </main>
  );
}
