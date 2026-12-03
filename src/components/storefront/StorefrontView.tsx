"use client";

import React, { useState, useMemo } from "react";
import {
  Pill,
  MessageSquare,
  BadgeCheck,
  Award,
  Boxes,
  CheckCircle,
  Clock,
  MessagesSquare,
  Search,
  Sparkles,
  X,
  Bot,
  UserCheck,
  FileText,
  ArrowRight,
  Store,
  ShieldAlert,
  FileSignature,
  Plus,
  PackageSearch,
  Thermometer,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import type { CatalogProductDTO } from "@/types/hopecare";

const CATEGORIES = [
  "Semua Produk",
  "Demam & Nyeri",
  "Batuk & Flu",
  "Lambung & Pencernaan",
  "Vitamin & Suplemen",
  "Ibu & Anak",
  "Obat Resep",
  "Alat Kesehatan",
];

const QUICK_SYMPTOMS = [
  { key: "demam", label: "Demam & Nyeri", icon: "🔥" },
  { key: "maag", label: "Asam Lambung / Maag", icon: "💧" },
  { key: "batuk", label: "Flu & Batuk", icon: "🤧" },
  { key: "alergi", label: "Alergi & Gatal", icon: "🌿" },
  { key: "vitamin", label: "Imunitas / Vitamin", icon: "⚡" },
  { key: "kolesterol", label: "Kolesterol & Tensi", icon: "🩺" },
];

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  return ((parts[0]?.[0] || "A") + (parts[1]?.[0] || "P")).toUpperCase();
}

function getClassificationMeta(cls: CatalogProductDTO["drugClassification"]) {
  if (cls === "keras") {
    return {
      label: "Obat Keras (Rx)",
      dot: "bg-rose-500",
      badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    };
  }
  if (cls === "bebas_terbatas") {
    return {
      label: "Bebas Terbatas",
      dot: "bg-blue-500",
      badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    };
  }
  return {
    label: "Obat Bebas",
    dot: "bg-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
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
  } = useHopeCare();

  const [searchQuery, setSearchQuery] = useState("");
  const [activeSymptom, setActiveSymptom] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState("Semua Produk");
  const [activeClassification, setActiveClassification] = useState<
    "all" | "bebas" | "bebas_terbatas" | "keras"
  >("all");

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const pharmacistName = activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm.";
  const sipaNumber = activeBranch?.sipaNumber ?? "19930412/SIPA_33.74/2022/2041";

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchClass =
        activeClassification === "all" || item.drugClassification === activeClassification;
      const matchCat =
        activeCategory === "Semua Produk" || item.category === activeCategory;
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
  }, [products, searchQuery, activeSymptom, activeCategory, activeClassification]);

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
    setSearchQuery("");
    setActiveSymptom(null);
    setActiveCategory("Semua Produk");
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
      sellPrice: item.sellPrice,
      buyPriceHpp: item.buyPriceHpp,
      stockQty: item.stockQty,
    });
  };

  return (
    <main className="flex-1 flex flex-col">
      {/* ======================================================== */}
      {/* HERO SECTION (STITCH SCREEN 1 + DESIGN SYSTEM OFFICIAL)  */}
      {/* ======================================================== */}
      <section className="hero-gradient pt-10 pb-16 border-b border-royal/10 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-royal/10 text-royal font-bold text-xs border border-royal/20">
                <span className="w-2 h-2 rounded-full bg-cyan animate-ping" />
                <span>APOTEK RESMI MULTI-CABANG TERPERCAYA &bull; BPOM</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-navy leading-tight tracking-tight">
                Harapan Sehat Keluarga,{" "}
                <br className="hidden sm:inline" />
                <span className="bg-gradient-to-r from-royal to-cyan bg-clip-text text-transparent">
                  Solusi Tepat
                </span>{" "}
                dari Apoteker Terpercaya.
              </h1>

              <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-xl">
                Beli obat asli 100% resmi BPOM, konsultasi keluhan kesehatan via Chatbot
                &amp; Apoteker SIPA, serta checkout langsung dengan stok real-time dari
                cabang HopeCare Apotek terdekat di kota Anda.
              </p>

              {/* Dual CTA */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="px-6 py-3.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md hover:shadow-lg transition flex items-center gap-2 active:scale-95"
                >
                  <Pill className="w-4 h-4" />
                  <span>Belanja Obat Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => openChat("chatbot")}
                  className="px-6 py-3.5 rounded-xl bg-cleanwhite hover:bg-softblue text-navy font-bold text-sm border-2 border-royal/30 shadow-sm hover:shadow transition flex items-center gap-2"
                >
                  <MessageSquare className="w-4 h-4 text-royal" />
                  <span>Tanya Apoteker / Cek Gejala</span>
                </button>
              </div>

              {/* 3 Trust Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 bg-cleanwhite/90 backdrop-blur rounded-2xl border border-royal/15 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-royal/10 text-royal flex items-center justify-center shrink-0">
                    <BadgeCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-navy">100% Obat Asli BPOM</h4>
                    <p className="text-[11px] text-slate-500">Distributor Resmi PBF</p>
                  </div>
                </div>

                <div className="p-3.5 bg-cleanwhite/90 backdrop-blur rounded-2xl border border-royal/15 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan/15 text-royal flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-navy">Apoteker Berlisensi</h4>
                    <p className="text-[11px] text-slate-500">SIPA &amp; STRA Aktif</p>
                  </div>
                </div>

                <div className="p-3.5 bg-cleanwhite/90 backdrop-blur rounded-2xl border border-royal/15 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Boxes className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-navy">Stok Real-Time</h4>
                    <p className="text-[11px] text-slate-500">Multi-Cabang Akurat</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Pharmacist On-Duty Card */}
            <div className="lg:col-span-5">
              <div className="bg-cleanwhite rounded-3xl p-6 shadow-xl border-2 border-royal/20 relative">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        isOpen ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                      }`}
                    />
                    <span className="text-xs font-bold text-royal uppercase tracking-wide">
                      Pelayanan Praktik Cabang:
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-softblue text-navy text-xs font-extrabold border border-royal/20">
                    {activeBranch?.shortName ?? "Semarang Tengah"}
                  </span>
                </div>

                {/* Pharmacist Details */}
                <div className="pt-5 flex items-start gap-4">
                  <div className="relative shrink-0">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-navy to-royal flex items-center justify-center text-white text-xl font-black shadow-md">
                      <span>{getInitials(pharmacistName)}</span>
                    </div>
                    <span
                      className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center text-white text-[10px] font-bold ${
                        isOpen ? "bg-emerald-500" : "bg-amber-500"
                      }`}
                    >
                      {isOpen ? "✓" : "!"}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-extrabold text-navy text-base truncate">
                      {pharmacistName}
                    </h3>
                    <p className="text-xs text-royal font-semibold">
                      Apoteker Pengelola Apotek (APA)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                      SIPA: {sipaNumber}
                    </p>
                    {isOpen ? (
                      <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-semibold border border-emerald-200">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ONLINE &bull; Siap Memberikan Edukasi Obat</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-semibold border border-amber-200">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          OFFLINE &bull; Buka besok {activeBranch?.openTime ?? "08:00"} WIB
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* SLA Metrics */}
                <div className="grid grid-cols-2 gap-3 mt-6 pt-5 border-t border-slate-100">
                  <div className="p-3 rounded-2xl bg-softblue border border-royal/10">
                    <span className="text-[11px] text-slate-500 block">
                      Rata-rata Verifikasi Resep
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="text-lg font-black text-navy tabular-nums">
                        15 Menit
                      </span>
                      <span className="text-[10px] text-royal font-bold">Kilat</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-softblue border border-royal/10">
                    <span className="text-[11px] text-slate-500 block">
                      Pengantaran Kurir Lokal
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="text-lg font-black text-navy tabular-nums">
                        &lt; 1 Jam
                      </span>
                      <span className="text-[10px] text-emerald-600 font-bold">
                        {isOpen ? "Tersedia" : "Scheduled"}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openChat(isOpen ? "pharmacist_live" : "chatbot")}
                  className="w-full mt-5 py-3 rounded-xl bg-navy hover:bg-navy-light text-cyan font-bold text-xs flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <MessagesSquare className="w-4 h-4 text-cyan" />
                  <span>
                    {isOpen
                      ? "Konsultasi Klinis Langsung Sekarang"
                      : "Cek Gejala via Asisten AI 24 Jam"}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Floating Overlap Smart Search Bar */}
          <div className="mt-12 bg-cleanwhite rounded-2xl p-4 shadow-xl border border-royal/20 max-w-4xl mx-auto -mb-24 relative z-20">
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Search className="w-5 h-5 text-royal absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && scrollToCatalog()}
                  placeholder="Ketik nama obat, vitamin, atau gejala yang Anda rasakan (misal: demam, batuk, maag, kolesterol)..."
                  className="w-full pl-11 pr-10 py-3 rounded-xl bg-softblue text-navy placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-cyan border border-transparent focus:border-cyan transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={scrollToCatalog}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-2 shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Cari Obat</span>
              </button>
            </div>

            {/* Quick Symptom Pills */}
            <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1 text-xs">
              <span className="text-slate-400 font-medium shrink-0">Gejala Populer:</span>
              {QUICK_SYMPTOMS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => handleSymptomClick(s.key, s.label)}
                  className={`px-3 py-1.5 rounded-full font-semibold shrink-0 transition flex items-center gap-1 border ${
                    activeSymptom === s.key
                      ? "bg-royal text-white border-royal shadow-sm"
                      : "bg-softblue hover:bg-royal/10 text-navy border-royal/15"
                  }`}
                >
                  <span>{s.icon}</span>
                  <span>{s.label}</span>
                </button>
              ))}
              {(activeSymptom || searchQuery || activeCategory !== "Semua Produk" || activeClassification !== "all") && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold shrink-0 transition"
                >
                  Reset Semua
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* QUICK SERVICE ACTION CARDS (3 CARDS)                     */}
      {/* ======================================================== */}
      <section className="pt-28 pb-12 bg-cleanwhite">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Chatbot AI */}
            <div
              onClick={() => openChat("chatbot")}
              className="cursor-pointer bg-softblue hover:bg-cleanwhite p-6 rounded-3xl border border-royal/15 hover:border-cyan shadow-sm hover:shadow-xl transition-all group flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan/20 text-royal flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-royal uppercase tracking-wider block">
                    Lapis 1 &bull; Siaga 24 Jam
                  </span>
                  <h3 className="text-lg font-black text-navy mt-1">
                    Chatbot Keluhan Umum
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Bingung pilih obat? Ceritakan gejala awal Anda, asisten pintar kami
                    langsung merekomendasikan obat bebas yang stoknya tersedia di cabang
                    ini.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2 text-xs font-bold text-royal group-hover:text-cyan transition">
                <span>Mulai Cek Gejala</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>

            {/* Card 2: Tanya Apoteker Live */}
            <div
              onClick={() => openChat("pharmacist_live")}
              className="cursor-pointer bg-softblue hover:bg-cleanwhite p-6 rounded-3xl border border-royal/15 hover:border-royal shadow-sm hover:shadow-xl transition-all group flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-royal/15 text-royal flex items-center justify-center group-hover:scale-110 transition-transform">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                      isOpen
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {isOpen ? "● ONLINE" : "● OFFLINE (Buka 08:00)"}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-royal uppercase tracking-wider block">
                    Lapis 2 &bull; Live Consultation
                  </span>
                  <h3 className="text-lg font-black text-navy mt-1">
                    Tanya Apoteker Cabang
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Butuh konsultasi dosis, interaksi obat, atau tebus resep? Chat langsung
                    dengan {pharmacistName} tanpa antre di apotek.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2 text-xs font-bold text-royal group-hover:text-navy transition">
                <span>Hubungi Apoteker</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>

            {/* Card 3: Unggah Resep Dokter */}
            <div
              onClick={() => openRxModal(null)}
              className="cursor-pointer bg-softblue hover:bg-cleanwhite p-6 rounded-3xl border border-royal/15 hover:border-cyan shadow-sm hover:shadow-xl transition-all group flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-navy text-cyan flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-navy uppercase tracking-wider block">
                    Verifikasi 15 Menit
                  </span>
                  <h3 className="text-lg font-black text-navy mt-1">
                    Unggah Resep Dokter (Rx)
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Punya foto resep fisik? Unggah di sini, apoteker cabang akan memvalidasi
                    resep dan menyiapkan obat langsung ke keranjang Anda.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2 text-xs font-bold text-navy group-hover:text-cyan transition">
                <span>Upload Resep</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* PRODUCT CATALOG SECTION (REAL-TIME BRANCH STOCK)         */}
      {/* ======================================================== */}
      <section
        id="catalog-section"
        className="py-12 bg-softblue/70 border-t border-slate-200/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Header & Drug Classification Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-royal uppercase tracking-wider">
                <Store className="w-4 h-4" />
                <span>Katalog Farmakope &bull; Stok Real-Time Cabang</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-navy mt-1">
                Daftar Obat &amp; Suplemen Terverifikasi
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Menampilkan {filteredProducts.length} produk pada{" "}
                <strong className="text-navy">
                  {activeBranch?.name ?? "Apt. HopeCare Diponegoro (Semarang Tengah)"}
                </strong>
              </p>
            </div>

            {/* Drug Classification Pill Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-cleanwhite rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
              {[
                { key: "all", label: "Semua" },
                { key: "bebas", label: "Obat Bebas 🟢" },
                { key: "bebas_terbatas", label: "Bebas Terbatas 🔵" },
                { key: "keras", label: "Obat Keras (Rx) 🔴" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setActiveClassification(
                      tab.key as "all" | "bebas" | "bebas_terbatas" | "keras"
                    )
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                    activeClassification === tab.key
                      ? "bg-navy text-white shadow-sm"
                      : "text-slate-600 hover:text-navy"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter Chips (PRD Section 3.4) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition border ${
                  activeCategory === cat
                    ? "bg-royal text-white border-royal shadow-sm"
                    : "bg-cleanwhite text-navy border-slate-200 hover:border-royal/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-cleanwhite rounded-3xl p-5 border border-slate-200 animate-pulse space-y-4 h-80"
                >
                  <div className="h-28 bg-softblue rounded-2xl" />
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-full" />
                  <div className="h-9 bg-slate-200 rounded-xl mt-auto" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-cleanwhite rounded-3xl border border-slate-200 p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-softblue text-slate-400 mx-auto flex items-center justify-center">
                <PackageSearch className="w-8 h-8" />
              </div>
              <h3 className="font-extrabold text-navy text-base">
                Obat Tidak Ditemukan
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tidak ada produk yang cocok dengan pencarian atau filter di cabang ini.
                Konsultasikan langsung dengan Apoteker kami untuk alternatif obat.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded-xl bg-cyan text-navy font-bold text-xs shadow-sm"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={() => openChat("pharmacist_live")}
                  className="px-4 py-2 rounded-xl bg-navy text-white font-bold text-xs shadow-sm"
                >
                  Tanya Apoteker
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((item) => {
                const meta = getClassificationMeta(item.drugClassification);
                const isRx = item.drugClassification === "keras";
                const isOutOfStock = item.stockQty <= 0;
                const unitShort = item.unit.split(" ")[0];

                return (
                  <div
                    key={item.id}
                    className="bg-cleanwhite rounded-3xl p-5 border border-royal/15 hover:border-cyan shadow-sm hover:shadow-xl transition flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      {/* Visual Icon Container */}
                      <div className="relative bg-softblue rounded-2xl p-6 flex items-center justify-center overflow-hidden border border-royal/10">
                        <div className="w-14 h-14 rounded-2xl bg-cleanwhite shadow-sm flex items-center justify-center text-royal group-hover:scale-110 transition-transform">
                          {isRx ? (
                            <ShieldAlert className="w-7 h-7 text-rose-600" />
                          ) : item.category === "Alat Kesehatan" ? (
                            <Thermometer className="w-7 h-7 text-royal" />
                          ) : (
                            <Pill className="w-7 h-7 text-royal" />
                          )}
                        </div>

                        {/* Drug Classification Pill */}
                        <span
                          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1.5 ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>

                        {/* Live Branch Stock Badge */}
                        <span
                          className={`absolute bottom-2.5 right-2.5 text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                            isOutOfStock
                              ? "text-rose-700 bg-rose-100"
                              : item.isLowStock
                              ? "text-amber-800 bg-amber-100"
                              : "text-slate-700 bg-cleanwhite/95 shadow-sm"
                          }`}
                        >
                          {isOutOfStock
                            ? "Stok Habis"
                            : `Stok ${activeBranch?.shortName ?? ""}: ${item.stockQty} ${unitShort}`}
                        </span>
                      </div>

                      {/* Metadata */}
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block truncate">
                          {item.brand} &bull; {item.unit}
                        </span>
                        <h3 className="font-extrabold text-navy text-sm group-hover:text-royal transition line-clamp-1 mt-0.5">
                          {item.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {item.indication}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-500 bg-softblue px-2 py-1 rounded-lg border border-slate-100 tabular-nums">
                          <span>Batch: {item.batchNo}</span>
                          <span>Exp: {item.expiredDate}</span>
                        </div>
                      </div>
                    </div>

                    {/* Price & Action CTA */}
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-black text-navy tabular-nums">
                          {formatIDR(item.sellPrice)}
                        </span>
                        <span className="text-[11px] text-slate-400">/{unitShort}</span>
                      </div>

                      {isRx ? (
                        <button
                          type="button"
                          onClick={() => openRxModal(item)}
                          className="w-full py-2.5 rounded-xl bg-softblue hover:bg-royal hover:text-white text-royal border border-royal/25 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                        >
                          <FileSignature className="w-4 h-4" />
                          <span>Konsultasi / Tebus via Apoteker</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => handleAddProduct(item)}
                          className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 ${
                            isOutOfStock
                              ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                              : "bg-cyan hover:bg-cyan-hover text-navy shadow-sm hover:shadow"
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                          <span>+ Keranjang</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
