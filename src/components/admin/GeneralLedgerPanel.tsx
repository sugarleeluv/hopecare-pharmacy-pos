"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { ChevronRight, FileSpreadsheet, Loader2, Printer, RefreshCw, Search } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR } from "@/lib/format";
import { buildPrintDocument, escapeHtml } from "@/lib/print-report";
import { ReportPreviewModal } from "./ReportPreviewModal";
import type { LedgerLineDTO, LedgerSummaryResponse } from "./reports/reportTypes";

const LINES_PER_STEP = 80;

const JOURNAL_TYPES = [
  { value: "ALL", label: "Semua Jurnal" },
  { value: "PJ", label: "PJ (Penjualan)" },
  { value: "PB", label: "PB (Pembelian)" },
  { value: "OP", label: "OP (Operasional)" },
  { value: "JU", label: "JU (Jurnal Umum)" },
  { value: "JK", label: "JK (Koreksi)" },
];

type LedgerAccount = LedgerSummaryResponse["accounts"][number];
type LedgerLine = LedgerLineDTO & { balance: number };

function formatDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00.000+07:00` : iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function lineDescription(line: LedgerLineDTO): string {
  return line.referenceId ? `${line.referenceId}: ${line.description}` : line.description;
}

const amountOrBlank = (value: number) => (value === 0 ? "" : formatIDR(value));
const balanceTone = (value: number) => (value < 0 ? "text-rose-600" : "text-slate-900");

interface GeneralLedgerPanelProps {
  /** Panel tetap terpasang saat tab lain dibuka, supaya filter tidak hilang. */
  active: boolean;
  initialRange: { startDate: string; endDate: string };
  /** Akun yang dibuka dari Bagan Akun. */
  focus: { code: string } | null;
  onOpenJournal: (journalEntryId: string) => void;
}

export function GeneralLedgerPanel({
  active,
  initialRange,
  focus,
  onOpenJournal,
}: GeneralLedgerPanelProps) {
  const { branches, showToast } = useHopeCare();
  const [branchId, setBranchId] = useState("all");
  const [journalType, setJournalType] = useState("ALL");
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [report, setReport] = useState<{
    key: string;
    version: number;
    data: LedgerSummaryResponse;
  } | null>(null);
  const [lines, setLines] = useState<Record<string, LedgerLineDTO[]>>({});
  const [visibleLines, setVisibleLines] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const requestRef = useRef(0);
  const pendingRef = useRef(new Set<string>());

  const rangeValid = Boolean(startDate && endDate && startDate <= endDate);
  const queryKey = new URLSearchParams({ branchId, journalType, startDate, endDate }).toString();

  const loadSummary = useCallback(async () => {
    const version = ++requestRef.current;
    if (!rangeValid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/general-ledger?${queryKey}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (version !== requestRef.current) return;
      if (res.ok) {
        pendingRef.current = new Set();
        setLines({});
        setVisibleLines({});
        setReport({ key: queryKey, version, data: body as LedgerSummaryResponse });
      } else {
        setError(body.error || "Gagal memuat Buku Besar.");
      }
    } catch {
      if (version === requestRef.current) {
        setError("Gagal terhubung ke server. Periksa koneksi lalu segarkan.");
      }
    } finally {
      if (version === requestRef.current) setLoading(false);
    }
  }, [queryKey, rangeValid]);

  useEffect(() => {
    if (active) loadSummary();
  }, [active, loadSummary]);

  useEffect(() => {
    if (!focus) return;
    setSearch(focus.code);
    setExpanded(new Set([focus.code]));
  }, [focus]);

  // Mutasi baru diambil saat akunnya dibuka; lebih dari satu akun diambil sekaligus
  useEffect(() => {
    if (!report || report.key !== queryKey) return;
    const missing = report.data.accounts
      .map((a) => a.code)
      .filter((code) => expanded.has(code) && !lines[code] && !pendingRef.current.has(code));
    if (missing.length === 0) return;

    const { version, key } = report;
    const isCurrent = () => version === requestRef.current;
    missing.forEach((code) => pendingRef.current.add(code));
    const scope =
      missing.length === 1 ? `accountCode=${encodeURIComponent(missing[0])}` : "lines=all";

    (async () => {
      try {
        const res = await fetch(`/api/admin/reports/general-ledger?${key}&${scope}`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!isCurrent()) return;
        if (!res.ok) throw new Error(body.error);
        const grouped: Record<string, LedgerLineDTO[]> = Object.fromEntries(
          missing.map((code) => [code, []])
        );
        for (const row of body.rows as LedgerLineDTO[]) {
          grouped[row.accountCode ?? missing[0]]?.push(row);
        }
        setLines((prev) => ({ ...prev, ...grouped }));
      } catch (err) {
        if (!isCurrent()) return;
        setExpanded((prev) => new Set([...prev].filter((code) => !missing.includes(code))));
        showToast((err instanceof Error && err.message) || "Gagal memuat mutasi akun", "error");
      } finally {
        if (isCurrent()) missing.forEach((code) => pendingRef.current.delete(code));
      }
    })();
  }, [report, queryKey, expanded, lines, showToast]);

  // Data filter lama tidak boleh tampil di bawah filter baru
  const data = rangeValid && !error && report?.key === queryKey ? report.data : null;

  const accounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data?.accounts ?? [];
    return q ? all.filter((a) => `${a.code} ${a.name}`.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const totals = accounts.reduce(
    (sum, a) => ({
      debit: sum.debit + a.totalDebit,
      credit: sum.credit + a.totalCredit,
      balance: sum.balance + a.closingBalance,
    }),
    { debit: 0, credit: 0, balance: 0 }
  );

  const linesWithBalance = (account: LedgerAccount): LedgerLine[] | null => {
    const source = lines[account.code];
    if (!source) return null;
    let balance = account.openingBalance;
    return source.map((line) => ({ ...line, balance: (balance += line.debit - line.credit) }));
  };

  const showBranch = branchId === "all";
  const branchLabel = showBranch
    ? "Semua Cabang"
    : branches.find((b) => b.id === branchId)?.shortName || "Cabang Terpilih";
  const journalLabel = JOURNAL_TYPES.find((t) => t.value === journalType)?.label ?? journalType;
  const periodLabel = rangeValid ? `${formatDate(startDate)} - ${formatDate(endDate)}` : "";
  const openAccounts = accounts.filter((a) => expanded.has(a.code));
  const allOpen = accounts.length > 0 && openAccounts.length === accounts.length;
  const canExport = accounts.length > 0 && openAccounts.every((a) => lines[a.code]);

  const toggleAccount = (code: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(code)) next.add(code);
      return next;
    });

  const handleExportExcel = () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["HOPECARE APOTEK - PT HopeCare Farma Indonesia"],
      ["Buku Besar"],
      [`Cabang: ${branchLabel}`],
      [`Periode: ${periodLabel}`],
      [`Jurnal: ${journalLabel}`],
      [],
      ["Akun / Jurnal", "Tanggal", "Keterangan", "Rekanan", "Cabang", "Debit", "Kredit", "Saldo"],
      ...accounts.flatMap((a) => [
        [`${a.code} ${a.name}`, "", "", "", "", a.totalDebit, a.totalCredit, a.closingBalance],
        ...(expanded.has(a.code)
          ? [
              ["", "", "Saldo awal", "", "", "", "", a.openingBalance],
              ...(linesWithBalance(a) ?? []).map((l) => [
                l.entryNumber,
                formatDate(l.date),
                lineDescription(l),
                l.partnerName ?? "",
                l.branchName,
                l.debit,
                l.credit,
                l.balance,
              ]),
            ]
          : []),
      ]),
      ["Total", "", "", "", "", totals.debit, totals.credit, totals.balance],
    ]);
    sheet["!cols"] = [34, 14, 60, 26, 18, 16, 16, 18].map((wch) => ({ wch }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Buku Besar");
    const filename = `HopeCare_Buku_Besar_${startDate}_${endDate}.xlsx`;
    XLSX.writeFile(book, filename);
    showToast(`File Excel ${filename} berhasil diunduh`, "success");
  };

  const handleOpenPreview = () => {
    const amount = (value: number, blankZero = true) =>
      `<td style="text-align:right;white-space:nowrap${value < 0 ? ";color:#e11d48" : ""}">${escapeHtml(
        blankZero ? amountOrBlank(value) : formatIDR(value)
      )}</td>`;
    const text = (value: string, nowrap = false) =>
      `<td${nowrap ? ' style="white-space:nowrap"' : ""}>${escapeHtml(value)}</td>`;
    const right = (label: string) => `<th style="text-align:right">${label}</th>`;

    const bodyHtml = accounts
      .map((a) => {
        const accountRow = `<tr style="font-weight:600"><td colspan="4">${escapeHtml(
          `${a.code} ${a.name}`
        )}</td>${amount(a.totalDebit)}${amount(a.totalCredit)}${amount(a.closingBalance, false)}</tr>`;
        if (!expanded.has(a.code)) return accountRow;
        return [
          accountRow,
          `<tr><td></td><td colspan="5">Saldo awal</td>${amount(a.openingBalance, false)}</tr>`,
          ...(linesWithBalance(a) ?? []).map(
            (l) =>
              `<tr>${text(formatDate(l.date), true)}${text(l.entryNumber, true)}${text(
                lineDescription(l)
              )}${text(l.partnerName ?? "")}${amount(l.debit)}${amount(l.credit)}${amount(
                l.balance,
                false
              )}</tr>`
          ),
        ].join("");
      })
      .join("");

    setPreviewHtml(
      buildPrintDocument({
        title: "Buku Besar",
        branchLabel,
        metaHtml: `Periode: <strong>${escapeHtml(periodLabel)}</strong> &nbsp;|&nbsp; Jurnal: <strong>${escapeHtml(
          journalLabel
        )}</strong>`,
        headHtml: `<tr><th>Tanggal</th><th>Jurnal</th><th>Keterangan</th><th>Rekanan</th>${right(
          "Debit"
        )}${right("Kredit")}${right("Saldo")}</tr>`,
        bodyHtml: `${bodyHtml}<tr class="total-row"><td colspan="4">Total</td>${amount(
          totals.debit,
          false
        )}${amount(totals.credit, false)}${amount(totals.balance, false)}</tr>`,
      })
    );
  };

  const fieldClass =
    "h-9 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer";
  const actionClass =
    "h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
  // Kolom angka tetap terlihat saat keterangan panjang digeser ke kanan (di layar kecil hanya Saldo)
  const amountCell = "min-w-[128px] px-3 py-2.5 text-right tabular-nums";
  const debitCell = `${amountCell} lg:sticky lg:right-[256px]`;
  const creditCell = `${amountCell} lg:sticky lg:right-[128px]`;
  const balanceCell = `${amountCell} sticky right-0`;
  const rowBg = "bg-white group-hover:bg-[#F8FAFC]";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenPreview}
            disabled={!canExport}
            className="h-9 px-3.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!canExport}
            className={actionClass}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Unduh Excel</span>
          </button>
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama akun..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B57D0]"
            />
          </div>
          <button
            type="button"
            onClick={loadSummary}
            title="Segarkan"
            aria-label="Segarkan Buku Besar"
            className="w-9 h-9 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] border border-slate-200 text-[#0B57D0] flex items-center justify-center transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 focus-within:border-[#0B57D0]">
            <input
              type="date"
              aria-label="Dari tanggal"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-xs text-slate-700 focus:outline-none"
            />
            <span className="text-slate-400">-</span>
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-xs text-slate-700 focus:outline-none"
            />
          </div>
          <select
            aria-label="Cabang Buku Besar"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className={fieldClass}
          >
            <option value="all">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortName}
              </option>
            ))}
          </select>
          <select
            aria-label="Jenis jurnal"
            value={journalType}
            onChange={(e) => setJournalType(e.target.value)}
            className={fieldClass}
          >
            {JOURNAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={accounts.length === 0}
            onClick={() => setExpanded(allOpen ? new Set() : new Set(accounts.map((a) => a.code)))}
            className="h-9 px-2 ml-auto font-semibold text-[#0B57D0] hover:underline cursor-pointer disabled:opacity-50"
          >
            {allOpen ? "Tutup semua akun" : "Buka semua akun"}
          </button>
        </div>
      </div>

      {data && data.draftCount > 0 && (
        <p className="px-4 py-2.5 border-b border-slate-100 bg-blue-50/60 text-xs text-slate-700">
          Ada {data.draftCount} jurnal draft sampai akhir periode ini yang belum dihitung.
        </p>
      )}

      {!data ? (
        <div className="p-12 text-center text-xs text-slate-500">
          {!rangeValid ? (
            "Isi kedua tanggal, dengan tanggal awal tidak melewati tanggal akhir."
          ) : error ? (
            <span className="text-rose-600">{error}</span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
              Memuat Buku Besar...
            </span>
          )}
        </div>
      ) : accounts.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-500">
          {search.trim()
            ? `Akun "${search.trim()}" tidak punya saldo atau mutasi sampai akhir periode ini.`
            : "Belum ada jurnal terekam sampai akhir periode ini."}
        </div>
      ) : (
        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200 text-slate-500 text-[11px]">
                <th className="text-left py-2.5 pl-10 pr-3 font-medium">Tanggal</th>
                <th className="text-left py-2.5 px-3 font-medium w-full">Keterangan</th>
                <th className={`${debitCell} bg-[#FAFAFA] font-medium`}>Debit</th>
                <th className={`${creditCell} bg-[#FAFAFA] font-medium`}>Kredit</th>
                <th className={`${balanceCell} bg-[#FAFAFA] font-medium`}>Saldo</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const isOpen = expanded.has(account.code);
                const accountLines = isOpen ? linesWithBalance(account) : null;
                const limit = visibleLines[account.code] ?? LINES_PER_STEP;
                return (
                  <React.Fragment key={account.code}>
                    <tr
                      onClick={() => toggleAccount(account.code)}
                      className="group border-b border-slate-200 cursor-pointer"
                    >
                      <td colSpan={2} className={`py-2.5 px-4 ${rowBg}`}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleAccount(account.code);
                          }}
                          className="inline-flex items-center gap-2 font-medium text-slate-900 cursor-pointer"
                        >
                          <ChevronRight
                            className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                              isOpen ? "rotate-90" : ""
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            {account.code} {account.name}
                          </span>
                        </button>
                      </td>
                      <td className={`${debitCell} ${rowBg} font-medium text-slate-900`}>
                        {amountOrBlank(account.totalDebit)}
                      </td>
                      <td className={`${creditCell} ${rowBg} font-medium text-slate-900`}>
                        {amountOrBlank(account.totalCredit)}
                      </td>
                      <td
                        className={`${balanceCell} ${rowBg} font-semibold ${balanceTone(
                          account.closingBalance
                        )}`}
                      >
                        {formatIDR(account.closingBalance)}
                      </td>
                    </tr>

                    {isOpen && !accountLines && (
                      <tr className="border-b border-slate-100">
                        <td colSpan={5} className="py-3 pl-10 pr-4 text-slate-500">
                          Memuat mutasi...
                        </td>
                      </tr>
                    )}
                    {accountLines && (
                      <tr className="border-b border-slate-100 text-slate-500">
                        <td className="py-2.5 pl-10 pr-3" />
                        <td className="py-2.5 px-3">Saldo awal</td>
                        <td className={`${debitCell} bg-white`} />
                        <td className={`${creditCell} bg-white`} />
                        <td className={`${balanceCell} bg-white ${balanceTone(account.openingBalance)}`}>
                          {formatIDR(account.openingBalance)}
                        </td>
                      </tr>
                    )}
                    {accountLines?.slice(0, limit).map((line) => (
                      <tr
                        key={line.id}
                        onClick={() => onOpenJournal(line.journalEntryId)}
                        className="group border-b border-slate-100 cursor-pointer"
                      >
                        <td className={`py-2.5 pl-10 pr-3 align-top text-slate-500 tabular-nums ${rowBg}`}>
                          {formatDate(line.date)}
                        </td>
                        <td className={`py-2.5 px-3 ${rowBg}`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenJournal(line.journalEntryId);
                            }}
                            className="text-slate-900 group-hover:text-[#0B57D0] cursor-pointer"
                          >
                            {line.entryNumber}
                          </button>
                          <span className="ml-2 text-[11px] text-slate-500">
                            {[line.partnerName, showBranch && line.branchName].filter(Boolean).join(", ")}
                          </span>
                          <span className="block mt-0.5 text-slate-600">{lineDescription(line)}</span>
                        </td>
                        <td className={`${debitCell} ${rowBg} align-top text-slate-700`}>
                          {amountOrBlank(line.debit)}
                        </td>
                        <td className={`${creditCell} ${rowBg} align-top text-slate-700`}>
                          {amountOrBlank(line.credit)}
                        </td>
                        <td className={`${balanceCell} ${rowBg} align-top ${balanceTone(line.balance)}`}>
                          {formatIDR(line.balance)}
                        </td>
                      </tr>
                    ))}
                    {accountLines && accountLines.length > limit && (
                      <tr className="border-b border-slate-100">
                        <td colSpan={5} className="py-2.5 pl-10 pr-4">
                          <button
                            type="button"
                            onClick={() =>
                              setVisibleLines((prev) => ({
                                ...prev,
                                [account.code]: limit + LINES_PER_STEP,
                              }))
                            }
                            className="font-semibold text-[#0B57D0] hover:underline cursor-pointer"
                          >
                            Tampilkan lagi ({accountLines.length - limit} mutasi tersisa)
                          </button>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold text-slate-900">
                <td colSpan={2} className="py-3 pl-10 pr-3">
                  Total
                </td>
                <td className={`${debitCell} bg-white`}>{formatIDR(totals.debit)}</td>
                <td className={`${creditCell} bg-white`}>{formatIDR(totals.credit)}</td>
                <td className={`${balanceCell} bg-white ${balanceTone(totals.balance)}`}>
                  {formatIDR(totals.balance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {previewHtml !== null && (
        <ReportPreviewModal
          html={previewHtml}
          subtitle={`Buku Besar, ${branchLabel}, ${periodLabel}`}
          onClose={() => setPreviewHtml(null)}
        />
      )}
    </div>
  );
}
