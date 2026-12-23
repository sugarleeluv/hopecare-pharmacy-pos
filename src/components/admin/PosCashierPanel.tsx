"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Receipt,
  Printer,
  Clock,
  CheckCircle2,
  PackageCheck,
  X,
  XCircle,
  Loader2,
  RefreshCw,
  Wallet,
  PauseCircle,
  Play,
  Trash2,
  UserPlus,
  Users,
  BookOpen,
  Tag,
  RotateCcw,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  QrCode,
  Banknote,
  Percent,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB, formatTimeWIB } from "@/lib/format";
import type { CatalogProductDTO } from "@/types/hopecare";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  DOSAGE_PRESETS,
  type MemberDTO,
  type PosCartItem,
  type ShiftBreakdownDTO,
  type ShiftDTO,
  type TransactionDTO,
} from "./pos/posTypes";
import {
  AlternativesModal,
  CloseShiftModal,
  DosageLabelsModal,
  JournalViewerModal,
  OpenShiftModal,
  PosReceiptModal,
} from "./pos/PosModals";
import { PosReceivablesTab } from "./pos/PosReceivablesTab";

interface PosCashierPanelProps {
  onDataChanged?: () => void;
  onWebQueueCountChange?: (count: number) => void;
}

type PosSubTab = "cashier" | "held" | "history" | "receivables";
type PosPaymentMethod = "CASH" | "QRIS";

export function PosCashierPanel({
  onDataChanged,
  onWebQueueCountChange,
}: PosCashierPanelProps) {
  const { activeBranch, products, refreshProducts, showToast } = useHopeCare();

  const [activeSubTab, setActiveSubTab] = useState<PosSubTab>("cashier");

  // Web Queue state
  const [webOrders, setWebOrders] = useState<TransactionDTO[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [showWebQueue, setShowWebQueue] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<TransactionDTO | null>(null);

  // Shift state
  const [activeShift, setActiveShift] = useState<ShiftDTO | null>(null);
  const [shiftBreakdown, setShiftBreakdown] = useState<ShiftBreakdownDTO | null>(null);
  const [loadingShift, setLoadingShift] = useState(false);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);

  // POS Transactions (Held + History)
  const [posOrders, setPosOrders] = useState<TransactionDTO[]>([]);
  const [loadingPosOrders, setLoadingPosOrders] = useState(false);
  const [deletingHeldId, setDeletingHeldId] = useState<string | null>(null);

  // POS Cart & Catalog
  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [resumedTxId, setResumedTxId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("CASH");
  const [posDeliveryMethod, setPosDeliveryMethod] = useState<"PICKUP" | "GOSEND">("PICKUP");
  const [posShippingAddress, setPosShippingAddress] = useState("");
  const [discountMode, setDiscountMode] = useState<"nominal" | "percent">("nominal");
  const [discountInput, setDiscountInput] = useState<string>("");
  const [applyTax, setApplyTax] = useState(false);
  const [cashReceivedInput, setCashReceivedInput] = useState<string>("");
  const [customerName, setCustomerName] = useState("Pelanggan Walk-In");
  const [submittingPos, setSubmittingPos] = useState(false);
  const [holdingPos, setHoldingPos] = useState(false);

  // Member & Loyalty state
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<MemberDTO[]>([]);
  const [searchingMembers, setSearchingMembers] = useState(false);
  const [selectedMember, setSelectedMember] = useState<MemberDTO | null>(null);
  const [redeemPointsInput, setRedeemPointsInput] = useState<string>("");
  const [showQuickMemberForm, setShowQuickMemberForm] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);

  // Dosage custom toggles per productId
  const [customDosageOpen, setCustomDosageOpen] = useState<Record<string, boolean>>({});

  // Modals state
  const [alternativeSource, setAlternativeSource] = useState<CatalogProductDTO | null>(null);
  const [receiptTx, setReceiptTx] = useState<TransactionDTO | null>(null);
  const [journalTarget, setJournalTarget] = useState<{ id: string; invoiceNumber: string } | null>(
    null
  );
  const [labelsTx, setLabelsTx] = useState<TransactionDTO | null>(null);

  const loadWebQueue = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingQueue(true);
    try {
      const res = await fetch(
        `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=web_online`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      const all: TransactionDTO[] = data.transactions || [];
      setWebOrders(all);
      const activeCount = all.filter(
        (t) =>
          t.status !== "completed" &&
          t.status !== "COMPLETED" &&
          t.status !== "cancelled"
      ).length;
      onWebQueueCountChange?.(activeCount);
    } catch (err) {
      console.error("Failed loading web queue", err);
    } finally {
      setLoadingQueue(false);
    }
  }, [activeBranch, onWebQueueCountChange]);

  const loadPosOrders = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingPosOrders(true);
    try {
      const res = await fetch(
        `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=pos_offline`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setPosOrders(data.transactions || []);
    } catch (err) {
      console.error("Failed loading POS orders", err);
    } finally {
      setLoadingPosOrders(false);
    }
  }, [activeBranch]);

  const loadShift = useCallback(async () => {
    if (!activeBranch) return;
    setLoadingShift(true);
    try {
      const res = await fetch(
        `/api/admin/shifts?branchId=${encodeURIComponent(activeBranch.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setActiveShift(data.activeShift ?? null);
      setShiftBreakdown(data.activeBreakdown ?? data.activeShift?.breakdown ?? null);
    } catch (err) {
      console.error("Failed loading cashier shift", err);
    } finally {
      setLoadingShift(false);
    }
  }, [activeBranch]);

  useEffect(() => {
    loadWebQueue();
    loadPosOrders();
    loadShift();
    setPosCart([]);
    setResumedTxId(null);
    setSelectedMember(null);
    setRedeemPointsInput("");
  }, [loadWebQueue, loadPosOrders, loadShift]);

  // Light 15s polling for new incoming web orders
  useEffect(() => {
    if (!activeBranch) return;
    const timer = setInterval(() => {
      loadWebQueue();
    }, 15000);
    return () => clearInterval(timer);
  }, [activeBranch, loadWebQueue]);

  // Member search debounce
  useEffect(() => {
    const q = memberQuery.trim();
    if (q.length < 2) {
      setMemberResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingMembers(true);
      try {
        const res = await fetch(`/api/admin/members?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        setMemberResults(data.members || []);
      } finally {
        setSearchingMembers(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [memberQuery]);

  const activeQueue = useMemo(
    () =>
      webOrders.filter(
        (o) =>
          o.status !== "completed" &&
          o.status !== "COMPLETED" &&
          o.status !== "cancelled"
      ),
    [webOrders]
  );

  const heldOrders = useMemo(
    () => posOrders.filter((o) => o.status === "PENDING"),
    [posOrders]
  );

  const completedPosOrders = useMemo(
    () => posOrders.filter((o) => o.status !== "PENDING"),
    [posOrders]
  );

  const filteredPosProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.batchNo.toLowerCase().includes(q) ||
        (p.activeIngredient ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, posSearch]);

  const addPosItem = (product: CatalogProductDTO) => {
    if (product.stockQty <= 0) {
      setAlternativeSource(product);
      return;
    }
    setPosCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stockQty) {
          showToast(`Maksimal stok cabang hanya ${product.stockQty} unit`, "error");
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          product,
          qty: 1,
          dosageInstruction:
            product.category === "Alat Kesehatan" ? "" : "3x1 sesudah makan",
        },
      ];
    });
  };

  const changePosQty = (productId: string, delta: number) => {
    setPosCart((prev) => {
      const target = prev.find((i) => i.product.id === productId);
      if (!target) return prev;
      const next = target.qty + delta;
      if (next > target.product.stockQty) {
        showToast(`Maksimal stok fisik ${target.product.stockQty} unit`, "error");
        return prev;
      }
      if (next <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => (i.product.id === productId ? { ...i, qty: next } : i));
    });
  };

  const updateItemDosage = (productId: string, dosageInstruction: string) => {
    setPosCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, dosageInstruction } : i))
    );
  };

  // Calculations: Subtotal, Discount (Rp / % + Member Points), PPN 11%, Grand Total
  const subtotal = posCart.reduce((s, i) => s + i.product.sellPrice * i.qty, 0);
  const rawInputVal = Math.max(0, Number(discountInput) || 0);
  const manualDiscount =
    discountMode === "percent"
      ? Math.round((subtotal * Math.min(100, rawInputVal)) / 100)
      : Math.min(Math.round(rawInputVal), subtotal);

  const maxRedeemableBySubtotal = Math.floor(Math.max(0, subtotal - manualDiscount) / 100);
  const requestedRedeemPoints = selectedMember
    ? Math.min(
        selectedMember.points,
        maxRedeemableBySubtotal,
        Math.max(0, Math.floor(Number(redeemPointsInput) || 0))
      )
    : 0;
  const pointDiscount = requestedRedeemPoints * 100;
  const totalDiscount = Math.min(subtotal, manualDiscount + pointDiscount);
  const dpp = Math.max(0, subtotal - totalDiscount);
  const taxAmount = applyTax ? Math.round(dpp * 0.11) : 0;
  const posShippingFee = posDeliveryMethod === "GOSEND" ? 10000 : 0;
  const grandTotal = dpp + taxAmount + posShippingFee;

  const cashReceived = Number(cashReceivedInput) || 0;
  const changeAmount = paymentMethod === "CASH" ? cashReceived - grandTotal : 0;
  const estimatedEarnedPoints = selectedMember ? Math.floor(dpp / 10000) : 0;

  const resetCartState = () => {
    setPosCart([]);
    setResumedTxId(null);
    setDiscountInput("");
    setApplyTax(false);
    setCashReceivedInput("");
    setCustomerName("Pelanggan Walk-In");
    setSelectedMember(null);
    setMemberQuery("");
    setRedeemPointsInput("");
    setPosDeliveryMethod("PICKUP");
    setPosShippingAddress("");
    setCustomDosageOpen({});
  };

  const handleQuickRegisterMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim() || !newMemberPhone.trim()) {
      showToast("Nama dan nomor HP member wajib diisi", "error");
      return;
    }
    setCreatingMember(true);
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMemberName.trim(),
          phone: newMemberPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mendaftarkan member", "error");
        return;
      }
      const created: MemberDTO = data.member;
      setSelectedMember(created);
      setCustomerName(created.name);
      setShowQuickMemberForm(false);
      setNewMemberName("");
      setNewMemberPhone("");
      setMemberQuery("");
      setMemberResults([]);
      showToast(`Member ${created.name} terdaftar & terpilih.`, "success");
    } catch {
      showToast("Gagal menghubungi server member", "error");
    } finally {
      setCreatingMember(false);
    }
  };

  const handleSubmitPos = async (holdMode: boolean) => {
    if (!activeBranch) return;
    if (posCart.length === 0) {
      showToast("Tambahkan obat terlebih dahulu ke keranjang POS", "error");
      return;
    }

    if (!holdMode) {
      if (paymentMethod === "CASH" && !activeShift) {
        showToast("Buka shift kasir terlebih dahulu sebelum transaksi tunai", "error");
        setShowOpenShiftModal(true);
        return;
      }
      if (paymentMethod === "CASH" && cashReceived < grandTotal) {
        showToast("Nominal uang tunai diterima kurang dari total tagihan", "error");
        return;
      }
    }
    if (posDeliveryMethod === "GOSEND" && !posShippingAddress.trim()) {
      showToast("Alamat lengkap pengiriman wajib diisi untuk opsi GoSend", "error");
      return;
    }

    if (holdMode) setHoldingPos(true);
    else setSubmittingPos(true);

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          customerName: customerName.trim() || selectedMember?.name || "Pelanggan Walk-In",
          customerPhone: selectedMember?.phone ?? null,
          channel: "pos_offline",
          deliveryMethod: posDeliveryMethod,
          shippingAddress:
            posDeliveryMethod === "GOSEND" ? posShippingAddress.trim() : null,
          deliveryAddress:
            posDeliveryMethod === "GOSEND" ? posShippingAddress.trim() : null,
          paymentMethod,
          discount: manualDiscount,
          applyTax,
          hold: holdMode,
          resumeTransactionId: resumedTxId,
          shiftId: activeShift?.id ?? null,
          memberId: selectedMember?.id ?? null,
          redeemPoints: holdMode ? 0 : requestedRedeemPoints,
          cashReceived:
            holdMode || paymentMethod !== "CASH"
              ? grandTotal
              : cashReceived,
          items: posCart.map((i) => ({
            productId: i.product.id,
            qty: i.qty,
            dosageInstruction: i.dosageInstruction.trim() || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses transaksi POS", "error");
        return;
      }

      if (holdMode) {
        resetCartState();
        await loadPosOrders();
        showToast(
          `Transaksi ${data.transaction.invoiceNumber} ditahan tanpa memotong stok.`,
          "info"
        );
      } else {
        setReceiptTx(data.transaction);
        resetCartState();
        await Promise.all([refreshProducts(), loadPosOrders(), loadShift()]);
        onDataChanged?.();
        showToast(
          data.earnedPoints > 0
            ? `Transaksi ${data.transaction.invoiceNumber} lunas! +${data.earnedPoints} poin member.`
            : `Transaksi ${data.transaction.invoiceNumber} lunas & jurnal perpetual tercatat.`,
          "success"
        );
      }
    } catch {
      showToast("Gagal terhubung ke server transaksi POS", "error");
    } finally {
      setHoldingPos(false);
      setSubmittingPos(false);
    }
  };

  const handleResumeHeldOrder = (order: TransactionDTO) => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const restoredItems: PosCartItem[] = [];
    const missingNames: string[] = [];

    for (const item of order.items) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        missingNames.push(item.productName);
        continue;
      }
      restoredItems.push({
        product: prod,
        qty: Math.min(item.qty, Math.max(1, prod.stockQty)),
        dosageInstruction: item.dosageInstruction ?? "",
      });
    }

    if (missingNames.length > 0) {
      showToast(
        `Beberapa produk (${missingNames.join(", ")}) tidak ditemukan di katalog aktif.`,
        "info"
      );
    }

    setPosCart(restoredItems);
    setResumedTxId(order.id);
    setCustomerName(order.customerName || "Pelanggan Walk-In");
    setDiscountMode("nominal");
    setDiscountInput(order.discount > 0 ? String(order.discount) : "");
    setApplyTax((order.taxAmount ?? 0) > 0);
    setSelectedMember(order.member ?? null);
    setActiveSubTab("cashier");
    showToast(`Keranjang ${order.invoiceNumber} dimuat kembali.`, "info");
  };

  const handleDeleteHeldOrder = async (orderId: string) => {
    setDeletingHeldId(orderId);
    try {
      const res = await fetch(`/api/transactions/${orderId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menghapus transaksi ditahan", "error");
        return;
      }
      if (resumedTxId === orderId) setResumedTxId(null);
      await loadPosOrders();
      showToast("Transaksi ditahan dihapus.", "info");
    } finally {
      setDeletingHeldId(null);
    }
  };

  const advanceOrderStatus = async (order: TransactionDTO) => {
    const nextMap: Record<string, string> = {
      scheduled_next_day: "preparing",
      pending_queue: "preparing",
      preparing: "ready",
      ready: "completed",
    };
    const nextStatus = nextMap[order.status] || "completed";

    setUpdatingOrderId(order.id);
    try {
      const res = await fetch(`/api/transactions/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadWebQueue();
        if (nextStatus === "completed") {
          await refreshProducts();
          onDataChanged?.();
        }
        showToast(
          `Status ${order.invoiceNumber} diperbarui ke ${getStatusMeta(nextStatus).label}`,
          "success"
        );
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memperbarui status pesanan", "error");
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCancelWebOrder = async () => {
    if (!cancelConfirmOrder) return;
    const target = cancelConfirmOrder;
    setUpdatingOrderId(target.id);
    try {
      const res = await fetch(`/api/transactions/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal membatalkan pesanan", "error");
        return;
      }

      setCancelConfirmOrder(null);
      await Promise.all([loadWebQueue(), refreshProducts()]);
      onDataChanged?.();
      showToast(
        `Pesanan ${target.invoiceNumber} dibatalkan. Stok cabang dan jurnal pembalik diperbarui.`,
        "info"
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. SHIFT KASIR BANNER */}
      <div
        className={`rounded-2xl px-5 py-3.5 border flex flex-wrap items-center justify-between gap-3 ${
          activeShift
            ? "bg-[#0B3B60] text-white border-[#0A4D7C]"
            : "bg-amber-50 text-amber-950 border-amber-200"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              activeShift ? "bg-[#00A8C6]/20 text-[#38BDF8]" : "bg-amber-200/70 text-amber-800"
            }`}
          >
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            {loadingShift ? (
              <p className="text-xs opacity-80">Memeriksa status shift kasir...</p>
            ) : activeShift ? (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Shift Kasir Aktif
                  </span>
                  <span className="text-xs text-sky-200">
                    • {activeShift.cashierName} • Dibuka {formatTimeWIB(activeShift.openedAt)}
                  </span>
                </div>
                <p className="text-[11px] text-sky-100/90 tabular-nums mt-0.5">
                  Modal Awal: <strong>{formatIDR(activeShift.openingCash)}</strong>
                  {shiftBreakdown && (
                    <>
                      {" "}
                      • Penjualan Tunai: <strong>{formatIDR(shiftBreakdown.cashSales)}</strong> •
                      Saldo Laci Seharusnya:{" "}
                      <strong className="text-[#38BDF8]">
                        {formatIDR(shiftBreakdown.expectedCash)}
                      </strong>
                    </>
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                  Shift Kasir Belum Dibuka ({activeBranch?.shortName})
                </p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Buka shift kasir dan catat modal awal laci sebelum memproses pembayaran tunai.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeShift ? (
            <Button
              type="button"
              variant="cta"
              onClick={() => setShowCloseShiftModal(true)}
              className="font-extrabold"
            >
              Tutup Shift &amp; Rekonsiliasi
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => setShowOpenShiftModal(true)}
            >
              Buka Shift Kasir
            </Button>
          )}
        </div>
      </div>

      {/* 2. POS SUB-TABS NAVIGATION (shadcn Tabs) */}
      <Tabs
        value={activeSubTab}
        onValueChange={(v) => setActiveSubTab(v as PosSubTab)}
        className="w-full"
      >
        <TabsList>
          <TabsTrigger value="cashier">
            <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kasir POS &amp; Antrean</span>
          </TabsTrigger>
          <TabsTrigger value="held">
            <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Transaksi Ditahan ({heldOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="history">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Riwayat &amp; Retur POS</span>
          </TabsTrigger>
          <TabsTrigger value="receivables">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kartu Piutang</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* ====================================================================
          SUB-TAB 1: KASIR POS & ANTREAN WEBSITE
         ================================================================== */}
      {activeSubTab === "cashier" && (
        <div className="space-y-5">
          {/* COLLAPSIBLE WEB ORDER QUEUE STRIP */}
          <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowWebQueue((v) => !v)}
                className="flex items-center gap-2 text-left"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#00A8C6] animate-pulse" />
                <h3 className="font-bold text-[#0B3B60] text-sm">
                  Antrean Pesanan Website ({activeQueue.length} Aktif)
                </h3>
                {showWebQueue ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  Cabang <strong className="text-[#0B3B60]">{activeBranch?.shortName}</strong>
                </span>
                <button
                  type="button"
                  onClick={loadWebQueue}
                  className="p-1.5 rounded-lg bg-[#F4F8FB] hover:bg-slate-200/70 text-[#0A4D7C] transition"
                  title="Muat ulang antrean"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {showWebQueue &&
              (activeQueue.length === 0 ? (
                <div className="py-4 text-center bg-[#F4F8FB] rounded-xl text-xs text-slate-500">
                  Semua pesanan website cabang {activeBranch?.shortName} telah selesai diproses.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeQueue.map((order) => {
                    const st = getStatusMeta(order.status);
                    const itemsText = order.items
                      .map((it) => `${it.productName} (${it.qty})`)
                      .join(", ");

                    return (
                      <div
                        key={order.id}
                        className="p-3.5 bg-[#F4F8FB] rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#0B3B60] tabular-nums">
                              {order.invoiceNumber}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.badge}`}
                            >
                              {st.label}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {formatTimeWIB(order.createdAt)}
                            </span>
                          </div>
                          <p className="font-semibold text-slate-800">
                            {order.customerName}
                            {order.customerPhone ? ` • ${order.customerPhone}` : ""}
                          </p>
                          <p className="text-[11px] text-slate-600 line-clamp-1">{itemsText}</p>
                          <p className="text-[11px] text-slate-500">
                            {getDeliveryLabel(order.deliveryMethod)} (
                            {order.shippingFee === 0
                              ? "Ongkir Rp 0"
                              : `Ongkir ${formatIDR(order.shippingFee)}`}
                            ) &bull; {getWebPaymentLabel(order.paymentMethod)} &bull;{" "}
                            <strong className="text-[#0A4D7C] tabular-nums">
                              {formatIDR(order.totalSales)}
                            </strong>
                          </p>
                        </div>

                        <div className="shrink-0 flex flex-col gap-1.5 items-end">
                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => advanceOrderStatus(order)}
                            className="px-3 py-1.5 rounded-lg bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-bold text-[11px] flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {updatingOrderId === order.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : order.status === "ready" ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : order.status === "preparing" ? (
                              <PackageCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            <span>{st.nextAction}</span>
                          </button>

                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => setCancelConfirmOrder(order)}
                            className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[10px] flex items-center gap-1 disabled:opacity-50"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Batalkan</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>

          {/* SPLIT LAYOUT: CATALOG + POS CART */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT 7 COLS: SEARCH & PRODUCT GRID */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-[#0B3B60] text-sm">
                  Katalog Kasir POS ({activeBranch?.shortName})
                </h3>
                {resumedTxId && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center gap-1">
                    <PauseCircle className="w-3.5 h-3.5" />
                    Melanjutkan Transaksi Ditahan
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="Cari nama obat, SKU, merek, batch, atau zat aktif..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-xs focus:border-[#00A8C6] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[560px] overflow-y-auto pr-1">
                {filteredPosProducts.map((product) => {
                  const outOfStock = product.stockQty <= 0;
                  return (
                    <div
                      key={product.id}
                      className={`p-3.5 rounded-xl border text-left transition ${
                        outOfStock
                          ? "bg-slate-50 border-slate-200"
                          : "bg-white border-slate-200 hover:border-[#00A8C6] hover:bg-[#F4F8FB]/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => addPosItem(product)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="font-bold text-[#0B3B60] text-xs line-clamp-1">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {product.sku} • {product.unit}
                            {product.activeIngredient ? ` • ${product.activeIngredient}` : ""}
                          </p>
                        </button>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                            outOfStock
                              ? "bg-rose-100 text-rose-700"
                              : product.isLowStock
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {outOfStock ? "Habis" : `Stok ${product.stockQty}`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100">
                        <span className="font-extrabold text-[#0A4D7C] text-xs tabular-nums">
                          {formatIDR(product.sellPrice)}
                        </span>
                        {outOfStock ? (
                          <button
                            type="button"
                            onClick={() => setAlternativeSource(product)}
                            className="px-2.5 py-1 rounded-lg bg-[#00A8C6]/15 hover:bg-[#00A8C6]/25 text-[#0A4D7C] text-[11px] font-bold flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Cari Pengganti</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addPosItem(product)}
                            className="px-3 py-1 rounded-lg bg-[#0B3B60] hover:bg-[#0A4D7C] text-white text-[11px] font-bold"
                          >
                            + Tambah
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT 5 COLS: MEMBER + CART + DISCOUNT/PPN + PAYMENT */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-[#0B3B60] text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#00A8C6]" />
                  <span>Struk Kasir POS</span>
                </h3>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {posCart.reduce((s, i) => s + i.qty, 0)} item
                </span>
              </div>

              {/* MEMBER & LOYALTY PICKER */}
              <div className="p-3 rounded-xl bg-[#F4F8FB] border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0B3B60] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0A4D7C]" />
                    <span>Member &amp; Poin Loyalitas</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickMemberForm((v) => !v)}
                    className="text-[11px] font-bold text-[#0A4D7C] hover:text-[#0B3B60] flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>{showQuickMemberForm ? "Tutup" : "Daftar Cepat"}</span>
                  </button>
                </div>

                {showQuickMemberForm ? (
                  <form onSubmit={handleQuickRegisterMember} className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Nama Member"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#00A8C6]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="No. HP (08...)"
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#00A8C6]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingMember}
                      className="w-full py-1.5 rounded-lg bg-[#0B3B60] text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {creatingMember && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Simpan &amp; Pilih Member</span>
                    </button>
                  </form>
                ) : selectedMember ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#00A8C6]/40">
                      <div>
                        <p className="font-bold text-[#0B3B60]">{selectedMember.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {selectedMember.phone} • Saldo:{" "}
                          <strong className="text-[#0A4D7C]">
                            {selectedMember.points} poin
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMember(null);
                          setRedeemPointsInput("");
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Lepas member"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {selectedMember.points > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-600">
                          Tukar Poin (1 poin = Rp 100):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={Math.min(selectedMember.points, maxRedeemableBySubtotal)}
                            value={redeemPointsInput}
                            onChange={(e) => setRedeemPointsInput(e.target.value)}
                            placeholder="0"
                            className="w-20 px-2 py-1 rounded-lg bg-white border border-slate-200 text-right font-bold text-[#0B3B60] tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRedeemPointsInput(
                                String(Math.min(selectedMember.points, maxRedeemableBySubtotal))
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0A4D7C]"
                          >
                            Maks
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={memberQuery}
                      onChange={(e) => setMemberQuery(e.target.value)}
                      placeholder="Cari member via No. HP / nama (min. 2 huruf)..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#00A8C6]"
                    />
                    {(searchingMembers || memberResults.length > 0) && (
                      <div className="mt-1 bg-white rounded-xl border border-slate-200 shadow-md max-h-36 overflow-y-auto divide-y divide-slate-100">
                        {searchingMembers ? (
                          <p className="p-2 text-[11px] text-slate-400">Mencari member...</p>
                        ) : (
                          memberResults.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setSelectedMember(m);
                                setCustomerName(m.name);
                                setMemberQuery("");
                                setMemberResults([]);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-[#F4F8FB] flex items-center justify-between"
                            >
                              <div>
                                <p className="font-bold text-[#0B3B60]">{m.name}</p>
                                <p className="text-[10px] text-slate-500">{m.phone}</p>
                              </div>
                              <span className="text-[11px] font-bold text-[#0A4D7C] tabular-nums">
                                {m.points} poin
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* CUSTOMER NAME */}
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama Pelanggan / Pasien"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F8FB] border border-slate-200 text-xs outline-none focus:border-[#00A8C6]"
              />

              {/* CART ITEMS + ATURAN PAKAI */}
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {posCart.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-[#F4F8FB]/70 rounded-xl">
                    Klik obat di katalog kiri untuk menambahkan ke struk POS.
                  </p>
                ) : (
                  posCart.map((item) => {
                    const isPreset = (DOSAGE_PRESETS as readonly string[]).includes(
                      item.dosageInstruction
                    );
                    const isCustom =
                      customDosageOpen[item.product.id] ||
                      (item.dosageInstruction !== "" && !isPreset);

                    return (
                      <div
                        key={item.product.id}
                        className="p-2.5 bg-[#F4F8FB] rounded-xl border border-slate-200/70 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[#0B3B60] truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatIDR(item.product.sellPrice)} x {item.qty} ={" "}
                              <strong className="text-[#0B3B60]">
                                {formatIDR(item.product.sellPrice * item.qty)}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, -1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-[#0B3B60]"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-bold text-[#0B3B60] tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-[#0B3B60]"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Aturan Pakai Etiket */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={
                              isCustom
                                ? "__custom__"
                                : item.dosageInstruction || ""
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "__custom__") {
                                setCustomDosageOpen((p) => ({ ...p, [item.product.id]: true }));
                                updateItemDosage(item.product.id, "");
                              } else {
                                setCustomDosageOpen((p) => ({ ...p, [item.product.id]: false }));
                                updateItemDosage(item.product.id, val);
                              }
                            }}
                            className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 outline-none focus:border-[#00A8C6]"
                          >
                            <option value="">Aturan pakai (opsional)</option>
                            {DOSAGE_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value="__custom__">Custom aturan pakai...</option>
                          </select>
                          {isCustom && (
                            <input
                              type="text"
                              value={item.dosageInstruction}
                              onChange={(e) =>
                                updateItemDosage(item.product.id, e.target.value)
                              }
                              placeholder="Tulis aturan pakai etiket..."
                              className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-[#00A8C6] text-[11px] outline-none"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* DISCOUNT, PPN 11%, TOTALS */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 font-semibold">Diskon</span>
                    <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-[#F4F8FB]">
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountMode("nominal");
                          setDiscountInput("");
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold ${
                          discountMode === "nominal"
                            ? "bg-[#0B3B60] text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Rp
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountMode("percent");
                          setDiscountInput("");
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold flex items-center ${
                          discountMode === "percent"
                            ? "bg-[#0B3B60] text-white"
                            : "text-slate-600"
                        }`}
                      >
                        <Percent className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={discountMode === "percent" ? 100 : undefined}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-[#F4F8FB] border border-slate-200 text-right font-bold text-[#0B3B60] tabular-nums outline-none focus:border-[#00A8C6]"
                  />
                </div>

                {/* PPN 11% Toggle */}
                <label className="flex items-center justify-between cursor-pointer select-none">
                  <span className="text-slate-600 font-semibold">
                    Kenakan PPN 11% (2-102 Utang PPN)
                  </span>
                  <input
                    type="checkbox"
                    checked={applyTax}
                    onChange={(e) => setApplyTax(e.target.checked)}
                    className="w-4 h-4 accent-[#0B3B60] rounded"
                  />
                </label>

                <div className="space-y-1 pt-2 border-t border-slate-100 tabular-nums">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>{formatIDR(subtotal)}</span>
                  </div>
                  {totalDiscount > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>
                        Diskon (4-102)
                        {pointDiscount > 0 && ` incl. ${requestedRedeemPoints} poin`}
                      </span>
                      <span>-{formatIDR(totalDiscount)}</span>
                    </div>
                  )}
                  {/* POS DELIVERY OPTION (PICKUP / GOSEND) */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Opsi Pengambilan / Pengiriman
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPosDeliveryMethod("PICKUP")}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition flex items-center justify-between ${
                          posDeliveryMethod === "PICKUP"
                            ? "bg-[#0B3B60] text-white border-[#0B3B60]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#00A8C6]"
                        }`}
                      >
                        <span>Pick Up</span>
                        <span className="tabular-nums opacity-85">Rp 0</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPosDeliveryMethod("GOSEND")}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition flex items-center justify-between ${
                          posDeliveryMethod === "GOSEND"
                            ? "bg-[#0B3B60] text-white border-[#0B3B60]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#00A8C6]"
                        }`}
                      >
                        <span>GoSend</span>
                        <span className="tabular-nums opacity-85">+{formatIDR(10000)}</span>
                      </button>
                    </div>
                    {posDeliveryMethod === "GOSEND" && (
                      <input
                        type="text"
                        value={posShippingAddress}
                        onChange={(e) => setPosShippingAddress(e.target.value)}
                        placeholder="Alamat lengkap pengiriman GoSend *"
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F8FB] border border-slate-200 text-xs text-[#0B3B60] outline-none focus:border-[#00A8C6]"
                      />
                    )}
                  </div>

                  {applyTax && (
                    <div className="flex justify-between text-slate-600">
                      <span>PPN 11% (DPP {formatIDR(dpp)})</span>
                      <span>{formatIDR(taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Ongkos Kirim ({posDeliveryMethod === "PICKUP" ? "Pick Up" : "GoSend"})
                    </span>
                    <span className="tabular-nums font-semibold text-[#0B3B60]">
                      {formatIDR(posShippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-extrabold text-[#0B3B60] pt-1 border-t border-slate-100">
                    <span>Total Tagihan</span>
                    <span className="text-base text-[#0A4D7C]">{formatIDR(grandTotal)}</span>
                  </div>
                  {selectedMember && estimatedEarnedPoints > 0 && (
                    <p className="text-[11px] text-emerald-700 font-semibold text-right">
                      Estimasi tambahan +{estimatedEarnedPoints} poin member
                    </p>
                  )}
                </div>

                {/* PAYMENT METHOD */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {(
                    [
                      { id: "CASH", label: "Cash / Tunai", icon: Banknote },
                      { id: "QRIS", label: "QRIS", icon: QrCode },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                          paymentMethod === m.id
                            ? "bg-[#0B3B60] text-white border-[#0B3B60]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#00A8C6]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "CASH" && (
                  <div className="p-3 bg-[#F4F8FB] rounded-xl space-y-2 border border-slate-200/70">
                    {!activeShift && (
                      <div className="p-2 rounded-lg bg-amber-100 text-amber-900 text-[11px] flex items-center justify-between gap-2">
                        <span>Shift kasir wajib dibuka untuk bayar tunai.</span>
                        <button
                          type="button"
                          onClick={() => setShowOpenShiftModal(true)}
                          className="px-2 py-1 rounded bg-[#0B3B60] text-white font-bold shrink-0"
                        >
                          Buka Shift
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 font-semibold">Uang Diterima</span>
                      <input
                        type="number"
                        min={0}
                        value={cashReceivedInput}
                        onChange={(e) => setCashReceivedInput(e.target.value)}
                        placeholder={String(grandTotal)}
                        className="w-32 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-right font-bold text-[#0B3B60] tabular-nums outline-none focus:border-[#00A8C6]"
                      />
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {[grandTotal, 50000, 100000, 200000].map((nom, idx) => (
                        <button
                          key={`${nom}-${idx}`}
                          type="button"
                          onClick={() => setCashReceivedInput(String(nom))}
                          className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0A4D7C] tabular-nums"
                        >
                          {idx === 0 ? "Uang Pas" : formatIDR(nom)}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between font-bold text-xs tabular-nums">
                      <span className="text-slate-600">Kembalian</span>
                      <span className={changeAmount < 0 ? "text-rose-600" : "text-emerald-700"}>
                        {formatIDR(Math.max(0, changeAmount))}
                      </span>
                    </div>
                  </div>
                )}

                {/* ACTION BUTTONS: HOLD & BAYAR */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={holdingPos || submittingPos || posCart.length === 0}
                    onClick={() => handleSubmitPos(true)}
                    className="py-3 rounded-xl border border-slate-300 hover:border-[#0B3B60] text-[#0B3B60] font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {holdingPos ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <PauseCircle className="w-4 h-4" />
                    )}
                    <span>Tahan (Hold)</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      submittingPos ||
                      holdingPos ||
                      posCart.length === 0 ||
                      (paymentMethod === "CASH" && !activeShift)
                    }
                    onClick={() => handleSubmitPos(false)}
                    className="col-span-2 py-3 rounded-xl bg-[#00A8C6] hover:bg-[#0A4D7C] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    {submittingPos && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Bayar POS &amp; Cetak Struk</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: TRANSAKSI DITAHAN (PENDING / HOLD)
         ================================================================== */}
      {activeSubTab === "held" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-[#0B3B60] text-sm">
                Daftar Transaksi Ditahan (Status PENDING)
              </h3>
              <p className="text-[11px] text-slate-500">
                Belum memotong stok cabang dan belum membuat jurnal akuntansi
              </p>
            </div>
            <button
              type="button"
              onClick={loadPosOrders}
              className="p-2 rounded-xl bg-[#F4F8FB] text-[#0A4D7C]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPosOrders ? "animate-spin" : ""}`} />
            </button>
          </div>

          {heldOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Belum ada transaksi yang ditahan di cabang {activeBranch?.shortName}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {heldOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0B3B60] font-mono">
                        {order.invoiceNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                        PENDING
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeWIB(order.createdAt)}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800">{order.customerName}</p>
                    <p className="text-[11px] text-slate-500">
                      {order.items.map((it) => `${it.productName} (${it.qty})`).join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-[#0B3B60] text-sm tabular-nums">
                      {formatIDR(order.totalAmount ?? order.totalSales)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResumeHeldOrder(order)}
                      className="px-3.5 py-2 rounded-xl bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-bold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Lanjutkan (Resume)</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingHeldId === order.id}
                      onClick={() => handleDeleteHeldOrder(order.id)}
                      className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50"
                      title="Hapus transaksi ditahan"
                    >
                      {deletingHeldId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 3: RIWAYAT TRANSAKSI POS & RETUR PENJUALAN
         ================================================================== */}
      {activeSubTab === "history" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-[#0B3B60] text-sm">
                Riwayat Transaksi POS &amp; Retur ({activeBranch?.shortName})
              </h3>
              <p className="text-[11px] text-slate-500">
                Lihat jurnal debit-kredit, cetak ulang struk/etiket obat, atau proses retur tanpa
                menghapus nota asli
              </p>
            </div>
            <button
              type="button"
              onClick={loadPosOrders}
              className="p-2 rounded-xl bg-[#F4F8FB] text-[#0A4D7C]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPosOrders ? "animate-spin" : ""}`} />
            </button>
          </div>

          {completedPosOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Belum ada transaksi POS selesai di cabang ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {completedPosOrders.map((tx) => {
                const statusBadge =
                  tx.status === "RETURNED"
                    ? "bg-rose-100 text-rose-800"
                    : tx.status === "PARTIAL_RETURN"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800";

                return (
                  <div
                    key={tx.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 text-xs"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#0B3B60] font-mono">
                          {tx.invoiceNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadge}`}
                        >
                          {tx.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                          {tx.paymentMethod.toUpperCase()}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTimeWIB(tx.createdAt)}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-800">
                        {tx.customerName}
                        {tx.cashierName ? ` • Kasir: ${tx.cashierName}` : ""}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {tx.items.map((it) => `${it.productName} (${it.qty})`).join(", ")}
                      </p>
                      {tx.salesReturns && tx.salesReturns.length > 0 && (
                        <p className="text-[11px] text-rose-600 font-semibold tabular-nums">
                          Retur tercatat ({tx.salesReturns.length}x):{" "}
                          {formatIDR(
                            tx.salesReturns.reduce((s, r) => s + r.refundAmount, 0)
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#0B3B60] text-sm tabular-nums mr-2">
                        {formatIDR(tx.totalAmount ?? tx.totalSales)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setJournalTarget({ id: tx.id, invoiceNumber: tx.invoiceNumber })
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#00A8C6] text-[#0B3B60] font-bold flex items-center gap-1"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#0A4D7C]" />
                        <span>Lihat Jurnal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLabelsTx(tx)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#00A8C6] text-[#0B3B60] font-bold flex items-center gap-1"
                      >
                        <Tag className="w-3.5 h-3.5 text-[#00A8C6]" />
                        <span>Etiket</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptTx(tx)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#0B3B60] text-[#0B3B60] font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Struk</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 4: KARTU PIUTANG INSTANSI / KLINIK
         ================================================================== */}
      {activeSubTab === "receivables" && activeBranch && (
        <PosReceivablesTab
          branchId={activeBranch.id}
          branchName={activeBranch.shortName}
          onPaymentRecorded={() => {
            loadShift();
            loadPosOrders();
            onDataChanged?.();
          }}
          showToast={showToast}
        />
      )}

      {/* ====================================================================
          MODALS
         ================================================================== */}
      {showOpenShiftModal && activeBranch && (
        <OpenShiftModal
          branchId={activeBranch.id}
          branchName={activeBranch.shortName}
          onClose={() => setShowOpenShiftModal(false)}
          onSuccess={loadShift}
          showToast={showToast}
        />
      )}

      {showCloseShiftModal && activeShift && shiftBreakdown && (
        <CloseShiftModal
          shift={activeShift}
          breakdown={shiftBreakdown}
          onClose={() => setShowCloseShiftModal(false)}
          onSuccess={() => {
            loadShift();
            onDataChanged?.();
          }}
          showToast={showToast}
        />
      )}

      {alternativeSource && activeBranch && (
        <AlternativesModal
          sourceProduct={alternativeSource}
          branchId={activeBranch.id}
          catalogProducts={products}
          onAddProduct={addPosItem}
          onClose={() => setAlternativeSource(null)}
        />
      )}

      {receiptTx && (
        <PosReceiptModal
          transaction={receiptTx}
          branchName={activeBranch?.name || ""}
          branchAddress={activeBranch?.address}
          siaNumber={activeBranch?.siaNumber}
          pharmacistName={activeBranch?.pharmacistName}
          hideForPrint={labelsTx !== null}
          onOpenJournal={(tx) =>
            setJournalTarget({ id: tx.id, invoiceNumber: tx.invoiceNumber })
          }
          onOpenLabels={(tx) => setLabelsTx(tx)}
          onClose={() => setReceiptTx(null)}
        />
      )}

      {journalTarget && (
        <JournalViewerModal
          transactionId={journalTarget.id}
          invoiceNumber={journalTarget.invoiceNumber}
          onClose={() => setJournalTarget(null)}
        />
      )}

      {labelsTx && (
        <DosageLabelsModal
          transaction={labelsTx}
          branchName={activeBranch?.name || ""}
          onClose={() => setLabelsTx(null)}
        />
      )}

      {/* CANCEL WEB ORDER CONFIRMATION MODAL (shadcn AlertDialog) */}
      <AlertDialog
        open={Boolean(cancelConfirmOrder)}
        onOpenChange={(open) => !open && setCancelConfirmOrder(null)}
      >
        {cancelConfirmOrder && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <AlertDialogTitle>
                    Batalkan Pesanan {cancelConfirmOrder.invoiceNumber}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Pesanan atas nama <strong>{cancelConfirmOrder.customerName}</strong> senilai{" "}
                    <strong className="tabular-nums">
                      {formatIDR(cancelConfirmOrder.totalSales)}
                    </strong>{" "}
                    akan dibatalkan, stok cabang dikembalikan, dan jurnal pembalik otomatis
                    dicatat jika pembayaran sudah masuk.
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={updatingOrderId === cancelConfirmOrder.id}
                onClick={() => setCancelConfirmOrder(null)}
              >
                Kembali
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={updatingOrderId === cancelConfirmOrder.id}
                onClick={(e) => {
                  e.preventDefault();
                  handleCancelWebOrder();
                }}
              >
                {updatingOrderId === cancelConfirmOrder.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Ya, Batalkan Pesanan</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}

function getWebPaymentLabel(method: string) {
  const norm = method.toUpperCase();
  if (norm === "QRIS" || norm === "QRIS_POS") return "QRIS";
  if (norm === "CASH" || norm === "CASH_COUNTER" || norm === "CASH_POS") {
    return "Cash / Tunai";
  }
  if (norm === "VA_BANK") return "VA Bank";
  if (norm === "E_WALLET") return "E-Wallet";
  return norm;
}

function getDeliveryLabel(method: string) {
  if (method === "PICKUP") return "Pick Up";
  if (method === "GOSEND") return "GoSend";
  if (method === "instant_courier") return "Kurir Instan (< 1 Jam)";
  if (method === "pickup_store") return "Click & Collect";
  if (method === "scheduled") return "Scheduled Order (08:00)";
  return "Walk-In POS";
}

function getStatusMeta(status: string) {
  switch (status) {
    case "scheduled_next_day":
      return {
        label: "Scheduled Besok 08:00",
        badge: "bg-amber-100 text-amber-800",
        nextAction: "Siapkan Obat",
      };
    case "pending_queue":
      return {
        label: "Pesanan Masuk",
        badge: "bg-amber-100 text-amber-800",
        nextAction: "Proses Obat",
      };
    case "preparing":
      return {
        label: "Disiapkan Apoteker",
        badge: "bg-blue-100 text-blue-800",
        nextAction: "Siap Ambil/Kirim",
      };
    case "ready":
      return {
        label: "Siap Diserahkan",
        badge: "bg-[#00A8C6]/20 text-[#0B3B60]",
        nextAction: "Tandai Selesai",
      };
    default:
      return {
        label: "Selesai",
        badge: "bg-emerald-100 text-emerald-800",
        nextAction: "Selesai",
      };
  }
}
