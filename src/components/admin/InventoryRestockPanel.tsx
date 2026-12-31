"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  PackagePlus,
  Building2,
  Plus,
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
  Pill,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { getSwrCache, setSwrCache } from "@/lib/swr-cache";
import { formatIDR } from "@/lib/format";
import { IOS_SPRING_PILL } from "@/lib/admin-motion";
import { AdminClayKpiCard } from "./AdminClayKpiCard";

interface VendorRefundDTO {
  id: string;
  qty: number;
  unitBuyPrice: number;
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

interface SupplierPartnerDTO {
  id: string;
  code: string | null;
  name: string;
  category: string | null;
  phone: string | null;
  contactPerson: string | null;
  address: string | null;
  defaultDueDays: number;
  isActive: boolean;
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
  unitBuyPrice: number;
  totalCost: number;
  paymentMethod: string;
  refundStatus: string;
  createdBy: string;
  createdAt: string;
  branch: { id: string; name: string; code: string };
  product: { id: string; sku: string; name: string; unit: string };
  partner?: { id: string; code: string | null; name: string } | null;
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
  imageUrl?: string | null;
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
  const canManageSuppliers = user?.role === "super_admin" || user?.role === "accounting_staff";
  const canRestock = user?.role === "super_admin" || user?.role === "cashier_admin";

  const [activeTab, setActiveTab] = useState<"inventory" | "purchases">("inventory");
  const [vendorPurchases, setVendorPurchases] = useState<VendorPurchaseDTO[]>([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [search, setSearch] = useState("");
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchaseVendorFilter, setPurchaseVendorFilter] = useState("all");
  const [stockStatusFilter, setStockStatusFilter] = useState<"all" | "low" | "out">(
    "all"
  );
  const [classificationFilter, setClassificationFilter] = useState<
    "all" | "bebas" | "bebas_terbatas" | "keras"
  >("all");
  const [rows, setRows] = useState<InventoryRowDTO[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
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
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [productModalSearch, setProductModalSearch] = useState("");
  const [suppliers, setSuppliers] = useState<SupplierPartnerDTO[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [qty, setQty] = useState("20");
  const [buyPriceHpp, setBuyPriceHpp] = useState("5500");
  const [sellPrice, setSellPrice] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [expiredDate, setExpiredDate] = useState("2028-12");
  const [paymentMethod, setPaymentMethod] = useState<"kas" | "bank" | "utang">("bank");
  const [submitting, setSubmitting] = useState(false);

  // Kelola Supplier Modal State
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [showAddSupplierForm, setShowAddSupplierForm] = useState(false);
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierCode, setNewSupplierCode] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");
  const [newSupplierContact, setNewSupplierContact] = useState("");
  const [newSupplierDueDays, setNewSupplierDueDays] = useState("30");
  const [newSupplierAddress, setNewSupplierAddress] = useState("");

  // Vendor Refund state
  const [refundTarget, setRefundTarget] = useState<VendorPurchaseDTO | null>(null);
  const [refundQty, setRefundQty] = useState("1");
  const [refundReason, setRefundReason] = useState("");
  const [refundDate, setRefundDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [refundNotes, setRefundNotes] = useState("");
  const [rejectTarget, setRejectTarget] = useState<VendorRefundDTO | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const effectiveBranchId = activeBranch?.id ?? "";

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

  const loadSuppliers = useCallback(async () => {
    setLoadingSuppliers(true);
    try {
      const res = await fetch("/api/admin/partners?type=SUPPLIER", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const activeSuppliers = ((data.partners || []) as SupplierPartnerDTO[]).filter(
          (s) => s.isActive !== false
        );
        setSuppliers(activeSuppliers);
        if (activeSuppliers.length > 0) {
          setSelectedSupplierId((prevId) => {
            const exists = activeSuppliers.some((s) => s.id === prevId);
            if (prevId && exists) return prevId;
            setSupplierName(activeSuppliers[0].name);
            return activeSuppliers[0].id;
          });
        }
      }
    } catch {
      // ignore silent supplier load error
    } finally {
      setLoadingSuppliers(false);
    }
  }, []);

  useEffect(() => {
    loadInventories();
    loadVendorPurchases();
  }, [loadInventories, loadVendorPurchases]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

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
      activeBranch?.id ||
      branches[0]?.id ||
      "";
    setTargetBranchId(resolvedBranchId);
    setProductSearchOpen(false);
    setProductModalSearch("");
    await Promise.all([loadModalCatalog(resolvedBranchId), loadSuppliers()]);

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

  const closeRestockModal = () => {
    setModalOpen(false);
    setProductSearchOpen(false);
    setProductModalSearch("");
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim()) {
      showToast("Nama supplier / PBF wajib diisi.", "error");
      return;
    }
    setSavingSupplier(true);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SUPPLIER",
          name: newSupplierName.trim(),
          code: newSupplierCode.trim() || undefined,
          category: "PBF",
          phone: newSupplierPhone.trim() || undefined,
          contactPerson: newSupplierContact.trim() || undefined,
          address: newSupplierAddress.trim() || undefined,
          defaultDueDays: Number(newSupplierDueDays) || 30,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menambahkan supplier PBF baru.", "error");
        return;
      }
      const created = data.partner as SupplierPartnerDTO | undefined;
      setNewSupplierName("");
      setNewSupplierCode("");
      setNewSupplierPhone("");
      setNewSupplierContact("");
      setNewSupplierDueDays("30");
      setNewSupplierAddress("");
      setShowAddSupplierForm(false);
      await loadSuppliers();
      if (created?.id) {
        setSelectedSupplierId(created.id);
        setSupplierName(created.name);
      }
      setSupplierModalOpen(false);
      showToast("Supplier baru berhasil ditambahkan dan dipilih.", "success");
    } finally {
      setSavingSupplier(false);
    }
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
    const selectedSupplierObj = suppliers.find((s) => s.id === selectedSupplierId);
    const resolvedSupplier = selectedSupplierObj?.name || supplierName.trim();
    if (!targetBranchId || !selectedProductId || numQty <= 0 || numHpp <= 0) {
      showToast("Mohon lengkapi jumlah & harga beli HPP yang valid", "error");
      return;
    }
    if (!selectedSupplierId && !resolvedSupplier) {
      showToast("Mohon pilih supplier / PBF terlebih dahulu", "error");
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
          partnerId: selectedSupplierId || undefined,
          supplierName: resolvedSupplier,
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mencatat restock PBF", "error");
        return;
      }

      closeRestockModal();
      await Promise.all([loadInventories(), loadVendorPurchases(), refreshProducts()]);
      onDataChanged?.();
      showToast(data.message, "success");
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

  const selectedModalProduct = useMemo(
    () => uniqueProducts.find((p) => p.productId === selectedProductId) || null,
    [uniqueProducts, selectedProductId]
  );

  const filteredModalProducts = useMemo(() => {
    const q = productModalSearch.trim().toLowerCase();
    if (!q) return uniqueProducts;
    const matches = uniqueProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
    if (
      selectedModalProduct &&
      !matches.some((p) => p.productId === selectedModalProduct.productId)
    ) {
      return [selectedModalProduct, ...matches];
    }
    return matches;
  }, [uniqueProducts, productModalSearch, selectedModalProduct]);

  const modalQuickMatches = useMemo(() => {
    const q = productModalSearch.trim().toLowerCase();
    if (!q) return [];
    return uniqueProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [uniqueProducts, productModalSearch]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.contactPerson || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q)
    );
  }, [suppliers, supplierSearch]);

  const vendorFilterOptions = useMemo(() => {
    const set = new Set<string>();
    vendorPurchases.forEach((p) => {
      const label = (p.partner?.name || p.supplierName || "").trim();
      if (label) set.add(label);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [vendorPurchases]);

  const hasActiveInventoryFilter =
    Boolean(search.trim()) ||
    stockStatusFilter !== "all" ||
    classificationFilter !== "all";

  const hasActivePurchaseFilter =
    Boolean(purchaseSearch.trim()) || purchaseVendorFilter !== "all";

  const handleResetInventoryFilters = () => {
    setSearch("");
    setStockStatusFilter("all");
    setClassificationFilter("all");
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
      return true;
    });
  }, [rows, stockStatusFilter, classificationFilter]);

  const displayedPurchases = useMemo(() => {
    const q = purchaseSearch.trim().toLowerCase();
    return vendorPurchases.filter((p) => {
      const vendorLabel = (p.partner?.name || p.supplierName || "").trim();
      if (purchaseVendorFilter !== "all" && vendorLabel !== purchaseVendorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.product.name.toLowerCase().includes(q) ||
        vendorLabel.toLowerCase().includes(q) ||
        p.purchaseRef.toLowerCase().includes(q)
      );
    });
  }, [vendorPurchases, purchaseSearch, purchaseVendorFilter]);

  const selectedModalBranchName =
    branches.find((b) => b.id === targetBranchId)?.shortName ||
    activeBranch?.shortName ||
    "Cabang";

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
      {/* Unified Table Card (Clean Single-Line Toolbar + Branch-Synced Table) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari obat, SKU, atau batch..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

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

            <div className="inline-flex items-center gap-1 p-1 bg-white rounded-full border border-slate-200/80 text-[11px]">
              {[
                { key: "all", label: "Semua" },
                { key: "low", label: "Menipis" },
                { key: "out", label: "Habis" },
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
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadInventories}
              className="w-9 h-9 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] border border-slate-200 text-[#0B57D0] flex items-center justify-center transition cursor-pointer"
              title="Refresh stok"
              aria-label="Refresh stok"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>

            {canRestock && (
              <button
                type="button"
                onClick={() => openRestockForRow()}
                className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Restock</span>
              </button>
            )}
          </div>
        </div>

        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
              <tr>
                <th className="py-3 px-4 font-medium">Produk</th>
                <th className="py-3 px-3.5 font-medium whitespace-nowrap">Exp. Date</th>
                <th className="py-3 px-3.5 text-right font-medium whitespace-nowrap">Stok (pcs)</th>
                <th className="py-3 px-3.5 text-right font-medium whitespace-nowrap">Harga</th>
                {canRestock && (
                  <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && displayedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4 + (canRestock ? 1 : 0)}
                    className="py-12 text-center text-slate-500"
                  >
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#0B57D0]" />
                    <span>Memuat data inventori cabang...</span>
                  </td>
                </tr>
              ) : displayedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4 + (canRestock ? 1 : 0)}
                    className="py-12 text-center text-slate-500"
                  >
                    Tidak ada produk yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                displayedRows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                          {r.imageUrl && !failedImages[r.id] ? (
                            <img
                              src={r.imageUrl}
                              alt={r.name}
                              loading="lazy"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [r.id]: true,
                                }))
                              }
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <Pill
                              className="w-4 h-4 text-slate-300"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-slate-900 truncate">
                            {r.name}
                          </span>
                          {r.drugClassification === "keras" && (
                            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium shrink-0 bg-rose-50 text-rose-600">
                              Rx
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {r.expiredDate}
                    </td>

                    <td
                      className={`py-3 px-3.5 text-right whitespace-nowrap font-medium tabular-nums ${
                        r.stockQty <= 0
                          ? "text-rose-600"
                          : r.isLowStock
                          ? "text-amber-700"
                          : "text-slate-900"
                      }`}
                    >
                      {r.stockQty.toLocaleString("id-ID")}
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <span className="font-semibold text-[#0B57D0] tabular-nums block">
                        {formatIDR(r.sellPrice)}
                      </span>
                      {canViewHpp && r.buyPriceHpp !== null && (
                        <span className="text-[11px] text-slate-400 tabular-nums block mt-0.5">
                          HPP {formatIDR(r.buyPriceHpp)}
                        </span>
                      )}
                    </td>

                    {canRestock && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openRestockForRow(r)}
                          className="px-3.5 py-1.5 rounded-full bg-blue-50/90 hover:bg-[#0B57D0] text-[#0B57D0] hover:text-white border border-blue-100/80 font-medium text-[11px] transition cursor-pointer"
                        >
                          Restock
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      ) : (
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={purchaseSearch}
                onChange={(e) => setPurchaseSearch(e.target.value)}
                placeholder="Cari produk atau supplier..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

            <select
              value={purchaseVendorFilter}
              onChange={(e) => setPurchaseVendorFilter(e.target.value)}
              aria-label="Filter Vendor"
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer max-w-[230px]"
            >
              <option value="all">
                Semua Vendor ({vendorFilterOptions.length})
              </option>
              {vendorFilterOptions.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </select>

            {hasActivePurchaseFilter && (
              <button
                type="button"
                onClick={() => {
                  setPurchaseSearch("");
                  setPurchaseVendorFilter("all");
                }}
                className="px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-600 hover:text-[#0B57D0] font-semibold text-xs inline-flex items-center gap-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadVendorPurchases}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#0B57D0] hover:bg-blue-50 flex items-center justify-center cursor-pointer transition"
              title="Refresh pembelian vendor"
              aria-label="Refresh pembelian vendor"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPurchases ? "animate-spin" : ""}`} />
            </button>
            {canRestock && (
              <button
                type="button"
                onClick={() => openRestockForRow()}
                className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Restock</span>
              </button>
            )}
          </div>
        </div>

        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="py-3 px-4 font-medium">Produk</th>
                <th className="py-3 px-3.5 font-medium whitespace-nowrap">Vendor / Supplier</th>
                <th className="py-3 px-3.5 text-right font-medium whitespace-nowrap">Qty</th>
                <th className="py-3 px-3.5 text-right font-medium whitespace-nowrap">Total</th>
                <th className="py-3 px-3.5 font-medium whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loadingPurchases && displayedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#0B57D0]" />
                    <span>Memuat data pembelian vendor...</span>
                  </td>
                </tr>
              ) : displayedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    {hasActivePurchaseFilter
                      ? "Tidak ada pembelian yang cocok dengan filter."
                      : "Belum ada riwayat pembelian vendor di cabang ini."}
                  </td>
                </tr>
              ) : (
                displayedPurchases.map((p) => {
                  const pendingRefund = p.refunds.find(
                    (r) => r.status === "PENDING_REFUND_APPROVAL"
                  );
                  const latestRefund = p.refunds[0];
                  const remainingQty = p.qty - p.refundedQty;
                  const vendorDisplayName = p.partner?.name || p.supplierName || "—";
                  const paymentLabel =
                    p.paymentMethod === "kas"
                      ? "Kas"
                      : p.paymentMethod === "bank"
                      ? "Bank"
                      : p.paymentMethod === "utang"
                      ? "Utang"
                      : p.paymentMethod;
                  const purchaseDate = new Date(p.createdAt).toLocaleDateString(
                    "id-ID",
                    {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }
                  );

                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="font-medium text-slate-900">{p.product.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {purchaseDate}
                        </p>
                        {latestRefund && (
                          <p
                            className={`text-[11px] mt-0.5 truncate max-w-[300px] ${
                              latestRefund.rejectionNote
                                ? "text-rose-600"
                                : "text-slate-500"
                            }`}
                          >
                            {latestRefund.rejectionNote
                              ? `Ditolak: ${latestRefund.rejectionNote}`
                              : `Alasan: ${latestRefund.refundReason}`}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3.5 min-w-[180px]">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#0B57D0] flex items-center justify-center shrink-0">
                            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800 leading-snug">
                              {vendorDisplayName}
                            </p>
                            {p.partner?.code && (
                              <span className="inline-block mt-0.5 text-[10px] font-mono text-slate-400">
                                {p.partner.code}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap tabular-nums">
                        <p className="font-semibold text-slate-900">
                          {p.qty} {p.product.unit}
                        </p>
                        {p.refundedQty > 0 && (
                          <p className="text-[11px] text-rose-600 font-medium mt-0.5">
                            &minus;{p.refundedQty} retur
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap tabular-nums">
                        <p className="font-semibold text-[#0B57D0]">
                          {formatIDR(p.totalCost)}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {paymentLabel}
                        </p>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {p.refundStatus === "PENDING_REFUND_APPROVAL" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                            <Clock className="w-3 h-3" />
                            Menunggu
                          </span>
                        ) : p.refundStatus === "REFUNDED" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            <CheckCircle2 className="w-3 h-3" />
                            Selesai
                          </span>
                        ) : p.refundStatus === "PARTIALLY_REFUNDED" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE]">
                            Sebagian
                          </span>
                        ) : p.refundStatus === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80">
                            <XCircle className="w-3 h-3" />
                            Ditolak
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {pendingRefund &&
                        canReviewRefund &&
                        (isSuperAdmin || pendingRefund.requestedBy !== user?.name) ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={submittingRefund}
                              onClick={() => handleReviewRefund(pendingRefund.id, "APPROVE")}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={submittingRefund}
                              onClick={() => {
                                setRejectTarget(pendingRefund);
                                setRejectNote("");
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : !pendingRefund && remainingQty > 0 ? (
                          <button
                            type="button"
                            onClick={() => openRefundModal(p)}
                            className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#0B57D0] text-[#0B57D0] hover:text-white border border-[#BFDBFE] font-semibold text-[11px] transition cursor-pointer"
                          >
                            Refund
                          </button>
                        ) : null}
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

      {/* RESTOCK MODAL */}
      {modalOpen && (
        <div
          onClick={closeRestockModal}
          className="fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl shadow-slate-900/15 max-w-lg w-full max-h-[90vh] flex flex-col border border-slate-200/90 overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#F4F8FF] via-[#FAFCFF] to-white border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#0B57D0] text-white shadow-sm shadow-blue-600/20 flex items-center justify-center shrink-0">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900 text-sm">
                      Restock Stok Obat
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#0B57D0] border border-[#BFDBFE]/80 text-[10px] font-semibold">
                      Cabang {selectedModalBranchName}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    Catat barang masuk &amp; sinkronkan stok cabang
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRestockModal}
                aria-label="Tutup modal restock"
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitRestock}
              className="flex-1 flex flex-col min-h-0 text-xs"
            >
              <div className="p-5 space-y-4 overflow-y-auto admin-thin-scroll flex-1">
                {/* Produk Obat + Inline Search Button */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="font-semibold text-slate-700">
                      Produk Obat
                    </label>
                    {selectedModalProduct && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold tabular-nums">
                        Stok: {selectedModalProduct.stockQty}{" "}
                        {selectedModalProduct.unit}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedProductId}
                      onChange={(e) => handleProductSelectChange(e.target.value)}
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:bg-white focus:border-[#0B57D0] cursor-pointer"
                    >
                      {filteredModalProducts.map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setProductSearchOpen((prev) => {
                          if (prev) setProductModalSearch("");
                          return !prev;
                        })
                      }
                      title="Cari obat"
                      aria-label="Cari obat"
                      className={`w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                        productSearchOpen
                          ? "bg-[#0B57D0] text-white border-[#0B57D0] shadow-sm shadow-blue-600/20"
                          : "bg-[#F8FAFC] hover:bg-[#EFF6FF] text-slate-600 hover:text-[#0B57D0] border-slate-200 hover:border-[#BFDBFE]"
                      }`}
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  </div>

                  {productSearchOpen && (
                    <div className="mt-2 rounded-2xl border border-[#BFDBFE]/80 bg-[#F8FBFF] p-2.5 space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          autoFocus
                          value={productModalSearch}
                          onChange={(e) => setProductModalSearch(e.target.value)}
                          placeholder="Ketik nama obat atau SKU..."
                          className="w-full pl-8 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-[#0B57D0]"
                        />
                        {productModalSearch && (
                          <button
                            type="button"
                            onClick={() => setProductModalSearch("")}
                            aria-label="Hapus pencarian obat"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {productModalSearch.trim() && (
                        <div className="max-h-40 overflow-y-auto admin-thin-scroll divide-y divide-slate-100 rounded-xl bg-white border border-slate-200/80">
                          {modalQuickMatches.length === 0 ? (
                            <p className="px-3 py-2.5 text-[11px] text-slate-400 text-center">
                              Obat tidak ditemukan.
                            </p>
                          ) : (
                            modalQuickMatches.map((p) => (
                              <button
                                key={p.productId}
                                type="button"
                                onClick={() => {
                                  handleProductSelectChange(p.productId);
                                  setProductSearchOpen(false);
                                  setProductModalSearch("");
                                }}
                                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#EFF6FF] transition cursor-pointer ${
                                  p.productId === selectedProductId
                                    ? "bg-[#EFF6FF]/70"
                                    : ""
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-900 truncate">
                                    {p.name}
                                  </p>
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    {p.sku}
                                  </p>
                                </div>
                                <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                                  Stok {p.stockQty}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Supplier / PBF Dropdown + Kelola Supplier Button */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="font-semibold text-slate-700">
                      Supplier / PBF
                    </label>
                    <span className="text-[10px] text-slate-400">
                      Master Supplier
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedSupplierId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedSupplierId(nextId);
                        const match = suppliers.find((s) => s.id === nextId);
                        setSupplierName(match?.name || "");
                      }}
                      disabled={loadingSuppliers && suppliers.length === 0}
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:bg-white focus:border-[#0B57D0] disabled:opacity-60 cursor-pointer"
                    >
                      {loadingSuppliers && suppliers.length === 0 ? (
                        <option value="">Memuat data supplier...</option>
                      ) : suppliers.length === 0 ? (
                        <option value="">
                          Belum ada supplier — klik Kelola Supplier
                        </option>
                      ) : (
                        suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                            {s.code ? ` (${s.code})` : ""}
                          </option>
                        ))
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSupplierSearch("");
                        setShowAddSupplierForm(false);
                        setSupplierModalOpen(true);
                      }}
                      title="Kelola Supplier / Tambah Supplier Baru"
                      aria-label="Kelola Supplier"
                      className="w-10 h-10 shrink-0 rounded-xl bg-[#EFF6FF] hover:bg-[#0B57D0] text-[#0B57D0] hover:text-white border border-[#BFDBFE] flex items-center justify-center transition cursor-pointer"
                    >
                      <Building2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Qty, HPP / Unit, Harga Jual */}
                <div
                  className={`grid gap-3 ${
                    isCashier ? "grid-cols-2" : "grid-cols-3"
                  }`}
                >
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Qty
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold tabular-nums focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      HPP / Unit
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                        Rp
                      </span>
                      <input
                        type="number"
                        min={100}
                        required
                        value={buyPriceHpp}
                        onChange={(e) => setBuyPriceHpp(e.target.value)}
                        className="w-full h-10 pl-8 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold tabular-nums focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                      />
                    </div>
                  </div>
                  {!isCashier && (
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1.5">
                        Harga Jual
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                          Rp
                        </span>
                        <input
                          type="number"
                          min={100}
                          value={sellPrice}
                          onChange={(e) => setSellPrice(e.target.value)}
                          className="w-full h-10 pl-8 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold tabular-nums focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Exp Date & No Batch */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Exp. Date
                    </label>
                    <input
                      type="text"
                      value={expiredDate}
                      onChange={(e) => setExpiredDate(e.target.value)}
                      placeholder="YYYY-MM"
                      className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      No. Batch{" "}
                      <span className="font-normal text-slate-400">
                        (opsional)
                      </span>
                    </label>
                    <input
                      type="text"
                      value={batchNo}
                      onChange={(e) => setBatchNo(e.target.value)}
                      placeholder="Contoh: B26-001"
                      className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                    />
                  </div>
                </div>

                {/* Metode Pembayaran Segmented Pills */}
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Metode Pembayaran
                  </label>
                  <div
                    className={`grid gap-2 ${
                      isCashier ? "grid-cols-2" : "grid-cols-3"
                    }`}
                  >
                    {(
                      [
                        { value: "kas", label: "Kas Tunai" },
                        ...(!isCashier
                          ? [{ value: "bank", label: "Transfer Bank" }]
                          : []),
                        { value: "utang", label: "Utang PBF" },
                      ] as const
                    ).map((opt) => {
                      const active = paymentMethod === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setPaymentMethod(opt.value as "kas" | "bank" | "utang")
                          }
                          className={`h-9 px-3 rounded-xl border text-[11px] transition cursor-pointer ${
                            active
                              ? "bg-[#EFF6FF] border-[#0B57D0] text-[#0B57D0] font-semibold shadow-sm shadow-blue-600/5"
                              : "bg-[#F8FAFC] border-slate-200 text-slate-600 hover:bg-slate-100/70 font-medium"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Summary Box */}
                <div className="px-4 py-3 bg-[#F0F6FF] rounded-2xl flex items-center justify-between gap-3 border border-[#BFDBFE]/80">
                  <div>
                    <p className="text-slate-700 font-semibold text-xs">
                      Total Pembelian
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {Number(qty) || 0} unit &times;{" "}
                      {formatIDR(Number(buyPriceHpp) || 0)}
                    </p>
                  </div>
                  <span className="font-bold text-[#0B57D0] text-base tabular-nums">
                    {formatIDR(totalInvoicePreview)}
                  </span>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={closeRestockModal}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm shadow-blue-600/20 transition"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan Restock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KELOLA SUPPLIER MODAL (STACKED z-[80]) */}
      {supplierModalOpen && (
        <div
          onClick={() => setSupplierModalOpen(false)}
          className="fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl shadow-slate-900/20 max-w-lg w-full max-h-[85vh] flex flex-col border border-slate-200/90 overflow-hidden text-xs"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#F4F8FF] via-[#FAFCFF] to-white border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#0B57D0] text-white shadow-sm shadow-blue-600/20 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm">
                    Kelola Supplier / PBF
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    Pilih supplier terdaftar atau tambahkan PBF baru
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                aria-label="Tutup modal kelola supplier"
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[70vh] overflow-y-auto admin-thin-scroll">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    placeholder="Cari supplier..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 text-xs focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                  />
                </div>
                {canManageSuppliers && (
                  <button
                    type="button"
                    onClick={() => setShowAddSupplierForm((prev) => !prev)}
                    className={`px-3 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                      showAddSupplierForm
                        ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        : "bg-[#0B57D0] hover:bg-[#0842A0] text-white"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Supplier Baru</span>
                  </button>
                )}
              </div>

              {isCashier && (
                <div className="px-3 py-2 rounded-xl bg-[#F0F6FF] border border-[#BFDBFE]/70 text-[#1E3A8A] text-[11px]">
                  Penambahan supplier PBF baru dikelola oleh Owner / Akuntansi.
                </div>
              )}

              {canManageSuppliers && showAddSupplierForm && (
                <form
                  onSubmit={handleCreateSupplier}
                  className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#BFDBFE]/80 space-y-3"
                >
                  <p className="font-bold text-slate-900 text-xs">
                    Tambah Supplier Baru
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-slate-700 block mb-1">
                        Nama Supplier / PBF *
                      </label>
                      <input
                        type="text"
                        required
                        value={newSupplierName}
                        onChange={(e) => setNewSupplierName(e.target.value)}
                        placeholder="Contoh: PT Enseval Putera Megatrading"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Kode <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <input
                        type="text"
                        value={newSupplierCode}
                        onChange={(e) => setNewSupplierCode(e.target.value)}
                        placeholder="PBF-EPM"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        No. Telepon
                      </label>
                      <input
                        type="text"
                        value={newSupplierPhone}
                        onChange={(e) => setNewSupplierPhone(e.target.value)}
                        placeholder="024-xxxxxxx"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Kontak PIC
                      </label>
                      <input
                        type="text"
                        value={newSupplierContact}
                        onChange={(e) => setNewSupplierContact(e.target.value)}
                        placeholder="Nama sales / PIC"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Termin Utang (Hari)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={newSupplierDueDays}
                        onChange={(e) => setNewSupplierDueDays(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 tabular-nums focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-slate-700 block mb-1">
                        Alamat <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <input
                        type="text"
                        value={newSupplierAddress}
                        onChange={(e) => setNewSupplierAddress(e.target.value)}
                        placeholder="Alamat lengkap distributor"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddSupplierForm(false)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingSupplier}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {savingSupplier && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>Simpan Supplier</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {loadingSuppliers && suppliers.length === 0 ? (
                  <div className="py-8 text-center text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2 text-[#0B57D0]" />
                    Memuat daftar supplier...
                  </div>
                ) : filteredSuppliers.length === 0 ? (
                  <div className="py-8 text-center text-slate-500 rounded-2xl border border-dashed border-slate-200">
                    Tidak ada supplier yang cocok.
                  </div>
                ) : (
                  filteredSuppliers.map((s) => {
                    const isSelected = s.id === selectedSupplierId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedSupplierId(s.id);
                          setSupplierName(s.name);
                          setSupplierModalOpen(false);
                        }}
                        className={`w-full text-left p-3 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-[#EFF6FF] border-[#0B57D0]/60 shadow-sm shadow-blue-600/5"
                            : "bg-white border-slate-200/80 hover:border-[#BFDBFE] hover:bg-[#FAFCFF]"
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-900 truncate">
                              {s.name}
                            </span>
                            {s.code && (
                              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">
                                {s.code}
                              </span>
                            )}
                            {s.category && (
                              <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0B57D0] text-[10px] font-semibold">
                                {s.category}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {[s.contactPerson, s.phone]
                              .filter(Boolean)
                              .join(" • ") || "Kontak belum diisi"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold whitespace-nowrap">
                            Termin {s.defaultDueDays}H
                          </span>
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-[#0B57D0] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AJUKAN REFUND VENDOR MODAL */}
      {refundTarget && (
        <div
          onClick={() => setRefundTarget(null)}
          className="fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitRefund}
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#0B57D0] flex items-center justify-center shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm">
                    Ajukan Refund Vendor
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {refundTarget.product.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                aria-label="Tutup modal refund"
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <p className="text-[11px] text-slate-600 bg-[#F8FAFC] border border-slate-200/80 rounded-xl px-3 py-2">
                {refundTarget.supplierName} &middot; Maks.{" "}
                <strong className="text-slate-900 tabular-nums">
                  {refundTarget.qty - refundTarget.refundedQty} {refundTarget.product.unit}
                </strong>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Qty Retur
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={refundTarget.qty - refundTarget.refundedQty}
                    required
                    value={refundQty}
                    onChange={(e) => setRefundQty(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-semibold text-slate-900 tabular-nums focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Tanggal Retur
                  </label>
                  <input
                    type="date"
                    required
                    value={refundDate}
                    onChange={(e) => setRefundDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Alasan Refund
                </label>
                <textarea
                  rows={2}
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Contoh: Kemasan rusak atau mendekati kedaluwarsa"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-[#0B57D0]"
                />
              </div>

              <div className="px-3.5 py-2.5 bg-[#FAFCFF] border border-slate-200/80 rounded-xl flex items-center justify-between">
                <span className="text-slate-600 font-medium">Estimasi Refund</span>
                <span className="font-bold text-[#0B57D0] text-sm tabular-nums">
                  {formatIDR((Number(refundQty) || 0) * refundTarget.unitBuyPrice)}
                </span>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingRefund}
                className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {submittingRefund && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Ajukan Refund</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TOLAK REFUND VENDOR MODAL */}
      {rejectTarget && (
        <div
          onClick={() => setRejectTarget(null)}
          className="fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectNote.trim().length < 5) {
                showToast("Catatan penolakan minimal 5 karakter", "error");
                return;
              }
              handleReviewRefund(rejectTarget.id, "REJECT", rejectNote.trim());
            }}
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <XCircle className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Tolak Pengajuan Refund
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Tutup modal tolak refund"
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-500">
                Stok dan jurnal tidak akan berubah jika pengajuan ditolak.
              </p>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Alasan Penolakan
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="Tuliskan alasan penolakan refund..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-rose-500"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingRefund}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submittingRefund ? "Memproses..." : "Konfirmasi Tolak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
