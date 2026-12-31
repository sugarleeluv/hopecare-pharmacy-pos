"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Printer,
  BookOpen,
  Tag,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Plus,
  Pill,
  ShieldCheck,
} from "lucide-react";
import { formatIDR, formatDateTimeWIB, formatTimeWIB } from "@/lib/format";
import type { CatalogProductDTO } from "@/types/hopecare";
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
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import type {
  AlternativeProductDTO,
  JournalEntryDetailDTO,
  ShiftBreakdownDTO,
  ShiftDTO,
  TransactionDTO,
} from "./posTypes";

/* ============================================================================
 * 1. OPEN SHIFT MODAL
 * ========================================================================== */
export function OpenShiftModal({
  branchName,
  onClose,
  onSuccess,
  branchId,
  showToast,
}: {
  branchId: string;
  branchName: string;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [openingCash, setOpeningCash] = useState("300000");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Math.round(Number(openingCash) || 0));
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId, openingCash: amount, notes: notes.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal membuka shift kasir", "error");
        return;
      }
      showToast(data.message || "Shift kasir berhasil dibuka.", "success");
      onSuccess();
      onClose();
    } catch {
      showToast("Gagal menghubungi server shift kasir", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader className="border-b border-[#E2E8F0] pb-3 pr-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#0B57D0] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <DialogTitle>Buka Shift Kasir</DialogTitle>
                <DialogDescription className="text-[11px]">
                  Cabang {branchName}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="open-shift-cash">Modal Awal Kas Laci (Rp)</Label>
              <Input
                id="open-shift-cash"
                type="number"
                min={0}
                required
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="font-bold tabular-nums"
                placeholder="300000"
              />
              <p className="text-[11px] text-[#475569]">
                Hitung uang pecahan di laci kasir sebelum transaksi dimulai.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="open-shift-notes">Catatan Shift (Opsional)</Label>
              <Input
                id="open-shift-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Shift Pagi - Laci Kasir 1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>Buka Shift Sekarang</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 2. CLOSE SHIFT & RECONCILIATION MODAL
 * ========================================================================== */
export function CloseShiftModal({
  shift,
  breakdown,
  onClose,
  onSuccess,
  showToast,
}: {
  shift: ShiftDTO;
  breakdown: ShiftBreakdownDTO;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [actualCashInput, setActualCashInput] = useState(String(breakdown.expectedCash));
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const actualCash = Math.max(0, Math.round(Number(actualCashInput) || 0));
  const variance = actualCash - breakdown.expectedCash;

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/shifts/${shift.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actualCash, notes: notes.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menutup shift kasir", "error");
        return;
      }
      showToast(data.message || "Shift kasir ditutup.", variance === 0 ? "success" : "info");
      onSuccess();
      onClose();
    } catch {
      showToast("Gagal menghubungi server shift kasir", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg p-6">
        <form onSubmit={handleCloseShift} className="space-y-4">
          <DialogHeader className="border-b border-[#E2E8F0] pb-3 pr-6">
            <DialogTitle className="text-base">
              Tutup Shift &amp; Rekonsiliasi Kas Laci
            </DialogTitle>
            <DialogDescription>
              Kasir: {shift.cashierName} • Dibuka {formatDateTimeWIB(shift.openedAt)}
            </DialogDescription>
          </DialogHeader>

        <div className="bg-[#F8FAFC] rounded-xl p-4 space-y-2 text-xs border border-slate-200/70">
          <div className="flex justify-between">
            <span className="text-slate-600">Kas Awal Laci</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatIDR(breakdown.openingCash)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">+ Penjualan Tunai</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              +{formatIDR(breakdown.cashSales)}
            </span>
          </div>
          {(breakdown.cashRestocks ?? 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">- Restock Dibayar Tunai</span>
              <span className="font-semibold text-rose-600 tabular-nums">
                -{formatIDR(breakdown.cashRestocks ?? 0)}
              </span>
            </div>
          )}
          {(breakdown.cashCancellations ?? 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">- Penjualan Tunai Dibatalkan</span>
              <span className="font-semibold text-rose-600 tabular-nums">
                -{formatIDR(breakdown.cashCancellations ?? 0)}
              </span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-sm text-slate-900">
            <span>Kas Seharusnya (Expected Cash)</span>
            <span className="tabular-nums">{formatIDR(breakdown.expectedCash)}</span>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-900 mb-1">
              Kas Fisik Aktual di Laci (Rp)
            </label>
            <input
              type="number"
              min={0}
              required
              value={actualCashInput}
              onChange={(e) => setActualCashInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#0B57D0] outline-none font-bold text-slate-900 tabular-nums text-sm"
            />
          </div>

          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              variance === 0
                ? "bg-blue-50/70 border-blue-100 text-slate-800"
                : "bg-slate-50 border-slate-200/80 text-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {variance === 0 ? (
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">
                  {variance === 0
                    ? "Kas Laci Sesuai"
                    : variance < 0
                    ? "Selisih Kurang"
                    : "Selisih Lebih"}
                </p>
                {variance !== 0 && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Selisih kas akan dicatat otomatis pada penutupan shift.
                  </p>
                )}
              </div>
            </div>
            <span
              className={`font-semibold text-sm tabular-nums shrink-0 ${
                variance === 0
                  ? "text-blue-600"
                  : variance < 0
                  ? "text-rose-600"
                  : "text-emerald-600"
              }`}
            >
              {variance > 0 ? `+${formatIDR(variance)}` : formatIDR(variance)}
            </span>
          </div>

          <div>
            <label className="block font-semibold text-slate-900 mb-1">
              Catatan Penutupan Shift (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Setoran brankas akhir shift"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#0B57D0] outline-none"
            />
          </div>
        </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>Tutup Shift &amp; Simpan Jurnal</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 3. JOURNAL VIEWER MODAL ("Lihat Jurnal")
 * ========================================================================== */
export function JournalViewerModal({
  transactionId,
  invoiceNumber,
  onClose,
}: {
  transactionId: string;
  invoiceNumber: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<JournalEntryDetailDTO[]>([]);
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/transactions/${transactionId}/journal`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal memuat jurnal transaksi");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setEntries(data.entries || []);
        setTotalDebit(data.totalDebit || 0);
        setTotalCredit(data.totalCredit || 0);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Gagal memuat jurnal");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [transactionId]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] flex flex-col p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] pr-12">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle>Jurnal Akuntansi Transaksi {invoiceNumber}</DialogTitle>
              <DialogDescription className="text-[11px]">
                Rincian baris Debit &amp; Kredit otomatis (Metode Perpetual)
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#475569]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" aria-hidden="true" />
              <span>Memuat baris jurnal...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs">{error}</div>
          ) : entries.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F8FAFC] text-center text-xs text-[#475569]">
              Belum ada jurnal yang diposting untuk transaksi ini.
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[#E2E8F0] overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 tabular-nums">
                      {entry.entryNumber}
                    </span>
                    <Badge variant="info" className="text-[10px]">
                      {entry.referenceType}
                    </Badge>
                    {entry.isCorrection && (
                      <Badge variant="warning" className="text-[10px]">
                        Koreksi
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-[#475569]">
                    {formatDateTimeWIB(entry.date)}
                  </span>
                </div>
                <p className="px-4 py-2 text-[11px] text-[#475569] border-b border-slate-100">
                  {entry.description}
                </p>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-white text-[11px] text-[#475569]">
                      <TableHead className="py-2 h-8">Kode</TableHead>
                      <TableHead className="py-2 h-8">Akun &amp; Memo</TableHead>
                      <TableHead className="py-2 h-8 text-right">Debit</TableHead>
                      <TableHead className="py-2 h-8 text-right">Kredit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entry.lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell className="py-2 font-mono font-semibold text-[#005F94] tabular-nums">
                          {line.account?.code ?? line.accountCode ?? "-"}
                        </TableCell>
                        <TableCell className="py-2">
                          <p
                            className={`font-semibold text-slate-900 ${
                              line.credit > 0 ? "pl-4" : ""
                            }`}
                          >
                            {line.account?.name ?? line.accountName ?? "-"}
                          </p>
                          {line.memo && (
                            <p className={`text-[11px] text-[#475569] ${line.credit > 0 ? "pl-4" : ""}`}>
                              {line.memo}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="py-2 text-right font-semibold text-slate-900 tabular-nums">
                          {line.debit > 0 ? formatIDR(line.debit) : "-"}
                        </TableCell>
                        <TableCell className="py-2 text-right font-semibold text-slate-900 tabular-nums">
                          {line.credit > 0 ? formatIDR(line.credit) : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ))
          )}
        </div>

        <DialogFooter className="px-6 py-4 bg-[#F8FAFC] sm:justify-between items-center">
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <span>
              Total Debit:{" "}
              <strong className="text-slate-900">{formatIDR(totalDebit)}</strong>
            </span>
            <span>
              Total Kredit:{" "}
              <strong className="text-slate-900">{formatIDR(totalCredit)}</strong>
            </span>
            {entries.length > 0 && (
              <Badge variant={totalDebit === totalCredit ? "success" : "danger"}>
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {totalDebit === totalCredit ? "Seimbang (Balanced)" : "Tidak Seimbang"}
              </Badge>
            )}
          </div>
          <Button type="button" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function resolveRealPatientName(tx: TransactionDTO): string {
  const raw = (tx.customerName || "").trim();
  if (raw && raw.toLowerCase() !== "pelanggan walk-in") return raw;
  const memberName = (tx.member?.name || "").trim();
  if (memberName && memberName.toLowerCase() !== "pelanggan walk-in") {
    return memberName;
  }
  return "";
}

/* ============================================================================
 * 4. DOSAGE LABELS PRINT MODAL ("Cetak Etiket")
 * ========================================================================== */
export function DosageLabelsModal({
  transaction,
  branchName,
  onClose,
}: {
  transaction: TransactionDTO;
  branchName: string;
  onClose: () => void;
}) {
  const [patientName, setPatientName] = useState(() =>
    resolveRealPatientName(transaction)
  );

  useEffect(() => {
    setPatientName(resolveRealPatientName(transaction));
  }, [transaction.id, transaction.customerName, transaction.member?.name]);

  const trimmedPatientName = patientName.trim();

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-xl w-full max-h-[85dvh] sm:max-h-[90dvh] flex flex-col border border-slate-200 shadow-xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 print-hidden">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#0B57D0]" />
            <h3 className="font-bold text-slate-900 text-sm">
              Pratinjau Cetak Etiket Obat ({transaction.invoiceNumber})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center gap-2 print-hidden">
          <label
            htmlFor="etiket-patient-name"
            className="text-xs font-medium text-slate-600 shrink-0"
          >
            Nama Pasien
          </label>
          <input
            id="etiket-patient-name"
            type="text"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Masukkan nama pasien untuk etiket (kosongkan jika tulis tangan)..."
            className="flex-1 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
          />
        </div>

        <div className="p-6 overflow-y-auto bg-slate-50 flex-1">
          <div id="printable-labels" className="space-y-3">
            {transaction.items.map((item) => (
              <div
                key={item.id}
                className="bg-white border-2 border-[#0B57D0] rounded-lg p-3.5 text-slate-800 space-y-1.5 break-inside-avoid"
              >
                <div className="flex items-start justify-between border-b border-slate-300 pb-1.5">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 tracking-tight">
                      HOPECARE APOTEK
                    </p>
                    <p className="text-[10px] text-slate-600">
                      {transaction.branch?.name || branchName}
                    </p>
                  </div>
                  <div className="text-right text-[10px] text-slate-600 tabular-nums">
                    <p>{formatDateTimeWIB(transaction.createdAt)}</p>
                    <p className="font-mono font-semibold">{transaction.invoiceNumber}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-0.5">
                  <div>
                    <span className="text-slate-500 text-[10px] block">Nama Pasien</span>
                    {trimmedPatientName ? (
                      <span className="font-bold text-slate-900">
                        {trimmedPatientName}
                      </span>
                    ) : (
                      <span className="text-slate-400 tracking-wider font-normal">
                        .................................
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 text-[10px] block">Jumlah</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {item.qty} {item.unit}
                    </span>
                  </div>
                </div>

                <div className="pt-1 border-t border-dashed border-slate-300">
                  <p className="text-xs font-bold text-slate-900">{item.productName}</p>
                  <p className="text-xs font-extrabold text-[#0B57D0] mt-1 bg-[#F8FAFC] px-2.5 py-1.5 rounded border border-[#0B57D0]/30">
                    Aturan Pakai: {item.dosageInstruction || "Sesuai petunjuk dokter / apoteker"}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[9px] text-slate-500 pt-1">
                  <span>Semoga Lekas Sembuh</span>
                  <span>
                    Apoteker: {transaction.branch?.pharmacistName || "apt. Nadia Safira, S.Farm."}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 print-hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Etiket</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. SALES RETURN MODAL ("Retur Penjualan")
 * ========================================================================== */
export function SalesReturnModal({
  transaction,
  onClose,
  onSuccess,
  showToast,
}: {
  transaction: TransactionDTO;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const alreadyReturnedByItem = new Map<string, number>();
  for (const ret of transaction.salesReturns || []) {
    for (const ri of ret.items) {
      alreadyReturnedByItem.set(
        ri.transactionItemId,
        (alreadyReturnedByItem.get(ri.transactionItemId) ?? 0) + ri.qty
      );
    }
  }

  const [returnQtyMap, setReturnQtyMap] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const item of transaction.items) {
      initial[item.id] = 0;
    }
    return initial;
  });
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedItems = transaction.items
    .map((item) => {
      const prevReturned = alreadyReturnedByItem.get(item.id) ?? 0;
      const maxReturnable = Math.max(0, item.qty - prevReturned);
      const qty = Math.min(maxReturnable, Math.max(0, returnQtyMap[item.id] ?? 0));
      return { item, prevReturned, maxReturnable, qty };
    })
    .filter((row) => row.qty > 0);

  const estimatedGrossReturn = selectedItems.reduce(
    (sum, r) => sum + r.item.unitSellPrice * r.qty,
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      showToast("Pilih minimal 1 item & kuantitas yang akan diretur", "error");
      return;
    }
    if (reason.trim().length < 3) {
      showToast("Isi alasan retur minimal 3 karakter", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: transaction.id,
          reason: reason.trim(),
          items: selectedItems.map((s) => ({
            transactionItemId: s.item.id,
            qty: s.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses retur penjualan", "error");
        return;
      }
      showToast(
        data.message || "Retur penjualan dicatat, stok & jurnal balik diperbarui.",
        "success"
      );
      onSuccess();
      onClose();
    } catch {
      showToast("Gagal terhubung ke server retur", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] pr-12">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle>Retur Penjualan ({transaction.invoiceNumber})</DialogTitle>
              <DialogDescription className="text-[11px]">
                Mengembalikan stok cabang &amp; membuat jurnal balik tanpa menghapus nota asli
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">

        <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
          <div className="space-y-2">
            {transaction.items.map((item) => {
              const prevReturned = alreadyReturnedByItem.get(item.id) ?? 0;
              const maxReturnable = Math.max(0, item.qty - prevReturned);
              const val = returnQtyMap[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{item.productName}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Dibeli: {item.qty} {item.unit} @ {formatIDR(item.unitSellPrice)}
                      {prevReturned > 0 && ` • Sudah diretur: ${prevReturned}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      Maks {maxReturnable}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={maxReturnable}
                      disabled={maxReturnable === 0}
                      value={val}
                      onChange={(e) =>
                        setReturnQtyMap((prev) => ({
                          ...prev,
                          [item.id]: Math.min(
                            maxReturnable,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        }))
                      }
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 text-center font-bold text-slate-900 tabular-nums disabled:bg-slate-100"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label className="block font-semibold text-slate-900 mb-1">Alasan Retur</label>
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Pasien salah beli dosis / alergi obat sebelum kemasan dibuka"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#0B57D0] outline-none"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 flex justify-between items-center">
            <span className="text-slate-600">Estimasi Nilai Bruto Retur</span>
            <span className="font-extrabold text-slate-900 text-sm tabular-nums">
              {formatIDR(estimatedGrossReturn)}
            </span>
          </div>
        </div>

          <DialogFooter className="px-6 py-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={submitting || selectedItems.length === 0}
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>Proses Retur &amp; Jurnal Balik</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 6. ALTERNATIVE DRUGS MODAL ("Cari Pengganti")
 * ========================================================================== */
export function AlternativesModal({
  sourceProduct,
  branchId,
  catalogProducts,
  onAddProduct,
  onClose,
}: {
  sourceProduct: CatalogProductDTO;
  branchId: string;
  catalogProducts: CatalogProductDTO[];
  onAddProduct: (product: CatalogProductDTO) => void;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [alternatives, setAlternatives] = useState<AlternativeProductDTO[]>([]);
  const [activeIngredient, setActiveIngredient] = useState<string | null>(
    sourceProduct.activeIngredient ?? null
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/products/${sourceProduct.id}/alternatives?branchId=${encodeURIComponent(branchId)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setAlternatives(data.alternatives || []);
        setActiveIngredient(data.activeIngredient ?? sourceProduct.activeIngredient ?? null);
      })
      .catch(() => {
        if (!cancelled) setAlternatives([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sourceProduct.id, sourceProduct.activeIngredient, branchId]);

  const handleSelectAlternative = (alt: AlternativeProductDTO) => {
    const matched = catalogProducts.find((p) => p.id === alt.id);
    if (matched) {
      onAddProduct(matched);
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg p-6">
        <DialogHeader className="border-b border-[#E2E8F0] pb-3 pr-6">
          <DialogTitle>Rekomendasi Obat Pengganti</DialogTitle>
          <DialogDescription>
            Alternatif untuk <strong>{sourceProduct.name}</strong>
            {activeIngredient ? ` • Zat Aktif: ${activeIngredient}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 max-h-80 overflow-y-auto">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#475569]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" aria-hidden="true" />
              <span>Mencari obat dengan zat aktif sama...</span>
            </div>
          ) : alternatives.length === 0 ? (
            <div className="py-8 px-4 rounded-xl bg-[#F8FAFC] text-center text-xs text-[#475569]">
              {activeIngredient
                ? `Belum ada obat pengganti dengan zat aktif ${activeIngredient} yang tersedia di cabang ini.`
                : "Produk ini belum memiliki data zat aktif untuk pencocokan otomatis."}
            </div>
          ) : (
            alternatives.map((alt) => (
              <div
                key={alt.id}
                className="p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#0B57D0] bg-[#F8FAFC]/80 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Pill className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" aria-hidden="true" />
                    <p className="font-bold text-slate-900 text-xs truncate">{alt.name}</p>
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    {alt.brand} • {alt.unit} •{" "}
                    <span className="text-[#047857] font-semibold tabular-nums">
                      Stok {alt.stockQty}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="font-extrabold text-[#0B57D0] text-xs tabular-nums">
                      {formatIDR(alt.sellPrice)}
                    </span>
                    <Badge
                      variant={
                        alt.priceDiff === 0
                          ? "secondary"
                          : alt.priceDiff < 0
                          ? "success"
                          : "warning"
                      }
                      className="text-[10px] tabular-nums"
                    >
                      {alt.priceDiff === 0
                        ? "Harga sama"
                        : alt.priceDiff < 0
                        ? `Lebih hemat ${formatIDR(Math.abs(alt.priceDiff))}`
                        : `+${formatIDR(alt.priceDiff)}`}
                    </Badge>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSelectAlternative(alt)}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 7. POS RECEIPT MODAL ("Struk Digital" + Lihat Jurnal + Cetak Etiket)
 * ========================================================================== */
export function PosReceiptModal({
  transaction,
  branchName,
  branchAddress,
  siaNumber,
  pharmacistName,
  hideForPrint,
  onOpenJournal,
  onOpenLabels,
  onClose,
}: {
  transaction: TransactionDTO;
  branchName: string;
  branchAddress?: string;
  siaNumber?: string;
  pharmacistName?: string;
  hideForPrint: boolean;
  onOpenJournal: (tx: TransactionDTO) => void;
  onOpenLabels: (tx: TransactionDTO) => void;
  onClose: () => void;
}) {
  const taxAmt = transaction.taxAmount ?? 0;
  const discAmt = transaction.discountAmount ?? transaction.discount ?? 0;
  const totalAmt = transaction.totalAmount ?? transaction.totalSales;
  const realCustomerName = resolveRealPatientName(transaction);

  return (
    <div
      className={`fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 ${
        hideForPrint ? "print-hidden" : ""
      }`}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 border border-slate-200 shadow-2xl max-h-[85dvh] sm:max-h-[92dvh] overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between print-hidden">
          <h4 className="font-bold text-slate-900 text-sm">Struk Transaksi POS</h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          id="printable-receipt"
          className="font-mono text-xs text-slate-800 space-y-3 border border-dashed border-slate-300 p-4 rounded-xl bg-slate-50/70"
        >
          <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
            <p className="font-extrabold text-sm text-slate-900">HOPECARE APOTEK</p>
            <p className="text-[11px]">{transaction.branch?.name || branchName}</p>
            {(transaction.branch?.address || branchAddress) && (
              <p className="text-[10px] text-slate-500">
                {transaction.branch?.address || branchAddress}
              </p>
            )}
            {(transaction.branch?.whatsapp || transaction.branch?.phone) && (
              <p className="text-[10px] text-slate-500 tabular-nums">
                Telp / WA: {transaction.branch?.whatsapp || transaction.branch?.phone}
              </p>
            )}
            <p className="text-[10px] text-slate-500">
              SIA: {transaction.branch?.siaNumber || siaNumber || "-"} |{" "}
              {transaction.branch?.pharmacistName || pharmacistName || "-"}
            </p>
          </div>

          <div className="space-y-0.5 text-[11px]">
            <p>
              No: <strong>{transaction.invoiceNumber}</strong>
            </p>
            <p>Tanggal: {formatDateTimeWIB(transaction.createdAt)}</p>
            {realCustomerName && <p>Pelanggan: {realCustomerName}</p>}
            {transaction.cashierName && <p>Kasir: {transaction.cashierName}</p>}
            <p>
              Metode:{" "}
              {transaction.paymentMethod.toUpperCase() === "CASH"
                ? "Tunai"
                : transaction.paymentMethod.toUpperCase() === "QRIS"
                ? "QRIS"
                : transaction.paymentMethod.toUpperCase()}
            </p>
            {transaction.member && (
              <p>
                Member: {transaction.member.name} ({transaction.member.points} poin)
              </p>
            )}
          </div>

          <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1.5">
            {transaction.items.map((item) => (
              <div key={item.id}>
                <div className="flex justify-between gap-2">
                  <span className="truncate flex-1">{item.productName}</span>
                  <span className="tabular-nums font-semibold">
                    {formatIDR(item.lineTotalSales)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 tabular-nums">
                  {item.qty} {item.unit} x {formatIDR(item.unitSellPrice)}
                </p>
                {item.dosageInstruction && (
                  <p className="text-[10px] text-[#0B57D0]">
                    Aturan: {item.dosageInstruction}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1 text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatIDR(transaction.subtotal)}</span>
            </div>
            {discAmt > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Diskon</span>
                <span>-{formatIDR(discAmt)}</span>
              </div>
            )}
            {taxAmt > 0 && (
              <div className="flex justify-between">
                <span>PPN 11%</span>
                <span>{formatIDR(taxAmt)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-dashed border-slate-300">
              <span>TOTAL</span>
              <span>{formatIDR(totalAmt)}</span>
            </div>
            {transaction.cashReceived != null && transaction.paymentMethod !== "CREDIT" && (
              <div className="flex justify-between">
                <span>Bayar</span>
                <span>{formatIDR(transaction.cashReceived)}</span>
              </div>
            )}
            {transaction.changeAmount != null && transaction.paymentMethod !== "CREDIT" && (
              <div className="flex justify-between font-bold">
                <span>Kembali</span>
                <span>{formatIDR(transaction.changeAmount)}</span>
              </div>
            )}
          </div>

          <div className="text-center text-[10px] text-slate-600 pt-2 border-t border-dashed border-slate-300 space-y-1">
            <p className="font-bold text-slate-900">
              Barang yang sudah di beli tidak dapat di kembalikan
            </p>
            <div className="flex items-center justify-center gap-1 text-slate-500">
              <ShieldCheck className="w-3 h-3 text-[#0B57D0]" />
              <span>Terima kasih. Semoga lekas sembuh.</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 print-hidden">
          <button
            type="button"
            onClick={() => onOpenJournal(transaction)}
            className="py-2.5 px-2 rounded-xl border border-slate-200 hover:border-[#0B57D0] text-slate-900 text-xs font-bold flex items-center justify-center gap-1"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#0B57D0]" />
            <span>Lihat Jurnal</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenLabels(transaction)}
            className="py-2.5 px-2 rounded-xl border border-slate-200 hover:border-[#0B57D0] text-slate-900 text-xs font-bold flex items-center justify-center gap-1"
          >
            <Tag className="w-3.5 h-3.5 text-[#0B57D0]" />
            <span>Cetak Etiket</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="py-2.5 px-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold flex items-center justify-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatShortTime(iso: string) {
  return formatTimeWIB(iso);
}
