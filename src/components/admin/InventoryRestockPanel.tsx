"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  PackagePlus,
  Search,
  AlertTriangle,
  Check,
  X,
  Loader2,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  Wallet,
  Boxes,
  Package,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
import { formatIDR } from "@/lib/format";
import { IOS_SPRING_PILL } from "@/lib/admin-motion";
import { AdminClayKpiCard } from "./AdminClayKpiCard";

interface VendorRefundDTO {
  id: string;
  qty: number;
  unitCost: number;
  refundAmount: number;
  refundReason: string;
  refundDate: string;
  referenceNotes: string | null;
  status: string;
  requestedBy: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionNote: string | null;
  createdAt: string;
}

interface VendorPurchaseDTO {
  id: string;
  purchaseRef: string;
  branchId: string;
  productId: string;
  supplierName: string;
  batchNo: string | null;
  qty: number;
  refundedQty: number;
  unitCost: number;
  totalCost: number;
  paymentMethod: string;
  refundStatus: string;
  createdBy: string;
  createdAt: string;
  branch: { id: string; name: string; code: string };
  product: { id: string; sku: string; name: string; unit: string };
  refunds: VendorRefundDTO[];
}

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
  buyPriceHpp: number | null;
  sellPrice: number;
  valuation: number | null;
  isLowStock: boolean;
}

interface InventoryRestockPanelProps {
  onDataChanged?: () => void;
}

export function InventoryRestockPanel({ onDataChanged }: InventoryRestockPanelProps) {
  const { user, branches, activeBranch, refreshProducts, showToast } = useHopeCare();
  const isSuperAdmin = user?.role === "super_admin";
  const isCashier = user?.role === "cashier_admin";
  const canViewHpp = user?.role === "super_admin" || user?.role === "accounting_staff";
  const canReviewRefund = user?.role === "super_admin" || user?.role === "accounting_staff";
  const canRestock = user?.role === "super_admin" || user?.role === "cashier_admin";

  const [activeTab, setActiveTab] = useState<"inventory" | "purchases">("inventory");
  const [vendorPurchases, setVendorPurchases] = useState<VendorPurchaseDTO[]>([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [scopeBranch, setScopeBranch] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState<"all" | "low" | "out">(
    "all"
  );
  const [classificationFilter, setClassificationFilter] = useState<
    "all" | "bebas" | "bebas_terbatas" | "keras"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [rows, setRows] = useState<InventoryRowDTO[]>([]);
  const [branchInventoriesForModal, setBranchInventoriesForModal] = useState<
    InventoryRowDTO[]
  >([]);
  const [kpi, setKpi] = useState<{
    totalValuation: number | null;
    totalSku: number;
    lowStockCount: number;
  }>({ totalValuation: 0, totalSku: 0, lowStockCount: 0 });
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

  // Vendor Refund state
  const [refundTarget, setRefundTarget] = useState<VendorPurchaseDTO | null>(null);
  const [refundQty, setRefundQty] = useState("1");
  const [refundReason, setRefundReason] = useState("");
  const [refundDate, setRefundDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [refundNotes, setRefundNotes] = useState("");
  const [rejectTarget, setRejectTarget] = useState<VendorRefundDTO | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const effectiveBranchId = canViewHpp
    ? scopeBranch
    : activeBranch?.id ?? "all";

  const loadInventories = useCallback(async () => {
    if (!effectiveBranchId) return;
    const qs = new URLSearchParams({ branchId: effectiveBranchId });
    if (search.trim()) qs.set("q", search.trim());
    const cacheKey = `inventories:${qs.toString()}`;
    const cached = getSwrCache<{
      inventories: InventoryRowDTO[];
      kpi: { totalValuation: number | null; totalSku: number; lowStockCount: number };
    }>(cacheKey, { maxAgeMs: 60 * 1000 });

    if (cached) {
      setRows(cached.inventories);
      setKpi(cached.kpi);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`/api/inventories?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        if (!cached) {
          showToast("Gagal memuat data inventori cabang.", "error");
        }
        return;
      }
      const data = await res.json();
      const nextRows = data.inventories || [];
      const nextKpi = data.kpi || { totalValuation: 0, totalSku: 0, lowStockCount: 0 };
      setSwrCache(cacheKey, { inventories: nextRows, kpi: nextKpi });
      setRows(nextRows);
      setKpi(nextKpi);
    } catch {
      if (!cached) {
        showToast("Gagal terhubung ke server inventori.", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [effectiveBranchId, search, showToast]);

  const loadVendorPurchases = useCallback(async () => {
    if (!effectiveBranchId) return;
    const qs = effectiveBranchId !== "all" ? `?branchId=${encodeURIComponent(effectiveBranchId)}` : "";
    const cacheKey = `vendor-purchases:${effectiveBranchId}`;
    const cached = getSwrCache<VendorPurchaseDTO[]>(cacheKey, { maxAgeMs: 60 * 1000 });

    if (cached) {
      setVendorPurchases(cached);
      setLoadingPurchases(false);
    } else {
      setLoadingPurchases(true);
    }

    try {
      const res = await fetch(`/api/admin/vendor-purchases${qs}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.purchases) {
        setSwrCache(cacheKey, data.purchases);
        setVendorPurchases(data.purchases);
      } else if (!res.ok && !cached) {
        showToast(data.error || "Gagal memuat riwayat pembelian vendor.", "error");
      }
    } catch (error) {
      console.error(error);
      if (!cached) {
        showToast("Gagal terhubung ke server pembelian vendor.", "error");
      }
    } finally {
      setLoadingPurchases(false);
    }
  }, [effectiveBranchId, showToast]);

  useEffect(() => {
    loadInventories();
    loadVendorPurchases();
  }, [loadInventories, loadVendorPurchases]);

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
    const resolvedBranchId =
      row?.branchId ||
      (scopeBranch !== "all" ? scopeBranch : "") ||
      activeBranch?.id ||
      branches[0]?.id ||
      "";
    setTargetBranchId(resolvedBranchId);
    await loadModalCatalog(resolvedBranchId);

    const firstRow = row || rows[0];
    if (firstRow) {
      setSelectedProductId(firstRow.productId);
      setBuyPriceHpp(firstRow.buyPriceHpp !== null ? String(firstRow.buyPriceHpp) : "");
      setSellPrice(String(firstRow.sellPrice));
      setBatchNo(firstRow.batchNo);
      setExpiredDate(firstRow.expiredDate);
    }
    setQty("20");
    setPaymentMethod(isCashier ? "kas" : "bank");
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
      setBuyPriceHpp(match.buyPriceHpp !== null ? String(match.buyPriceHpp) : "");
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
          ...(isCashier ? {} : { sellPrice: sellPrice ? Number(sellPrice) : undefined }),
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
      await Promise.all([loadInventories(), loadVendorPurchases(), refreshProducts()]);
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
        await Promise.all([loadInventories(), loadVendorPurchases(), refreshProducts()]);
        onDataChanged?.();
        showToast(`+10 unit ${row.name} berhasil masuk stok & auto-jurnal!`, "success");
      } else {
        showToast(data.error || "Gagal quick restock", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openRefundModal = (purchase: VendorPurchaseDTO) => {
    const remaining = Math.max(1, purchase.qty - purchase.refundedQty);
    setRefundTarget(purchase);
    setRefundQty(String(remaining));
    setRefundReason("");
    setRefundDate(new Date().toISOString().slice(0, 10));
    setRefundNotes("");
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const qtyNum = Number(refundQty);
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      showToast("Kuantitas retur harus bilangan bulat positif", "error");
      return;
    }
    if (refundReason.trim().length < 5) {
      showToast("Alasan refund minimal 5 karakter", "error");
      return;
    }

    setSubmittingRefund(true);
    try {
      const res = await fetch("/api/admin/vendor-refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorPurchaseId: refundTarget.id,
          qty: qtyNum,
          refundReason: refundReason.trim(),
          refundDate,
          referenceNotes: refundNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengajukan refund vendor", "error");
        return;
      }
      setRefundTarget(null);
      await loadVendorPurchases();
      showToast(data.message || "Pengajuan refund berhasil dikirim untuk approval admin", "success");
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleReviewRefund = async (
    refundId: string,
    action: "APPROVE" | "REJECT",
    note?: string
  ) => {
    setSubmittingRefund(true);
    try {
      const res = await fetch(`/api/admin/vendor-refunds/${refundId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          rejectionNote: note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses review refund", "error");
        return;
      }
      setRejectTarget(null);
      setRejectNote("");
      await Promise.all([loadInventories(), loadVendorPurchases(), refreshProducts()]);
      onDataChanged?.();
      showToast(data.message || "Review refund berhasil diproses", "success");
    } finally {
      setSubmittingRefund(false);
    }
  };

  const totalInvoicePreview = (Number(qty) || 0) * (Number(buyPriceHpp) || 0);

  // Deduplicate complete unfiltered products list for dropdown
  const uniqueProducts = useMemo(() => {
    const sourceList =
      branchInventoriesForModal.length > 0 ? branchInventoriesForModal : rows;
    return Array.from(new Map(sourceList.map((r) => [r.productId, r])).values());
  }, [branchInventoriesForModal, rows]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const row of rows) {
      if (row.category) set.add(row.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [rows]);

  const hasActiveInventoryFilter =
    Boolean(search.trim()) ||
    stockStatusFilter !== "all" ||
    classificationFilter !== "all" ||
    categoryFilter !== "all" ||
    (isSuperAdmin && scopeBranch !== "all");

  const handleResetInventoryFilters = () => {
    setSearch("");
    setStockStatusFilter("all");
    setClassificationFilter("all");
    setCategoryFilter("all");
    if (isSuperAdmin) setScopeBranch("all");
  };

  const displayedRows = useMemo(() => {
    return rows.filter((r) => {
      if (stockStatusFilter === "out" && r.stockQty > 0) return false;
      if (stockStatusFilter === "low" && !(r.stockQty > 0 && r.isLowStock)) return false;
      if (
        classificationFilter !== "all" &&
        r.drugClassification !== classificationFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      return true;
    });
  }, [rows, stockStatusFilter, classificationFilter, categoryFilter]);

  return (
    <div className="space-y-5">
      {/* Sub-Tabs: Soft Pill Segmented Control */}
      <LayoutGroup id="inventory-subtabs">
        <div
          role="tablist"
          aria-label="Navigasi Inventori"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              {
                id: "inventory",
                label: `Stok & Inventori Cabang (${displayedRows.length})`,
                icon: Boxes,
              },
              {
                id: "purchases",
                label: `Pembelian Vendor & Refund (${vendorPurchases.length})`,
                icon: Package,
                hasPending: vendorPurchases.some(
                  (p) => p.refundStatus === "PENDING_REFUND_APPROVAL"
                ),
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const hasPending = "hasPending" in tab && tab.hasPending;
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="inventory-subtab-pill"
                    transition={IOS_SPRING_PILL}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-blue-50/90 border border-blue-100/80 shadow-none pointer-events-none"
                  />
                )}
                <Icon
                  strokeWidth={1.75}
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    isActive ? "text-blue-600" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{tab.label}</span>
                {hasPending && (
                  <span className="relative z-10 px-1.5 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-800 border border-amber-200/80 font-medium">
                    Pending
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* KPI Cards */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          canViewHpp ? "lg:grid-cols-3" : "lg:grid-cols-2"
        } gap-3 md:gap-4`}
      >
        {canViewHpp && kpi.totalValuation !== null && (
          <AdminClayKpiCard
            label="Valuasi Persediaan"
            value={formatIDR(kpi.totalValuation)}
            variant="ice"
            icon={<Wallet className="w-4 h-4" />}
          />
        )}
        <AdminClayKpiCard
          label="Total SKU"
          value={kpi.totalSku}
          variant="royal"
          icon={<Boxes className="w-4 h-4" />}
        />
        <AdminClayKpiCard
          label="Stok Menipis"
          value={`${kpi.lowStockCount} Produk`}
          variant="navy"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
      </div>

      {activeTab === "inventory" ? (
      <>
      {/* Unified Table Card (Odoo-Lite Toolbar + Table) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {canRestock && (
              <button
                type="button"
                onClick={() => openRestockForRow()}
                className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Restock Stok</span>
              </button>
            )}

            <div className="relative w-52 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari obat, SKU, nomor batch..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

            {canViewHpp && (
              <select
                value={scopeBranch}
                onChange={(e) => setScopeBranch(e.target.value)}
                aria-label="Filter Cabang"
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
              >
                <option value="all">Semua Cabang ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={classificationFilter}
              onChange={(e) =>
                setClassificationFilter(
                  e.target.value as "all" | "bebas" | "bebas_terbatas" | "keras"
                )
              }
              aria-label="Filter Golongan Obat"
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
            >
              <option value="all">Semua Golongan</option>
              <option value="bebas">Bebas</option>
              <option value="bebas_terbatas">Terbatas</option>
              <option value="keras">Keras (Rx)</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter Kategori"
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
            >
              <option value="all">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-white rounded-full border border-slate-200/80 text-[11px]">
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
                  className={`px-3 py-1 rounded-full transition cursor-pointer ${
                    stockStatusFilter === opt.key
                      ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                      : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {hasActiveInventoryFilter && (
              <button
                type="button"
                onClick={handleResetInventoryFilters}
                className="px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-600 hover:text-[#0B57D0] font-semibold text-xs inline-flex items-center gap-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={loadInventories}
              className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] border border-slate-200 text-[#0B57D0] transition cursor-pointer"
              title="Refresh stok"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
              <tr>
                <th className="p-3.5">SKU &amp; Nama Obat</th>
                {effectiveBranchId === "all" && <th className="p-3.5">Cabang</th>}
                <th className="p-3.5">Golongan</th>
                <th className="p-3.5">No. Batch</th>
                <th className="p-3.5">Exp. Date</th>
                <th className="p-3.5 text-center">Stok</th>
                {canViewHpp && <th className="p-3.5 text-right">Harga Beli (HPP)</th>}
                <th className="p-3.5 text-right">Harga Jual</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-center">Aksi Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8FAFC] transition">
                  <td className="p-3.5">
                    <span className="font-extrabold text-slate-900 block">{r.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {r.sku} &bull; {r.brand}
                    </span>
                  </td>
                  {effectiveBranchId === "all" && (
                    <td className="p-3.5 font-semibold text-[#0B57D0]">{r.branchShortName}</td>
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
                      r.isLowStock ? "text-rose-600" : "text-slate-900"
                    }`}
                  >
                    {r.stockQty}
                  </td>
                  {canViewHpp && (
                    <td className="p-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {r.buyPriceHpp !== null ? formatIDR(r.buyPriceHpp) : "—"}
                    </td>
                  )}
                  <td className="p-3.5 text-right font-mono font-bold text-[#0B57D0] tabular-nums">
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
                        {r.buyPriceHpp !== null && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleQuickRestock(r)}
                            className="px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#EBF2FF] text-slate-900 font-bold text-[10px] border border-slate-200 transition"
                            title="Quick Restock +10 unit tunai"
                          >
                            +10 Tunai
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openRestockForRow(r)}
                          className="px-2 py-1 rounded-lg bg-[#0B57D0] hover:bg-[#0947AD] text-white font-bold text-[10px] transition"
                        >
                          Faktur PBF
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">
                        Read-Only
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      ) : (
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {canRestock && (
              <button
                type="button"
                onClick={() => openRestockForRow()}
                className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Restock Stok</span>
              </button>
            )}
            {isSuperAdmin && (
              <select
                value={scopeBranch}
                onChange={(e) => setScopeBranch(e.target.value)}
                aria-label="Filter Cabang Pembelian"
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
              >
                <option value="all">Semua Cabang ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            )}
            <div className="pl-1">
              <h4 className="text-xs font-bold text-slate-900">
                Riwayat Pembelian Vendor (PBF) &amp; Refund
              </h4>
            </div>
          </div>
          <button
            type="button"
            onClick={loadVendorPurchases}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0B57D0] cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingPurchases ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="py-3 px-4">Ref / Tanggal</th>
                <th className="py-3 px-4">Produk & Vendor</th>
                <th className="py-3 px-4">Cabang</th>
                <th className="py-3 px-4 text-right">Qty Beli</th>
                <th className="py-3 px-4 text-right">Total HPP</th>
                <th className="py-3 px-4">Status Refund</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loadingPurchases && vendorPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#0B57D0]" />
                    Memuat data pembelian vendor...
                  </td>
                </tr>
              ) : vendorPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Belum ada riwayat pembelian vendor yang tercatat. Gunakan tombol &ldquo;Input Pembelian Stok (Restock PBF)&rdquo; untuk mencatat pembelian baru.
                  </td>
                </tr>
              ) : (
                vendorPurchases.map((p) => {
                  const pendingRefund = p.refunds.find(
                    (r) => r.status === "PENDING_REFUND_APPROVAL"
                  );
                  const latestRefund = p.refunds[0];
                  const remainingQty = p.qty - p.refundedQty;

                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                      <td className="py-3 px-4 align-top">
                        <p className="font-mono font-bold text-slate-900">{p.purchaseRef}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {new Date(p.createdAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="font-bold text-slate-900">{p.product.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Supplier: <span className="font-semibold text-slate-700">{p.supplierName}</span>
                          {p.batchNo ? ` • Batch ${p.batchNo}` : ""}
                        </p>
                        {latestRefund && (
                          <div className="mt-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 space-y-0.5">
                            <p className="text-slate-700">
                              <span className="font-semibold">Alasan Refund:</span> {latestRefund.refundReason} ({latestRefund.qty} {p.product.unit} • {formatIDR(latestRefund.refundAmount)})
                            </p>
                            {latestRefund.rejectionNote && (
                              <p className="text-rose-700 font-medium">
                                Catatan Penolakan: {latestRefund.rejectionNote}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {p.branch.name}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-1 uppercase">{p.paymentMethod}</p>
                      </td>
                      <td className="py-3 px-4 text-right align-top tabular-nums">
                        <p className="font-bold text-slate-900">
                          {p.qty} {p.product.unit}
                        </p>
                        {p.refundedQty > 0 && (
                          <p className="text-[11px] text-rose-600 font-semibold">
                            Diretur: {p.refundedQty}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right align-top tabular-nums">
                        <p className="font-bold text-slate-900">{formatIDR(p.totalCost)}</p>
                        <p className="text-[11px] text-slate-400">@ {formatIDR(p.unitCost)}</p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {p.refundStatus === "PENDING_REFUND_APPROVAL" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                            <Clock className="w-3 h-3" />
                            Menunggu Approval Admin
                          </span>
                        ) : p.refundStatus === "REFUNDED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            REFUNDED
                          </span>
                        ) : p.refundStatus === "PARTIALLY_REFUNDED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800">
                            <CheckCircle2 className="w-3 h-3" />
                            PARTIAL REFUND
                          </span>
                        ) : p.refundStatus === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                            <XCircle className="w-3 h-3" />
                            Ditolak Admin
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Normal</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right align-top">
                        <div className="flex flex-col items-end gap-1.5">
                          {pendingRefund &&
                            canReviewRefund &&
                            (isSuperAdmin || pendingRefund.requestedBy !== user?.name) && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={submittingRefund}
                                onClick={() => handleReviewRefund(pendingRefund.id, "APPROVE")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={submittingRefund}
                                onClick={() => {
                                  setRejectTarget(pendingRefund);
                                  setRejectNote("");
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Tolak
                              </button>
                            </div>
                          )}
                          {!pendingRefund && remainingQty > 0 && (
                            <button
                              type="button"
                              onClick={() => openRefundModal(p)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-sky-100 border border-[#0B57D0]/25 text-slate-900 text-[11px] font-bold"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-[#0B57D0]" />
                              Ajukan Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* RESTOCK PBF MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-[#0B57D0]/20 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">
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
                className="p-1 text-slate-400 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRestock} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-900 block mb-1">Cabang Tujuan *</label>
                  <select
                    value={targetBranchId}
                    disabled={!isSuperAdmin}
                    onChange={(e) => handleTargetBranchChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold disabled:opacity-70"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-900 block mb-1">
                    Nama PBF / Supplier *
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-900 block mb-1">Pilih Produk Obat *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelectChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold"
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
                  <label className="font-bold text-slate-900 block mb-1">Qty Beli *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-900 block mb-1">HPP / Unit *</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={buyPriceHpp}
                    onChange={(e) => setBuyPriceHpp(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-bold text-slate-900 block mb-1">
                    Harga Jual {isCashier ? "(Terkunci)" : ""}
                  </label>
                  <input
                    type="number"
                    min={100}
                    disabled={isCashier}
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-900 block mb-1">No. Batch Baru</label>
                  <input
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-900 block mb-1">Expired Date</label>
                  <input
                    type="text"
                    value={expiredDate}
                    onChange={(e) => setExpiredDate(e.target.value)}
                    placeholder="YYYY-MM"
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-900 block mb-1">
                  Metode Pembayaran Kulakan PBF *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as "kas" | "bank" | "utang")
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-bold"
                >
                  <option value="kas">Tunai Laci Kasir (Cr 1-101 Kas Tunai)</option>
                  {!isCashier && (
                    <option value="bank">Transfer Bank (Cr 1-102 Bank / Kas Digital)</option>
                  )}
                  <option value="utang">
                    Kredit / Tempo PBF 30 Hari (Cr 2-101 Utang Dagang)
                  </option>
                </select>
              </div>

              <div className="p-3.5 bg-[#F8FAFC] rounded-xl flex items-center justify-between border border-slate-200/80">
                <span className="text-slate-600 font-semibold">
                  Total Nilai Faktur Pembelian:
                </span>
                <span className="font-black text-[#0B57D0] text-base tabular-nums">
                  {formatIDR(totalInvoicePreview)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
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
      {/* AJUKAN REFUND VENDOR MODAL */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRefund}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="bg-[#0B57D0] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#0B57D0]" />
                <div>
                  <h3 className="font-bold text-sm">Ajukan Refund Pembelian Vendor</h3>
                  <p className="text-[11px] text-sky-200">{refundTarget.purchaseRef}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-[#F8FAFC] rounded-xl p-3 border border-slate-200 text-xs space-y-1">
                <p className="font-bold text-slate-900">{refundTarget.product.name}</p>
                <p className="text-slate-600">
                  Vendor: <span className="font-semibold">{refundTarget.supplierName}</span> • Cabang:{" "}
                  <span className="font-semibold">{refundTarget.branch.name}</span>
                </p>
                <p className="text-slate-600 tabular-nums">
                  Maksimal retur: <span className="font-bold">{refundTarget.qty - refundTarget.refundedQty} {refundTarget.product.unit}</span> (@ {formatIDR(refundTarget.unitCost)})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-900 block mb-1">
                    Kuantitas Retur *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={refundTarget.qty - refundTarget.refundedQty}
                    required
                    value={refundQty}
                    onChange={(e) => setRefundQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-900 block mb-1">
                    Tanggal Retur *
                  </label>
                  <input
                    type="date"
                    required
                    value={refundDate}
                    onChange={(e) => setRefundDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-900 block mb-1">
                  Alasan Refund / Retur ke Vendor *
                </label>
                <textarea
                  rows={2}
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Contoh: Kemasan rusak saat penerimaan / mendekati expired date"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-900 block mb-1">
                  Catatan Referensi Retur (Opsional)
                </label>
                <input
                  type="text"
                  value={refundNotes}
                  onChange={(e) => setRefundNotes(e.target.value)}
                  placeholder="No. Nota Retur / Surat Jalan PBF"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between">
                <span className="text-amber-900 font-medium">Estimasi Dana Refund:</span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {formatIDR((Number(refundQty) || 0) * refundTarget.unitCost)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submittingRefund}
                className="w-full py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0B57D0] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {submittingRefund ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                <span>Kirim Pengajuan Refund (Perlu Approval Admin)</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TOLAK REFUND VENDOR MODAL */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectNote.trim().length < 5) {
                showToast("Catatan penolakan minimal 5 karakter", "error");
                return;
              }
              handleReviewRefund(rejectTarget.id, "REJECT", rejectNote.trim());
            }}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="bg-rose-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5" />
                <h3 className="font-bold text-sm">Tolak Pengajuan Refund Vendor</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Menolak pengajuan ini tidak akan mengubah stok inventori maupun jurnal laporan keuangan.
              </p>
              <div>
                <label className="text-xs font-bold text-slate-900 block mb-1">
                  Catatan Penolakan Admin *
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="Jelaskan alasan penolakan refund vendor..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingRefund ? "Memproses..." : "Konfirmasi Tolak"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
