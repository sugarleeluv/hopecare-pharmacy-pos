"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  UserPlus,
  RefreshCw,
  Loader2,
  Search,
  X,
  Check,
  Copy,
  KeyRound,
  Eye,
  EyeOff,
  Wand2,
  AlertTriangle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { collectClientDeviceContext } from "@/lib/logger";
import { IOS_EASE } from "@/lib/admin-motion";

type StaffRole =
  | "pharmacist"
  | "cashier_admin"
  | "accounting_staff"
  | "super_admin";

interface StaffAccountDTO {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  authProvider?: string;
  isActive?: boolean;
  role: StaffRole;
  branchId?: string | null;
  branch?: {
    id: string;
    code: string;
    name?: string;
    shortName: string;
    address?: string;
    operationalHours?: string;
  } | null;
  createdAt: string;
}

const ROLE_ACCESS_MODULES: Record<StaffRole, string[]> = {
  super_admin: [
    "Kasir POS",
    "Konsultasi",
    "Persetujuan Resep",
    "Inventori",
    "Histori Transaksi",
    "Akuntansi",
    "Laporan Keuangan",
    "Tim & Staf",
    "Log Keamanan",
  ],
  accounting_staff: ["Histori Transaksi", "Akuntansi", "Laporan Keuangan"],
  pharmacist: ["Konsultasi", "Persetujuan Resep", "Inventori"],
  cashier_admin: ["Kasir POS", "Inventori"],
};

function formatAuthProviderLabel(provider?: string): string {
  switch ((provider || "").toLowerCase()) {
    case "google":
      return "Google SSO";
    case "hybrid":
      return "Email & Google";
    default:
      return "Email & Password";
  }
}

function formatCreatedAtWIB(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    })
      .format(date)
      .replace(/\./g, ":") + " WIB"
  );
}

const ROLE_META: Record<StaffRole, { label: string; badge: string }> = {
  super_admin: {
    label: "Super Admin / Owner",
    badge: "bg-blue-50 text-[#0B57D0] border border-blue-200/80",
  },
  accounting_staff: {
    label: "Staf Akuntansi Pusat",
    badge: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
  },
  pharmacist: {
    label: "Apoteker",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
  },
  cashier_admin: {
    label: "Kasir / Admin Cabang",
    badge: "bg-slate-100 text-slate-700 border border-slate-200",
  },
};

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;

  const pick = (charset: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return charset[arr[0] % charset.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function StaffManagementPanel() {
  const { user, branches, showToast } = useHopeCare();
  const canResetPassword = user?.role === "super_admin";

  const [staffList, setStaffList] = useState<StaffAccountDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | StaffRole>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffAccountDTO | null>(
    null
  );
  const [copiedField, setCopiedField] = useState<"email" | "phone" | null>(null);

  // Inline reset password state
  const [resetFormOpen, setResetFormOpen] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSavedPassword, setResetSavedPassword] = useState<string | null>(
    null
  );
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);
  const [editRole, setEditRole] = useState<StaffRole>("cashier_admin");
  const [editBranchId, setEditBranchId] = useState<string>("");
  const [savingAccess, setSavingAccess] = useState(false);

  const resetInlinePasswordState = useCallback(() => {
    setResetFormOpen(false);
    setResetNewPassword("");
    setShowResetPassword(false);
    setResetSubmitting(false);
    setResetError("");
    setResetSavedPassword(null);
    setCopiedResetPwd(false);
  }, []);

  const closeStaffDetail = useCallback(() => {
    setSelectedStaff(null);
    resetInlinePasswordState();
  }, [resetInlinePasswordState]);

  const openStaffDetail = useCallback(
    (staff: StaffAccountDTO) => {
      resetInlinePasswordState();
      setEditRole(staff.role);
      setEditBranchId(staff.branchId ?? branches[0]?.id ?? "");
      setSelectedStaff(staff);
    },
    [resetInlinePasswordState, branches]
  );

  const handleUpdateStaffAccess = async (payload: {
    isActive?: boolean;
    role?: StaffRole;
    branchId?: string | null;
  }) => {
    if (!selectedStaff || savingAccess) return;
    setSavingAccess(true);
    try {
      const res = await fetch("/api/staff/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedStaff.id,
          ...payload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal memperbarui akses staf", "error");
        return;
      }
      if (data.user) {
        setSelectedStaff(data.user);
        setEditRole(data.user.role);
        setEditBranchId(data.user.branchId ?? branches[0]?.id ?? "");
      }
      await loadStaff();
      showToast(data.message || "Akses staf berhasil diperbarui.", "success");
    } finally {
      setSavingAccess(false);
    }
  };

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("cashier_admin");
  const [branchId, setBranchId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/staff/users", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStaffList(data.staff || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    if (!modalOpen && !selectedStaff) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        closeStaffDetail();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, selectedStaff, closeStaffDetail]);

  const handleResetStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    const trimmed = resetNewPassword.trim();
    if (trimmed.length < 8) {
      setResetError("Password baru minimal 8 karakter.");
      return;
    }

    setResetError("");
    setResetSubmitting(true);
    try {
      const clientContext = await collectClientDeviceContext();
      const res = await fetch("/api/staff/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffUserId: selectedStaff.id,
          staffName: selectedStaff.name,
          newPassword: resetNewPassword,
          clientContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || "Gagal mereset password akun staf.");
        return;
      }

      setResetSavedPassword(resetNewPassword);
      setResetFormOpen(false);
      setResetNewPassword("");
      setShowResetPassword(false);
      showToast(
        data.message || `Password ${selectedStaff.name} berhasil direset.`,
        "success"
      );
    } catch {
      setResetError("Gagal terhubung ke server reset password.");
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleCopyResetPassword = async () => {
    if (!resetSavedPassword) return;
    try {
      await navigator.clipboard.writeText(resetSavedPassword);
      setCopiedResetPwd(true);
      setTimeout(() => setCopiedResetPwd(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const handleCopyField = async (field: "email" | "phone", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // ignore clipboard error
    }
  };

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.branch?.shortName || "").toLowerCase().includes(q)
      );
    });
  }, [staffList, search, roleFilter]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/staff/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || null,
          password,
          role,
          branchId:
            role === "super_admin" || role === "accounting_staff"
              ? null
              : branchId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menerbitkan akun perusahaan", "error");
        return;
      }

      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setModalOpen(false);
      await loadStaff();
      showToast(data.message, "success");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Unified Full-Width Clean Editorial Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Odoo-lite Unified Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Staf</span>
            </button>

            <div className="relative w-56 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau cabang..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B57D0]"
              />
            </div>

            <select
              aria-label="Filter Peran"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as "all" | StaffRole)}
              className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0B57D0] cursor-pointer"
            >
              <option value="all">Semua Peran</option>
              <option value="super_admin">Super Admin / Owner</option>
              <option value="accounting_staff">Staf Akuntansi Pusat</option>
              <option value="pharmacist">Apoteker</option>
              <option value="cashier_admin">Kasir / Admin Cabang</option>
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              {filteredStaff.length} akun
            </span>
            <button
              type="button"
              onClick={loadStaff}
              title="Refresh daftar staf"
              className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 text-[#0B57D0] transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Clean Airy 4-Column Table */}
        <div className="w-full overflow-x-auto admin-thin-scroll">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-slate-200/80 text-slate-500 text-[11px] font-medium">
                <th className="text-left py-3 px-5 whitespace-nowrap">Staf</th>
                <th className="text-left py-3 px-4 whitespace-nowrap">Peran</th>
                <th className="text-left py-3 px-4 whitespace-nowrap">Cabang</th>
                <th className="text-left py-3 px-5 whitespace-nowrap">Kontak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && staffList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0] mx-auto mb-2" />
                    Memuat daftar staf...
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    Tidak ada akun staf yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((u) => {
                  const meta = ROLE_META[u.role] ?? {
                    label: u.role,
                    badge: "bg-slate-100 text-slate-700 border border-slate-200",
                  };
                  return (
                    <tr
                      key={u.id}
                      onClick={() => openStaffDetail(u)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white font-bold text-[11px] flex items-center justify-center shrink-0 overflow-hidden">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              getInitials(u.name)
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 block truncate">
                              {u.name}
                            </span>
                            <span className="text-[11px] text-slate-500 block truncate">
                              {u.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-700">
                        {u.branch ? u.branch.shortName : "Semua Cabang (Pusat)"}
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap text-slate-600 tabular-nums">
                        {u.phone || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Staff Detail Popup Modal */}
      <AnimatePresence>
        {selectedStaff && (
          <motion.div
            key="staff-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={closeStaffDetail}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: 0.14, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[85dvh] rounded-t-2xl rounded-b-none sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-xs pb-[env(safe-area-inset-bottom)]"
            >
              {/* Mobile drag handle */}
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                <span className="w-10 h-1 rounded-full bg-slate-200" aria-hidden="true" />
              </div>
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-12 h-12 rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden shadow-[0_6px_14px_-6px_rgba(11,87,208,0.45)]">
                    {selectedStaff.avatarUrl ? (
                      <img
                        src={selectedStaff.avatarUrl}
                        alt={selectedStaff.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      getInitials(selectedStaff.name)
                    )}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-slate-900 leading-snug truncate">
                      {selectedStaff.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          (ROLE_META[selectedStaff.role] ?? {
                            badge:
                              "bg-slate-100 text-slate-700 border border-slate-200",
                          }).badge
                        }`}
                      >
                        {(ROLE_META[selectedStaff.role] ?? {
                          label: selectedStaff.role,
                        }).label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          selectedStaff.isActive !== false
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                            : "bg-rose-50 text-rose-700 border border-rose-200/80"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            selectedStaff.isActive !== false
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                        {selectedStaff.isActive !== false ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeStaffDetail}
                  aria-label="Tutup detail staf"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-100 divide-y divide-slate-200/60 overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Email Perusahaan
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900 truncate">
                        {selectedStaff.email}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyField("email", selectedStaff.email)
                        }
                        aria-label="Salin email staf"
                        className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                      >
                        {copiedField === "email" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Nomor HP / WhatsApp
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-900 tabular-nums">
                        {selectedStaff.phone || "—"}
                      </span>
                      {selectedStaff.phone && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyField("phone", selectedStaff.phone!)
                          }
                          aria-label="Salin nomor HP staf"
                          className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                        >
                          {copiedField === "phone" ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-3 flex items-start justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Cabang Penugasan
                    </span>
                    <div className="text-right">
                      <span className="font-semibold text-slate-900 block">
                        {selectedStaff.branch
                          ? selectedStaff.branch.name ||
                            selectedStaff.branch.shortName
                          : "Semua Cabang (Pusat)"}
                      </span>
                      {selectedStaff.branch && (
                        <span className="text-[11px] text-slate-500 block mt-0.5 leading-snug">
                          {selectedStaff.branch.code}
                          {selectedStaff.branch.address
                            ? ` · ${selectedStaff.branch.address}`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Metode Login
                    </span>
                    <span className="font-medium text-slate-800">
                      {formatAuthProviderLabel(selectedStaff.authProvider)}
                    </span>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">
                      Tanggal Terdaftar
                    </span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {formatCreatedAtWIB(selectedStaff.createdAt)}
                    </span>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 shrink-0">ID Akun</span>
                    <code className="font-mono text-[11px] text-slate-700 truncate">
                      {selectedStaff.id}
                    </code>
                  </div>
                </div>

                {/* Access Modules */}
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Akses Modul Portal Internal
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(ROLE_ACCESS_MODULES[selectedStaff.role] ?? []).map(
                      (mod) => (
                        <span
                          key={mod}
                          className="px-2.5 py-1 rounded-full bg-blue-50/70 text-[#0B57D0] border border-blue-200/60 text-[11px] font-medium"
                        >
                          {mod}
                        </span>
                      )
                    )}
                  </div>
                </div>

                {/* Access Management (Offboarding & Role/Branch Update) — Super Admin only, not self */}
                {user?.role === "super_admin" && selectedStaff.id !== user.id && (
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h5 className="font-bold text-slate-900 text-xs">
                          Kelola Role &amp; Status Akun
                        </h5>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Perubahan role, cabang, atau penonaktifan otomatis mencabut sesi aktif staf.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingAccess}
                        onClick={() =>
                          handleUpdateStaffAccess({
                            isActive: selectedStaff.isActive === false,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer shrink-0 disabled:opacity-50 ${
                          selectedStaff.isActive === false
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                            : "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                        }`}
                      >
                        {selectedStaff.isActive === false
                          ? "Aktifkan Kembali"
                          : "Nonaktifkan Akun"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as StaffRole)}
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                      >
                        <option value="pharmacist">Apoteker</option>
                        <option value="cashier_admin">Kasir / Admin Cabang</option>
                        <option value="accounting_staff">Staf Akuntansi Pusat</option>
                        <option value="super_admin">Super Admin / Owner</option>
                      </select>

                      {editRole !== "super_admin" && editRole !== "accounting_staff" && (
                        <select
                          value={editBranchId}
                          onChange={(e) => setEditBranchId(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                        >
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.shortName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={
                          savingAccess ||
                          (editRole === selectedStaff.role &&
                            ((editRole === "super_admin" ||
                              editRole === "accounting_staff") ||
                              editBranchId === (selectedStaff.branchId ?? "")))
                        }
                        onClick={() =>
                          handleUpdateStaffAccess({
                            role: editRole,
                            branchId:
                              editRole === "super_admin" ||
                              editRole === "accounting_staff"
                                ? null
                                : editBranchId,
                          })
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                      >
                        Simpan Perubahan Akses
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Reset Password Panel */}
                {canResetPassword && resetFormOpen && (
                  <form
                    onSubmit={handleResetStaffPassword}
                    className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3"
                  >
                    <div>
                      <h5 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#0B57D0]" />
                        <span>Reset Password Staf</span>
                      </h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Perubahan akan langsung tercatat di Log Keamanan.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showResetPassword ? "text" : "password"}
                          required
                          minLength={8}
                          value={resetNewPassword}
                          onChange={(e) => {
                            setResetNewPassword(e.target.value);
                            if (resetError) setResetError("");
                          }}
                          placeholder="Password baru (min. 8 karakter)"
                          className="w-full pl-3 pr-9 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-mono text-xs focus:outline-none focus:border-[#0B57D0]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPassword((v) => !v)}
                          aria-label={
                            showResetPassword
                              ? "Sembunyikan password"
                              : "Tampilkan password"
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showResetPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setResetNewPassword(generateStrongPassword(12));
                          setShowResetPassword(true);
                          setResetError("");
                        }}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-[#0B57D0]/40 text-slate-700 hover:text-[#0B57D0] font-semibold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Generate</span>
                      </button>
                    </div>

                    {resetError && (
                      <p className="text-[11px] font-medium text-rose-600">
                        {resetError}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setResetFormOpen(false);
                          setResetNewPassword("");
                          setResetError("");
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={resetSubmitting}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        {resetSubmitting && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        <span>Simpan Password</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* One-time Temporary Password Success Banner */}
                {resetSavedPassword && (
                  <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Password sementara berhasil diperbarui</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-emerald-200/80 px-3 py-2">
                      <code className="font-mono text-xs font-bold text-slate-900 select-all break-all">
                        {resetSavedPassword}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyResetPassword}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        {copiedResetPwd ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Salin Password</span>
                          </>
                        )}
                      </button>
                    </div>

                    <p className="text-[11px] text-amber-800 flex items-start gap-1.5 leading-snug">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Segera salin dan kirimkan ke staf. Password ini hanya
                        ditampilkan sekali dan tidak akan muncul lagi setelah
                        modal ditutup.
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  {canResetPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetSavedPassword(null);
                        setResetError("");
                        setResetFormOpen((v) => !v);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#0B57D0]/40 text-slate-700 hover:text-[#0B57D0] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Reset Password</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={closeStaffDetail}
                  className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold transition cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create New Staff Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            key="create-staff-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: 0.14, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[85dvh] rounded-t-2xl rounded-b-none sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col text-xs pb-[env(safe-area-inset-bottom)]"
            >
              {/* Mobile drag handle */}
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                <span className="w-10 h-1 rounded-full bg-slate-200" aria-hidden="true" />
              </div>
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-2xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      Terbitkan Akun Staf Baru
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Buat akses login resmi untuk tim internal HopeCare.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup modal tambah staf"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateStaff} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Nama Lengkap &amp; Gelar *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="apt. Budi Santoso, S.Farm."
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Email Perusahaan *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@hopecare.id"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Password Awal (min. 8) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Nomor HP / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Peran / Wewenang *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as StaffRole)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                  >
                    <option value="pharmacist">Apoteker Cabang</option>
                    <option value="cashier_admin">Kasir / Admin Toko</option>
                    <option value="accounting_staff">Staf Akuntansi Pusat</option>
                    <option value="super_admin">Super Admin / Owner</option>
                  </select>
                </div>

                {role !== "super_admin" && role !== "accounting_staff" && (
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1.5">
                      Cabang Penugasan *
                    </label>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-[#0B57D0]"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Terbitkan Akun</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
