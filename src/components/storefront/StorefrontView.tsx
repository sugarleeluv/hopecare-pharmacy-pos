"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pill,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Search,
  X,
  FileText,
  ArrowRight,
  Store,
  ShieldAlert,
  FileSignature,
  Plus,
  PackageSearch,
  Thermometer,
  Wind,
  Droplets,
  Zap,
  Baby,
  Stethoscope,
  Star,
  ShieldCheck,
  Sparkles,
  FileUp,
  MessageSquare,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import type { CatalogProductDTO } from "@/types/hopecare";

interface ShopCategoryCard {
  id: string;
  label: string;
  filterKey?: string;
  isRxAction?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const SHOP_CATEGORIES: ShopCategoryCard[] = [
  { id: "tebus-resep", label: "Tebus Resep", isRxAction: true, icon: FileText },
  { id: "demam", label: "Demam & Nyeri", filterKey: "Demam & Nyeri", icon: Thermometer },
  { id: "batuk", label: "Batuk & Flu", filterKey: "Batuk & Flu", icon: Wind },
  { id: "maag", label: "Maag & Lambung", filterKey: "Lambung & Pencernaan", icon: Droplets },
  { id: "vitamin", label: "Vitamin & Imunitas", filterKey: "Vitamin & Suplemen", icon: Zap },
  { id: "ibu-anak", label: "Ibu & Anak", filterKey: "Ibu & Anak", icon: Baby },
  { id: "obat-resep", label: "Obat Resep (Rx)", filterKey: "Obat Resep", icon: ShieldAlert },
  { id: "alkes", label: "Alat Kesehatan", filterKey: "Alat Kesehatan", icon: Stethoscope },
];

const QUICK_SYMPTOMS = [
  { key: "demam", label: "Demam & Nyeri", icon: Thermometer },
  { key: "maag", label: "Maag / Lambung", icon: Droplets },
  { key: "batuk", label: "Flu & Batuk", icon: Wind },
  { key: "alergi", label: "Alergi & Gatal", icon: Sparkles },
  { key: "vitamin", label: "Imunitas / Vitamin", icon: Zap },
  { key: "kolesterol", label: "Kolesterol & Tensi", icon: Stethoscope },
];

function getClassificationMeta(cls: CatalogProductDTO["drugClassification"]) {
  if (cls === "keras") {
    return {
      label: "Obat Keras Rx",
      dot: "bg-rose-500",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
    };
  }
  if (cls === "bebas_terbatas") {
    return {
      label: "Bebas Terbatas",
      dot: "bg-sky-500",
      badgeClass: "bg-sky-50 text-[#0A4D7C] border-sky-200/80",
    };
  }
  return {
    label: "Obat Bebas",
    dot: "bg-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  };
}

export function StorefrontView() {
  const {
    activeBranch,
    products,
    loadingProducts,
    addToCart,
    openChat,
    openRxModal,
    showToast,
    catalogSearch,
    setCatalogSearch,
    catalogCategory,
    setCatalogCategory,
  } = useHopeCare();

  const [activeSymptom, setActiveSymptom] = useState<string | null>(null);
  const [activeClassification, setActiveClassification] = useState<
    "all" | "bebas" | "bebas_terbatas" | "keras"
  >("all");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const pharmacistName = activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm.";

  const featuredProducts = useMemo(() => {
    const withImages = products.filter((p) => Boolean(p.imageUrl));
    return (withImages.length >= 2 ? withImages : products).slice(0, 2);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((item) => {
      const matchClass =
        activeClassification === "all" || item.drugClassification === activeClassification;
      const matchCat =
        catalogCategory === "Semua Produk" || item.category === catalogCategory;
      const matchSymptom =
        !activeSymptom ||
        item.symptomTags.some((t) => t.toLowerCase().includes(activeSymptom)) ||
        item.name.toLowerCase().includes(activeSymptom) ||
        item.category.toLowerCase().includes(activeSymptom);
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.indication.toLowerCase().includes(q) ||
        item.symptomTags.some((t) => t.toLowerCase().includes(q));

      return matchClass && matchCat && matchSymptom && matchQuery;
    });
  }, [products, catalogSearch, activeSymptom, catalogCategory, activeClassification]);

  const scrollToCatalog = () => {
    const el = document.getElementById("catalog-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleSymptomClick = (key: string, label: string) => {
    setActiveSymptom((prev) => (prev === key ? null : key));
    scrollToCatalog();
    showToast(`Filter gejala aktif: ${label}`, "info");
  };

  const handleResetFilters = () => {
    setCatalogSearch("");
    setActiveSymptom(null);
    setCatalogCategory("Semua Produk");
    setActiveClassification("all");
    showToast("Pencarian dan filter katalog di-reset", "info");
  };

  const handleAddProduct = (item: CatalogProductDTO) => {
    addToCart({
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
  };

  const hasActiveFilters =
    Boolean(activeSymptom) ||
    Boolean(catalogSearch.trim()) ||
    catalogCategory !== "Semua Produk" ||
    activeClassification !== "all";

  return (
    <main className="flex-1 flex flex-col bg-[#F8FAFC]">
      {/* ======================================================== */}
      {/* 1. MODERN SAAS LANDING HERO BANNER                       */}
      {/* ======================================================== */}
      <section className="pt-4 sm:pt-6 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-3xl overflow-hidden relative bg-gradient-to-br from-[#082F4E] via-[#0B4A75] to-[#009BB8] shadow-xl shadow-[#0B3B60]/15">
          {/* Ambient Decorative Glows */}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#38BDF8]/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-[#00A8C6]/20 blur-3xl pointer-events-none" />

          {/* Editorial Watermark */}
          <div className="absolute -bottom-5 left-0 right-0 text-center overflow-hidden pointer-events-none select-none">
            <span className="text-[76px] sm:text-[100px] lg:text-[115px] font-black tracking-tight text-white/[0.06] leading-none block">
              HOPECARE
            </span>
          </div>

          {/* 52% / 48% Asymmetric SaaS Split */}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[52%_48%] gap-8 lg:gap-6 items-center px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
            {/* Kolom Kiri (52%) */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-sky-100 text-xs font-semibold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span>
                  {activeBranch?.shortName ?? "Semarang Tengah"} &bull;{" "}
                  {isOpen ? "Apoteker On-Duty" : "Mode Scheduled Order"}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.15]">
                Apotek Digital &amp; Tebus Resep Terpercaya.
              </h1>

              <p className="text-sky-100/90 text-sm sm:text-base leading-relaxed max-w-xl">
                Belanja obat asli BPOM, konsultasi apoteker on-duty, dan tebus resep
                dokter dengan verifikasi kurang dari 3 menit.
              </p>

              {/* Pill CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={scrollToCatalog}
                  className="px-6 py-3.5 rounded-full bg-[#38BDF8] hover:bg-sky-300 text-[#082F4E] font-bold text-sm shadow-lg shadow-sky-950/20 transition flex items-center gap-2"
                >
                  <span>Belanja Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => openRxModal(null)}
                  className="px-6 py-3.5 rounded-full border border-white/45 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm backdrop-blur-sm transition flex items-center gap-2"
                >
                  <FileUp className="w-4 h-4 text-[#38BDF8]" />
                  <span>Unggah Resep Dokter</span>
                </motion.button>
              </div>

              {/* Trust Indicator Row */}
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-sky-100/90">
                <div className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                  <span className="tabular-nums font-bold">4.9/5</span>
                </div>
                <span className="text-white/30">|</span>
                <div className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
                  <span>Terverifikasi BPOM &amp; Apoteker SIPA Aktif</span>
                </div>
              </div>
            </div>

            {/* Kolom Kanan (48% - 3D Pharmacy Showcase + Floating Mini-Card) */}
            <div className="relative flex items-center justify-center lg:justify-end py-4">
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                className="relative w-full max-w-[440px]"
              >
                {/* 3D Layered Showcase Surface (No Doctor Photos) */}
                <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/25 p-5 shadow-2xl relative">
                  {/* Top e-Rx Digital Header */}
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/15">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 flex items-center justify-center text-[#38BDF8]">
                        <FileSignature className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white leading-tight">
                          e-Resep &amp; Kemasan Asli
                        </p>
                        <p className="text-[10px] text-sky-100/80">
                          Stok Real-Time {activeBranch?.shortName ?? "Semarang Tengah"}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                      <BadgeCheck className="w-3 h-3" />
                      BPOM 100%
                    </span>
                  </div>

                  {/* 3D Packaging Showcase Cards */}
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
                            drugClassification: "bebas" as const,
                          },
                          {
                            id: "placeholder-2",
                            name: "Blackmores Vitamin C",
                            brand: "Kalbe Blackmores",
                            sellPrice: 135000,
                            imageUrl: null,
                            drugClassification: "bebas" as const,
                          },
                        ]
                    ).map((prod, idx) => (
                      <div
                        key={prod.id}
                        className={`rounded-2xl bg-white/95 p-3 shadow-lg border border-white/80 transition-transform ${
                          idx === 0 ? "-rotate-2 translate-y-1" : "rotate-2 -translate-y-1"
                        }`}
                      >
                        <div className="aspect-square rounded-xl bg-[#F8FAFC] border border-slate-100 flex items-center justify-center overflow-hidden mb-2">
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
                              className="w-full h-full object-contain p-2 bg-white"
                            />
                          ) : (
                            <Pill className="w-8 h-8 text-[#0A4D7C]" />
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-[#0B3B60] line-clamp-1">
                          {prod.name}
                        </p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs font-extrabold text-[#0A4D7C] tabular-nums">
                            {formatIDR(prod.sellPrice)}
                          </span>
                          <span className="w-5 h-5 rounded-full bg-[#0B3B60] text-white flex items-center justify-center">
                            <Plus className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Digital Rx Verification Strip */}
                  <div className="mt-4 px-3.5 py-2.5 rounded-2xl bg-[#082F4E]/55 border border-white/15 flex items-center justify-between text-[11px] text-sky-100">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Kurir Instan &amp; Click &amp; Collect</span>
                    </span>
                    <span className="font-bold text-[#38BDF8] tabular-nums">
                      {activeBranch?.openTime ?? "08:00"}-{activeBranch?.closeTime ?? "21:00"}
                    </span>
                  </div>
                </div>

                {/* Floating Mini-Card Bottom-Right */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => openChat(isOpen ? "pharmacist_live" : "chatbot")}
                  className="mt-3 sm:mt-0 sm:absolute sm:-bottom-5 sm:-right-4 w-full sm:w-auto rounded-2xl bg-white/95 backdrop-blur-md shadow-lg border border-white px-4 py-3 flex items-center gap-3 text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 text-[#0A4D7C] flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-[#00A8C6]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#0B3B60]">
                        Verifikasi Resep &lt; 3 Menit
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isOpen ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 truncate max-w-[205px]">
                      {pharmacistName} &bull; SIPA Aktif
                    </p>
                  </div>
                </motion.button>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. SHOP BY CATEGORY (SOFT CARDS + SLIDING ACTIVE RING)   */}
      {/* ======================================================== */}
      <section className="py-6 px-4 sm:px-6 lg:px-8 bg-white border-y border-slate-200/60">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0B3B60] tracking-tight">
                Kategori Pilihan
              </h2>
              <p className="text-xs text-slate-500">
                Pilih kebutuhan kesehatan sesuai keluhan atau resep dokter
              </p>
            </div>

            {catalogCategory !== "Semua Produk" && (
              <button
                type="button"
                onClick={() => setCatalogCategory("Semua Produk")}
                className="px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 border border-slate-200 text-xs font-semibold text-[#0B3B60] transition"
              >
                Lihat Semua Produk
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {SHOP_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = Boolean(cat.filterKey && catalogCategory === cat.filterKey);

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    if (cat.isRxAction) {
                      openRxModal(null);
                      return;
                    }
                    if (cat.filterKey) {
                      setCatalogCategory(
                        catalogCategory === cat.filterKey ? "Semua Produk" : cat.filterKey
                      );
                      scrollToCatalog();
                    }
                  }}
                  className="relative rounded-2xl bg-slate-50/90 hover:bg-sky-50/70 border border-slate-200/60 transition-colors p-3.5 flex flex-col items-center justify-center text-center gap-2.5 group"
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeCategoryRing"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-2xl ring-2 ring-[#00A8C6] bg-sky-50/60 pointer-events-none"
                    />
                  )}
                  <div
                    className={`relative z-10 w-11 h-11 rounded-xl flex items-center justify-center border transition-colors ${
                      isActive
                        ? "bg-[#0B3B60] text-white border-[#0B3B60]"
                        : "bg-white text-[#0A4D7C] border-slate-200/80 group-hover:border-[#00A8C6]/50"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`relative z-10 text-xs font-semibold leading-tight ${
                      isActive ? "text-[#0B3B60]" : "text-slate-700"
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. KATALOG PRODUK GAYA TOKOPEDIA                         */}
      {/* ======================================================== */}
      <section id="catalog-section" className="py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* Header & Classification Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A4D7C]">
                <Store className="w-4 h-4 text-[#00A8C6]" />
                <span>
                  Stok Real-Time &bull;{" "}
                  {activeBranch?.name ?? "Apt. HopeCare Diponegoro (Semarang Tengah)"}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0B3B60] tracking-tight mt-0.5">
                Katalog Obat &amp; Kesehatan ({filteredProducts.length})
              </h2>
            </div>

            {/* BPOM Classification Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-white rounded-full border border-slate-200/80 shadow-sm overflow-x-auto">
              {[
                { key: "all", label: "Semua", dot: "" },
                { key: "bebas", label: "Obat Bebas", dot: "bg-emerald-500" },
                { key: "bebas_terbatas", label: "Bebas Terbatas", dot: "bg-sky-500" },
                { key: "keras", label: "Obat Keras (Rx)", dot: "bg-rose-500" },
              ].map((tab) => {
                const selected = activeClassification === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() =>
                      setActiveClassification(
                        tab.key as "all" | "bebas" | "bebas_terbatas" | "keras"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap inline-flex items-center gap-1.5 ${
                      selected
                        ? "bg-[#0B3B60] text-white shadow-sm"
                        : "text-slate-600 hover:text-[#0B3B60] hover:bg-slate-50"
                    }`}
                  >
                    {tab.dot && <span className={`w-2 h-2 rounded-full ${tab.dot}`} />}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Symptom Filter Chips + Active Search Feedback */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-xs font-medium text-slate-500 shrink-0">
              Filter Gejala:
            </span>
            {QUICK_SYMPTOMS.map((s) => {
              const Icon = s.icon;
              const isSelected = activeSymptom === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleSymptomClick(s.key, s.label)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition inline-flex items-center gap-1.5 border ${
                    isSelected
                      ? "bg-[#0A4D7C] text-white border-[#0A4D7C]"
                      : "bg-white hover:bg-sky-50/70 text-[#0B3B60] border-slate-200/80"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isSelected ? "text-[#38BDF8]" : "text-[#0A4D7C]"
                    }`}
                  />
                  <span>{s.label}</span>
                </button>
              );
            })}

            {catalogSearch && (
              <span className="px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-[#0B3B60] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5">
                <Search className="w-3 h-3 text-[#00A8C6]" />
                <span>&ldquo;{catalogSearch}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => setCatalogSearch("")}
                  aria-label="Hapus kata kunci"
                  className="text-slate-400 hover:text-[#0B3B60]"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 text-xs font-semibold shrink-0 transition"
              >
                Reset Filter
              </button>
            )}
          </div>

          {/* Product Grid */}
          {loadingProducts ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl p-3 border border-slate-200/70 animate-pulse space-y-3"
                >
                  <div className="aspect-square bg-slate-100 rounded-xl" />
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-4 bg-slate-200 rounded w-5/6" />
                  <div className="h-8 bg-slate-100 rounded-full" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-3xl border border-slate-200/80 p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-[#0A4D7C] mx-auto flex items-center justify-center">
                <PackageSearch className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-[#0B3B60] text-base">
                Obat Tidak Ditemukan
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tidak ada produk yang cocok dengan pencarian atau filter di cabang ini.
                Konsultasikan langsung dengan Apoteker kami untuk alternatif obat.
              </p>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 text-[#0B3B60] border border-sky-200 font-semibold text-xs transition"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={() => openChat("pharmacist_live")}
                  className="px-4 py-2 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#00A8C6]" />
                  <span>Tanya Apoteker</span>
                </button>
              </div>
            </div>
          ) : (
            <motion.div
              layout
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
            >
              <AnimatePresence mode="popLayout">
                {filteredProducts.map((item) => {
                  const meta = getClassificationMeta(item.drugClassification);
                  const isRx = item.drugClassification === "keras";
                  const isOutOfStock = item.stockQty <= 0;
                  const unitShort = item.unit.split(" ")[0];

                  return (
                    <motion.div
                      layout
                      key={item.id}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.18 }}
                      className="rounded-2xl bg-white border border-slate-200/70 hover:border-sky-300/80 hover:shadow-md transition-all p-3 flex flex-col justify-between group"
                    >
                      <div className="space-y-2.5">
                        {/* Top Packaging Photo */}
                        <div className="relative aspect-square rounded-xl overflow-hidden bg-white border border-slate-100 flex items-center justify-center">
                          {item.imageUrl && !failedImages[item.id] ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="w-full h-full object-contain p-3 bg-white group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-slate-200/70 flex items-center justify-center text-[#0A4D7C] group-hover:scale-105 transition-transform">
                              <Pill className="w-6 h-6" />
                            </div>
                          )}

                          {/* Compact Stock Badge */}
                          <span
                            className={`absolute bottom-2 right-2 text-[10px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                              isOutOfStock
                                ? "bg-rose-100 text-rose-700"
                                : item.isLowStock
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100/95 text-slate-600"
                            }`}
                          >
                            {isOutOfStock ? "Habis" : `Stok ${item.stockQty}`}
                          </span>
                        </div>

                        {/* Compact Metadata: BPOM Badge + 2-Line Product Name */}
                        <div className="space-y-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>

                          <h3 className="text-xs sm:text-sm font-semibold text-[#0B3B60] leading-snug line-clamp-2 min-h-[2.35rem] group-hover:text-[#0A4D7C] transition-colors">
                            {item.name}
                          </h3>
                        </div>
                      </div>

                      {/* Bottom Row: Bold Price + Round Action Button */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm sm:text-base font-bold text-[#0B3B60] tabular-nums block leading-tight">
                            {formatIDR(item.sellPrice)}
                          </span>
                          <span className="text-[10px] text-slate-400 block truncate">
                            /{unitShort}
                          </span>
                        </div>

                        {isRx ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            onClick={() => openRxModal(item)}
                            title="Konsultasi & Tebus via Apoteker"
                            className="h-9 px-3 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm transition shrink-0"
                          >
                            <FileSignature className="w-3.5 h-3.5 text-[#00A8C6]" />
                            <span>Rx</span>
                          </motion.button>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            disabled={isOutOfStock}
                            onClick={() => handleAddProduct(item)}
                            aria-label={`Tambah ${item.name} ke keranjang`}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shadow-sm transition shrink-0 ${
                              isOutOfStock
                                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                : "bg-[#0B3B60] hover:bg-[#0A4D7C] text-white"
                            }`}
                          >
                            <Plus className="w-4 h-4" />
                          </motion.button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>
    </main>
  );
}
