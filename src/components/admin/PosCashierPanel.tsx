"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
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
  QrCode,
  Banknote,
  Percent,
  Pill,
  MapPin,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB, formatTimeWIB } from "@/lib/format";
import { getProductDetailMeta } from "@/lib/product-details";
import {
  FREE_SHIPPING_THRESHOLD,
  calculateGoSendShippingFee,
  isFreeShippingEligible,
} from "@/lib/shipping";
import type { CatalogProductDTO } from "@/types/hopecare";
import { Button } from "@/components/ui/button";
import {
  ADMIN_PANEL_TRANSITION,
  ADMIN_PANEL_VARIANTS,
  IOS_EASE,
  IOS_SPRING_PILL,
} from "@/lib/admin-motion";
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

interface PosCashierPanelProps {
  onDataChanged?: () => void;
  onWebQueueCountChange?: (count: number) => void;
}

type PosSubTab = "cashier" | "held" | "history";
type PosPaymentMethod = "CASH" | "QRIS";

export function PosCashierPanel({
  onDataChanged,
  onWebQueueCountChange,
}: PosCashierPanelProps) {
  const { user, activeBranch, products, refreshProducts, showToast } = useHopeCare();

  const [activeSubTab, setActiveSubTab] = useState<PosSubTab>("cashier");

  // Web Queue state
  const [webOrders, setWebOrders] = useState<TransactionDTO[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [showWebQueue, setShowWebQueue] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<TransactionDTO | null>(null);
  const [selectedWebOrderId, setSelectedWebOrderId] = useState<string | null>(null);

  // Shift state
  const [activeShift, setActiveShift] = useState<ShiftDTO | null>(null);
  const [shiftBreakdown, setShiftBreakdown] = useState<ShiftBreakdownDTO | null>(null);
  const [loadingShift, setLoadingShift] = useState(false);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [nowRealtime, setNowRealtime] = useState<Date>(() => new Date());
  const [branchPharmacists, setBranchPharmacists] = useState<
    Array<{ id: string; name: string; branchId: string | null }>
  >([]);
  const [approvedByPharmacistId, setApprovedByPharmacistId] = useState("");
  const isCashier = user?.role === "cashier_admin";

  useEffect(() => {
    if (!activeBranch?.id) {
      setBranchPharmacists([]);
      return;
    }
    let cancelled = false;
    fetch(
      `/api/staff/users?scope=branch_pharmacists&branchId=${encodeURIComponent(
        activeBranch.id
      )}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.pharmacists) {
          setBranchPharmacists(data.pharmacists);
        }
      })
      .catch(() => {
        if (!cancelled) setBranchPharmacists([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeBranch?.id]);

  useEffect(() => {
    const timer = setInterval(() => setNowRealtime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const shiftDurationLabel = useMemo(() => {
    if (!activeShift?.openedAt) return "Durasi Buka: Belum aktif";
    const openedMs = new Date(activeShift.openedAt).getTime();
    if (Number.isNaN(openedMs)) return "Durasi Buka: —";
    const elapsedSec = Math.max(0, Math.floor((nowRealtime.getTime() - openedMs) / 1000));
    const hours = Math.floor(elapsedSec / 3600);
    const minutes = Math.floor((elapsedSec % 3600) / 60);
    const seconds = elapsedSec % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    if (hours > 0) {
      return `Durasi Buka: ${hours} jam ${pad(minutes)} mnt ${pad(seconds)} dtk`;
    }
    return `Durasi Buka: ${minutes} mnt ${pad(seconds)} dtk`;
  }, [activeShift?.openedAt, nowRealtime]);

  // POS Transactions (Held + History)
  const [posOrders, setPosOrders] = useState<TransactionDTO[]>([]);
  const [loadingPosOrders, setLoadingPosOrders] = useState(false);
  const [deletingHeldId, setDeletingHeldId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState("");
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState<
    "ALL" | "CASH" | "QRIS"
  >("ALL");

  // POS Cart & Catalog
  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [resumedTxId, setResumedTxId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("CASH");
  const [posDeliveryMethod, setPosDeliveryMethod] = useState<"PICKUP" | "GOSEND">("PICKUP");
  const [resumedShippingAddress, setResumedShippingAddress] = useState("");
  const [discountMode, setDiscountMode] = useState<"nominal" | "percent">("nominal");
  const [discountInput, setDiscountInput] = useState<string>("");
  const [cashReceivedInput, setCashReceivedInput] = useState<string>("");
  const [customerName, setCustomerName] = useState("Pelanggan Walk-In");
  const [submittingPos, setSubmittingPos] = useState(false);
  const [holdingPos, setHoldingPos] = useState(false);
  const [posError, setPosError] = useState<string | null>(null);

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
  const [selectedDetailProduct, setSelectedDetailProduct] = useState<CatalogProductDTO | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [receiptTx, setReceiptTx] = useState<TransactionDTO | null>(null);
  const [journalTarget, setJournalTarget] = useState<{ id: string; invoiceNumber: string } | null>(
    null
  );
  const [labelsTx, setLabelsTx] = useState<TransactionDTO | null>(null);

  const loadWebQueue = useCallback(
    async (options?: { signal?: AbortSignal; silent?: boolean }) => {
      if (!activeBranch) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      if (!options?.silent) setLoadingQueue(true);
      try {
        const res = await fetch(
          `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=web_online`,
          { cache: "no-store", signal: options?.signal }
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
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!options?.silent) {
          console.warn(
            "Gagal memuat antrean web (koneksi terputus sementara):",
            err instanceof Error ? err.message : err
          );
        }
      } finally {
        if (!options?.silent) setLoadingQueue(false);
      }
    },
    [activeBranch, onWebQueueCountChange]
  );

  const loadPosOrders = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeBranch) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      setLoadingPosOrders(true);
      try {
        const res = await fetch(
          `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=pos_offline`,
          { cache: "no-store", signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setPosOrders(data.transactions || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.warn(
          "Gagal memuat transaksi POS (koneksi terputus sementara):",
          err instanceof Error ? err.message : err
        );
      } finally {
        setLoadingPosOrders(false);
      }
    },
    [activeBranch]
  );

  const loadShift = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeBranch) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      setLoadingShift(true);
      try {
        const res = await fetch(
          `/api/admin/shifts?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store", signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setActiveShift(data.activeShift ?? null);
        setShiftBreakdown(data.activeBreakdown ?? data.activeShift?.breakdown ?? null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.warn(
          "Gagal memuat shift kasir (koneksi terputus sementara):",
          err instanceof Error ? err.message : err
        );
      } finally {
        setLoadingShift(false);
      }
    },
    [activeBranch]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadWebQueue({ signal: controller.signal });
    loadPosOrders(controller.signal);
    loadShift(controller.signal);
    setPosCart([]);
    setResumedTxId(null);
    setSelectedMember(null);
    setRedeemPointsInput("");
    return () => controller.abort();
  }, [loadWebQueue, loadPosOrders, loadShift]);

  // Light 15s polling for new incoming web orders
  useEffect(() => {
    if (!activeBranch) return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      if (
        (typeof document !== "undefined" && document.visibilityState === "hidden") ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        return;
      }
      loadWebQueue({ signal: controller.signal, silent: true });
    }, 15000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [activeBranch, loadWebQueue]);

  // Member search debounce
  useEffect(() => {
    const q = memberQuery.trim();
    if (q.length < 2) {
      setMemberResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingMembers(true);
      try {
        const res = await fetch(`/api/admin/members?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setMemberResults(data.members || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.warn(
          "Gagal mencari member (koneksi terputus sementara):",
          err instanceof Error ? err.message : err
        );
      } finally {
        setSearchingMembers(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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

  const selectedWebOrder = useMemo(
    () => activeQueue.find((o) => o.id === selectedWebOrderId) ?? null,
    [activeQueue, selectedWebOrderId]
  );

  const heldOrders = useMemo(
    () => posOrders.filter((o) => o.status === "PENDING"),
    [posOrders]
  );

  const completedPosOrders = useMemo(
    () => posOrders.filter((o) => o.status !== "PENDING"),
    [posOrders]
  );

  const isWalkInCustomer = (name?: string | null) => {
    const trimmed = (name || "").trim().toLowerCase();
    return !trimmed || trimmed === "pelanggan walk-in";
  };

  const filteredCompletedPosOrders = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return completedPosOrders.filter((tx) => {
      if (
        historyPaymentFilter !== "ALL" &&
        tx.paymentMethod.toUpperCase() !== historyPaymentFilter
      ) {
        return false;
      }
      if (!q) return true;
      const inInvoice = tx.invoiceNumber.toLowerCase().includes(q);
      const inCashier = (tx.cashierName || "").toLowerCase().includes(q);
      const inCustomer =
        !isWalkInCustomer(tx.customerName) &&
        tx.customerName.toLowerCase().includes(q);
      const inItems = tx.items.some((it) =>
        it.productName.toLowerCase().includes(q)
      );
      return inInvoice || inCashier || inCustomer || inItems;
    });
  }, [completedPosOrders, historySearch, historyPaymentFilter]);

  // Derive the customer's checkout shipping address automatically from existing orders
  const autoCheckoutAddress = useMemo(() => {
    const getAddr = (o: TransactionDTO) =>
      (o.shippingAddress || o.deliveryAddress || "").trim();

    if (selectedMember) {
      const normalizedPhone = selectedMember.phone.replace(/\D+/g, "");
      const memberOrders = [...webOrders, ...posOrders];
      const match = memberOrders.find((o) => {
        const addr = getAddr(o);
        if (!addr) return false;
        const orderPhone = (o.customerPhone || "").replace(/\D+/g, "");
        return (
          (normalizedPhone && orderPhone && orderPhone === normalizedPhone) ||
          o.customerName.trim().toLowerCase() ===
            selectedMember.name.trim().toLowerCase()
        );
      });
      if (match) return getAddr(match);
    }

    const latestActiveWeb = activeQueue.find((o) => Boolean(getAddr(o)));
    if (latestActiveWeb) return getAddr(latestActiveWeb);

    const latestAnyWeb = webOrders.find((o) => Boolean(getAddr(o)));
    return latestAnyWeb ? getAddr(latestAnyWeb) : "";
  }, [selectedMember, webOrders, posOrders, activeQueue]);

  const resolvedShippingAddress =
    resumedShippingAddress.trim() || autoCheckoutAddress;

  useEffect(() => {
    setResumedShippingAddress("");
  }, [selectedMember?.id]);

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

  // Calculations: Subtotal, Discount (Rp / % + Member Points), GoSend Free >= Rp 300.000, Grand Total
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
  const isGoSendFree = isFreeShippingEligible(subtotal);
  const posShippingFee =
    posDeliveryMethod === "GOSEND" ? calculateGoSendShippingFee(subtotal) : 0;
  const grandTotal = dpp + posShippingFee;

  const cashReceived = Number(cashReceivedInput) || 0;
  const changeAmount = paymentMethod === "CASH" ? cashReceived - grandTotal : 0;
  const estimatedEarnedPoints = selectedMember ? Math.floor(dpp / 10000) : 0;

  const hasKerasInCart = useMemo(
    () => posCart.some((i) => i.product.drugClassification === "keras"),
    [posCart]
  );

  const resetCartState = () => {
    setPosCart([]);
    setResumedTxId(null);
    setDiscountInput("");
    setCashReceivedInput("");
    setCustomerName("Pelanggan Walk-In");
    setSelectedMember(null);
    setMemberQuery("");
    setRedeemPointsInput("");
    setPosDeliveryMethod("PICKUP");
    setResumedShippingAddress("");
    setApprovedByPharmacistId("");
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

  useEffect(() => {
    setPosError(null);
  }, [
    posCart,
    paymentMethod,
    cashReceivedInput,
    approvedByPharmacistId,
    activeBranch?.id,
    posDeliveryMethod,
    discountInput,
  ]);

  const handleSubmitPos = async (holdMode: boolean) => {
    if (!activeBranch) return;
    setPosError(null);
    if (posCart.length === 0) {
      const msg = "Tambahkan obat terlebih dahulu ke keranjang POS";
      setPosError(msg);
      showToast(msg, "error");
      return;
    }

    if (!holdMode) {
      if (hasKerasInCart && !approvedByPharmacistId) {
        const msg =
          "Pilih Apoteker cabang yang memverifikasi Obat Keras (Rx) sebelum pembayaran";
        setPosError(msg);
        showToast(msg, "error");
        return;
      }
      if (paymentMethod === "CASH" && !activeShift) {
        const msg = "Buka shift kasir terlebih dahulu sebelum transaksi tunai";
        setPosError(msg);
        showToast(msg, "error");
        setShowOpenShiftModal(true);
        return;
      }
      if (paymentMethod === "CASH" && cashReceived < grandTotal) {
        const msg = "Nominal uang tunai diterima kurang dari total tagihan";
        setPosError(msg);
        showToast(msg, "error");
        return;
      }
    }
    if (posDeliveryMethod === "GOSEND" && !resolvedShippingAddress) {
      const msg =
        "GoSend hanya berlaku untuk pelanggan yang sudah mengisi alamat pengiriman";
      setPosError(msg);
      showToast(msg, "error");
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
            posDeliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          deliveryAddress:
            posDeliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          paymentMethod,
          discount: manualDiscount,
          applyTax: false,
          hold: holdMode,
          approvedByPharmacistId:
            hasKerasInCart && approvedByPharmacistId
              ? approvedByPharmacistId
              : null,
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Gagal memproses transaksi POS";
        setPosError(msg);
        showToast(msg, "error");
        return;
      }

      if (holdMode) {
        resetCartState();
        void loadPosOrders();
        showToast(
          `Transaksi ${data.transaction.invoiceNumber} ditahan tanpa memotong stok.`,
          "info"
        );
      } else {
        setReceiptTx(data.transaction);
        resetCartState();
        // Dimuat ulang di belakang layar supaya kasir langsung bisa melayani pelanggan berikutnya
        void Promise.all([refreshProducts(), loadPosOrders(), loadShift()]).then(() =>
          onDataChanged?.()
        );
        showToast(
          data.earnedPoints > 0
            ? `Transaksi ${data.transaction.invoiceNumber} lunas! +${data.earnedPoints} poin member.`
            : `Transaksi ${data.transaction.invoiceNumber} lunas & jurnal perpetual tercatat.`,
          "success"
        );
      }
    } catch {
      const msg = "Gagal terhubung ke server transaksi POS";
      setPosError(msg);
      showToast(msg, "error");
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
    setSelectedMember(order.member ?? null);
    const heldAddress = (order.shippingAddress || order.deliveryAddress || "").trim();
    if (order.deliveryMethod === "GOSEND") {
      setPosDeliveryMethod("GOSEND");
      setResumedShippingAddress(heldAddress);
    }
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
      {/* 1. SHIFT KASIR CARD (BUKA SHIFT, TUTUP SHIFT & WAKTU REAL-TIME) */}
      <div className="rounded-2xl p-4 sm:p-5 border border-slate-200 bg-white text-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="clay-icon-well w-11 h-11 rounded-2xl text-[#0B57D0] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900">
                Shift Kasir{activeBranch?.shortName ? ` · ${activeBranch.shortName}` : ""}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeShift
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-600 text-white"
                }`}
              >
                {activeShift ? "Shift Aktif" : "Belum Dibuka"}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  activeShift
                    ? "font-medium text-slate-800"
                    : "font-normal text-slate-500"
                }`}
              >
                <Clock strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
                <span>{shiftDurationLabel}</span>
              </span>
              {loadingShift ? (
                <span className="text-slate-400">· Memeriksa shift...</span>
              ) : activeShift ? (
                <>
                  <span className="text-slate-300">|</span>
                  <span>
                    Kasir: <strong className="text-slate-800">{activeShift.cashierName}</strong> (mulai{" "}
                    {formatTimeWIB(activeShift.openedAt)})
                  </span>
                  {shiftBreakdown && (
                    <>
                      <span className="text-slate-300">|</span>
                      <span>
                        Kas Laci:{" "}
                        <strong className="text-slate-900">
                          {formatIDR(shiftBreakdown.expectedCash)}
                        </strong>
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-slate-500">· Silakan buka shift untuk mulai transaksi tunai</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            disabled={Boolean(activeShift) || loadingShift}
            onClick={() => setShowOpenShiftModal(true)}
            className="bg-[#0B57D0] hover:bg-[#0842A0] text-white disabled:opacity-40 cursor-pointer"
          >
            Buka Shift
          </Button>
          <Button
            type="button"
            disabled={!activeShift || loadingShift}
            onClick={() => setShowCloseShiftModal(true)}
            className="bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 cursor-pointer"
          >
            Tutup Shift
          </Button>
        </div>
      </div>

      {/* 2. SOFT PILL SEGMENTED-CONTROL SUB-TABS */}
      <LayoutGroup id="pos-subtabs">
        <div
          role="tablist"
          aria-label="Navigasi Kasir POS"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "cashier", label: "Kasir POS & Antrean", icon: Receipt },
              {
                id: "held",
                label: `Transaksi Ditahan (${heldOrders.length})`,
                icon: PauseCircle,
              },
              { id: "history", label: "Riwayat & Retur POS", icon: RotateCcw },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="pos-subtab-pill"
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
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* ====================================================================
          SUB-TAB 1: KASIR POS & ANTREAN WEBSITE
         ================================================================== */}
      {activeSubTab === "cashier" && (
        <motion.div
          key="pos-tab-cashier"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="space-y-5"
        >
          {/* COLLAPSIBLE WEB ORDER QUEUE STRIP */}
          <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowWebQueue((v) => !v)}
                className="flex items-center gap-2 text-left cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#0B57D0] animate-pulse" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Antrean Pesanan Website ({activeQueue.length} Aktif)
                </h3>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    showWebQueue ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  Cabang <strong className="text-slate-900">{activeBranch?.shortName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void loadWebQueue()}
                  className="p-1.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-200/70 text-[#0B57D0] transition cursor-pointer"
                  title="Muat ulang antrean"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {showWebQueue && (
                <motion.div
                  key="web-queue-body"
                  initial={{ opacity: 0, height: 0, scale: 0.99 }}
                  animate={{ opacity: 1, height: "auto", scale: 1 }}
                  exit={{ opacity: 0, height: 0, scale: 0.99 }}
                  transition={{ duration: 0.12, ease: IOS_EASE }}
                  className="overflow-hidden"
                >
                  {activeQueue.length === 0 ? (
                    <div className="py-4 text-center bg-[#F8FAFC] rounded-xl text-xs text-slate-500">
                      Semua pesanan website cabang {activeBranch?.shortName} telah selesai diproses.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {activeQueue.map((order) => {
                    const st = getStatusMeta(order.status);
                    const previewItems = order.items.slice(0, 2);
                    const remainingItems = order.items.length - previewItems.length;

                    return (
                      <div
                        key={order.id}
                        className="pos-queue-card rounded-2xl bg-[#E4EEFF] border border-[#9EC5FE] p-3 flex flex-col justify-between gap-2 shadow-[0_6px_14px_-10px_rgba(11,87,208,0.25),inset_0_1px_2px_rgba(255,255,255,0.85)]"
                      >
                        {/* Row 1: Header (clickable -> full detail modal) */}
                        <button
                          type="button"
                          onClick={() => setSelectedWebOrderId(order.id)}
                          className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-[#0F2B66] truncate">
                              {order.customerName}
                            </p>
                            <p className="text-[10px] text-[#47689E] truncate tabular-nums mt-0.5">
                              {formatTimeWIB(order.createdAt)} &middot;{" "}
                              {getDeliveryLabel(order.deliveryMethod)} &middot;{" "}
                              {getWebPaymentLabel(order.paymentMethod)}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${st.badge}`}
                          >
                            {st.label}
                          </span>
                        </button>

                        {/* Row 2: Inline Drug Preview (clickable -> full detail modal) */}
                        <button
                          type="button"
                          onClick={() => setSelectedWebOrderId(order.id)}
                          className="pos-queue-items w-full text-left rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#BFDBFE] px-3 py-2 space-y-1 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition cursor-pointer"
                        >
                          {previewItems.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="text-slate-900 font-normal truncate">
                                {it.productName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0B57D0] font-medium text-[10px] tabular-nums shrink-0">
                                &times;{it.qty}
                              </span>
                            </div>
                          ))}
                          {remainingItems > 0 && (
                            <p className="text-[10px] font-semibold text-[#0B57D0] pt-0.5">
                              +{remainingItems} obat lainnya &middot; lihat detail
                            </p>
                          )}
                        </button>

                        {/* Row 3: Direct 1-Click Cashier Action Footer */}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-xs font-medium text-[#0F2B66] tabular-nums">
                            {formatIDR(order.totalSales)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedWebOrderId(order.id)}
                              className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-[#C7DCFF] text-[#0F2B66] text-[11px] font-normal transition cursor-pointer"
                            >
                              Detail
                            </button>
                            <button
                              type="button"
                              disabled={updatingOrderId === order.id}
                              onClick={() => advanceOrderStatus(order)}
                              className="px-3 py-1 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-normal text-[11px] inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            >
                              {updatingOrderId === order.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : order.status === "ready" ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : order.status === "preparing" ? (
                                <PackageCheck className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>{st.nextAction}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* SPLIT LAYOUT: CATALOG + POS CART */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT 7 COLS: SEARCH & PRODUCT GRID */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs focus:border-[#0B57D0] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[580px] overflow-y-auto pr-1">
                {filteredPosProducts.map((product) => {
                  const outOfStock = product.stockQty <= 0;
                  const isRx = product.drugClassification === "keras";
                  return (
                    <div
                      key={product.id}
                      onClick={() => setSelectedDetailProduct(product)}
                      className={`group p-3 rounded-[20px] text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                        outOfStock
                          ? "clay-inset opacity-85"
                          : "clay-btn-soft hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-12px_rgba(11,61,145,0.22),inset_0_2px_4px_rgba(255,255,255,0.95)]"
                      }`}
                    >
                      <div>
                        {/* Foto Produk seperti Frontstore */}
                        <div className="relative h-24 rounded-2xl clay-inset p-2 flex items-center justify-center overflow-hidden">
                          {product.imageUrl && !failedImages[product.id] ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              loading="lazy"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [product.id]: true,
                                }))
                              }
                              className="object-contain max-h-full w-auto group-hover:scale-105 transition-transform duration-200"
                            />
                          ) : (
                            <Pill className="w-6 h-6 text-slate-300" aria-hidden="true" />
                          )}

                          {isRx && (
                            <span className="absolute top-1.5 left-1.5 rounded-full bg-rose-600 text-white text-[9px] font-bold px-2 py-0.5 leading-none">
                              Rx
                            </span>
                          )}

                          <span
                            className={`absolute top-1.5 right-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                              outOfStock
                                ? "bg-rose-600 text-white"
                                : product.isLowStock
                                ? "bg-amber-600 text-white"
                                : "bg-emerald-600 text-white"
                            }`}
                          >
                            {outOfStock ? "Habis" : `Stok ${product.stockQty}`}
                          </span>
                        </div>

                        {/* Nama & Harga Bersih Tanpa Teks Kecil Mengganggu */}
                        <p className="font-normal text-slate-800 group-hover:text-[#0B57D0] text-xs line-clamp-2 mt-2.5 leading-snug transition-colors">
                          {product.name}
                        </p>
                        <p className="font-medium text-slate-900 text-sm tabular-nums mt-1">
                          {formatIDR(product.sellPrice)}
                        </p>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100">
                        {outOfStock ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAlternativeSource(product);
                            }}
                            className="w-full py-1.5 rounded-xl bg-[#EBF2FF] hover:bg-[#0B57D0] text-[#0B57D0] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Cari Pengganti</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addPosItem(product);
                            }}
                            className="w-full py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[11px] font-medium transition cursor-pointer"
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

            {/* RIGHT 5 COLS: MEMBER + CART + DISCOUNT + PAYMENT */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#0B57D0]" />
                  <span>Struk Kasir POS</span>
                </h3>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {posCart.reduce((s, i) => s + i.qty, 0)} item
                </span>
              </div>

              {/* MEMBER & LOYALTY PICKER */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0B57D0]" />
                    <span>Member &amp; Poin Loyalitas</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickMemberForm((v) => !v)}
                    className="text-[11px] font-bold text-[#0B57D0] hover:text-slate-900 flex items-center gap-1"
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
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="No. HP (08...)"
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingMember}
                      className="w-full py-1.5 rounded-lg bg-[#0B57D0] text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {creatingMember && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Simpan &amp; Pilih Member</span>
                    </button>
                  </form>
                ) : selectedMember ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#0B57D0]/30">
                      <div>
                        <p className="font-bold text-slate-900">{selectedMember.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {selectedMember.phone} • Saldo:{" "}
                          <strong className="text-[#0B57D0]">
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
                            className="w-20 px-2 py-1 rounded-lg bg-white border border-slate-200 text-right font-bold text-slate-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRedeemPointsInput(
                                String(Math.min(selectedMember.points, maxRedeemableBySubtotal))
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0B57D0]"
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
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none focus:border-[#0B57D0]"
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
                              className="w-full px-3 py-2 text-left hover:bg-[#F8FAFC] flex items-center justify-between"
                            >
                              <div>
                                <p className="font-bold text-slate-900">{m.name}</p>
                                <p className="text-[10px] text-slate-500">{m.phone}</p>
                              </div>
                              <span className="text-[11px] font-bold text-[#0B57D0] tabular-nums">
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

              {/* CART ITEMS + ATURAN PAKAI */}
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {posCart.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-[#F8FAFC]/70 rounded-xl">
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
                        className="p-2.5 bg-[#F8FAFC] rounded-xl border border-slate-200/70 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-900 truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatIDR(item.product.sellPrice)} x {item.qty} ={" "}
                              <strong className="text-slate-900">
                                {formatIDR(item.product.sellPrice * item.qty)}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, -1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-slate-900"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-bold text-slate-900 tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changePosQty(item.product.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-slate-200 font-bold text-slate-900"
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
                            className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 outline-none focus:border-[#0B57D0]"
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
                              className="flex-1 min-w-[140px] px-2 py-1 rounded-lg bg-white border border-[#0B57D0] text-[11px] outline-none"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* DISCOUNT & TOTALS */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 font-semibold">Diskon</span>
                    <div className="inline-flex rounded-full border border-slate-200/80 overflow-hidden bg-white p-0.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountMode("nominal");
                          setDiscountInput("");
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] transition cursor-pointer ${
                          discountMode === "nominal"
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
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
                        className={`px-2 py-0.5 rounded-full text-[10px] flex items-center transition cursor-pointer ${
                          discountMode === "percent"
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <Percent className="w-2.5 h-2.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={discountMode === "percent" ? (isCashier ? 10 : 100) : isCashier ? 25000 : undefined}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-right font-bold text-slate-900 tabular-nums outline-none focus:border-[#0B57D0]"
                  />
                </div>
                {isCashier && (
                  <p className="text-[10px] text-slate-500 text-right -mt-1.5">
                    Batas diskon kasir: maks. 10% atau Rp 25.000
                  </p>
                )}

                <div className="space-y-1 pt-2 border-t border-slate-100 tabular-nums">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>{formatIDR(subtotal)}</span>
                  </div>
                  {totalDiscount > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>
                        Diskon
                        {pointDiscount > 0 && ` (incl. ${requestedRedeemPoints} poin)`}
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
                        className={`py-2 px-2.5 rounded-xl text-[11px] border transition flex items-center justify-between cursor-pointer ${
                          posDeliveryMethod === "PICKUP"
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <span>Pick Up</span>
                        <span className="tabular-nums opacity-85">Rp 0</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPosDeliveryMethod("GOSEND")}
                        className={`py-2 px-2.5 rounded-xl text-[11px] border transition flex items-center justify-between cursor-pointer ${
                          posDeliveryMethod === "GOSEND"
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <span>GoSend</span>
                        <span className="tabular-nums opacity-85">
                          {isGoSendFree ? "Gratis" : `+${formatIDR(10000)}`}
                        </span>
                      </button>
                    </div>
                    {posDeliveryMethod === "GOSEND" &&
                      (resolvedShippingAddress ? (
                        <div className="rounded-2xl bg-[#EEF4FF] border border-[#C7DCFF] px-3.5 py-3 flex items-start gap-3">
                          <span className="w-7 h-7 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#0F2B66]">
                                Alamat Pengiriman
                              </span>
                              <span
                                className={
                                  isGoSendFree
                                    ? "px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0"
                                    : "px-2 py-0.5 rounded-full bg-white text-[#0B57D0] border border-[#BFDBFE] text-[10px] font-semibold shrink-0"
                                }
                              >
                                {isGoSendFree ? "Gratis Ongkir" : "Gratis ≥ 300rb"}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-[#1E3A5F] leading-snug line-clamp-2 mt-1">
                              {resolvedShippingAddress}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-3 flex items-start gap-3">
                          <span className="w-7 h-7 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-amber-950">
                              Alamat pelanggan belum tersedia
                            </p>
                            <p className="text-[11px] text-amber-800 leading-snug mt-0.5">
                              GoSend otomatis aktif setelah pelanggan mengisi alamat.
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>
                      Ongkos Kirim ({posDeliveryMethod === "PICKUP" ? "Pick Up" : "GoSend"})
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        posDeliveryMethod === "GOSEND" && posShippingFee === 0
                          ? "text-emerald-700"
                          : "text-slate-900"
                      }`}
                    >
                      {posDeliveryMethod === "GOSEND" && posShippingFee === 0
                        ? "Gratis (Rp 0)"
                        : formatIDR(posShippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-100">
                    <span>Total Tagihan</span>
                    <span className="text-base text-[#0B57D0]">{formatIDR(grandTotal)}</span>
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
                      { id: "CASH", label: "Tunai", icon: Banknote },
                      { id: "QRIS", label: "QRIS", icon: QrCode },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`py-2.5 px-3 rounded-xl text-xs border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          paymentMethod === m.id
                            ? "bg-blue-50/90 text-blue-600 font-medium border-blue-200/80"
                            : "bg-white text-slate-600 font-normal border-slate-200 hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        <Icon
                          strokeWidth={1.75}
                          className={`w-3.5 h-3.5 shrink-0 ${
                            paymentMethod === m.id ? "text-blue-600" : ""
                          }`}
                        />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "CASH" && (
                  <div className="p-3 bg-[#F8FAFC] rounded-xl space-y-2 border border-slate-200/70">
                    {!activeShift && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] flex items-center justify-between gap-2">
                        <span className="font-medium">
                          Shift kasir wajib dibuka untuk bayar tunai.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowOpenShiftModal(true)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold shrink-0 cursor-pointer"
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
                        className="w-32 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-right font-bold text-slate-900 tabular-nums outline-none focus:border-[#0B57D0]"
                      />
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {[grandTotal, 50000, 100000, 200000].map((nom, idx) => (
                        <button
                          key={`${nom}-${idx}`}
                          type="button"
                          onClick={() => setCashReceivedInput(String(nom))}
                          className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-[#0B57D0] tabular-nums"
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

                {/* RX PHARMACIST VERIFICATION (Required for Obat Keras / Rx) */}
                {hasKerasInCart && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                    <label className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Verifikasi Apoteker (Obat Keras / Rx) *</span>
                    </label>
                    <select
                      value={approvedByPharmacistId}
                      onChange={(e) => setApprovedByPharmacistId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-white border border-amber-300 text-xs text-slate-900 outline-none focus:border-[#0B57D0]"
                    >
                      <option value="">— Pilih Apoteker cabang yang memverifikasi —</option>
                      {branchPharmacists.map((ph) => (
                        <option key={ph.id} value={ph.id}>
                          {ph.name}
                        </option>
                      ))}
                    </select>
                    {branchPharmacists.length === 0 && (
                      <p className="text-[10px] text-rose-700">
                        Belum ada Apoteker aktif terdaftar di cabang ini.
                      </p>
                    )}
                  </div>
                )}

                {/* INLINE POS ERROR ALERT */}
                {posError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2"
                  >
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{posError}</span>
                  </div>
                )}

                {/* ACTION BUTTONS: HOLD & BAYAR */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={holdingPos || submittingPos || posCart.length === 0}
                    onClick={() => handleSubmitPos(true)}
                    className="py-3 rounded-xl border border-slate-300 hover:border-[#0B57D0] text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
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
                    className="col-span-2 py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    {submittingPos && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Bayar POS &amp; Cetak Struk</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* ====================================================================
          SUB-TAB 2: TRANSAKSI DITAHAN (PENDING / HOLD)
         ================================================================== */}
      {activeSubTab === "held" && (
        <motion.div
          key="pos-tab-held"
          variants={ADMIN_PANEL_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={ADMIN_PANEL_TRANSITION}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
        >
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Daftar Transaksi Ditahan (Status PENDING)
              </h3>
              <p className="text-[11px] text-slate-500">
                Belum memotong stok cabang dan belum membuat jurnal akuntansi
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadPosOrders()}
              className="p-2 rounded-xl bg-[#F8FAFC] text-[#0B57D0]"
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
                      <span className="font-bold text-slate-900 font-mono">
                        {order.invoiceNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                        PENDING
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeWIB(order.createdAt)}
                      </span>
                    </div>
                    {!isWalkInCustomer(order.customerName) && (
                      <p className="font-semibold text-slate-800">{order.customerName}</p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {order.items.map((it) => `${it.productName} (${it.qty})`).join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-slate-900 text-sm tabular-nums">
                      {formatIDR(order.totalAmount ?? order.totalSales)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResumeHeldOrder(order)}
                      className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-bold flex items-center gap-1.5"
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
        </motion.div>
      )}

      {/* ====================================================================
          SUB-TAB 3: RIWAYAT TRANSAKSI POS & RETUR PENJUALAN (EDITORIAL TABLE)
         ================================================================== */}
      {activeSubTab === "history" && (
        <motion.div
          key="pos-tab-history"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
        >
          {/* Odoo-style Unified Toolbar */}
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari invoice, obat, atau kasir..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 text-[11px]">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "CASH", label: "Tunai" },
                    { id: "QRIS", label: "QRIS" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistoryPaymentFilter(opt.id)}
                    className={`px-3 py-1 rounded-full transition cursor-pointer ${
                      historyPaymentFilter === opt.id
                        ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                        : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                {filteredCompletedPosOrders.length} transaksi
              </span>
              <button
                type="button"
                onClick={() => void loadPosOrders()}
                title="Refresh riwayat POS"
                className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[#0B57D0] transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingPosOrders ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {filteredCompletedPosOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {completedPosOrders.length === 0
                ? "Belum ada transaksi POS selesai di cabang ini."
                : "Tidak ada transaksi yang cocok dengan pencarian atau filter."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                    <th className="text-left py-3 px-4 whitespace-nowrap">
                      Invoice &amp; Waktu
                    </th>
                    <th className="text-left py-3 px-3 whitespace-nowrap">Kasir</th>
                    <th className="text-left py-3 px-3">Item Obat</th>
                    <th className="text-left py-3 px-3 whitespace-nowrap">
                      Metode &amp; Status
                    </th>
                    <th className="text-right py-3 px-3 whitespace-nowrap">Total</th>
                    <th className="text-right py-3 px-4 whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCompletedPosOrders.map((tx) => {
                    const isReturned = tx.status === "RETURNED";
                    const isPartialReturn = tx.status === "PARTIAL_RETURN";
                    const statusLabel = isReturned
                      ? "Diretur"
                      : isPartialReturn
                      ? "Retur Sebagian"
                      : "Lunas";
                    const statusClass = isReturned
                      ? "bg-rose-100 text-rose-800 border border-rose-200"
                      : isPartialReturn
                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                      : "bg-emerald-100 text-emerald-800 border border-emerald-200";
                    const previewItems = tx.items.slice(0, 2);
                    const extraCount = tx.items.length - previewItems.length;
                    const showCustomer = !isWalkInCustomer(tx.customerName);
                    const totalReturned =
                      tx.salesReturns?.reduce((s, r) => s + r.refundAmount, 0) ?? 0;

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[#F8FAFC] transition-colors align-top"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">
                            {tx.invoiceNumber}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums mt-0.5 block">
                            {formatDateTimeWIB(tx.createdAt)}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 block">
                            {tx.cashierName || "-"}
                          </span>
                          {showCustomer && (
                            <span className="text-[11px] text-slate-500 mt-0.5 block">
                              {tx.customerName}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 min-w-[200px]">
                          <div className="space-y-1">
                            {previewItems.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-slate-800 font-medium truncate max-w-[220px]">
                                  {it.productName}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-[#0B57D0] font-bold text-[10px] tabular-nums shrink-0">
                                  &times;{it.qty}
                                </span>
                              </div>
                            ))}
                            {extraCount > 0 && (
                              <span className="text-[11px] text-slate-500 block">
                                +{extraCount} obat lainnya
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                              {getWebPaymentLabel(tx.paymentMethod)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusClass}`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          {totalReturned > 0 && (
                            <span className="text-[11px] text-rose-600 font-semibold tabular-nums mt-1 block">
                              Retur -{formatIDR(totalReturned)}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            {formatIDR(tx.totalAmount ?? tx.totalSales)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setJournalTarget({
                                  id: tx.id,
                                  invoiceNumber: tx.invoiceNumber,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5 text-[#0B57D0]" />
                              <span>Jurnal</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setLabelsTx(tx)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Tag className="w-3.5 h-3.5 text-[#0B57D0]" />
                              <span>Etiket</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setReceiptTx(tx)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-[#0B57D0] font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Struk</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      )}

      {/* ====================================================================
          MODALS
         ================================================================== */}
      <AnimatePresence>
        {selectedWebOrder && (
          <motion.div
            key="web-order-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setSelectedWebOrderId(null)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            {(() => {
              const order = selectedWebOrder;
              const st = getStatusMeta(order.status);
              const address = (order.shippingAddress || order.deliveryAddress || "").trim();
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: 4 }}
                  transition={{ duration: 0.14, ease: IOS_EASE }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl bg-white border border-white shadow-[0_24px_54px_-18px_rgba(11,61,145,0.35)] overflow-hidden text-xs"
                >
                  <div className="px-5 py-4 bg-gradient-to-br from-[#EEF5FF] to-[#E2EEFF] border-b border-[#C7DCFF] flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-[#0F2B66] tabular-nums">
                          {order.invoiceNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${st.badge}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {order.customerName}
                        {order.customerPhone ? (
                          <span className="font-medium text-xs text-slate-600">
                            {" "}
                            · {order.customerPhone}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-[#3B5998] tabular-nums">
                        {formatTimeWIB(order.createdAt)} ·{" "}
                        {getDeliveryLabel(order.deliveryMethod)} (
                        {order.shippingFee === 0
                          ? "Gratis Ongkir"
                          : `Ongkir ${formatIDR(order.shippingFee)}`}
                        ) · {getWebPaymentLabel(order.paymentMethod)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedWebOrderId(null)}
                      aria-label="Tutup detail pesanan"
                      className="w-8 h-8 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 cursor-pointer transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
                    {address && (
                      <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FF] px-3.5 py-2.5 flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#0B57D0] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B57D0] block">
                            Alamat Pengiriman
                          </span>
                          <p className="text-xs text-slate-800 leading-snug mt-0.5">
                            {address}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Daftar Obat ({order.items.length} item)
                      </span>
                      <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                        {order.items.map((it) => (
                          <div
                            key={it.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {it.productName}
                              </p>
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                {it.qty} {it.unit} × {formatIDR(it.unitSellPrice)}
                              </p>
                            </div>
                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                              {formatIDR(it.lineTotalSales)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-xs font-semibold text-slate-600">
                        Total Tagihan
                      </span>
                      <span className="text-base font-extrabold text-[#0B57D0] tabular-nums">
                        {formatIDR(order.totalSales)}
                      </span>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-end gap-2">
                    {!(
                      isCashier &&
                      (order.status === "COMPLETED" || order.status === "completed")
                    ) && (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.id}
                        onClick={() => {
                          setSelectedWebOrderId(null);
                          setCancelConfirmOrder(order);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Batalkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={async () => {
                        await advanceOrderStatus(order);
                        setSelectedWebOrderId(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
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
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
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

      {/* PRODUCT DETAIL MODAL (seperti Frontstore) */}
      {selectedDetailProduct && (() => {
        const meta = getProductDetailMeta(selectedDetailProduct);
        const outOfStock = selectedDetailProduct.stockQty <= 0;
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
            onClick={() => setSelectedDetailProduct(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    Detail Produk
                  </h4>
                  {meta.isRx && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                      Rx
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetailProduct(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 text-xs">
                <div className="sm:col-span-5">
                  <div className="aspect-square rounded-2xl bg-[#F4F8FF] border border-slate-200/70 p-5 flex items-center justify-center">
                    {selectedDetailProduct.imageUrl &&
                    !failedImages[selectedDetailProduct.id] ? (
                      <img
                        src={selectedDetailProduct.imageUrl}
                        alt={selectedDetailProduct.name}
                        className="object-contain max-h-full w-auto"
                      />
                    ) : (
                      <Pill className="w-12 h-12 text-slate-300" />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-7 space-y-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {selectedDetailProduct.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {meta.kemasan} · {meta.kategori}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                      {formatIDR(selectedDetailProduct.sellPrice)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        outOfStock
                          ? "bg-rose-600 text-white"
                          : selectedDetailProduct.isLowStock
                          ? "bg-amber-600 text-white"
                          : "bg-emerald-600 text-white"
                      }`}
                    >
                      {outOfStock ? "Stok Habis" : `Stok ${selectedDetailProduct.stockQty}`}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">Kemasan</span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.kemasan}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">
                        {meta.isMedicalDevice ? "Cara Penggunaan" : "Aturan Pakai"}
                      </span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.isMedicalDevice
                          ? meta.caraPenggunaan
                          : meta.aturanPakai}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <span className="text-slate-500">Golongan</span>
                      <span className="col-span-2 font-medium text-slate-900">
                        {meta.golonganLabel}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <p className="font-bold text-slate-900 mb-1">Deskripsi</p>
                    <p className="text-slate-600 leading-relaxed">{meta.deskripsi}</p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDetailProduct(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
                {outOfStock ? (
                  <button
                    type="button"
                    onClick={() => {
                      const prod = selectedDetailProduct;
                      setSelectedDetailProduct(null);
                      setAlternativeSource(prod);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Cari Pengganti</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      addPosItem(selectedDetailProduct);
                      setSelectedDetailProduct(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Tambah ke Struk POS
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function getWebPaymentLabel(method: string) {
  const norm = method.toUpperCase();
  if (norm === "QRIS" || norm === "QRIS_POS") return "QRIS";
  if (norm === "CASH" || norm === "CASH_COUNTER" || norm === "CASH_POS") {
    return "Tunai";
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
        badge: "bg-slate-200 text-slate-800 border border-slate-300",
        nextAction: "Siapkan Obat",
      };
    case "pending_queue":
      return {
        label: "Pesanan Masuk",
        badge: "bg-amber-100 text-amber-800 border border-amber-300/80",
        nextAction: "Proses Obat",
      };
    case "preparing":
      return {
        label: "Disiapkan Apoteker",
        badge: "bg-slate-100 text-slate-700 border border-slate-200",
        nextAction: "Siap Ambil/Kirim",
      };
    case "ready":
      return {
        label: "Siap Diserahkan",
        badge: "bg-emerald-100 text-emerald-800 border border-emerald-200",
        nextAction: "Tandai Selesai",
      };
    default:
      return {
        label: "Selesai",
        badge: "bg-emerald-100 text-emerald-800 border border-emerald-200",
        nextAction: "Selesai",
      };
  }
}
