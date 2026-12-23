"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  Receipt,
  LogOut,
  Camera,
  KeyRound,
  CheckCircle2,
  Mail,
  Phone,
  Loader2,
  PackageSearch,
  ShoppingBag,
  Store,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import { getDeliveryMethodLabel } from "@/lib/shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ProfileTab = "biodata" | "transactions";

interface CustomerTransactionItem {
  id: string;
  productName: string;
  qty: number;
  unitSellPrice: number;
  lineTotal: number;
}

interface CustomerTransaction {
  id: string;
  invoiceNumber: string;
  channel: string;
  deliveryMethod: string;
  shippingFee: number;
  shippingAddress?: string | null;
  paymentMethod: string;
  status: string;
  totalSales: number;
  createdAt: string;
  branch?: {
    shortName: string;
    name: string;
  } | null;
  items: CustomerTransactionItem[];
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "success" | "warning" | "info" | "danger" }
> = {
  completed: { label: "Selesai", variant: "success" },
  COMPLETED: { label: "Selesai", variant: "success" },
  pending: { label: "Menunggu", variant: "warning" },
  PENDING: { label: "Menunggu", variant: "warning" },
  processing: { label: "Diproses", variant: "info" },
  cancelled: { label: "Dibatalkan", variant: "danger" },
};

export function CustomerProfileView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loadingAuth, refreshAuth, logout, showToast } = useHopeCare();

  const initialTab: ProfileTab =
    searchParams.get("tab") === "transactions" ? "transactions" : "biodata";
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);

  // Biodata & Contact form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Avatar upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Password modal state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // Logout confirmation dialog
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Transaction list state
  const [transactions, setTransactions] = useState<CustomerTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txLoaded, setTxLoaded] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "transactions") {
      setActiveTab("transactions");
    } else if (tabParam === "biodata") {
      setActiveTab("biodata");
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setPhone(user.phone ?? "");
    }
  }, [user]);

  const loadTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const res = await fetch("/api/transactions", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setTransactions(data.transactions || []);
      }
    } catch {
      // Keep empty state silently
    } finally {
      setLoadingTx(false);
      setTxLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "transactions" && user && !txLoaded) {
      void loadTransactions();
    }
  }, [activeTab, user, txLoaded, loadTransactions]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");

    if (name.trim().length < 2) {
      setProfileError("Nama lengkap minimal 2 karakter.");
      return;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone && trimmedPhone.replace(/\D/g, "").length < 8) {
      setProfileError("Nomor HP / WhatsApp minimal 8 digit.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: trimmedPhone || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileError(data.error || "Gagal menyimpan profil.");
        return;
      }

      await refreshAuth();
      showToast("Biodata dan kontak berhasil disimpan.", "success");
    } catch {
      setProfileError("Gagal terhubung ke server.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      showToast("Format foto hanya mendukung JPG, JPEG, atau PNG.", "error");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showToast("Ukuran foto maksimal 2 MB.", "error");
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal mengunggah foto profil.", "error");
        return;
      }

      await refreshAuth();
      showToast("Foto profil berhasil diperbarui.", "success");
    } catch {
      showToast("Gagal terhubung saat mengunggah foto.", "error");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (user?.hasPassword && !currentPassword) {
      setPasswordError("Kata sandi saat ini wajib diisi.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: user?.hasPassword ? currentPassword : undefined,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(data.error || "Gagal menyimpan kata sandi.");
        return;
      }

      await refreshAuth();
      showToast(data.message || "Kata sandi berhasil diperbarui.", "success");
      setPasswordModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setPasswordError("Gagal terhubung ke server.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutDialogOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  if (loadingAuth && !user) {
    return (
      <main className="flex-1 bg-[#F4F9FC] py-16 px-4 flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <Loader2 className="w-4 h-4 animate-spin text-[#0077B6]" />
          <span>Memuat profil akun...</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const isEmailVerified =
    user.authProvider === "google" || user.authProvider === "hybrid";

  return (
    <main className="flex-1 bg-[#F4F9FC] py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* LEFT SIDEBAR (Tokopedia-style Account Menu) */}
          <aside className="w-full lg:w-[260px] shrink-0 space-y-4">
            <Card className="rounded-2xl border-[#E2E8F0] shadow-xs overflow-hidden">
              <CardContent className="p-4 space-y-4">
                {/* Summary */}
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#0B2545] text-white font-bold text-sm flex items-center justify-center overflow-hidden border border-[#E2E8F0] shrink-0">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0B2545] truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {user.email}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Sidebar Nav */}
                <nav aria-label="Menu Profil Akun" className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("biodata")}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                      activeTab === "biodata"
                        ? "bg-[#F4F9FC] text-[#0077B6] border border-[#0077B6]/20"
                        : "text-[#475569] hover:bg-[#F4F9FC] hover:text-[#0B2545]"
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Profil Saya</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("transactions")}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                      activeTab === "transactions"
                        ? "bg-[#F4F9FC] text-[#0077B6] border border-[#0077B6]/20"
                        : "text-[#475569] hover:bg-[#F4F9FC] hover:text-[#0B2545]"
                    }`}
                  >
                    <Receipt className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Daftar Transaksi</span>
                  </button>

                  <Link
                    href="/prescription-chat"
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#475569] hover:bg-[#F4F9FC] hover:text-[#0B2545] transition-colors"
                  >
                    <PackageSearch
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Chat &amp; Resep Apoteker</span>
                  </Link>

                  <Link
                    href="/lacak-pesanan"
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#475569] hover:bg-[#F4F9FC] hover:text-[#0B2545] transition-colors"
                  >
                    <PackageSearch
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Lacak Pesanan</span>
                  </Link>

                  <Separator className="my-2" />

                  <button
                    type="button"
                    onClick={() => setLogoutDialogOpen(true)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Keluar (Logout)</span>
                  </button>
                </nav>
              </CardContent>
            </Card>
          </aside>

          {/* RIGHT MAIN PANEL */}
          <section className="flex-1 min-w-0 w-full">
            <Card className="rounded-2xl border-[#E2E8F0] shadow-xs overflow-hidden">
              {/* Top Navigation Tabs */}
              <div className="border-b border-[#E2E8F0] bg-white px-5 sm:px-6 flex items-center gap-6 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab("biodata")}
                  className={`py-3.5 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === "biodata"
                      ? "border-[#0077B6] text-[#0077B6]"
                      : "border-transparent text-[#64748B] hover:text-[#0B2545]"
                  }`}
                >
                  Biodata Diri
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("transactions")}
                  className={`py-3.5 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === "transactions"
                      ? "border-[#0077B6] text-[#0077B6]"
                      : "border-transparent text-[#64748B] hover:text-[#0B2545]"
                  }`}
                >
                  Daftar Transaksi
                </button>
              </div>

              {/* TAB CONTENT */}
              <CardContent className="p-5 sm:p-7">
                {activeTab === "biodata" ? (
                  <div className="flex flex-col md:flex-row gap-7 items-start">
                    {/* Left Column: Avatar Card + Password + Logout */}
                    <div className="w-full md:w-[250px] shrink-0 space-y-3">
                      <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F4F9FC]/60 space-y-3.5 text-center">
                        <div className="w-40 h-40 mx-auto rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden flex items-center justify-center shadow-2xs">
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-full h-full bg-[#0B2545] text-white flex items-center justify-center text-3xl font-extrabold">
                              {initials}
                            </div>
                          )}
                        </div>

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={handleAvatarChange}
                          className="hidden"
                        />

                        <Button
                          type="button"
                          variant="outline"
                          disabled={uploadingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full h-10 rounded-xl font-bold text-xs"
                        >
                          {uploadingAvatar ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Camera className="w-4 h-4" />
                          )}
                          <span>
                            {uploadingAvatar ? "Mengunggah..." : "Pilih Foto"}
                          </span>
                        </Button>

                        <p className="text-[11px] text-[#64748B] leading-relaxed text-left">
                          Besar file: maksimum 2 MB. Ekstensi file yang
                          diperbolehkan: <strong>.JPG .JPEG .PNG</strong>
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setPasswordError("");
                          setPasswordModalOpen(true);
                        }}
                        className="w-full h-10 rounded-xl font-semibold text-xs justify-start"
                      >
                        <KeyRound
                          className="w-4 h-4 text-[#0077B6]"
                          aria-hidden="true"
                        />
                        <span>
                          {user.hasPassword
                            ? "Ubah Kata Sandi"
                            : "Buat Kata Sandi"}
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="destructiveSoft"
                        onClick={() => setLogoutDialogOpen(true)}
                        className="w-full h-10 rounded-xl font-semibold text-xs justify-start"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Keluar / Logout</span>
                      </Button>
                    </div>

                    {/* Right Column: Biodata Diri & Kontak */}
                    <form
                      onSubmit={handleSaveProfile}
                      className="flex-1 w-full space-y-6"
                    >
                      {profileError && (
                        <div
                          role="alert"
                          className="p-3 rounded-xl bg-[#FEE2E2]/80 border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-start gap-2"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{profileError}</span>
                        </div>
                      )}

                      {/* Section 1: Ubah Biodata Diri */}
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-sm font-bold text-[#0B2545]">
                            Ubah Biodata Diri
                          </h2>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            Nama lengkap ini digunakan pada label pengiriman dan
                            verifikasi resep apoteker.
                          </p>
                        </div>

                        <div className="grid sm:grid-cols-[140px_1fr] items-center gap-2 sm:gap-4">
                          <Label
                            htmlFor="profile-name"
                            className="text-[#475569] font-medium"
                          >
                            Nama Lengkap
                          </Label>
                          <Input
                            id="profile-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Nama lengkap Anda"
                            className="max-w-md"
                          />
                        </div>
                      </div>

                      <Separator />

                      {/* Section 2: Ubah Kontak */}
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-sm font-bold text-[#0B2545]">
                            Ubah Kontak
                          </h2>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            Pastikan nomor HP / WhatsApp aktif untuk konfirmasi
                            pesanan dan pengiriman instan.
                          </p>
                        </div>

                        <div className="grid sm:grid-cols-[140px_1fr] items-center gap-2 sm:gap-4">
                          <span className="text-xs font-medium text-[#475569]">
                            Email
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2545]">
                              <Mail
                                className="w-3.5 h-3.5 text-[#0077B6]"
                                aria-hidden="true"
                              />
                              {user.email}
                            </span>
                            {isEmailVerified && (
                              <Badge variant="success" className="text-[10px]">
                                <CheckCircle2
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                Terverifikasi
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-[140px_1fr] items-start gap-2 sm:gap-4">
                          <Label
                            htmlFor="profile-phone"
                            className="text-[#475569] font-medium sm:pt-2.5"
                          >
                            Nomor HP / WA
                          </Label>
                          <div className="space-y-1.5 max-w-md w-full">
                            <div className="relative">
                              <Phone
                                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <Input
                                id="profile-phone"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="08xxxxxxxxxx"
                                className="pl-10"
                              />
                            </div>
                            {!user.phone && (
                              <p className="text-[11px] text-[#64748B]">
                                Belum ada nomor HP tersimpan. Tambahkan nomor
                                WhatsApp Anda.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center gap-3">
                        <Button
                          type="submit"
                          variant="cta"
                          size="lg"
                          disabled={savingProfile}
                          className="rounded-xl font-bold px-6"
                        >
                          {savingProfile && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          <span>
                            {savingProfile
                              ? "Menyimpan..."
                              : "Simpan Perubahan"}
                          </span>
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : (
                  /* TAB 2: DAFTAR TRANSAKSI */
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-[#0B2545]">
                          Riwayat Pesanan Anda
                        </h2>
                        <p className="text-xs text-[#64748B]">
                          Daftar transaksi obat &amp; alat kesehatan pada akun{" "}
                          {user.email}.
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link href="/lacak-pesanan">
                          <PackageSearch className="w-3.5 h-3.5" />
                          <span>Lacak Invoice</span>
                        </Link>
                      </Button>
                    </div>

                    {loadingTx ? (
                      <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#64748B]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0077B6]" />
                        <span>Memuat daftar transaksi...</span>
                      </div>
                    ) : transactions.length === 0 ? (
                      <div className="py-14 text-center space-y-3 bg-[#F4F9FC]/60 rounded-2xl border border-[#E2E8F0]">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E8F0] text-[#64748B] flex items-center justify-center mx-auto">
                          <ShoppingBag className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-[#0B2545]">
                            Belum Ada Transaksi
                          </p>
                          <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                            Pesanan yang Anda lakukan setelah login akan muncul
                            di halaman ini.
                          </p>
                        </div>
                        <Button asChild variant="cta" size="sm">
                          <Link href="/katalog">Mulai Belanja Obat</Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {transactions.map((tx) => {
                          const badge = STATUS_BADGE[tx.status] ?? {
                            label: tx.status,
                            variant: "info" as const,
                          };
                          return (
                            <div
                              key={tx.id}
                              className="p-4 rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#CBD5E1] transition-colors space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[#0B2545] tabular-nums">
                                    {tx.invoiceNumber}
                                  </span>
                                  <span className="text-[#CBD5E1]">|</span>
                                  <span className="inline-flex items-center gap-1 text-[#475569]">
                                    <Store
                                      className="w-3.5 h-3.5 text-[#0077B6]"
                                      aria-hidden="true"
                                    />
                                    {tx.branch?.shortName ?? "Cabang"}
                                  </span>
                                  <span className="text-[#64748B] text-[11px]">
                                    {formatDateTimeWIB(tx.createdAt)}
                                  </span>
                                  <Badge variant="info" className="text-[10px]">
                                    {getDeliveryMethodLabel(tx.deliveryMethod)} &bull;{" "}
                                    {tx.shippingFee === 0
                                      ? "Rp 0"
                                      : formatIDR(tx.shippingFee)}
                                  </Badge>
                                  <Badge variant="secondary" className="text-[10px]">
                                    {tx.paymentMethod.toUpperCase() === "CASH" ||
                                    tx.paymentMethod.toUpperCase() === "CASH_COUNTER"
                                      ? "Cash / Tunai"
                                      : tx.paymentMethod.toUpperCase() === "QRIS"
                                      ? "QRIS"
                                      : tx.paymentMethod.toUpperCase()}
                                  </Badge>
                                </div>
                                <Badge variant={badge.variant}>
                                  {badge.label}
                                </Badge>
                              </div>

                              <Separator />

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-1 text-xs text-[#475569]">
                                  {tx.items.slice(0, 3).map((item) => (
                                    <p key={item.id}>
                                      <strong className="text-[#0B2545]">
                                        {item.productName}
                                      </strong>{" "}
                                      &times; {item.qty}
                                    </p>
                                  ))}
                                  {tx.items.length > 3 && (
                                    <p className="text-[11px] text-[#64748B]">
                                      +{tx.items.length - 3} produk lainnya
                                    </p>
                                  )}
                                </div>
                                <div className="sm:text-right shrink-0">
                                  <p className="text-[11px] text-[#64748B]">
                                    Total Belanja
                                  </p>
                                  <p className="text-sm font-extrabold text-[#0B2545] tabular-nums">
                                    {formatIDR(tx.totalSales)}
                                  </p>
                                </div>
                              </div>
                              <p className="text-[11px] font-medium text-amber-800 bg-amber-50/80 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                                Kebijakan Transaksi: Barang yang sudah di beli tidak dapat di kembalikan.
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>

      {/* PASSWORD MODAL (CREATE OR CHANGE) */}
      <Dialog open={passwordModalOpen} onOpenChange={setPasswordModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[#0B2545] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0077B6]" />
              <span>
                {user.hasPassword ? "Ubah Kata Sandi" : "Buat Kata Sandi"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#475569]">
              {user.hasPassword
                ? "Masukkan kata sandi saat ini dan kata sandi baru akun Anda."
                : "Anda masuk menggunakan Google SSO. Buat kata sandi agar juga bisa masuk lewat Email & Kata Sandi."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {passwordError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEE2E2]/80 border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
              >
                {passwordError}
              </div>
            )}

            {user.hasPassword && (
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Kata Sandi Saat Ini</Label>
                <Input
                  id="current-password"
                  type={showPasswords ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-password">Kata Sandi Baru</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPasswords ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B2545]"
                >
                  {showPasswords ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Konfirmasi Kata Sandi</Label>
              <Input
                id="confirm-password"
                type={showPasswords ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="cta" disabled={savingPassword}>
                {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan Kata Sandi</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* LOGOUT CONFIRMATION DIALOG */}
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Keluar dari Akun HopeCare?</AlertDialogTitle>
            <AlertDialogDescription>
              Sesi akun Anda akan diakhiri di perangkat ini. Anda dapat masuk
              kembali kapan saja dengan Email atau Google.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loggingOut}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={loggingOut}
              onClick={handleConfirmLogout}
            >
              {loggingOut && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Ya, Keluar</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
