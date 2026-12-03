"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Receipt,
  Printer,
  Clock,
  CheckCircle2,
  PackageCheck,
  Truck,
  Store,
  CalendarClock,
  X,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB, formatTimeWIB } from "@/lib/format";
import type { CatalogProductDTO } from "@/types/hopecare";

interface PosCartItem {
  product: CatalogProductDTO;
  qty: number;
}

interface TransactionItemDTO {
  id: string;
  productId: string;
  productName: string;
  unit: string;
  qty: number;
  unitSellPrice: number;
  lineTotalSales: number;
}

interface TransactionDTO {
  id: string;
  invoiceNumber: string;
  branchId: string;
  customerName: string;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  clinicalNotes?: string | null;
  channel: string;
  deliveryMethod: string;
  paymentMethod: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  packagingFee: number;
  totalSales: number;
  cashReceived?: number | null;
  changeAmount?: number | null;
  status: string;
  createdAt: string;
  items: TransactionItemDTO[];
}

interface PosCashierPanelProps {
  onDataChanged?: () => void;
  onWebQueueCountChange?: (count: number) => void;
}

export function PosCashierPanel({
  onDataChanged,
  onWebQueueCountChange,
}: PosCashierPanelProps) {
  const { activeBranch, products, refreshProducts, showToast } = useHopeCare();

  const [webOrders, setWebOrders] = useState<TransactionDTO[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cash_pos" | "qris_pos" | "debit_pos">(
    "cash_pos"
  );
  const [discountInput, setDiscountInput] = useState<string>("");
  const [cashReceivedInput, setCashReceivedInput] = useState<string>("");
  const [customerName, setCustomerName] = useState("Pelanggan Walk-In");
  const [submittingPos, setSubmittingPos] = useState(false);
  const [receiptTx, setReceiptTx] = useState<TransactionDTO | null>(null);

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
        (t) => t.status !== "completed" && t.status !== "cancelled"
      ).length;
      onWebQueueCountChange?.(activeCount);
    } catch (err) {
      console.error("Failed loading web queue", err);
    } finally {
      setLoadingQueue(false);
    }
  }, [activeBranch, onWebQueueCountChange]);

  useEffect(() => {
    loadWebQueue();
    setPosCart([]);
  }, [loadWebQueue]);

  const activeQueue = useMemo(
    () => webOrders.filter((o) => o.status !== "completed" && o.status !== "cancelled"),
    [webOrders]
  );

  const filteredPosProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.batchNo.toLowerCase().includes(q)
      );
    });
  }, [products, posSearch]);

  const addPosItem = (product: CatalogProductDTO) => {
    if (product.stockQty <= 0) {
      showToast(`Stok fisik ${product.name} habis di cabang ini`, "error");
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
      return [...prev, { product, qty: 1 }];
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

  const subtotal = posCart.reduce((s, i) => s + i.product.sellPrice * i.qty, 0);
  const discount = Math.min(Math.max(0, Number(discountInput) || 0), subtotal);
  const grandTotal = Math.max(0, subtotal - discount);
  const cashReceived = Number(cashReceivedInput) || 0;
  const changeAmount = paymentMethod === "cash_pos" ? cashReceived - grandTotal : 0;

  const handlePosCheckout = async () => {
    if (!activeBranch) return;
    if (posCart.length === 0) {
      showToast("Tambahkan obat terlebih dahulu ke struk POS", "error");
      return;
    }
    if (paymentMethod === "cash_pos" && cashReceived < grandTotal) {
      showToast("Nominal uang tunai diterima kurang dari total tagihan", "error");
      return;
    }

    setSubmittingPos(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch.id,
          customerName: customerName.trim() || "Pelanggan Walk-In",
          channel: "pos_offline",
          deliveryMethod: "walk_in",
          paymentMethod,
          discount,
          cashReceived: paymentMethod === "cash_pos" ? cashReceived : grandTotal,
          items: posCart.map((i) => ({ productId: i.product.id, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses transaksi POS", "error");
        return;
      }

      setReceiptTx(data.transaction);
      setPosCart([]);
      setDiscountInput("");
      setCashReceivedInput("");
      setCustomerName("Pelanggan Walk-In");
      await refreshProducts();
      onDataChanged?.();
      showToast(
        `Transaksi ${data.transaction.invoiceNumber} lunas! Stok & 2 pasang jurnal perpetual tercatat.`,
        "success"
      );
    } catch {
      showToast("Gagal terhubung ke server transaksi POS", "error");
    } finally {
      setSubmittingPos(false);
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
        showToast(`Status ${order.invoiceNumber} diperbarui ke ${getStatusMeta(nextStatus).label}`, "success");
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* TOP STRIP: ANTREAN PESANAN WEBSITE MASUK */}
      <div className="bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan animate-pulse" />
            <h3 className="font-extrabold text-navy text-sm">
              Antrean Pesanan Website Masuk ({activeQueue.length} Aktif)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              Cabang <strong className="text-navy">{activeBranch?.shortName}</strong>
            </span>
            <button
              type="button"
              onClick={loadWebQueue}
              className="p-1.5 rounded-lg bg-softblue hover:bg-royal/10 text-royal transition"
              title="Muat ulang antrean"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {activeQueue.length === 0 ? (
          <div className="py-6 text-center bg-softblue/60 rounded-xl text-xs text-slate-500">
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
                  className="p-4 bg-softblue rounded-2xl border border-royal/15 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-extrabold text-navy">
                        {order.invoiceNumber}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatTimeWIB(order.createdAt)}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 truncate">
                      {order.customerName} &bull;{" "}
                      <span className="text-royal">{getDeliveryLabel(order.deliveryMethod)}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">{itemsText}</p>
                    {order.clinicalNotes && (
                      <p className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded inline-block">
                        Catatan: {order.clinicalNotes}
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="font-black text-royal tabular-nums">
                        {formatIDR(order.totalSales)}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-slate-500 bg-cleanwhite px-2 py-0.5 rounded border border-slate-200">
                        {order.paymentMethod.replace("_", " ")}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${st.badge}`}
                    >
                      {st.label}
                    </span>
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={() => advanceOrderStatus(order)}
                      className="px-3 py-1.5 rounded-xl bg-navy hover:bg-navy-light text-cyan font-bold text-[11px] transition shadow-sm flex items-center gap-1 disabled:opacity-50"
                    >
                      {updatingOrderId === order.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <PackageCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{st.nextAction}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* WALK-IN POS CASHIER (LEFT: CATALOG | RIGHT: RECEIPT & PAYMENT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Walk-In Catalog */}
        <div className="lg:col-span-7 bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-black text-navy text-base">
                Kasir POS Walk-in (Offline)
              </h3>
              <p className="text-xs text-slate-500">
                Klik produk untuk menambahkan ke struk kasir cabang
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-softblue text-royal text-xs font-bold border border-royal/20">
              {activeBranch?.shortName}
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={posSearch}
              onChange={(e) => setPosSearch(e.target.value)}
              placeholder="Cari nama obat, SKU, merek, atau nomor batch..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-softblue text-xs focus:outline-none focus:ring-2 focus:ring-cyan text-navy border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[480px] overflow-y-auto pr-1">
            {filteredPosProducts.map((p) => {
              const out = p.stockQty <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => addPosItem(p)}
                  className={`text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                    out
                      ? "bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed"
                      : "bg-softblue hover:bg-cyan/15 border-slate-200 hover:border-cyan active:scale-[0.99]"
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-extrabold text-navy text-xs line-clamp-1">
                      {p.name}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                        p.drugClassification === "keras"
                          ? "bg-rose-100 text-rose-800"
                          : p.drugClassification === "bebas_terbatas"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {p.drugClassification === "keras"
                        ? "Rx"
                        : p.drugClassification === "bebas_terbatas"
                        ? "Terbatas"
                        : "Bebas"}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {p.sku} &bull; {p.unit}
                  </div>
                  <div className="flex justify-between items-center text-xs pt-1">
                    <span className="font-black text-royal tabular-nums">
                      {formatIDR(p.sellPrice)}
                    </span>
                    <span
                      className={`tabular-nums text-[11px] ${
                        p.stockQty < p.minStockAlert
                          ? "text-rose-600 font-bold"
                          : "text-slate-600 font-semibold"
                      }`}
                    >
                      Stok: {p.stockQty}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active POS Receipt */}
        <div className="lg:col-span-5 bg-cleanwhite rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-royal" />
              <h3 className="font-black text-navy text-base">Struk Kasir POS Aktif</h3>
            </div>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Auto-Journal ON
            </span>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">
              Nama Pasien / Pembeli Walk-In
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-softblue text-xs font-semibold text-navy border border-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan"
            />
          </div>

          {/* POS Cart List */}
          <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
            {posCart.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 bg-softblue/50 rounded-xl">
                Klik produk di sebelah kiri untuk mulai transaksi kasir.
              </div>
            ) : (
              posCart.map((item) => (
                <div
                  key={item.product.id}
                  className="p-2.5 bg-softblue rounded-xl flex items-center justify-between gap-2 text-xs border border-slate-200/70"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-navy block truncate">
                      {item.product.name}
                    </span>
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {formatIDR(item.product.sellPrice)} &times; {item.qty}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changePosQty(item.product.id, -1)}
                      className="w-6 h-6 rounded bg-cleanwhite border border-slate-200 font-bold text-navy"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-bold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => changePosQty(item.product.id, 1)}
                      className="w-6 h-6 rounded bg-cleanwhite border border-slate-200 font-bold text-navy"
                    >
                      +
                    </button>
                  </div>
                  <span className="w-20 text-right font-black text-royal tabular-nums">
                    {formatIDR(item.product.sellPrice * item.qty)}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Payment & Change Calculator */}
          <div className="pt-3 border-t border-slate-100 space-y-3 text-xs">
            <div>
              <label className="font-bold text-navy block mb-1.5">
                Metode Pembayaran POS:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "cash_pos", label: "Tunai" },
                  { key: "qris_pos", label: "QRIS POS" },
                  { key: "debit_pos", label: "Debit EDC" },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() =>
                      setPaymentMethod(m.key as "cash_pos" | "qris_pos" | "debit_pos")
                    }
                    className={`py-2 rounded-xl font-bold text-center transition ${
                      paymentMethod === m.key
                        ? "bg-royal text-white shadow-sm"
                        : "bg-softblue text-slate-700 hover:text-navy"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "cash_pos" && (
              <div className="p-3 bg-softblue rounded-xl space-y-2 border border-royal/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-600">Uang Diterima:</span>
                  <input
                    type="number"
                    min={0}
                    value={cashReceivedInput}
                    onChange={(e) => setCashReceivedInput(e.target.value)}
                    placeholder="Rp 0"
                    className="w-32 px-2.5 py-1.5 text-right font-mono font-bold text-navy rounded-lg bg-cleanwhite border border-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: "Uang Pas", val: grandTotal },
                    { label: "20rb", val: 20000 },
                    { label: "50rb", val: 50000 },
                    { label: "100rb", val: 100000 },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setCashReceivedInput(String(q.val))}
                      className="px-2 py-0.5 rounded-md bg-cleanwhite hover:bg-cyan/20 text-navy font-semibold text-[10px] border border-slate-200"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                  <span className="font-semibold text-slate-600">Kembalian:</span>
                  <span
                    className={`font-mono font-black text-sm tabular-nums ${
                      changeAmount < 0 ? "text-rose-600" : "text-emerald-600"
                    }`}
                  >
                    {changeAmount < 0
                      ? `Kurang ${formatIDR(Math.abs(changeAmount))}`
                      : formatIDR(changeAmount)}
                  </span>
                </div>
              </div>
            )}

            {/* Totals */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Item:</span>
                <span className="font-bold text-navy tabular-nums">
                  {formatIDR(subtotal)}
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Diskon Promo (Rp):</span>
                <input
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-28 px-2 py-1 text-right font-mono text-xs rounded-lg bg-softblue border border-slate-200 text-navy"
                />
              </div>
              <div className="flex justify-between text-base font-black text-navy pt-2 border-t border-slate-200">
                <span>Total Bayar POS:</span>
                <span className="text-royal tabular-nums">{formatIDR(grandTotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPosCart([]);
                  setDiscountInput("");
                  setCashReceivedInput("");
                }}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition"
              >
                Batal / Reset
              </button>
              <button
                type="button"
                disabled={submittingPos || posCart.length === 0}
                onClick={handlePosCheckout}
                className="py-2.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold transition shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {submittingPos ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                <span>Bayar POS &amp; Cetak</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* PRINTABLE THERMAL RECEIPT MODAL (80mm) */}
      {receiptTx && (
        <div className="fixed inset-0 z-[70] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-cleanwhite rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 border border-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Transaksi POS Lunas
              </span>
              <button
                type="button"
                onClick={() => setReceiptTx(null)}
                className="p-1 text-slate-400 hover:text-navy"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              id="printable-receipt"
              className="font-mono text-xs space-y-2 p-3 bg-softblue/40 rounded-xl border border-dashed border-slate-300"
            >
              <div className="text-center pb-2 border-b border-dashed border-slate-400 space-y-0.5">
                <h2 className="font-black text-base tracking-tight text-navy">
                  HOPECARE APOTEK
                </h2>
                <p className="text-[10px] text-slate-600">{activeBranch?.name}</p>
                <p className="text-[10px] text-slate-600">{activeBranch?.address}</p>
                <p className="text-[10px] text-slate-500">
                  SIA: {activeBranch?.siaNumber} | APA: {activeBranch?.pharmacistName}
                </p>
              </div>

              <div className="flex justify-between text-[10px] text-slate-600">
                <span>{receiptTx.invoiceNumber}</span>
                <span>{formatDateTimeWIB(receiptTx.createdAt)}</span>
              </div>

              <div className="space-y-1.5 py-2 border-y border-dashed border-slate-400">
                {receiptTx.items.map((it) => (
                  <div key={it.id} className="flex justify-between items-baseline text-[11px]">
                    <div>
                      <span className="font-semibold text-navy">{it.productName}</span>
                      <span className="text-[10px] block text-slate-500">
                        {it.qty} &times; {formatIDR(it.unitSellPrice)}
                      </span>
                    </div>
                    <span className="font-bold tabular-nums">
                      {formatIDR(it.lineTotalSales)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatIDR(receiptTx.subtotal)}</span>
                </div>
                {receiptTx.discount > 0 && (
                  <div className="flex justify-between">
                    <span>Diskon:</span>
                    <span>-{formatIDR(receiptTx.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm text-navy pt-1">
                  <span>TOTAL:</span>
                  <span>{formatIDR(receiptTx.totalSales)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Bayar ({receiptTx.paymentMethod.replace("_", " ").toUpperCase()}):</span>
                  <span>{formatIDR(receiptTx.cashReceived ?? receiptTx.totalSales)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Kembalian:</span>
                  <span>{formatIDR(receiptTx.changeAmount ?? 0)}</span>
                </div>
              </div>

              <div className="text-center pt-2 border-t border-dashed border-slate-400 text-[10px] text-slate-500">
                <p>Terima Kasih atas Kepercayaan Anda</p>
                <p>Harapan Sehat Keluarga &bull; HopeCare Apotek</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk Thermal</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptTx(null)}
                className="flex-1 py-2.5 rounded-xl bg-cyan text-navy font-extrabold text-xs"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getDeliveryLabel(method: string) {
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
        badge: "bg-cyan/20 text-navy",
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
