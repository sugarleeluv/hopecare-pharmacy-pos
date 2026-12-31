"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  BookOpen,
  ScrollText,
  CreditCard,
  ArrowRightLeft,
  Users,
  Layers,
  Plus,
  Search,
  RefreshCw,
  Loader2,
  X,
  Lock,
  Unlock,
  Receipt,
  Building2,
  Eye,
  Pencil,
  Trash2,
  RotateCcw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
  Wallet,
  Landmark,
  FileCheck2,
  FileEdit,
  AlertTriangle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import { IOS_SPRING_PILL } from "@/lib/admin-motion";
import { AdminClayKpiCard } from "./AdminClayKpiCard";
import { GeneralLedgerPanel } from "./GeneralLedgerPanel";

type WorkspaceTab = "journals" | "ledger" | "payables" | "coa-periods";

interface JournalLineDTO {
  id: string;
  debit: number;
  credit: number;
  memo?: string | null;
  account: { code: string; name: string; category: string };
}

interface JournalEntryDTO {
  id: string;
  entryNumber: string;
  date: string;
  branchId: string;
  referenceType: string;
  referenceId?: string | null;
  description: string;
  journalType: "PJ" | "PB" | "OP" | "JU" | "JK" | string;
  status: "DRAFT" | "POSTED" | "REVERSED" | string;
  isManual?: boolean;
  partnerId?: string | null;
  partnerName?: string | null;
  correctedJournalId?: string | null;
  correctedJournal?: { id: string; entryNumber: string; status: string } | null;
  postedAt?: string | null;
  postedBy?: string | null;
  cancelReason?: string | null;
  createdBy?: string | null;
  branch?: { id: string; code: string; shortName: string };
  partner?: { id: string; code?: string | null; name: string; type: string } | null;
  lines: JournalLineDTO[];
}

interface PayablePaymentDTO {
  id: string;
  amount: number;
  paymentSource: string;
  paidAt: string;
  paidBy?: string | null;
  notes?: string | null;
}

interface PayableRowDTO {
  id: string;
  invoiceNumber: string;
  purchaseRef: string;
  partnerId?: string | null;
  partnerName: string;
  supplierName: string;
  branchId: string;
  invoiceDate: string;
  dueDate?: string | null;
  totalAmount: number;
  paidAmount: number;
  remaining: number;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | string;
  isOverdue?: boolean;
  notes?: string | null;
  branch?: { id: string; code: string; shortName: string };
  payablePayments: PayablePaymentDTO[];
}

interface PartnerDTO {
  id: string;
  code?: string | null;
  name: string;
  type: "SUPPLIER" | "CUSTOMER" | string;
  category?: string | null;
  phone?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  bankAccount?: string | null;
  defaultDueDays: number;
  isActive: boolean;
}

interface AccountRowDTO {
  id: string;
  code: string;
  name: string;
  category: string;
  normalBalance: string;
  isSystem?: boolean;
  isContra?: boolean;
  isActive?: boolean;
  createdBy?: string | null;
  updatedAt?: string | null;
  usageCount?: number;
}

interface PeriodRowDTO {
  id: string | null;
  year: number;
  month: number;
  branchId: string;
  branchCode?: string;
  branchName?: string;
  status: string;
  closedAt?: string | null;
  closedBy?: string | null;
  branch?: { id: string; code: string; shortName: string };
}

const EXPENSE_CATEGORIES = [
  "Biaya Admin QRIS",
  "Biaya Admin Bank",
  "Listrik & Air PLN/PDAM Cabang",
  "Sewa & Pemeliharaan Apotek",
  "Gaji & Insentif Apoteker / Staf",
  "ATK & Perlengkapan Etiket",
  "Lainnya",
];

function getInitialWibRange() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = nowWib.getUTCFullYear();
  const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWib.getUTCDate()).padStart(2, "0");
  return { startDate: `${y}-${m}-01`, endDate: `${y}-${m}-${d}`, today: `${y}-${m}-${d}` };
}

function formatShortDateWIB(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function formatJournalTypeLabel(type: string): string {
  switch (type) {
    case "PJ":
      return "PJ (Penjualan)";
    case "PB":
      return "PB (Pembelian)";
    case "OP":
      return "OP (Operasional)";
    case "JU":
      return "JU (Jurnal Umum)";
    case "JK":
      return "JK (Koreksi)";
    default:
      return type;
  }
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

interface AccountingWorkspacePanelProps {
  onDataChanged?: () => void;
}

export function AccountingWorkspacePanel({ onDataChanged }: AccountingWorkspacePanelProps) {
  const { user, branches, activeBranch, showToast } = useHopeCare();
  const isSuperAdmin = user?.role === "super_admin";
  const initialRange = getInitialWibRange();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("journals");
  const [ledgerFocus, setLedgerFocus] = useState<{ code: string } | null>(null);
  const [ledgerVisited, setLedgerVisited] = useState(false);
  const [detailFromLedger, setDetailFromLedger] = useState(false);
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "POSTED" | "DRAFT" | "REVERSED">(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Datasets
  const [entries, setEntries] = useState<JournalEntryDTO[]>([]);
  const [journalSummary, setJournalSummary] = useState({
    total: 0,
    posted: 0,
    draft: 0,
    reversed: 0,
    jkCount: 0,
  });
  const [payables, setPayables] = useState<PayableRowDTO[]>([]);
  const [payableSummary, setPayableSummary] = useState({
    totalActiveDebt: 0,
    unpaidCount: 0,
    overdueAmount: 0,
    overdueCount: 0,
    paidThisMonth: 0,
  });
  const [payablesView, setPayablesView] = useState<"list" | "detail" | "create" | "suppliers">(
    "list"
  );
  const [payableStatusFilter, setPayableStatusFilter] = useState<
    "ALL" | "UNPAID" | "PARTIAL" | "PAID"
  >("ALL");
  const [payableSearch, setPayableSearch] = useState("");
  const [payablePage, setPayablePage] = useState(1);
  const [selectedPayable, setSelectedPayable] = useState<PayableRowDTO | null>(null);

  // Form Catat Tagihan PBF Baru (Non-Modal)
  const [billInvoiceNumber, setBillInvoiceNumber] = useState("");
  const [billPartnerId, setBillPartnerId] = useState("");
  const [billBranchId, setBillBranchId] = useState("");
  const [billInvoiceDate, setBillInvoiceDate] = useState(initialRange.today);
  const [billDueDate, setBillDueDate] = useState(initialRange.today);
  const [billTotalAmount, setBillTotalAmount] = useState("");
  const [billNotes, setBillNotes] = useState("");

  // Form Pembayaran di Detail Tagihan (Non-Modal)
  const [payDate, setPayDate] = useState(initialRange.today);
  const [paySourceLabel, setPaySourceLabel] = useState<"1-102 Bank" | "1-101 Kas">("1-102 Bank");

  // Inline Form Tambah Supplier PBF di View Kelola Supplier PBF
  const [showAddSupplierForm, setShowAddSupplierForm] = useState(false);
  const [partners, setPartners] = useState<PartnerDTO[]>([]);
  const [partnerTypeFilter, setPartnerTypeFilter] = useState<"ALL" | "SUPPLIER" | "CUSTOMER">(
    "ALL"
  );
  const [partnerSearch, setPartnerSearch] = useState("");
  const [accounts, setAccounts] = useState<AccountRowDTO[]>([]);
  const [periods, setPeriods] = useState<PeriodRowDTO[]>([]);

  // Non-Modal Full View: + Baru / Edit Draft Entri Jurnal
  const [juModalOpen, setJuModalOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingEntryNumber, setEditingEntryNumber] = useState<string>("DRAFT-BARU");
  const [editingAuditMeta, setEditingAuditMeta] = useState<{
    createdBy: string;
    updatedAt: string;
  } | null>(null);
  const [juBranchId, setJuBranchId] = useState("");
  const [juDate, setJuDate] = useState(initialRange.today);
  const [juRef, setJuRef] = useState("");
  const [juLines, setJuLines] = useState<
    Array<{ accountCode: string; partnerId: string; memo: string; debit: string; credit: string }>
  >([
    { accountCode: "5-201", partnerId: "", memo: "", debit: "", credit: "" },
    { accountCode: "1-101", partnerId: "", memo: "", debit: "", credit: "" },
  ]);

  // Full-page Detail Jurnal (Odoo-Lite) + Reverse & Buat Ulang
  const [detailEntry, setDetailEntry] = useState<JournalEntryDTO | null>(null);
  const [showCorrectForm, setShowCorrectForm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [corrDate, setCorrDate] = useState(initialRange.today);
  const [lastReversalNumber, setLastReversalNumber] = useState<string | null>(null);
  const [reverseLines, setReverseLines] = useState<
    Array<{ accountCode: string; partnerId: string; memo: string; debit: string; credit: string }>
  >([]);

  // Form Catat Beban & Transfer Kas
  const [expBranchId, setExpBranchId] = useState("");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("");
  const [expSource, setExpSource] = useState<"kas" | "bank">("bank");
  const [expNotes, setExpNotes] = useState("");

  const [trfBranchId, setTrfBranchId] = useState("");
  const [trfType, setTrfType] = useState<"setor_tunai" | "pencairan_qris">("setor_tunai");
  const [trfDate, setTrfDate] = useState(initialRange.today);
  const [trfAmount, setTrfAmount] = useState("");
  const [trfNotes, setTrfNotes] = useState("");

  // Modal: Bayar Utang PBF
  const [payTarget, setPayTarget] = useState<PayableRowDTO | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paySource, setPaySource] = useState<"kas" | "bank">("bank");
  const [payNotes, setPayNotes] = useState("");

  // Strict COA CRUD (Task 2 — Non-Modal)
  const [coaSearch, setCoaSearch] = useState("");
  const [coaCategoryFilter, setCoaCategoryFilter] = useState<
    "ALL" | "ASET" | "KEWAJIBAN" | "EKUITAS" | "PENDAPATAN" | "BEBAN"
  >("ALL");
  const [coaPage, setCoaPage] = useState(1);
  const [coaEditorOpen, setCoaEditorOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountRowDTO | null>(null);
  const [accCode, setAccCode] = useState("");
  const [accName, setAccName] = useState("");
  const [accCategory, setAccCategory] = useState<
    "ASET" | "KEWAJIBAN" | "EKUITAS" | "PENDAPATAN" | "BEBAN"
  >("BEBAN");
  const [accNormalBalance, setAccNormalBalance] = useState<"DEBIT" | "CREDIT">("DEBIT");
  const [accIsContra, setAccIsContra] = useState(false);
  const [accIsActive, setAccIsActive] = useState(true);

  // Modal: + Tambah Rekanan
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [pType, setPType] = useState<"SUPPLIER" | "CUSTOMER">("SUPPLIER");
  const [pCode, setPCode] = useState("");
  const [pName, setPName] = useState("");
  const [pCategory, setPCategory] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [pContact, setPContact] = useState("");
  const [pAddress, setPAddress] = useState("");
  const [pBank, setPBank] = useState("");
  const [pDueDays, setPDueDays] = useState("30");

  useEffect(() => {
    const defaultId = activeBranch?.id || branches[0]?.id || "";
    if (!expBranchId && defaultId) setExpBranchId(defaultId);
    if (!trfBranchId && defaultId) setTrfBranchId(defaultId);
    if (!juBranchId && defaultId) setJuBranchId(defaultId);
  }, [activeBranch?.id, branches, expBranchId, trfBranchId, juBranchId]);

  const loadJournals = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        branchId: branchFilter,
        from: startDate,
        to: endDate,
        journalType: "ALL",
        status: statusFilter,
      });
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());

      const res = await fetch(`/api/admin/journals?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        if (data.summary) {
          setJournalSummary({
            total: data.summary.total ?? 0,
            posted: data.summary.posted ?? 0,
            draft: data.summary.draft ?? 0,
            reversed: data.summary.reversed ?? 0,
            jkCount: data.summary.jkCount ?? 0,
          });
        }
        setPage(1);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || `Gagal memuat entri jurnal (HTTP ${res.status})`, "error");
      }
    } finally {
      setLoading(false);
    }
  }, [branchFilter, startDate, endDate, statusFilter, searchQuery, showToast]);

  const loadPayables = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        branchId: branchFilter,
        status: payableStatusFilter,
      });
      if (payableSearch.trim()) qs.set("q", payableSearch.trim());
      const res = await fetch(`/api/accounting/payables?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const rows: PayableRowDTO[] = data.payables || [];
        setPayables(rows);
        if (data.summary) setPayableSummary(data.summary);
        setSelectedPayable((prev) =>
          prev ? rows.find((r) => r.id === prev.id) || prev : null
        );
      }
    } finally {
      setLoading(false);
    }
  }, [branchFilter, payableStatusFilter, payableSearch]);

  const supplierPartners = useMemo(
    () => partners.filter((p) => p.type === "SUPPLIER"),
    [partners]
  );

  const payablePageSize = 10;
  const payableTotalPages = Math.max(1, Math.ceil(payables.length / payablePageSize));
  const paginatedPayables = useMemo(() => {
    const startIdx = (payablePage - 1) * payablePageSize;
    return payables.slice(startIdx, startIdx + payablePageSize);
  }, [payables, payablePage]);

  const addDaysToYmd = (ymd: string, days: number): string => {
    const base = new Date(`${ymd}T12:00:00.000+07:00`);
    if (Number.isNaN(base.getTime())) return ymd;
    base.setDate(base.getDate() + Math.max(0, days));
    return base.toISOString().slice(0, 10);
  };

  const openCreatePayableView = () => {
    const firstSupplier = supplierPartners[0];
    const today = initialRange.today;
    setBillInvoiceNumber("");
    setBillPartnerId(firstSupplier?.id || "");
    setBillBranchId(activeBranch?.id || branches[0]?.id || "");
    setBillInvoiceDate(today);
    setBillDueDate(addDaysToYmd(today, firstSupplier?.defaultDueDays ?? 30));
    setBillTotalAmount("");
    setBillNotes("");
    setPayablesView("create");
  };

  const openPayableDetailView = (p: PayableRowDTO) => {
    setSelectedPayable(p);
    setPayAmount(p.remaining > 0 ? String(p.remaining) : "");
    setPaySourceLabel("1-102 Bank");
    setPayDate(initialRange.today);
    setPayNotes("");
    setPayablesView("detail");
  };

  const handleCreatePayable = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.round(Number(billTotalAmount));
    if (!billInvoiceNumber.trim() || !billPartnerId || !billBranchId || !total || total <= 0) {
      showToast("Lengkapi No. Faktur, Supplier PBF, Cabang, dan Total Tagihan > 0", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/accounting/payables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: billInvoiceNumber.trim(),
          partnerId: billPartnerId,
          branchId: billBranchId,
          invoiceDate: billInvoiceDate,
          dueDate: billDueDate,
          totalAmount: total,
          notes: billNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Tagihan PBF berhasil dicatat", "success");
        setPayablesView("list");
        await loadPayables();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal mencatat tagihan PBF", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayablePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayable || submitting) return;
    const amount = Math.round(Number(payAmount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > selectedPayable.remaining) {
      showToast(
        `Nominal bayar harus antara Rp 1 dan ${formatIDR(selectedPayable.remaining)}`,
        "error"
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/accounting/payables/${encodeURIComponent(selectedPayable.id)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount,
            paymentSource: paySourceLabel,
            paidAt: payDate,
            notes: payNotes.trim() || null,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Pelunasan Utang PBF berhasil dicatat", "success");
        const newRemaining = Math.max(0, selectedPayable.remaining - amount);
        setPayAmount(newRemaining > 0 ? String(newRemaining) : "");
        setPayNotes("");
        await loadPayables();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal memproses pelunasan Utang PBF", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSupplierInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SUPPLIER",
          code: pCode.trim() || undefined,
          name: pName.trim(),
          category: "PBF",
          phone: pPhone.trim() || undefined,
          contactPerson: pContact.trim() || undefined,
          address: pAddress.trim() || undefined,
          bankAccount: pBank.trim() || undefined,
          defaultDueDays: Number(pDueDays) || 30,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Supplier PBF berhasil ditambahkan", "success");
        setShowAddSupplierForm(false);
        setPCode("");
        setPName("");
        setPPhone("");
        setPContact("");
        setPAddress("");
        setPBank("");
        setPDueDays("30");
        const pRes = await fetch("/api/admin/partners?type=ALL", { cache: "no-store" });
        if (pRes.ok) {
          const pData = await pRes.json();
          setPartners(pData.partners || []);
        }
      } else {
        showToast(data.error || "Gagal menambahkan supplier PBF", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const loadPartners = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type: partnerTypeFilter });
      if (partnerSearch.trim()) qs.set("q", partnerSearch.trim());
      const res = await fetch(`/api/admin/partners?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setPartners(data.partners || []);
      }
    } finally {
      setLoading(false);
    }
  }, [partnerTypeFilter, partnerSearch]);

  const loadCoaAndPeriods = useCallback(async () => {
    setLoading(true);
    try {
      const accRes = await fetch("/api/accounting/accounts", { cache: "no-store" });
      if (accRes.ok) {
        const data = await accRes.json();
        setAccounts(data.accounts || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "journals") loadJournals();
    else if (activeTab === "ledger") setLedgerVisited(true);
    else if (activeTab === "payables") loadPayables();
    else if (activeTab === "coa-periods") loadCoaAndPeriods();
  }, [activeTab, loadJournals, loadPayables, loadCoaAndPeriods]);

  // Preload COA & Partners for manual journal form
  useEffect(() => {
    if (accounts.length === 0) {
      fetch("/api/accounting/accounts", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.accounts) setAccounts(d.accounts);
        })
        .catch(() => {});
    }
    if (partners.length === 0) {
      fetch("/api/admin/partners?type=ALL", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.partners) setPartners(d.partners);
        })
        .catch(() => {});
    }
  }, [accounts.length, partners.length]);

  const defaultNormalForCategory = (
    cat: "ASET" | "KEWAJIBAN" | "EKUITAS" | "PENDAPATAN" | "BEBAN",
    contra: boolean
  ): "DEBIT" | "CREDIT" => {
    const base: "DEBIT" | "CREDIT" = cat === "ASET" || cat === "BEBAN" ? "DEBIT" : "CREDIT";
    if (!contra) return base;
    return base === "DEBIT" ? "CREDIT" : "DEBIT";
  };

  const filteredAccounts = useMemo(() => {
    const q = coaSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (coaCategoryFilter !== "ALL" && acc.category !== coaCategoryFilter) return false;
      if (q && !acc.code.toLowerCase().includes(q) && !acc.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [accounts, coaCategoryFilter, coaSearch]);

  const coaPageSize = 10;
  const coaTotalPages = Math.max(1, Math.ceil(filteredAccounts.length / coaPageSize));
  const paginatedAccounts = useMemo(() => {
    const startIdx = (coaPage - 1) * coaPageSize;
    return filteredAccounts.slice(startIdx, startIdx + coaPageSize);
  }, [filteredAccounts, coaPage]);

  const openNewAccountEditor = () => {
    setEditingAccount(null);
    setAccCode("");
    setAccName("");
    setAccCategory("BEBAN");
    setAccIsContra(false);
    setAccNormalBalance("DEBIT");
    setAccIsActive(true);
    setCoaEditorOpen(true);
  };

  const openEditAccountEditor = (acc: AccountRowDTO) => {
    setEditingAccount(acc);
    setAccCode(acc.code);
    setAccName(acc.name);
    const cat = (["ASET", "KEWAJIBAN", "EKUITAS", "PENDAPATAN", "BEBAN"].includes(acc.category)
      ? acc.category
      : "BEBAN") as "ASET" | "KEWAJIBAN" | "EKUITAS" | "PENDAPATAN" | "BEBAN";
    setAccCategory(cat);
    setAccIsContra(Boolean(acc.isContra));
    setAccNormalBalance(acc.normalBalance === "CREDIT" ? "CREDIT" : "DEBIT");
    setAccIsActive(acc.isActive !== false);
    setCoaEditorOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!accName.trim() || accName.trim().length < 3) {
      showToast("Nama akun minimal 3 karakter", "error");
      return;
    }
    if (!editingAccount && !/^[1-9]-\d{3,4}$/.test(accCode.trim())) {
      showToast("Format kode akun harus seperti X-XXX (contoh: 5-202)", "error");
      return;
    }
    setSubmitting(true);
    try {
      const isEdit = Boolean(editingAccount);
      const url = isEdit
        ? `/api/accounting/accounts/${encodeURIComponent(editingAccount!.id)}`
        : "/api/accounting/accounts";
      const method = isEdit ? "PATCH" : "POST";
      const payload =
        isEdit && editingAccount?.isSystem
          ? { name: accName.trim() }
          : {
              code: accCode.trim(),
              name: accName.trim(),
              category: accCategory,
              normalBalance: accNormalBalance,
              isContra: accIsContra,
              isActive: accIsActive,
            };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Akun COA berhasil disimpan", "success");
        setCoaEditorOpen(false);
        setEditingAccount(null);
        await loadCoaAndPeriods();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal menyimpan akun COA", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAccount = async (acc: AccountRowDTO) => {
    if (submitting || acc.isSystem) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounting/accounts/${encodeURIComponent(acc.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Akun kustom berhasil dihapus", "success");
        setCoaEditorOpen(false);
        setEditingAccount(null);
        await loadCoaAndPeriods();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal menghapus akun COA", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const paginatedEntries = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    return entries.slice(startIdx, startIdx + pageSize);
  }, [entries, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));

  const openNewManualModal = () => {
    setEditingDraftId(null);
    setEditingEntryNumber("DRAFT-BARU");
    setEditingAuditMeta(null);
    setJuBranchId(activeBranch?.id || branches[0]?.id || "");
    setJuDate(initialRange.today);
    setJuRef("");
    setJuLines([
      { accountCode: "5-201", partnerId: "", memo: "", debit: "", credit: "" },
      { accountCode: "1-101", partnerId: "", memo: "", debit: "", credit: "" },
    ]);
    setJuModalOpen(true);
  };

  const openEditDraftModal = (entry: JournalEntryDTO) => {
    if (entry.status !== "DRAFT") return;
    setEditingDraftId(entry.id);
    setEditingEntryNumber(entry.entryNumber);
    setEditingAuditMeta({
      createdBy: entry.createdBy || "Staf Akuntansi",
      updatedAt: entry.date,
    });
    setJuBranchId(entry.branchId);
    setJuDate(entry.date.slice(0, 10));
    setJuRef(entry.description || entry.referenceId || "");
    setJuLines(
      entry.lines.map((l) => ({
        accountCode: l.account.code,
        partnerId: entry.partnerId || "",
        memo: l.memo || "",
        debit: l.debit > 0 ? String(l.debit) : "",
        credit: l.credit > 0 ? String(l.credit) : "",
      }))
    );
    setJuModalOpen(true);
  };

  const handleSaveManualJournal = async (targetStatus: "DRAFT" | "POSTED") => {
    if (submitting) return;
    const parsedLines = juLines
      .map((l) => ({
        accountCode: l.accountCode,
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
        memo: l.memo.trim() || undefined,
      }))
      .filter((l) => l.debit > 0 || l.credit > 0);

    const sumD = parsedLines.reduce((s, l) => s + l.debit, 0);
    const sumC = parsedLines.reduce((s, l) => s + l.credit, 0);
    if (parsedLines.length < 2 || sumD <= 0 || sumD !== sumC) {
      showToast("Total Debit dan Kredit harus seimbang dan lebih dari Rp 0", "error");
      return;
    }
    if (juRef.trim().length < 4) {
      showToast("Referensi jurnal minimal 4 karakter", "error");
      return;
    }

    const firstPartnerId = juLines.find((l) => l.partnerId)?.partnerId || null;
    const selectedPartner = partners.find((p) => p.id === firstPartnerId);
    setSubmitting(true);
    try {
      const url = editingDraftId
        ? `/api/admin/journals/${encodeURIComponent(editingDraftId)}`
        : "/api/admin/journals";
      const method = editingDraftId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: targetStatus === "POSTED" ? "post" : "update",
          branchId: juBranchId,
          date: juDate,
          referenceId: juRef.trim(),
          partnerId: firstPartnerId,
          partnerName: selectedPartner?.name || null,
          description: juRef.trim(),
          status: targetStatus,
          lines: parsedLines,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Entri jurnal berhasil disimpan", "success");
        setJuModalOpen(false);
        await loadJournals();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal menyimpan entri jurnal", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDraft = async (entryId: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/journals/${encodeURIComponent(entryId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Draft jurnal dihapus", "success");
        setJuModalOpen(false);
        setDetailEntry(null);
        await loadJournals();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal menghapus draft jurnal", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openLedgerForAccount = (code: string) => {
    setLedgerFocus({ code });
    setActiveTab("ledger");
  };

  const openJournalFromLedger = async (journalEntryId: string) => {
    if (juModalOpen) {
      showToast("Simpan atau tutup dulu form jurnal yang masih terbuka di Entri Jurnal", "error");
      return;
    }
    try {
      const res = await fetch(`/api/admin/journals/${encodeURIComponent(journalEntryId)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.entry) {
        showToast(data.error || "Gagal memuat detail jurnal", "error");
        return;
      }
      setDetailEntry(data.entry);
      setShowCorrectForm(false);
      setCancelReason("");
      setLastReversalNumber(null);
      setDetailFromLedger(true);
      setActiveTab("journals");
    } catch {
      showToast("Gagal terhubung ke server jurnal", "error");
    }
  };

  const openReverseForm = (entry: JournalEntryDTO) => {
    setCancelReason("");
    setCorrDate(initialRange.today);
    setReverseLines(
      entry.lines.map((l) => ({
        accountCode: l.account.code,
        partnerId: entry.partnerId || "",
        memo: `Reversal ${entry.entryNumber}`,
        debit: l.credit > 0 ? String(l.credit) : "",
        credit: l.debit > 0 ? String(l.debit) : "",
      }))
    );
    setShowCorrectForm(true);
  };

  const totalReverseDebit = reverseLines.reduce(
    (s, l) => s + Math.max(0, Number(l.debit) || 0),
    0
  );
  const totalReverseCredit = reverseLines.reduce(
    (s, l) => s + Math.max(0, Number(l.credit) || 0),
    0
  );
  const isReverseBalanced = totalReverseDebit > 0 && totalReverseDebit === totalReverseCredit;

  const openRecreateFromEntry = (entry: JournalEntryDTO) => {
    setDetailEntry(null);
    setShowCorrectForm(false);
    setCancelReason("");
    setLastReversalNumber(null);
    setReverseLines([]);

    setEditingDraftId(null);
    setEditingEntryNumber("DRAFT-BARU");
    setEditingAuditMeta(null);
    setJuBranchId(entry.branchId || activeBranch?.id || branches[0]?.id || "");
    setJuDate(entry.date ? entry.date.slice(0, 10) : initialRange.today);
    setJuRef(entry.description || entry.referenceId || "");
    setJuLines(
      entry.lines.map((l) => ({
        accountCode: l.account.code,
        partnerId: entry.partnerId || "",
        memo: l.memo || "",
        debit: l.debit > 0 ? String(l.debit) : "",
        credit: l.credit > 0 ? String(l.credit) : "",
      }))
    );
    setJuModalOpen(true);
  };

  const handleCreateCorrection = async () => {
    if (!detailEntry || cancelReason.trim().length < 5 || submitting) return;
    const normalized = reverseLines
      .map((l) => ({
        accountCode: l.accountCode,
        debit: Math.round(Number(l.debit) || 0),
        credit: Math.round(Number(l.credit) || 0),
        memo: l.memo.trim() || undefined,
      }))
      .filter((l) => l.debit > 0 || l.credit > 0);

    if (normalized.length < 2) {
      showToast("Minimal harus ada 2 baris akun dengan nominal > 0", "error");
      return;
    }
    if (!isReverseBalanced) {
      showToast("Total Debit dan Total Kredit jurnal pembalik harus seimbang", "error");
      return;
    }

    const firstPartnerId = reverseLines.find((l) => l.partnerId)?.partnerId || null;
    const reason = cancelReason.trim();
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/admin/journals/${encodeURIComponent(detailEntry.id)}/reverse`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cancelReason: reason,
            mode: "REVERSE_ONLY",
            date: corrDate,
            partnerId: firstPartnerId,
            lines: normalized,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Jurnal berhasil dibalikkan (Reverse)", "success");
        setShowCorrectForm(false);
        setCancelReason("");
        setReverseLines([]);
        setLastReversalNumber(data.reversal?.entryNumber || null);
        setDetailEntry((prev) =>
          prev
            ? {
                ...prev,
                status: "REVERSED",
                cancelReason: reason,
              }
            : null
        );
        await loadJournals();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal membalikkan jurnal", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expAmount);
    if (!expBranchId || !Number.isFinite(amount) || amount <= 0 || submitting) {
      showToast("Pilih cabang dan masukkan nominal beban valid > 0", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/accounting/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: expBranchId,
          category: expCategory,
          amount: Math.round(amount),
          paymentSource: expSource,
          notes: expNotes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Beban operasional tercatat (POSTED)", "success");
        setExpAmount("");
        setExpNotes("");
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal mencatat beban operasional", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCashTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(trfAmount);
    if (!trfBranchId || !Number.isFinite(amount) || amount <= 0 || submitting) {
      showToast("Pilih cabang dan masukkan nominal transfer valid > 0", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/cash-transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: trfBranchId,
          transferType: trfType,
          date: trfDate,
          amount: Math.round(amount),
          notes: trfNotes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Transfer kas tercatat (POSTED)", "success");
        setTrfAmount("");
        setTrfNotes("");
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal mencatat transfer kas", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayPayable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || submitting) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > payTarget.remaining) {
      showToast(
        `Nominal harus antara Rp 1 dan ${formatIDR(payTarget.remaining)}`,
        "error"
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/accounting/payables/${encodeURIComponent(payTarget.id)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: Math.round(amount),
            paymentSource: paySource,
            notes: payNotes.trim() || undefined,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Pembayaran utang PBF tercatat (POSTED)", "success");
        setPayTarget(null);
        setPayAmount("");
        setPayNotes("");
        await loadPayables();
        onDataChanged?.();
      } else {
        showToast(data.error || "Gagal mencatat pembayaran utang PBF", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: pCode.trim() || undefined,
          name: pName.trim(),
          type: pType,
          category: pCategory.trim() || undefined,
          phone: pPhone.trim() || undefined,
          contactPerson: pContact.trim() || undefined,
          address: pAddress.trim() || undefined,
          bankAccount: pBank.trim() || undefined,
          defaultDueDays: Number(pDueDays) || 30,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Rekanan ditambahkan", "success");
        setPartnerModalOpen(false);
        setPCode("");
        setPName("");
        setPCategory("");
        setPPhone("");
        setPContact("");
        setPAddress("");
        setPBank("");
        await loadPartners();
      } else {
        showToast(data.error || "Gagal menambah rekanan", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePeriod = async (p: PeriodRowDTO) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const action = p.status === "CLOSED" ? "reopen" : "close";
      const res = await fetch("/api/admin/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: p.branchId,
          year: p.year,
          month: p.month,
          action,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || "Status Lock Date diperbarui", "success");
        await loadCoaAndPeriods();
      } else {
        showToast(data.error || "Gagal mengubah status periode", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const totalJuDebit = juLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalJuCredit = juLines.reduce((s, l) => s + (Number(l.credit) || 0), 0);

  return (
    <div className="space-y-5">
      {/* 3 Sub-Tabs Navigation (Soft Pill Segmented Control) */}
      <LayoutGroup id="accounting-subtabs">
        <div
          role="tablist"
          aria-label="Navigasi Akuntansi"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "journals", label: "Entri Jurnal", icon: BookOpen },
              { id: "ledger", label: "Buku Besar", icon: ScrollText },
              { id: "payables", label: "Utang PBF", icon: Wallet },
              { id: "coa-periods", label: "Bagan Akun", icon: Landmark },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <motion.button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveTab(t.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="accounting-subtab-pill"
                    transition={IOS_SPRING_PILL}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-blue-50/90 border border-blue-100/80 shadow-none pointer-events-none"
                  />
                )}
                <Icon
                  strokeWidth={1.75}
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    active ? "text-blue-600" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{t.label}</span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* ====================================================================
          SUB-TAB 1: ENTRI JURNAL — FULL-PAGE EDIT DRAFT VIEW (NON-MODAL)
         ================================================================== */}
      {activeTab === "journals" && juModalOpen && (
        <div className="space-y-4">
          {/* Top Bar Aksi */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setJuModalOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Entri Jurnal</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {editingDraftId && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDeleteDraft(editingDraftId)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Draft</span>
                </button>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSaveManualJournal("DRAFT")}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Simpan Draft
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={submitting || totalJuDebit <= 0 || totalJuDebit !== totalJuCredit}
                  onClick={() => handleSaveManualJournal("POSTED")}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Rekam Jurnal</span>
                </button>
              )}
            </div>
          </div>

          {/* Header Baris: Judul, Pill Nomor Draft, Solid Badge Draft, Plain Status Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">
                {editingDraftId ? "Edit Entri Jurnal" : "Entri Jurnal Baru"}
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                {editingEntryNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-semibold">
                Draft
              </span>
            </div>

            {/* Plain Status Toggle (tanpa nomor & tanpa panah) */}
            <div className="inline-flex items-center rounded-full bg-slate-100 p-0.5 border border-slate-200">
              <span className="px-3.5 py-1 rounded-full bg-amber-500 text-white text-xs font-semibold">
                Draft
              </span>
              <span className="px-3.5 py-1 rounded-full text-slate-500 text-xs font-semibold">
                Terekam
              </span>
            </div>
          </div>

          {/* Main Card: 3 Metadata Fields (NO Jenis Jurnal / JU) + Borderless Item Jurnal Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            {/* Metadata Form: Tanggal Akuntansi, Cabang, lalu Referensi selebar kartu */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Tanggal Akuntansi
                </label>
                <input
                  type="date"
                  value={juDate}
                  onChange={(e) => setJuDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">Cabang</label>
                <select
                  value={juBranchId}
                  onChange={(e) => setJuBranchId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="font-semibold text-slate-700 block mb-1.5">Referensi</label>
                <input
                  type="text"
                  value={juRef}
                  onChange={(e) => setJuRef(e.target.value)}
                  placeholder="Contoh: Penyesuaian Beban Akhir Bulan"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
            </div>

            {/* Clean Framed ITEM JURNAL Card */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Item Jurnal
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold tabular-nums">
                    {juLines.length} baris
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setJuLines((prev) => [
                      ...prev,
                      { accountCode: "1-101", partnerId: "", memo: "", debit: "", credit: "" },
                    ])
                  }
                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0B57D0] text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Baris</span>
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="w-full overflow-x-auto admin-thin-scroll">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                        <th className="text-left py-2.5 pl-4 pr-2 min-w-[220px] font-medium">
                          Akun COA
                        </th>
                        <th className="text-left py-2.5 px-2 min-w-[165px]">
                          Rekanan
                        </th>
                        <th className="text-left py-2.5 px-2 min-w-[210px]">
                          Keterangan
                        </th>
                        <th className="text-right py-2.5 px-2 w-36">Debit (Rp)</th>
                        <th className="text-right py-2.5 px-2 w-36">Kredit (Rp)</th>
                        <th className="w-11 pr-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {juLines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-[#F8FAFC]/60 transition-colors">
                          <td className="py-2.5 pl-4 pr-2">
                            <select
                              aria-label="Akun COA"
                              value={line.accountCode}
                              onChange={(e) =>
                                setJuLines((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, accountCode: e.target.value } : row
                                  )
                                )
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#0B57D0] outline-none text-xs text-slate-900 font-medium transition cursor-pointer"
                            >
                              {accounts
                                .filter((acc) => acc.isActive !== false)
                                .map((acc) => (
                                  <option key={acc.code} value={acc.code}>
                                    {acc.code} · {acc.name}
                                  </option>
                                ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              aria-label="Rekanan"
                              value={line.partnerId}
                              onChange={(e) =>
                                setJuLines((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, partnerId: e.target.value } : row
                                  )
                                )
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#0B57D0] outline-none text-xs text-slate-700 transition cursor-pointer"
                            >
                              <option value="">— Tanpa Rekanan —</option>
                              {partners.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="text"
                              value={line.memo}
                              onChange={(e) =>
                                setJuLines((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, memo: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Keterangan baris..."
                              className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#0B57D0] outline-none text-xs text-slate-800 placeholder:text-slate-400 transition"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min={0}
                              value={line.debit}
                              onChange={(e) =>
                                setJuLines((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, debit: e.target.value, credit: "" } : row
                                  )
                                )
                              }
                              placeholder="0"
                              className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#0B57D0] outline-none text-xs text-right text-slate-900 font-semibold tabular-nums transition"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min={0}
                              value={line.credit}
                              onChange={(e) =>
                                setJuLines((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, credit: e.target.value, debit: "" } : row
                                  )
                                )
                              }
                              placeholder="0"
                              className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#0B57D0] outline-none text-xs text-right text-slate-900 font-semibold tabular-nums transition"
                            />
                          </td>
                          <td className="py-2.5 pr-3 text-right">
                            {juLines.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setJuLines((prev) => prev.filter((_, i) => i !== idx))
                                }
                                title="Hapus baris"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Calm Summary Footer Strip */}
                <div className="px-4 py-3 bg-[#F8FAFC] border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    {totalJuDebit > 0 && totalJuDebit === totalJuCredit ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Seimbang</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                        <span>
                          Selisih {formatIDR(Math.abs(totalJuDebit - totalJuCredit))}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 tabular-nums">
                    <span className="text-slate-600">
                      Total Debit:{" "}
                      <strong className="text-slate-900 font-bold">
                        {formatIDR(totalJuDebit)}
                      </strong>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-600">
                      Total Kredit:{" "}
                      <strong className="text-slate-900 font-bold">
                        {formatIDR(totalJuCredit)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strip Riwayat Singkat */}
            <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500">
              {editingAuditMeta
                ? `Riwayat: Dibuat oleh ${editingAuditMeta.createdBy} · Terakhir diubah ${formatDateTimeWIB(editingAuditMeta.updatedAt)}`
                : "Riwayat: Draft entri jurnal baru (belum tersimpan)"}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 1: ENTRI JURNAL — FULL-PAGE READ-ONLY DETAIL VIEW (POSTED / REVERSED)
         ================================================================== */}
      {activeTab === "journals" && !juModalOpen && detailEntry && (
        <div className="space-y-4">
          {/* Top Bar Aksi */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setDetailEntry(null);
                setShowCorrectForm(false);
                setCancelReason("");
                setLastReversalNumber(null);
                if (detailFromLedger) setActiveTab("ledger");
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{detailFromLedger ? "Kembali ke Buku Besar" : "Kembali ke Entri Jurnal"}</span>
            </button>

            <div className="flex items-center gap-2">
              {detailEntry.status === "POSTED" &&
                detailEntry.journalType !== "JK" &&
                !detailEntry.entryNumber.toUpperCase().startsWith("CORRECTION-") &&
                !showCorrectForm && (
                  <button
                    type="button"
                    onClick={() => openReverseForm(detailEntry)}
                    className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Balikkan Entry</span>
                  </button>
                )}

              {detailEntry.status === "REVERSED" && (
                <button
                  type="button"
                  onClick={() => openRecreateFromEntry(detailEntry)}
                  className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Buat Ulang di Entri Jurnal</span>
                </button>
              )}
            </div>
          </div>

          {/* Header Baris */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">Detail Entri Jurnal</h2>
              {detailEntry.journalType === "JK" ||
              detailEntry.entryNumber.toUpperCase().startsWith("CORRECTION-") ||
              Boolean(detailEntry.correctedJournal) ? (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">
                  Balikkan Entry
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                  {detailEntry.entryNumber}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  detailEntry.status === "REVERSED"
                    ? "bg-rose-600 text-white"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {detailEntry.status === "REVERSED" ? "Dibatalkan" : "Terekam"}
              </span>
            </div>

            {/* Plain Status Indicator (tanpa nomor & tanpa panah) */}
            <div className="inline-flex items-center rounded-full bg-slate-100 p-0.5 border border-slate-200">
              <span className="px-3.5 py-1 rounded-full text-slate-400 text-xs font-semibold">
                Draft
              </span>
              <span
                className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                  detailEntry.status === "REVERSED"
                    ? "bg-rose-600 text-white"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {detailEntry.status === "REVERSED" ? "Dibatalkan" : "Terekam"}
              </span>
            </div>
          </div>

          {/* Main Read-Only Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 text-xs">
            {/* Read-only Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Tanggal Akuntansi
                </span>
                <p className="font-semibold text-slate-900 tabular-nums">
                  {formatShortDateWIB(detailEntry.date)}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">Cabang</span>
                <p className="font-semibold text-slate-900">
                  {detailEntry.branch?.shortName || "-"}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Rekanan
                </span>
                <p className="font-semibold text-slate-900">
                  {detailEntry.partner?.name || detailEntry.partnerName || "-"}
                </p>
              </div>
              <div className="sm:col-span-3">
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Referensi
                </span>
                <p className="font-medium leading-relaxed text-slate-900 break-words">
                  {detailEntry.referenceId
                    ? `${detailEntry.referenceId}: ${detailEntry.description}`
                    : detailEntry.description}
                </p>
              </div>
            </div>

            {/* Banner Alasan Pembatalan / Referensi Jurnal Asal */}
            {(detailEntry.cancelReason || detailEntry.correctedJournal || lastReversalNumber) && (
              <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-1 text-rose-800">
                {detailEntry.cancelReason && (
                  <p>
                    <strong>Alasan Pembalikan (Reverse):</strong> {detailEntry.cancelReason}
                  </p>
                )}
                {lastReversalNumber && (
                  <p>
                    <strong>Jurnal Pembalik (JK) Terbentuk:</strong>{" "}
                    <span className="font-mono font-bold">{lastReversalNumber}</span> — klik{" "}
                    <strong>Buat Ulang di Entri Jurnal</strong> di kanan atas untuk menginput
                    ulang dengan data awal jurnal ini.
                  </p>
                )}
                {detailEntry.correctedJournal && (
                  <p>
                    <strong>Terkait Jurnal Asal:</strong>{" "}
                    <span className="font-mono font-bold">
                      {detailEntry.correctedJournal.entryNumber}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Inline Konfirmasi Balikkan Entry */}
            {showCorrectForm && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-rose-200 space-y-3">
                <p className="font-semibold text-rose-800">Balikkan Entry</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Alasan Balikkan Entry *
                    </label>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Minimal 5 karakter, contoh: Salah akun kas/bank atau nominal..."
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Tanggal Jurnal Pembalik
                    </label>
                    <input
                      type="date"
                      value={corrDate}
                      onChange={(e) => setCorrDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Membuat jurnal pembalik dengan posisi Debit &amp; Kredit dibalik dan mengunci
                    jurnal asal sebagai Dibatalkan.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCorrectForm(false);
                        setCancelReason("");
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={
                        submitting || cancelReason.trim().length < 5 || !isReverseBalanced
                      }
                      onClick={handleCreateCorrection}
                      className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Konfirmasi Balikkan Entry
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ITEM JURNAL Table: Editable CRUD when Balikkan Entry is active, Read-Only otherwise */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                {showCorrectForm
                  ? "Item Jurnal Pembalik (Debit ↔ Kredit · Dapat Diubah)"
                  : "Item Jurnal"}
              </p>

              {showCorrectForm ? (
                <>
                  <div className="w-full overflow-x-auto admin-thin-scroll">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                          <th className="text-left py-2.5 pr-3 font-medium min-w-[210px]">
                            Akun COA
                          </th>
                          <th className="text-left py-2.5 px-3 font-medium min-w-[160px]">
                            Rekanan
                          </th>
                          <th className="text-left py-2.5 px-3 font-medium min-w-[200px]">
                            Keterangan
                          </th>
                          <th className="text-right py-2.5 px-3 font-medium w-36">
                            Debit (Rp)
                          </th>
                          <th className="text-right py-2.5 px-3 font-medium w-36">
                            Kredit (Rp)
                          </th>
                          <th className="w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reverseLines.map((line, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2.5 pr-3">
                              <select
                                aria-label="Akun COA Pembalik"
                                value={line.accountCode}
                                onChange={(e) =>
                                  setReverseLines((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, accountCode: e.target.value } : row
                                    )
                                  )
                                }
                                className="w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-slate-900 font-medium py-1 cursor-pointer"
                              >
                                {accounts
                                  .filter((acc) => acc.isActive !== false)
                                  .map((acc) => (
                                    <option key={acc.code} value={acc.code}>
                                      {acc.code} · {acc.name}
                                    </option>
                                  ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                aria-label="Rekanan Pembalik"
                                value={line.partnerId}
                                onChange={(e) =>
                                  setReverseLines((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, partnerId: e.target.value } : row
                                    )
                                  )
                                }
                                className="w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-slate-700 py-1 cursor-pointer"
                              >
                                <option value="">—</option>
                                {partners.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={line.memo}
                                onChange={(e) =>
                                  setReverseLines((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, memo: e.target.value } : row
                                    )
                                  )
                                }
                                placeholder="Keterangan baris pembalik..."
                                className="w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-slate-800 placeholder:text-slate-400 py-1"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                value={line.debit}
                                onChange={(e) =>
                                  setReverseLines((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, debit: e.target.value, credit: "" }
                                        : row
                                    )
                                  )
                                }
                                placeholder="0"
                                className="w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-right text-slate-900 font-medium tabular-nums py-1"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                value={line.credit}
                                onChange={(e) =>
                                  setReverseLines((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, credit: e.target.value, debit: "" }
                                        : row
                                    )
                                  )
                                }
                                placeholder="0"
                                className="w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-right text-slate-900 font-medium tabular-nums py-1"
                              />
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              {reverseLines.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReverseLines((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  title="Hapus baris"
                                  className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setReverseLines((prev) => [
                          ...prev,
                          { accountCode: "1-101", partnerId: "", memo: "", debit: "", credit: "" },
                        ])
                      }
                      className="text-[#0B57D0] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Baris</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-slate-600">
                        Total Debit:{" "}
                        <strong className="text-slate-900 tabular-nums">
                          {formatIDR(totalReverseDebit)}
                        </strong>
                      </span>
                      <span className="text-slate-300">&bull;</span>
                      <span className="text-slate-600">
                        Total Kredit:{" "}
                        <strong className="text-slate-900 tabular-nums">
                          {formatIDR(totalReverseCredit)}
                        </strong>
                      </span>
                      {isReverseBalanced ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Seimbang</span>
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold">
                          Belum Seimbang
                        </span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-full overflow-x-auto admin-thin-scroll">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                          <th className="text-left py-2.5 pr-3 font-medium">Akun COA</th>
                          <th className="text-left py-2.5 px-3 font-medium">Rekanan</th>
                          <th className="text-left py-2.5 px-3 font-medium">Keterangan</th>
                          <th className="text-right py-2.5 px-3 font-medium w-36">
                            Debit (Rp)
                          </th>
                          <th className="text-right py-2.5 pl-3 font-medium w-36">
                            Kredit (Rp)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailEntry.lines.map((l) => (
                          <tr key={l.id} className="whitespace-nowrap">
                            <td className="py-3 pr-3 font-medium text-slate-900">
                              <span className="font-mono text-[#0B57D0] mr-1.5">
                                {l.account.code}
                              </span>
                              · {l.account.name}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              {detailEntry.partner?.name || detailEntry.partnerName || "—"}
                            </td>
                            <td className="py-3 px-3 text-slate-600">{l.memo || "—"}</td>
                            <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                              {l.debit > 0 ? formatIDR(l.debit) : "0"}
                            </td>
                            <td className="py-3 pl-3 text-right font-semibold text-slate-900 tabular-nums">
                              {l.credit > 0 ? formatIDR(l.credit) : "0"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                    <span className="text-slate-600">
                      Total Debit:{" "}
                      <strong className="text-slate-900 tabular-nums">
                        {formatIDR(detailEntry.lines.reduce((s, l) => s + l.debit, 0))}
                      </strong>
                    </span>
                    <span className="text-slate-300">&bull;</span>
                    <span className="text-slate-600">
                      Total Kredit:{" "}
                      <strong className="text-slate-900 tabular-nums">
                        {formatIDR(detailEntry.lines.reduce((s, l) => s + l.credit, 0))}
                      </strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Seimbang</span>
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Strip Riwayat Audit */}
            <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500">
              Riwayat: Dibuat oleh {detailEntry.createdBy || "Sistem"} ·{" "}
              {detailEntry.postedAt
                ? `Direkam ${formatDateTimeWIB(detailEntry.postedAt)}`
                : `Tanggal ${formatDateTimeWIB(detailEntry.date)}`}{" "}
              · Terkunci (Read-Only)
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 1: ENTRI JURNAL — DAFTAR TABEL (ODOO-LITE HYBRID)
         ================================================================== */}
      {activeTab === "journals" && !juModalOpen && !detailEntry && (
        <div className="space-y-4">
          {/* 4 KPI Cards (3D Claymorphism) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <AdminClayKpiCard
              label="Total Jurnal"
              value={journalSummary.total}
              subtitle={`${startDate} s/d ${endDate}`}
              variant="ice"
              icon={<BookOpen className="w-4 h-4" />}
            />
            <AdminClayKpiCard
              label="Terekam (POSTED)"
              value={journalSummary.posted}
              subtitle="Auto-posted & Manual"
              variant="royal"
              icon={<FileCheck2 className="w-4 h-4" />}
            />
            <AdminClayKpiCard
              label="Draft (Rancangan)"
              value={journalSummary.draft}
              subtitle="Belum Terposting"
              variant="royal"
              icon={<FileEdit className="w-4 h-4" />}
            />
            <AdminClayKpiCard
              label="Koreksi / Dibatalkan"
              value={journalSummary.reversed + journalSummary.jkCount}
              subtitle="Reversed & JK"
              variant="navy"
              icon={<RotateCcw className="w-4 h-4" />}
            />
          </div>

          {/* Kartu tabel: toolbar, daftar jurnal, pagination */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor, rekanan, referensi..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>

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
                  aria-label="Filter Cabang"
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
                >
                  <option value="all">Semua Cabang</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.shortName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-white rounded-full border border-slate-200/80 text-[11px]">
                  {(
                    [
                      { id: "ALL", label: "Semua" },
                      { id: "POSTED", label: "Terekam" },
                      { id: "DRAFT", label: "Draft" },
                      { id: "REVERSED", label: "Dibatalkan" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      aria-pressed={statusFilter === pill.id}
                      onClick={() => setStatusFilter(pill.id)}
                      className={`px-3 py-1 rounded-full border transition cursor-pointer ${
                        statusFilter === pill.id
                          ? "bg-blue-50/90 text-blue-600 font-medium border-blue-100/80"
                          : "text-slate-600 font-normal border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={loadJournals}
                    title="Segarkan"
                    aria-label="Segarkan entri jurnal"
                    className="w-9 h-9 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] border border-slate-200 text-[#0B57D0] flex items-center justify-center transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={openNewManualModal}
                    className="h-9 px-3.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Jurnal Baru</span>
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
                <span>Memuat entri jurnal...</span>
              </div>
            ) : entries.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-400">
                Tidak ada entri jurnal pada filter ini.
              </div>
            ) : (
              <>
                <div className="w-full overflow-x-auto admin-thin-scroll">
                  <table className="w-full min-w-[680px] text-xs">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                        <th className="text-left py-3 px-4 font-medium">Tanggal</th>
                        <th className="text-left py-3 px-4 font-medium">Jurnal</th>
                        <th className="text-left py-3 px-4 font-medium">Keterangan</th>
                        <th className="text-right py-3 px-4 font-medium">Total</th>
                        <th className="text-left py-3 px-4 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedEntries.map((entry) => {
                        const totalDebit = entry.lines.reduce((s, l) => s + l.debit, 0);
                        const isDraft = entry.status === "DRAFT";
                        const isReversed = entry.status === "REVERSED";
                        const statusLabel = isDraft
                          ? "Draft"
                          : isReversed
                          ? "Dibatalkan"
                          : "Terekam";
                        const statusClass = isDraft
                          ? "text-amber-700"
                          : isReversed
                          ? "text-rose-600"
                          : "text-slate-600";
                        const partnerLabel = entry.partner?.name || entry.partnerName;
                        const referenceLabel = entry.referenceId
                          ? `${entry.referenceId}: ${entry.description}`
                          : entry.description;

                        return (
                          <tr
                            key={entry.id}
                            onClick={() => {
                              if (isDraft) {
                                openEditDraftModal(entry);
                              } else {
                                setDetailEntry(entry);
                                setDetailFromLedger(false);
                                setShowCorrectForm(false);
                                setCancelReason("");
                                setLastReversalNumber(null);
                              }
                            }}
                            className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                          >
                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                              {formatShortDateWIB(entry.date)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="block font-medium text-slate-900 tabular-nums">
                                {entry.entryNumber}
                              </span>
                              <span className="block mt-0.5 text-[11px] text-slate-500">
                                {formatJournalTypeLabel(entry.journalType)}
                              </span>
                            </td>
                            <td className="py-3 px-4 w-full max-w-0">
                              <span
                                className="block truncate text-slate-700"
                                title={referenceLabel}
                              >
                                {referenceLabel}
                              </span>
                              {partnerLabel && (
                                <span className="block mt-0.5 truncate text-[11px] text-slate-500">
                                  {partnerLabel}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatIDR(totalDebit)}
                            </td>
                            <td className={`py-3 px-4 whitespace-nowrap font-medium ${statusClass}`}>
                              {statusLabel}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                <div className="px-4 py-3 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Menampilkan {(page - 1) * pageSize + 1}–
                    {Math.min(page * pageSize, entries.length)} dari {entries.length} jurnal
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 text-slate-700 font-medium tabular-nums">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: UTANG PBF — VIEW KELOLA SUPPLIER PBF (NON-MODAL)
         ================================================================== */}
      {activeTab === "payables" && payablesView === "suppliers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPayablesView("list");
                  setShowAddSupplierForm(false);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Daftar Utang PBF</span>
              </button>
              <h2 className="text-lg font-bold text-slate-900">Kelola Supplier PBF</h2>
            </div>

            <button
              type="button"
              onClick={() => setShowAddSupplierForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Supplier PBF</span>
            </button>
          </div>

          {showAddSupplierForm && (
            <form
              onSubmit={handleCreateSupplierInline}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 text-xs"
            >
              <h3 className="font-bold text-slate-900 text-sm">Tambah Supplier PBF Baru</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Nama PBF *</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Contoh: PT Bina San Prima"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">No. Telp / WA</label>
                  <input
                    type="text"
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    placeholder="024-xxxx / 08xx"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Kontak Person (PIC)
                  </label>
                  <input
                    type="text"
                    value={pContact}
                    onChange={(e) => setPContact(e.target.value)}
                    placeholder="Nama sales / PIC PBF"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Rekening Bank</label>
                  <input
                    type="text"
                    value={pBank}
                    onChange={(e) => setPBank(e.target.value)}
                    placeholder="Mandiri / BCA No. Rek..."
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Default Jatuh Tempo (Hari)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pDueDays}
                    onChange={(e) => setPDueDays(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 tabular-nums focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Kode Supplier (Opsional)
                  </label>
                  <input
                    type="text"
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                    placeholder="Contoh: PBF-004"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddSupplierForm(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  Simpan Supplier PBF
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                  <th className="text-left py-3 px-5 font-medium">Kode</th>
                  <th className="text-left py-3 px-4 font-medium">Nama Supplier PBF</th>
                  <th className="text-left py-3 px-4 font-medium">No. Telp &amp; PIC</th>
                  <th className="text-left py-3 px-4 font-medium">Rekening Bank</th>
                  <th className="text-center py-3 px-4 font-medium">Default Termin</th>
                  <th className="text-center py-3 px-5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplierPartners.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada data supplier PBF.
                    </td>
                  </tr>
                ) : (
                  supplierPartners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-mono font-semibold text-slate-700">
                        {p.code || "—"}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                      <td className="py-3 px-4 text-slate-600">
                        <span className="block">{p.phone || "—"}</span>
                        {p.contactPerson && (
                          <span className="text-[11px] text-slate-400">{p.contactPerson}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{p.bankAccount || "—"}</td>
                      <td className="py-3 px-4 text-center font-semibold text-slate-700 tabular-nums">
                        {p.defaultDueDays} hari
                      </td>
                      <td className="py-3 px-5 text-center">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-semibold">
                          Aktif
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: UTANG PBF — VIEW CATAT TAGIHAN BARU (NON-MODAL)
         ================================================================== */}
      {activeTab === "payables" && payablesView === "create" && (
        <form onSubmit={handleCreatePayable} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPayablesView("list")}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Daftar Utang PBF</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan Tagihan PBF</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <h2 className="text-lg font-bold text-slate-900">Catat Tagihan Utang PBF</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-semibold">
              Belum Lunas
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">No. Faktur *</label>
                <input
                  type="text"
                  required
                  value={billInvoiceNumber}
                  onChange={(e) => setBillInvoiceNumber(e.target.value)}
                  placeholder="Contoh: INV/KF-99815"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Supplier PBF *
                </label>
                <select
                  aria-label="Supplier PBF"
                  required
                  value={billPartnerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setBillPartnerId(id);
                    const sup = supplierPartners.find((p) => p.id === id);
                    if (sup) {
                      setBillDueDate(addDaysToYmd(billInvoiceDate, sup.defaultDueDays));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                >
                  <option value="">Pilih Supplier PBF...</option>
                  {supplierPartners.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Termin {s.defaultDueDays} hari)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">Cabang *</label>
                <select
                  aria-label="Cabang Tagihan"
                  required
                  value={billBranchId}
                  onChange={(e) => setBillBranchId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Total Tagihan (Rp) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={billTotalAmount}
                  onChange={(e) => setBillTotalAmount(e.target.value)}
                  placeholder="Contoh: 5000000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-semibold tabular-nums focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Tanggal Faktur *
                </label>
                <input
                  type="date"
                  required
                  value={billInvoiceDate}
                  onChange={(e) => {
                    setBillInvoiceDate(e.target.value);
                    const sup = supplierPartners.find((p) => p.id === billPartnerId);
                    if (sup) {
                      setBillDueDate(addDaysToYmd(e.target.value, sup.defaultDueDays));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Tanggal Jatuh Tempo *
                </label>
                <input
                  type="date"
                  required
                  value={billDueDate}
                  onChange={(e) => setBillDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-800 block mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
                placeholder="Keterangan pengiriman / daftar item obat..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[11px] text-slate-600">
              Auto-Post Jurnal (PB): <strong>Debit 1-104 Persediaan Obat &amp; Alkes</strong> ·{" "}
              <strong>Kredit 2-101 Utang Dagang PBF</strong>.
            </div>
          </div>
        </form>
      )}

      {/* ====================================================================
          SUB-TAB 2: UTANG PBF — VIEW DETAIL TAGIHAN & PELUNASAN (NON-MODAL)
         ================================================================== */}
      {activeTab === "payables" && payablesView === "detail" && selectedPayable && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setPayablesView("list");
                setSelectedPayable(null);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Daftar Utang PBF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <h2 className="text-lg font-bold text-slate-900">Detail Tagihan Utang PBF</h2>
            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-mono text-xs font-semibold">
              {selectedPayable.invoiceNumber}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                selectedPayable.paymentStatus === "PAID"
                  ? "bg-emerald-600 text-white"
                  : selectedPayable.paymentStatus === "PARTIAL"
                  ? "bg-amber-500 text-white"
                  : "bg-rose-600 text-white"
              }`}
            >
              {selectedPayable.paymentStatus === "PAID"
                ? "Lunas"
                : selectedPayable.paymentStatus === "PARTIAL"
                ? "Sebagian"
                : "Belum Lunas"}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Panel Kiri: Rincian Tagihan & Histori Cicilan */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
                <h3 className="font-bold text-slate-900 text-sm">Rincian Tagihan</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Supplier PBF</span>
                    <p className="font-semibold text-slate-900">{selectedPayable.partnerName}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Cabang</span>
                    <p className="font-semibold text-slate-900">
                      {selectedPayable.branch?.shortName || "-"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Tgl Faktur</span>
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {formatShortDateWIB(selectedPayable.invoiceDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Jatuh Tempo</span>
                    <p
                      className={`font-semibold tabular-nums ${
                        selectedPayable.isOverdue ? "text-rose-600" : "text-slate-900"
                      }`}
                    >
                      {selectedPayable.dueDate ? formatShortDateWIB(selectedPayable.dueDate) : "—"}
                      {selectedPayable.isOverdue ? " (Lewat)" : ""}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Total Tagihan</span>
                    <p className="font-bold text-slate-900 tabular-nums">
                      {formatIDR(selectedPayable.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Sudah Dibayar</span>
                    <p className="font-bold text-emerald-700 tabular-nums">
                      {formatIDR(selectedPayable.paidAmount)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Sisa Utang Aktif</span>
                  <span className="text-lg font-bold text-slate-900 tabular-nums">
                    {formatIDR(selectedPayable.remaining)}
                  </span>
                </div>
              </div>

              {/* Histori Cicilan / Pembayaran */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden text-xs">
                <div className="px-5 py-3.5 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-sm">Histori Pembayaran / Cicilan</h3>
                </div>
                {selectedPayable.payablePayments.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    Belum ada riwayat pembayaran untuk faktur ini.
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto admin-thin-scroll">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                          <th className="text-left py-2.5 px-4 font-medium">Tanggal</th>
                          <th className="text-left py-2.5 px-4 font-medium">Sumber Dana</th>
                          <th className="text-left py-2.5 px-4 font-medium">Catatan</th>
                          <th className="text-right py-2.5 px-4 font-medium">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedPayable.payablePayments.map((pay) => (
                          <tr key={pay.id}>
                            <td className="py-2.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatShortDateWIB(pay.paidAt)}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                              {pay.paymentSource === "kas"
                                ? "1-101 Kas"
                                : pay.paymentSource === "bank"
                                ? "1-102 Bank"
                                : pay.paymentSource}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {pay.notes || "—"}
                              {pay.paidBy && (
                                <span className="block text-[10px] text-slate-400">
                                  Oleh: {pay.paidBy}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                              {formatIDR(pay.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Panel Kanan: Form Catat Pembayaran */}
            <div className="lg:col-span-5">
              {selectedPayable.remaining > 0 ? (
                <form
                  onSubmit={handleConfirmPayablePayment}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs"
                >
                  <h3 className="font-bold text-slate-900 text-sm">Catat Pembayaran Utang</h3>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-semibold text-slate-800">Nominal Bayar (Rp) *</label>
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(selectedPayable.remaining))}
                        className="text-[11px] font-semibold text-[#0B57D0] hover:underline cursor-pointer"
                      >
                        Lunasi Penuh ({formatIDR(selectedPayable.remaining)})
                      </button>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={selectedPayable.remaining}
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-bold tabular-nums focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-800 block mb-1.5">
                      Sumber Dana *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["1-102 Bank", "1-101 Kas"] as const).map((src) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => setPaySourceLabel(src)}
                          className={`py-2.5 px-3 rounded-xl border font-semibold cursor-pointer transition ${
                            paySourceLabel === src
                              ? "bg-[#EFF6FF] border-[#0B57D0] text-[#0B57D0]"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {src}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-800 block mb-1.5">
                      Tanggal Bayar *
                    </label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-800 block mb-1.5">
                      Catatan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="No. referensi transfer / bukti bayar..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[11px] text-slate-600">
                    Auto-Post Jurnal (OP): <strong>Debit 2-101 Utang Dagang PBF</strong> ·{" "}
                    <strong>Kredit {paySourceLabel}</strong>.
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Konfirmasi Pembayaran
                  </button>
                </form>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2 text-xs">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white mx-auto flex items-center justify-center">
                    <Check className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">Tagihan Sudah Lunas</h3>
                  <p className="text-slate-500">
                    Seluruh kewajiban untuk faktur {selectedPayable.invoiceNumber} telah dibayar
                    lunas dan tercatat otomatis di Entri Jurnal.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: UTANG PBF — DAFTAR UTAMA (3 KPI + TABLE TANPA KOLOM AKSI)
         ================================================================== */}
      {activeTab === "payables" && payablesView === "list" && (
        <div className="space-y-5">
          {/* 3 KPI Cards (3D Claymorphism) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <AdminClayKpiCard
              label="Total Utang Aktif"
              value={formatIDR(payableSummary.totalActiveDebt)}
              subtitle={`${payableSummary.unpaidCount} faktur belum lunas`}
              variant="ice"
              icon={<Wallet className="w-4 h-4" />}
            />
            <AdminClayKpiCard
              label="Jatuh Tempo (Overdue)"
              value={formatIDR(payableSummary.overdueAmount)}
              subtitle={`${payableSummary.overdueCount} faktur lewat jatuh tempo`}
              subtitleTone="danger"
              variant="royal"
              icon={<AlertTriangle className="w-4 h-4" />}
            />
            <AdminClayKpiCard
              label="Terbayar (Des 2026)"
              value={formatIDR(payableSummary.paidThisMonth)}
              subtitle="Auto-posted ke Jurnal"
              subtitleTone="success"
              variant="navy"
              icon={<CheckCircle2 className="w-4 h-4" />}
            />
          </div>

          {/* Card: Daftar Utang PBF */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {/* Header Card */}
            <div className="px-5 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-slate-900 text-sm">Daftar Utang PBF</h3>
              <button
                type="button"
                onClick={() => setPayablesView("suppliers")}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>Kelola Supplier PBF</span>
              </button>
            </div>

            {/* Toolbar */}
            <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openCreatePayableView}
                    className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Catat Tagihan</span>
                  </button>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={payableSearch}
                    onChange={(e) => {
                      setPayableSearch(e.target.value);
                      setPayablePage(1);
                    }}
                    placeholder="Cari nomor faktur atau supplier PBF..."
                    className="pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 w-60 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>

                <select
                  aria-label="Filter Cabang Utang PBF"
                  value={branchFilter}
                  onChange={(e) => {
                    setBranchFilter(e.target.value);
                    setPayablePage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 font-medium focus:outline-none focus:border-[#0B57D0]"
                >
                  <option value="all">Semua Cabang</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.shortName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "UNPAID", label: "Belum Lunas" },
                    { id: "PARTIAL", label: "Sebagian" },
                    { id: "PAID", label: "Lunas" },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setPayableStatusFilter(pill.id);
                      setPayablePage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs transition cursor-pointer ${
                      payableStatusFilter === pill.id
                        ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                        : "bg-white border border-slate-200 text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-5 py-2 bg-[#F8FAFC] border-y border-slate-100 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Utang Pembelian Kredit
            </div>

            {loading ? (
              <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
                <span>Memuat daftar Utang PBF...</span>
              </div>
            ) : payables.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Belum ada tagihan pembelian kredit PBF pada filter ini.
              </div>
            ) : (
              <>
                <div className="w-full overflow-x-auto admin-thin-scroll">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                        <th className="text-left py-3 px-5 font-medium">No. Faktur</th>
                        <th className="text-left py-3 px-4 font-medium">Supplier PBF</th>
                        <th className="text-left py-3 px-4 font-medium">Tgl Faktur</th>
                        <th className="text-left py-3 px-4 font-medium">Jatuh Tempo</th>
                        <th className="text-right py-3 px-4 font-medium">Total Tagihan</th>
                        <th className="text-right py-3 px-4 font-medium">Sisa Utang</th>
                        <th className="text-center py-3 px-5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedPayables.map((p) => {
                        const statusLabel =
                          p.paymentStatus === "PAID"
                            ? "Lunas"
                            : p.paymentStatus === "PARTIAL"
                            ? "Sebagian"
                            : "Belum Lunas";
                        const statusClass =
                          p.paymentStatus === "PAID"
                            ? "bg-emerald-600 text-white"
                            : p.paymentStatus === "PARTIAL"
                            ? "bg-amber-500 text-white"
                            : "bg-rose-600 text-white";

                        return (
                          <tr
                            key={p.id}
                            onClick={() => openPayableDetailView(p)}
                            className="cursor-pointer hover:bg-slate-50/80 transition"
                          >
                            <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {p.invoiceNumber}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-slate-800">
                              {p.partnerName}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatShortDateWIB(p.invoiceDate)}
                            </td>
                            <td
                              className={`py-3.5 px-4 tabular-nums whitespace-nowrap ${
                                p.isOverdue ? "text-rose-600 font-semibold" : "text-slate-600"
                              }`}
                            >
                              {p.dueDate ? formatShortDateWIB(p.dueDate) : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right font-medium text-slate-800 tabular-nums whitespace-nowrap">
                              {formatIDR(p.totalAmount)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatIDR(p.remaining)}
                            </td>
                            <td className="py-3.5 px-5 text-center whitespace-nowrap">
                              <span
                                className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-semibold ${statusClass}`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Menampilkan {(payablePage - 1) * payablePageSize + 1}–
                    {Math.min(payablePage * payablePageSize, payables.length)} dari{" "}
                    {payables.length} faktur
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={payablePage <= 1}
                      onClick={() => setPayablePage((p) => Math.max(1, p - 1))}
                      className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    {Array.from({ length: payableTotalPages }, (_, i) => i + 1).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setPayablePage(pg)}
                        className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer ${
                          payablePage === pg
                            ? "bg-[#EFF6FF] text-[#0B57D0] border border-[#0B57D0]/30"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {pg}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={payablePage >= payableTotalPages}
                      onClick={() => setPayablePage((p) => Math.min(payableTotalPages, p + 1))}
                      className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 3: BAGAN AKUN (COA) — VIEW TAMBAH / EDIT AKUN (NON-MODAL)
         ================================================================== */}
      {activeTab === "coa-periods" && coaEditorOpen && (
        <form onSubmit={handleSaveAccount} className="space-y-4">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setCoaEditorOpen(false);
                setEditingAccount(null);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Bagan Akun</span>
            </button>

            <div className="flex items-center gap-2">
              {isSuperAdmin &&
                editingAccount &&
                !editingAccount.isSystem &&
                (editingAccount.usageCount ?? 0) === 0 && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDeleteAccount(editingAccount)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Akun</span>
                  </button>
                )}
              {isSuperAdmin && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Akun</span>
                </button>
              )}
            </div>
          </div>

          {/* Header Baris */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <h2 className="text-lg font-bold text-slate-900">
              {editingAccount ? "Edit Akun COA" : "Tambah Akun COA"}
            </h2>
            {editingAccount && (
              <>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                  {editingAccount.code}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    editingAccount.isSystem
                      ? "bg-slate-600 text-white"
                      : "border border-[#0B57D0] text-[#0B57D0] bg-white"
                  }`}
                >
                  {editingAccount.isSystem ? "Sistem" : "Kustom"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    accIsActive ? "bg-emerald-600 text-white" : "bg-slate-500 text-white"
                  }`}
                >
                  {accIsActive ? "Aktif" : "Nonaktif"}
                </span>
              </>
            )}
          </div>

          {/* Main Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
            {editingAccount?.isSystem && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Akun Sistem Inti HopeCare Terkunci.</strong> Kode akun, kategori, saldo
                  normal, status kontra, dan status aktif tidak dapat diubah atau dihapus. Anda
                  hanya dapat memperbarui <strong>Nama Akun</strong> jika diperlukan.
                </p>
              </div>
            )}

            {editingAccount &&
              !editingAccount.isSystem &&
              (editingAccount.usageCount ?? 0) > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                  Akun ini sudah digunakan pada{" "}
                  <strong>{editingAccount.usageCount} baris jurnal</strong> sehingga tidak dapat
                  dihapus permanen. Nonaktifkan akun jika tidak ingin dipakai pada entri baru.
                </div>
              )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Kode Akun *
                </label>
                <input
                  type="text"
                  value={accCode}
                  onChange={(e) => setAccCode(e.target.value)}
                  disabled={Boolean(editingAccount?.isSystem)}
                  placeholder="Contoh: 5-202"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-[#0B57D0] disabled:bg-slate-50 disabled:text-slate-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Format standar SAK EMKM: X-XXX (1=Aset, 2=Kewajiban, 3=Ekuitas, 4=Pendapatan,
                  5=Beban)
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">
                  Nama Akun *
                </label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Contoh: Beban Pemasaran"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-800 block mb-1.5">Kategori *</label>
                <select
                  aria-label="Kategori Akun"
                  value={accCategory}
                  disabled={Boolean(editingAccount?.isSystem)}
                  onChange={(e) => {
                    const nextCat = e.target.value as
                      | "ASET"
                      | "KEWAJIBAN"
                      | "EKUITAS"
                      | "PENDAPATAN"
                      | "BEBAN";
                    setAccCategory(nextCat);
                    setAccNormalBalance(defaultNormalForCategory(nextCat, accIsContra));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0] disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="ASET">Aset</option>
                  <option value="KEWAJIBAN">Kewajiban</option>
                  <option value="EKUITAS">Ekuitas</option>
                  <option value="PENDAPATAN">Pendapatan</option>
                  <option value="BEBAN">Beban</option>
                </select>
              </div>

              <div>
                <span className="font-semibold text-slate-800 block mb-1.5">Saldo Normal</span>
                <p
                  aria-live="polite"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-medium"
                >
                  {accNormalBalance === "DEBIT" ? "Debit" : "Kredit"}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Terisi otomatis dari kategori{accIsContra ? " dan status akun kontra" : ""}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border border-slate-200 ${
                  editingAccount?.isSystem
                    ? "bg-slate-50 opacity-70 cursor-not-allowed"
                    : "bg-white cursor-pointer"
                }`}
              >
                <div>
                  <span className="font-semibold text-slate-900 block">Akun Kontra</span>
                  <span className="text-[11px] text-slate-500">
                    Saldo normal berlawanan dengan kategorinya (mis. Prive, Diskon Penjualan)
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accIsContra}
                  disabled={Boolean(editingAccount?.isSystem)}
                  onChange={(e) => {
                    const nextContra = e.target.checked;
                    setAccIsContra(nextContra);
                    setAccNormalBalance(defaultNormalForCategory(accCategory, nextContra));
                  }}
                  className="w-4 h-4 accent-[#0B57D0]"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border border-slate-200 ${
                  editingAccount?.isSystem
                    ? "bg-slate-50 opacity-70 cursor-not-allowed"
                    : "bg-white cursor-pointer"
                }`}
              >
                <div>
                  <span className="font-semibold text-slate-900 block">Status Akun Aktif</span>
                  <span className="text-[11px] text-slate-500">
                    Akun nonaktif disembunyikan dari dropdown Entri Jurnal baru
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accIsActive}
                  disabled={Boolean(editingAccount?.isSystem)}
                  onChange={(e) => setAccIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#0B57D0]"
                />
              </label>
            </div>
          </div>
        </form>
      )}

      {/* ====================================================================
          SUB-TAB 5: BAGAN AKUN (COA) — DAFTAR UTAMA
         ================================================================== */}
      {activeTab === "coa-periods" && !coaEditorOpen && (
        <div className="space-y-5">
          {/* Card: Bagan Akun (Chart of Accounts) */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                Bagan Akun (Chart of Accounts)
              </h3>
            </div>

            {/* Toolbar */}
            <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-2.5 text-xs border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openNewAccountEditor}
                    className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Akun</span>
                  </button>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={coaSearch}
                    onChange={(e) => {
                      setCoaSearch(e.target.value);
                      setCoaPage(1);
                    }}
                    placeholder="Cari kode atau nama akun..."
                    className="pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 w-56 focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "ASET", label: "Aset" },
                    { id: "KEWAJIBAN", label: "Kewajiban" },
                    { id: "EKUITAS", label: "Ekuitas" },
                    { id: "PENDAPATAN", label: "Pendapatan" },
                    { id: "BEBAN", label: "Beban" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCoaCategoryFilter(cat.id);
                      setCoaPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs transition cursor-pointer ${
                      coaCategoryFilter === cat.id
                        ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                        : "bg-white border border-slate-200 text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Klik baris membuka Buku Besar akun; edit lewat tombol di kolom terakhir */}
            <div className="w-full overflow-x-auto admin-thin-scroll">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                    <th className="text-left py-3 px-5 font-medium w-28">Kode</th>
                    <th className="text-left py-3 px-4 font-medium">Nama Akun</th>
                    <th className="text-left py-3 px-4 font-medium w-36">Kategori</th>
                    <th className="text-left py-3 px-4 font-medium w-32">Saldo Normal</th>
                    <th className="text-center py-3 px-4 font-medium w-28">Tipe</th>
                    <th className="text-center py-3 px-4 font-medium w-28">Status</th>
                    <th className="text-right py-3 px-5 font-medium w-20">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Tidak ada akun yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    paginatedAccounts.map((acc) => {
                      const catLabelMap: Record<string, string> = {
                        ASET: "Aset",
                        KEWAJIBAN: "Kewajiban",
                        EKUITAS: "Ekuitas",
                        PENDAPATAN: "Pendapatan",
                        BEBAN: "Beban",
                      };
                      const displayName =
                        acc.isContra && !acc.name.toLowerCase().includes("kontra")
                          ? `${acc.name} (Kontra)`
                          : acc.name;
                      const isActive = acc.isActive !== false;
                      return (
                        <tr
                          key={acc.id}
                          onClick={() => openLedgerForAccount(acc.code)}
                          title={`Buka Buku Besar ${acc.code}`}
                          className="hover:bg-slate-50/80 transition cursor-pointer"
                        >
                          <td className="py-3 px-5 font-mono font-semibold text-slate-900">
                            {acc.code}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {displayName}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {catLabelMap[acc.category] || acc.category}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {acc.normalBalance === "CREDIT" ? "Kredit" : "Debit"}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {acc.isSystem ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-600 text-white text-[11px] font-semibold">
                                Sistem
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full border border-[#0B57D0] text-[#0B57D0] bg-white text-[11px] font-semibold">
                                Kustom
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                isActive
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-500 text-white"
                              }`}
                            >
                              {isActive ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditAccountEditor(acc);
                              }}
                              className="font-semibold text-[#0B57D0] hover:underline cursor-pointer"
                            >
                              {isSuperAdmin ? "Edit" : "Detail"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Pagination */}
            {filteredAccounts.length > 0 && (
              <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Menampilkan {(coaPage - 1) * coaPageSize + 1}–
                  {Math.min(coaPage * coaPageSize, filteredAccounts.length)} dari{" "}
                  {filteredAccounts.length} akun
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={coaPage <= 1}
                    onClick={() => setCoaPage((p) => Math.max(1, p - 1))}
                    className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {Array.from({ length: coaTotalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCoaPage(p)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer ${
                        coaPage === p
                          ? "bg-[#EFF6FF] text-[#0B57D0] border border-[#0B57D0]/30"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={coaPage >= coaTotalPages}
                    onClick={() => setCoaPage((p) => Math.min(coaTotalPages, p + 1))}
                    className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB: BUKU BESAR — tetap terpasang agar filter tidak hilang saat membuka jurnal */}
      {(ledgerVisited || activeTab === "ledger") && (
        <div hidden={activeTab !== "ledger"}>
          <GeneralLedgerPanel
            active={activeTab === "ledger"}
            initialRange={initialRange}
            focus={ledgerFocus}
            onOpenJournal={openJournalFromLedger}
          />
        </div>
      )}

      {/* MODAL: BAYAR UTANG PBF */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setPayTarget(null)}
        >
          <form
            onSubmit={handlePayPayable}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm">Bayar Utang PBF (2-101)</h4>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1">
                <p className="font-bold text-slate-900">
                  {payTarget.supplierName} ({payTarget.purchaseRef})
                </p>
                <p className="text-slate-600">
                  Sisa Utang:{" "}
                  <strong className="text-rose-700 tabular-nums">
                    {formatIDR(payTarget.remaining)}
                  </strong>
                </p>
              </div>
              <div>
                <label className="font-semibold text-slate-800 block mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  min={1}
                  max={payTarget.remaining}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaySource("bank")}
                  className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer ${
                    paySource === "bank"
                      ? "bg-[#EFF6FF] border-[#0B57D0] text-[#0B57D0]"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  Bank (1-102)
                </button>
                <button
                  type="button"
                  onClick={() => setPaySource("kas")}
                  className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer ${
                    paySource === "kas"
                      ? "bg-[#EFF6FF] border-[#0B57D0] text-[#0B57D0]"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  Kas (1-101)
                </button>
              </div>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Catatan / No. Bukti Transfer (Opsional)"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                Konfirmasi Bayar
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
