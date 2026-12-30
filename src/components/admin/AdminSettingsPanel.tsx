"use client";

import React, { useEffect, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  UserRound,
  Lock,
  Palette,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Save,
  Sparkles,
  Rows3,
  Mail,
  ShieldCheck,
  MapPin,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { ADMIN_PANEL_TRANSITION, IOS_SPRING_PILL } from "@/lib/admin-motion";
import type { AuthUserDTO } from "@/types/hopecare";

export type AdminThemePreset = "clay-diorama" | "clay-clean" | "dark-clay";
export type AdminSurfaceStyle = "clay" | "flat";
export type AdminTableDensity = "compact" | "comfortable";

interface AdminSettingsPanelProps {
  user: AuthUserDTO;
  adminTheme: AdminThemePreset;
  onAdminThemeChange: (theme: AdminThemePreset) => void;
  surfaceStyle: AdminSurfaceStyle;
  onSurfaceStyleChange: (style: AdminSurfaceStyle) => void;
  tableDensity: AdminTableDensity;
  onTableDensityChange: (density: AdminTableDensity) => void;
  onLogout: () => void;
  loggingOut: boolean;
}

type SettingsTab = "profile" | "password" | "appearance";

const ROLE_DISPLAY: Record<string, string> = {
  super_admin: "Super Admin / Owner",
  accounting_staff: "Staf Akuntansi Pusat",
  pharmacist: "Apoteker SIPA",
  cashier_admin: "Kasir & Admin Toko",
};

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}

const THEME_OPTIONS: Array<{
  id: AdminThemePreset;
  title: string;
  description: string;
}> = [
  {
    id: "clay-clean",
    title: "Clean Ice Clay (Default)",
    description:
      "Latar biru pastel lembut tanpa gambar wallpaper untuk fokus maksimal.",
  },
  {
    id: "clay-diorama",
    title: "Clay Diorama HopeCare",
    description:
      "Latar ilustrasi bukit, pohon, dan apotek 3D clay seperti halaman depan.",
  },
  {
    id: "dark-clay",
    title: "Mode Gelap (Night Slate)",
    description: "Tema gelap elegan yang nyaman di mata saat shift malam.",
  },
];

export function AdminSettingsPanel({
  user,
  adminTheme,
  onAdminThemeChange,
  surfaceStyle,
  onSurfaceStyleChange,
  tableDensity,
  onTableDensityChange,
  onLogout,
  loggingOut,
}: AdminSettingsPanelProps) {
  const { setAuthenticatedUser, showToast } = useHopeCare();
  const [activeSubTab, setActiveSubTab] = useState<SettingsTab>("profile");

  // Profile form
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [hasPassword, setHasPassword] = useState(Boolean(user.hasPassword));

  useEffect(() => {
    setName(user.name || "");
    setPhone(user.phone || "");
    setHasPassword(Boolean(user.hasPassword));
  }, [user.name, user.phone, user.hasPassword]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast("Nama lengkap minimal 2 karakter", "error");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan profil", "error");
        return;
      }
      if (data.user) {
        setAuthenticatedUser(data.user);
      }
      showToast("Profil akun berhasil diperbarui", "success");
    } catch {
      showToast("Gagal terhubung ke server", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPassword && !currentPassword) {
      showToast("Masukkan kata sandi saat ini", "error");
      return;
    }
    if (newPassword.length < 6) {
      showToast("Kata sandi baru minimal 6 karakter", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Konfirmasi kata sandi tidak cocok", "error");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: hasPassword ? currentPassword : undefined,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memperbarui kata sandi", "error");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setHasPassword(true);
      showToast(data.message || "Kata sandi berhasil diperbarui", "success");
    } catch {
      showToast("Gagal terhubung ke server", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs (Soft Pill Segmented Control) */}
      <LayoutGroup id="settings-subtabs">
        <div
          role="tablist"
          aria-label="Pengaturan Akun"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-none"
        >
          {(
            [
              { id: "profile", label: "Profil Saya", icon: UserRound },
              { id: "password", label: "Ubah Password", icon: Lock },
              { id: "appearance", label: "Tampilan & Tema", icon: Palette },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.975 }}
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 font-medium"
                    : "text-slate-600 font-normal hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="settings-subtab-pill"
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
                <span className="relative z-10">{tab.label}</span>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* SUB-TAB 1: PROFIL SAYA */}
      {activeSubTab === "profile" && (
        <motion.div
          key="settings-profile"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="space-y-4 max-w-3xl"
        >
          {/* Identity Summary Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-wrap items-center gap-4">
            <div className="w-16 h-16 rounded-full p-[3px] bg-gradient-to-tr from-[#0B57D0] via-[#3B82F6] to-[#60A5FA] shrink-0 shadow-[0_10px_20px_-8px_rgba(11,87,208,0.45)]">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#2563EB] to-[#0B57D0] text-white flex items-center justify-center font-extrabold text-lg ring-2 ring-white overflow-hidden">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  getInitials(user.name)
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                {user.name}
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0B57D0] border border-blue-200/70 text-[11px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  {ROLE_DISPLAY[user.role] || user.role}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                  <MapPin className="w-3 h-3 text-[#0B57D0]" />
                  {user.branch ? user.branch.shortName : "Lintas Cabang (Pusat)"}
                </span>
              </div>
            </div>
          </div>

          {/* Editable Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">Informasi Biodata</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbarui nama tampilan dan nomor kontak resmi akun internal Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                  No. HP / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                Email Resmi (Tidak dapat diubah)
              </label>
              <input
                type="email"
                value={user.email}
                readOnly
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-500 cursor-not-allowed"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>

          {/* Logout Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Keluar dari Sesi</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Akhiri sesi aktif portal internal Anda pada perangkat ini.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>Logout dari Akun</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* SUB-TAB 2: UBAH PASSWORD */}
      {activeSubTab === "password" && (
        <motion.div
          key="settings-password"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="max-w-xl"
        >
          <form
            onSubmit={handleSavePassword}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {hasPassword ? "Ubah Kata Sandi" : "Buat Kata Sandi Akun"}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Gunakan minimal 6 karakter kombinasi huruf dan angka agar akun tetap aman.
              </p>
            </div>

            {hasPassword && (
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                  Kata Sandi Saat Ini
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label="Tampilkan kata sandi saat ini"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showCurrentPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  aria-label="Tampilkan kata sandi baru"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNewPw ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0B57D0]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label="Tampilkan konfirmasi kata sandi"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirmPw ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
              >
                {savingPassword ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Simpan Password</span>
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* SUB-TAB 3: TAMPILAN & TEMA */}
      {activeSubTab === "appearance" && (
        <motion.div
          key="settings-appearance"
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ADMIN_PANEL_TRANSITION}
          className="space-y-4 max-w-4xl"
        >
          {/* Theme Picker */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Tema Latar Dashboard</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih suasana visual portal internal HopeCare sesuai kenyamanan kerja Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {THEME_OPTIONS.map((opt) => {
                const active = adminTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAdminThemeChange(opt.id)}
                    className={`text-left rounded-2xl border-2 overflow-hidden transition cursor-pointer ${
                      active
                        ? "border-[#0B57D0] shadow-[0_12px_24px_-12px_rgba(11,87,208,0.35)]"
                        : "border-slate-200 hover:border-[#0B57D0]/40"
                    }`}
                  >
                    <div className="h-28 relative overflow-hidden">
                      {opt.id === "clay-diorama" && (
                        <>
                          <img
                            src="/images/cta.webp"
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-cover object-bottom"
                          />
                          <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-transparent" />
                        </>
                      )}
                      {opt.id === "clay-clean" && (
                        <div className="w-full h-full clay-canvas flex items-center justify-center p-4">
                          <div className="w-full h-14 rounded-xl bg-white/90 border border-white shadow-sm" />
                        </div>
                      )}
                      {opt.id === "dark-clay" && (
                        <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#0B1220] to-[#172554] flex items-center justify-center p-4">
                          <div className="w-full h-14 rounded-xl bg-slate-800/90 border border-slate-600/60 px-3 flex flex-col justify-center gap-1.5">
                            <span className="w-16 h-2 rounded-full bg-slate-200/90" />
                            <span className="w-24 h-1.5 rounded-full bg-blue-400/80" />
                          </div>
                        </div>
                      )}

                      {active && (
                        <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#0B57D0] text-white flex items-center justify-center shadow-sm">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 bg-white">
                      <p className="text-xs font-bold text-slate-900">{opt.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Ergonomics & Surface Preferences */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Kenyamanan Visual &amp; Permukaan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Sesuaikan kedalaman bayangan kartu dan kepadatan baris tabel sesuai preferensi Anda.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {/* Gaya Permukaan Kartu */}
              <div className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Gaya Permukaan Kartu
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pilih efek 3D Claymorphism yang lembut atau datar minimalis.
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 shrink-0 self-start sm:self-auto">
                  {(
                    [
                      { id: "clay", label: "3D Claymorphism" },
                      { id: "flat", label: "Datar Minimalis" },
                    ] as const
                  ).map((opt) => {
                    const active = surfaceStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSurfaceStyleChange(opt.id)}
                        className={`px-3 py-1.5 rounded-full text-[11px] transition cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kepadatan Tabel & Daftar */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
                    <Rows3 className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Kepadatan Tabel &amp; Daftar
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Mode lega memberi jarak ekstra antar baris agar nyaman dibaca lama.
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80 shrink-0 self-start sm:self-auto">
                  {(
                    [
                      { id: "compact", label: "Standar (Padat)" },
                      { id: "comfortable", label: "Lega" },
                    ] as const
                  ).map((opt) => {
                    const active = tableDensity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onTableDensityChange(opt.id)}
                        className={`px-3 py-1.5 rounded-full text-[11px] transition cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80"
                            : "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
