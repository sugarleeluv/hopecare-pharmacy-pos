"use client";

import React, { useState, useEffect, useCallback } from "react";
import { UserPlus, ShieldCheck, RefreshCw, Loader2, Check } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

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
  role: StaffRole;
  branchId?: string | null;
  branch?: { id: string; code: string; shortName: string } | null;
  createdAt: string;
}

const ROLE_META: Record<
  StaffRole,
  { label: string; badge: string; duties: string }
> = {
  super_admin: {
    label: "Super Admin / Owner",
    badge: "bg-[#0B57D0] text-white",
    duties: "Konsolidasi Akuntansi, Audit Lintas Cabang, & Provisioning Akun Staff",
  },
  accounting_staff: {
    label: "Staf Akuntansi Pusat",
    badge: "bg-indigo-100 text-indigo-800",
    duties: "Entri Jurnal, Utang PBF, Bagan Akun (COA), & Laporan Keuangan SAK EMKM Lintas Cabang",
  },
  pharmacist: {
    label: "Apoteker SIPA",
    badge: "bg-emerald-100 text-emerald-800",
    duties: "Telefarmasi Live Chat, Verifikasi & Approve Resep Obat Keras (Rx), Cek Stok Cabang",
  },
  cashier_admin: {
    label: "Kasir / Admin Cabang",
    badge: "bg-blue-100 text-blue-800",
    duties: "POS Walk-in, Antrean Web, & Inventori Restock Cabang Sendiri",
  },
};

export function StaffManagementPanel() {
  const { branches, showToast } = useHopeCare();

  const [staffList, setStaffList] = useState<StaffAccountDTO[]>([]);
  const [loading, setLoading] = useState(false);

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
          branchId: role === "super_admin" || role === "accounting_staff" ? null : branchId,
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
      await loadStaff();
      showToast(data.message, "success");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">
            Daftar Akun Staf
          </h3>
        </div>
        <button
          type="button"
          onClick={loadStaff}
          className="p-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] text-[#0B57D0] transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Staff Accounts Table */}
        <div className="lg:col-span-8 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0B57D0]" />
              Daftar Akun Resmi Perusahaan ({staffList.length} Akun)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-slate-900 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Nama &amp; Email Perusahaan</th>
                  <th className="p-3.5">Role &amp; Kewenangan (SoD)</th>
                  <th className="p-3.5">Cabang Penugasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((u) => {
                  const meta = ROLE_META[u.role] ?? {
                    label: u.role,
                    badge: "bg-slate-100 text-slate-700",
                    duties: "Staf Internal HopeCare",
                  };
                  return (
                    <tr key={u.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="p-3.5">
                        <span className="font-extrabold text-slate-900 block">{u.name}</span>
                        <span className="font-mono text-[11px] text-[#0B57D0]">{u.email}</span>
                      </td>
                      <td className="p-3.5 space-y-1">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        <p className="text-[10px] text-slate-500 leading-snug max-w-xs">
                          {meta.duties}
                        </p>
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">
                        {u.branch ? `${u.branch.shortName} (${u.branch.code})` : "Semua Cabang (Pusat)"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Provision New Staff Account Form */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#0B57D0] text-white flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-black text-slate-900 text-sm">
                Terbitkan Akun Staff Baru
              </h4>
              <p className="text-[11px] text-slate-500">
                Buat akun login resmi untuk staf cabang
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-900 block mb-1">Nama Lengkap &amp; Gelar *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: apt. Budi Santoso, S.Farm."
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-medium"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">Email Perusahaan *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@hopecare.id"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-mono"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">Password Awal (min. 8 karakter) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contoh: StaffCabang#2026"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">Nomor HP / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900"
              />
            </div>

            <div>
              <label className="font-bold text-slate-900 block mb-1">Role / Wewenang *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-bold"
              >
                <option value="pharmacist">Apoteker Cabang (SIPA - Chat &amp; Resep Rx)</option>
                <option value="cashier_admin">Kasir / Admin Toko (POS &amp; Inventori Cabang)</option>
                <option value="accounting_staff">Staf Akuntansi Pusat (Akuntansi &amp; Laporan SAK EMKM)</option>
                <option value="super_admin">Super Admin / Owner (Konsolidasi &amp; Semua Cabang)</option>
              </select>
            </div>

            {role !== "super_admin" && role !== "accounting_staff" && (
              <div>
                <label className="font-bold text-slate-900 block mb-1">Cabang Penugasan *</label>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-900 font-semibold"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-extrabold text-xs shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Terbitkan Akun Perusahaan</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
