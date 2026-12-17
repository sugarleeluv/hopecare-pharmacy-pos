"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  PackagePlus,
  Search,
  AlertTriangle,
  Check,
  X,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";

interface InventoryRowDTO {
  id: string;
  branchId: string;
  branchCode: string;
  branchShortName: string;
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  category: string;
  drugClassification: string;
  batchNo: string;
  expiredDate: string;
  stockQty: number;
  minStockAlert: number;
  buyPriceHpp: number;
  sellPrice: number;
  valuation: number;
  isLowStock: boolean;
}

interface InventoryRestockPanelProps {
  onDataChanged?: () => void;
}

export function InventoryRestockPanel({ onDataChanged }: InventoryRestockPanelProps) {
  const { user, branches, activeBranch, refreshProducts, showToast } = useHopeCare();
  const isSuperAdmin = user?.role === "super_admin";
  const canRestock = user?.role === "super_admin" || user?.role === "cashier_admin";

  const [scopeBranch, setScopeBranch] = useState<string>("active");
  const [search, setSearch] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState<"all" | "low" | "out">(
    "all"
  );
  const [rows, setRows] = useState<InventoryRowDTO[]>([]);
  const [branchInventoriesForModal, setBranchInventoriesForModal] = useState<
    InventoryRowDTO[]
  >([]);
  const [kpi, setKpi] = useState({ totalValuation: 0, totalSku: 0, lowStockCount: 0 });
  const [loading, setLoading] = useState(false);

  // Restock Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [targetBranchId, setTargetBranchId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [supplierName, setSupplierName] = useState("PBF Kimia Farma Trading & Distribution");
  const [qty, setQty] = useState("20");
  const [buyPriceHpp, setBuyPriceHpp] = useState("5500");
  const [sellPrice, setSellPrice] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [expiredDate, setExpiredDate] = useState("2028-12");
  const [paymentMethod, setPaymentMethod] = useState<"kas" | "bank" | "utang">("bank");
  const [submitting, setSubmitting] = useState(false);

  const effectiveBranchId =
    scopeBranch === "all" ? "all" : activeBranch?.id ?? "all";

  const loadInventories = useCallback(async () => {
    if (!effectiveBranchId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ branchId: effectiveBranchId });
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/inventories?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setRows(data.inventories || []);
      setKpi(data.kpi || { totalValuation: 0, totalSku: 0, lowStockCount: 0 });
    } finally {
      setLoading(false);
    }
  }, [effectiveBranchId, search]);

  useEffect(() => {
    loadInventories();
  }, [loadInventories]);

  // Keep complete unfiltered product list for the modal dropdown regardless of table search
  const loadModalCatalog = useCallback(async (branchIdToLoad: string) => {
    if (!branchIdToLoad) return;
    try {
      const res = await fetch(
        `/api/inventories?branchId=${encodeURIComponent(branchIdToLoad)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setBranchInventoriesForModal(data.inventories || []);
      }
    } catch {
      // ignore silent catalog load error
    }
  }, []);

  const openRestockForRow = async (row?: InventoryRowDTO) => {
    const resolvedBranchId = row?.branchId || activeBranch?.id || branches[0]?.id || "";
    setTargetBranchId(resolvedBranchId);
    await loadModalCatalog(resolvedBranchId);

    const firstRow = row || rows[0];
    if (firstRow) {
      setSelectedProductId(firstRow.productId);
      setBuyPriceHpp(String(firstRow.buyPriceHpp));
      setSellPrice(String(firstRow.sellPrice));
      setBatchNo(firstRow.batchNo);
      setExpiredDate(firstRow.expiredDate);
    }
    setQty("20");
    setPaymentMethod("bank");
    setModalOpen(true);
  };

  const handleTargetBranchChange = async (newBranchId: string) => {
    setTargetBranchId(newBranchId);
    await loadModalCatalog(newBranchId);
  };

  const handleProductSelectChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const match =
      branchInventoriesForModal.find((r) => r.productId === prodId) ||
      rows.find((r) => r.productId === prodId);
    if (match) {
      setBuyPriceHpp(String(match.buyPriceHpp));
      setSellPrice(String(match.sellPrice));
      setBatchNo(match.batchNo);
      setExpiredDate(match.expiredDate);
    }
  };

  const handleSubmitRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    const numQty = Number(qty);
    const numHpp = Number(buyPriceHpp);
    if (!targetBranchId || !selectedProductId || numQty <= 0 || numHpp <= 0) {
      showToast("Mohon lengkapi jumlah & harga beli HPP yang valid", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/inventories/restock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: targetBranchId,
          productId: selectedProductId,
          qty: numQty,
          buyPriceHpp: numHpp,
          sellPrice: sellPrice ? Number(sellPrice) : undefined,
          batchNo: batchNo.trim() || undefined,
          expiredDate: expiredDate.trim() || undefined,
          supplierName: supplierName.trim() || "PBF Distributor",
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mencatat restock PBF", "error");
        return;
      }

      setModalOpen(false);
      await Promise.all([loadInventories(), refreshProducts()]);
      onDataChanged?.();
      showToast(data.message, "success");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRestock = async (row: InventoryRowDTO) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/inventories/restock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: row.branchId,
          productId: row.productId,
          qty: 10,
          buyPriceHpp: row.buyPriceHpp,
          supplierName: "Quick Restock PBF",
          paymentMethod: "kas",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await Promise.all([loadInventories(), refreshProducts()]);
        onDataChanged?.();
        showToast(`+10 unit ${row.name} berhasil masuk stok & auto-jurnal!`, "success");
      } else {
        showToast(data.error || "Gagal quick restock", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const totalInvoicePreview = (Number(qty) || 0) * (Number(buyPriceHpp) || 0);

  // Deduplicate complete unfiltered products list for dropdown
  const uniqueProducts = useMemo(() => {
    const sourceList =
      branchInventoriesForModal.length > 0 ? branchInventoriesForModal : rows;
    return Array.from(new Map(sourceList.map((r) => [r.productId, r])).values());
  }, [branchInventoriesForModal, rows]);

  const displayedRows = useMemo(() => {
    if (stockStatusFilter === "out") {
      return rows.filter((r) => r.stockQty <= 0);
    }
    if (stockStatusFilter === "low") {
      return rows.filter((r) => r.stockQty > 0 && r.isLowStock);
    }
    return rows;
  }, [rows, stockStatusFilter]);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cleanwhite p-5 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h3 className="font-black text-navy text-lg">
            Inventori Multi-Cabang &amp; Pembelian Stok (Restock PBF)
          </h3>
          <p className="text-xs text-slate-500">
            Pantau Batch No, Expired Date, Harga Beli (HPP), Low Stock Alert, dan
            auto-jurnal pembelian stok
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isSuperAdmin && (
            <select
              value={scopeBranch}
              onChange={(e) => setScopeBranch(e.target.value)}
              className="text-xs px-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-bold focus:outline-none"
            >
              <option value="active">Cabang Aktif ({activeBranch?.shortName})</option>
              <option value="all">Semua Cabang (Konsolidasi)</option>
            </select>
          )}

          {canRestock && (
            <button
              type="button"
              onClick={() => openRestockForRow()}
              className="px-4 py-2.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-xs shadow-sm transition flex items-center gap-2"
            >
              <PackagePlus className="w-4 h-4" />
              <span>+ Input Pembelian Stok (Restock PBF)</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-cleanwhite rounded-2xl shadow-sm border border-slate-200">
          <span className="text-xs text-slate-500">Total Valuasi Persediaan (1-104)</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black text-navy tabular-nums">
              {formatIDR(kpi.totalValuation)}
            </span>
            <span className="text-[10px] text-royal font-bold">HPP Aktual</span>
          </div>
        </div>
        <div className="p-4 bg-cleanwhite rounded-2xl shadow-sm border border-slate-200">
          <span className="text-xs text-slate-500">Total Baris SKU Terdaftar</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black text-navy tabular-nums">
              {kpi.totalSku} SKU
            </span>
            <span className="text-[10px] text-emerald-600 font-bold">Tersinkron</span>
          </div>
        </div>
        <div className="p-4 bg-cleanwhite rounded-2xl shadow-sm border border-slate-200">
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            Low Stock Alert (&lt; 15 Unit)
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black text-rose-600 tabular-nums">
              {kpi.lowStockCount} Produk
            </span>
            <span className="text-[10px] text-rose-600 font-bold">Perlu Kulakan PBF</span>
          </div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-cleanwhite rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama obat, SKU, atau nomor batch..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-softblue focus:outline-none focus:ring-1 focus:ring-cyan border border-slate-200 text-navy"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 p-1 bg-[#F4F8FB] rounded-xl border border-slate-200 text-[11px]">
              {[
                { key: "all", label: "Semua" },
                { key: "low", label: "Stok Menipis" },
                { key: "out", label: "Stok Habis" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    setStockStatusFilter(opt.key as "all" | "low" | "out")
                  }
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    stockStatusFilter === opt.key
                      ? "bg-[#0B2545] text-white"
                      : "text-slate-600 hover:text-[#0B2545]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadInventories}
              className="p-2 rounded-xl bg-softblue hover:bg-royal/10 text-royal transition"
              title="Refresh stok"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-softblue text-navy font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="p-3.5">SKU &amp; Nama Obat</th>
                {scopeBranch === "all" && <th className="p-3.5">Cabang</th>}
                <th className="p-3.5">Golongan</th>
                <th className="p-3.5">No. Batch</th>
                <th className="p-3.5">Exp. Date</th>
                <th className="p-3.5 text-center">Stok</th>
                <th className="p-3.5 text-right">Harga Beli (HPP)</th>
                <th className="p-3.5 text-right">Harga Jual</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-center">Aksi Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.map((r) => (
                <tr key={r.id} className="hover:bg-softblue/60 transition">
                  <td className="p-3.5">
                    <span className="font-extrabold text-navy block">{r.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {r.sku} &bull; {r.brand}
                    </span>
                  </td>
                  {scopeBranch === "all" && (
                    <td className="p-3.5 font-semibold text-royal">{r.branchShortName}</td>
                  )}
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.drugClassification === "keras"
                          ? "bg-rose-100 text-rose-800"
                          : r.drugClassification === "bebas_terbatas"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {r.drugClassification === "keras"
                        ? "Keras (Rx)"
                        : r.drugClassification === "bebas_terbatas"
                        ? "Terbatas"
                        : "Bebas"}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-600">{r.batchNo}</td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-600">
                    {r.expiredDate}
                  </td>
                  <td
                    className={`p-3.5 text-center font-black tabular-nums ${
                      r.isLowStock ? "text-rose-600" : "text-navy"
                    }`}
                  >
                    {r.stockQty}
                  </td>
                  <td className="p-3.5 text-right font-mono text-slate-700 tabular-nums">
                    {formatIDR(r.buyPriceHpp)}
                  </td>
                  <td className="p-3.5 text-right font-mono font-bold text-royal tabular-nums">
                    {formatIDR(r.sellPrice)}
                  </td>
                  <td className="p-3.5 text-center">
                    {r.stockQty <= 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                        Habis
                      </span>
                    ) : r.isLowStock ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        Low Stock
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Aman
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-center">
                    {canRestock ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleQuickRestock(r)}
                          className="px-2 py-1 rounded-lg bg-softblue hover:bg-cyan/25 text-navy font-bold text-[10px] border border-slate-200 transition"
                          title="Quick Restock +10 unit tunai"
                        >
                          +10 Tunai
                        </button>
                        <button
                          type="button"
                          onClick={() => openRestockForRow(r)}
                          className="px-2 py-1 rounded-lg bg-navy hover:bg-navy-light text-cyan font-bold text-[10px] transition"
                        >
                          Faktur PBF
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">
                        Read-Only (SIPA)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RESTOCK PBF MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-cleanwhite rounded-3xl shadow-2xl max-w-lg w-full border border-royal/20 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-cyan text-navy flex items-center justify-center">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-navy text-base">
                    Input Pembelian Stok (Restock PBF / Supplier)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Otomatis menambah stok cabang &amp; jurnal Dr Persediaan (1-104)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRestock} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-navy block mb-1">Cabang Tujuan *</label>
                  <select
                    value={targetBranchId}
                    disabled={!isSuperAdmin}
                    onChange={(e) => handleTargetBranchChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold disabled:opacity-70"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-navy block mb-1">
                    Nama PBF / Supplier *
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">Pilih Produk Obat *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelectChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold"
                >
                  {uniqueProducts.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-navy block mb-1">Qty Beli *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-navy block mb-1">HPP / Unit *</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={buyPriceHpp}
                    onChange={(e) => setBuyPriceHpp(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-bold text-navy block mb-1">Harga Jual</label>
                  <input
                    type="number"
                    min={100}
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-navy block mb-1">No. Batch Baru</label>
                  <input
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-navy block mb-1">Expired Date</label>
                  <input
                    type="text"
                    value={expiredDate}
                    onChange={(e) => setExpiredDate(e.target.value)}
                    placeholder="YYYY-MM"
                    className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-navy block mb-1">
                  Metode Pembayaran Kulakan PBF *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as "kas" | "bank" | "utang")
                  }
                  className="w-full px-3 py-2 rounded-xl bg-softblue border border-slate-200 text-navy font-bold"
                >
                  <option value="kas">Tunai Laci Kasir (Cr 1-101 Kas Tunai)</option>
                  <option value="bank">Transfer Bank (Cr 1-102 Bank / Kas Digital)</option>
                  <option value="utang">
                    Kredit / Tempo PBF 30 Hari (Cr 2-101 Utang Dagang)
                  </option>
                </select>
              </div>

              <div className="p-3.5 bg-softblue rounded-xl flex items-center justify-between border border-royal/15">
                <span className="text-slate-600 font-semibold">
                  Total Nilai Faktur Pembelian:
                </span>
                <span className="font-black text-royal text-base tabular-nums">
                  {formatIDR(totalInvoicePreview)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Simpan Restock &amp; Posting Auto-Jurnal</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
