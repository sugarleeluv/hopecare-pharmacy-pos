"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  FileText,
  RefreshCw,
  CreditCard,
  Loader2,
  X,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import type { ReceivableDTO } from "./posTypes";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface PosReceivablesTabProps {
  branchId: string;
  branchName: string;
  onPaymentRecorded?: () => void;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function PosReceivablesTab({
  branchId,
  branchName,
  onPaymentRecorded,
  showToast,
}: PosReceivablesTabProps) {
  const [receivables, setReceivables] = useState<ReceivableDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "PAID">("OPEN");

  // Payment modal state
  const [activePayTarget, setActivePayTarget] = useState<ReceivableDTO | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"CASH" | "QRIS" | "TRANSFER">("TRANSFER");
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  const loadReceivables = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/receivables?branchId=${encodeURIComponent(branchId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setReceivables(data.receivables || []);
    } catch {
      showToast("Gagal memuat kartu piutang cabang", "error");
    } finally {
      setLoading(false);
    }
  }, [branchId, showToast]);

  useEffect(() => {
    loadReceivables();
  }, [loadReceivables]);

  const filtered = useMemo(() => {
    return receivables.filter((r) => {
      if (statusFilter === "OPEN") return r.status !== "PAID";
      if (statusFilter === "PAID") return r.status === "PAID";
      return true;
    });
  }, [receivables, statusFilter]);

  const summary = useMemo(() => {
    let totalOpen = 0;
    let bucket0_30 = 0;
    let bucket31_60 = 0;
    let bucket60Plus = 0;

    for (const r of receivables) {
      if (r.status === "PAID") continue;
      totalOpen += r.remainingAmount;
      if (r.agingBucket === "0-30 hari") bucket0_30 += r.remainingAmount;
      else if (r.agingBucket === "31-60 hari") bucket31_60 += r.remainingAmount;
      else bucket60Plus += r.remainingAmount;
    }
    return { totalOpen, bucket0_30, bucket31_60, bucket60Plus };
  }, [receivables]);

  const openPaymentModal = (r: ReceivableDTO) => {
    setActivePayTarget(r);
    setPayAmount(String(r.remainingAmount));
    setPayMethod("TRANSFER");
    setPayNotes("");
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePayTarget) return;
    const amount = Math.round(Number(payAmount) || 0);
    if (amount <= 0) {
      showToast("Nominal pelunasan harus lebih dari Rp 0", "error");
      return;
    }
    if (amount > activePayTarget.remainingAmount) {
      showToast(
        `Nominal melebihi sisa tagihan (${formatIDR(activePayTarget.remainingAmount)})`,
        "error"
      );
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await fetch(`/api/admin/receivables/${activePayTarget.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          paymentMethod: payMethod,
          notes: payNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mencatat pelunasan piutang", "error");
        return;
      }
      showToast(data.message || "Pelunasan piutang tercatat & jurnal 1-103 diperbarui.", "success");
      setActivePayTarget(null);
      await loadReceivables();
      onPaymentRecorded?.();
    } catch {
      showToast("Gagal terhubung ke server pelunasan piutang", "error");
    } finally {
      setSubmittingPay(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Aging Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Total Piutang Aktif (1-103)</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
            {formatIDR(summary.totalOpen)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Umur 0-30 Hari</p>
          <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatIDR(summary.bucket0_30)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Umur 31-60 Hari</p>
          <p className="text-lg font-extrabold text-amber-600 tabular-nums mt-1">
            {formatIDR(summary.bucket31_60)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500">Umur &gt;60 Hari</p>
          <p className="text-lg font-extrabold text-rose-600 tabular-nums mt-1">
            {formatIDR(summary.bucket60Plus)}
          </p>
        </div>
      </div>

      {/* Receivables Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0B57D0]" />
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Kartu Piutang Instansi &amp; Klinik ({branchName})
              </h3>
              <p className="text-[11px] text-slate-500">
                Pelunasan otomatis menjurnal Debit Kas/Bank vs Kredit 1-103 Piutang Usaha
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(["OPEN", "PAID", "ALL"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  statusFilter === st
                    ? "bg-[#0B57D0] text-white"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
                }`}
              >
                {st === "OPEN" ? "Belum Lunas" : st === "PAID" ? "Lunas" : "Semua"}
              </button>
            ))}
            <button
              type="button"
              onClick={loadReceivables}
              className="p-2 rounded-xl bg-[#F8FAFC] text-[#0B57D0] hover:bg-slate-200/70"
              title="Muat ulang piutang"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ada data piutang pada filter ini.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left px-4 py-3 font-medium">Faktur &amp; Klien</th>
                  <th className="text-left px-4 py-3 font-medium">Jatuh Tempo</th>
                  <th className="text-left px-4 py-3 font-medium">Umur Piutang</th>
                  <th className="text-right px-4 py-3 font-medium">Tagihan</th>
                  <th className="text-right px-4 py-3 font-medium">Terbayar</th>
                  <th className="text-right px-4 py-3 font-medium">Sisa</th>
                  <th className="text-center px-4 py-3 font-medium">Status</th>
                  <th className="text-right px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const agingClass =
                    r.agingBucket === "0-30 hari"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : r.agingBucket === "31-60 hari"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200";

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{r.clientName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {r.transaction?.invoiceNumber || "-"}
                          {r.clientContact ? ` • ${r.clientContact}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        {formatDateTimeWIB(r.dueDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums ${agingClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {r.agingBucket} ({r.daysElapsed} hr)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatIDR(r.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-700 font-semibold tabular-nums">
                        {formatIDR(r.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">
                        {formatIDR(r.remainingAmount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          variant={
                            r.status === "PAID"
                              ? "success"
                              : r.status === "PARTIAL"
                              ? "warning"
                              : "danger"
                          }
                          className="text-[10px]"
                        >
                          {r.status === "PAID"
                            ? "LUNAS"
                            : r.status === "PARTIAL"
                            ? "CICILAN"
                            : "BELUM BAYAR"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status !== "PAID" ? (
                          <Button
                            type="button"
                            variant="cta"
                            size="xs"
                            onClick={() => openPaymentModal(r)}
                          >
                            <CreditCard className="w-3 h-3" aria-hidden="true" />
                            <span>Catat Pelunasan</span>
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#047857] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Selesai
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Record Payment Modal (shadcn Dialog) */}
      <Dialog
        open={Boolean(activePayTarget)}
        onOpenChange={(open) => !open && setActivePayTarget(null)}
      >
        {activePayTarget && (
          <DialogContent className="sm:max-w-md p-6">
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <DialogHeader className="border-b border-[#E2E8F0] pb-3 pr-6">
                <DialogTitle>Catat Pelunasan Piutang</DialogTitle>
                <DialogDescription>
                  {activePayTarget.clientName} ({activePayTarget.transaction?.invoiceNumber})
                </DialogDescription>
              </DialogHeader>

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between text-xs">
                <span className="text-[#475569]">Sisa Tagihan Piutang</span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {formatIDR(activePayTarget.remainingAmount)}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-amount">Nominal Pelunasan (Rp)</Label>
                  <Input
                    id="pay-amount"
                    type="number"
                    min={1}
                    max={activePayTarget.remainingAmount}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="font-bold tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Metode Penerimaan</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["TRANSFER", "CASH", "QRIS"] as const).map((m) => (
                      <Button
                        key={m}
                        type="button"
                        variant={payMethod === m ? "default" : "outline"}
                        size="sm"
                        onClick={() => setPayMethod(m)}
                      >
                        {m === "CASH" ? "Tunai (1-101)" : `${m} (1-102)`}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-notes">
                    Catatan / No. Referensi Transfer (Opsional)
                  </Label>
                  <Input
                    id="pay-notes"
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Contoh: Transfer BCA Ref #88219"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActivePayTarget(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingPay}>
                  {submittingPay && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>Simpan Pelunasan</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
