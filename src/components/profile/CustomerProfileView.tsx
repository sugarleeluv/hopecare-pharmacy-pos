"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Camera,
  KeyRound,
  CheckCircle2,
  Mail,
  Phone,
  Loader2,
  ShoppingBag,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  FileText,
  Download,
  PackageCheck,
  LogOut,
  RefreshCw,
  Store,
  Pill,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { formatIDR, formatDateTimeWIB } from "@/lib/format";
import {
  exportCustomerInvoicePdf,
  getInvoicePaymentLabel,
  resolveInvoiceItemTotal,
  type CustomerInvoiceData,
} from "@/lib/pdf-invoice";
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
import {
  CustomerAccountSidebar,
  type CustomerProfileTab,
} from "./CustomerAccountSidebar";
import { CustomerInvoiceModal } from "./CustomerInvoiceModal";
import { OrderTrackingView } from "@/components/orders/OrderTrackingView";
import { PrescriptionChatPageView } from "@/components/chat/PrescriptionChatPageView";

interface CustomerTransaction extends CustomerInvoiceData {
  channel: string;
}

const STATUS_META: Record<string, { label: string; textClass: string }> = {
  completed: { label: "Selesai", textClass: "text-emerald-600" },
  COMPLETED: { label: "Selesai", textClass: "text-emerald-600" },
  ready: { label: "Siap Ambil", textClass: "text-[#0B57D0]" },
  preparing: { label: "Disiapkan", textClass: "text-[#0B57D0]" },
  processing: { label: "Diproses", textClass: "text-[#0B57D0]" },
  pending_queue: { label: "Menunggu", textClass: "text-amber-600" },
  pending: { label: "Menunggu", textClass: "text-amber-600" },
  PENDING: { label: "Menunggu", textClass: "text-amber-600" },
  scheduled_next_day: { label: "Terjadwal", textClass: "text-amber-600" },
  cancelled: { label: "Dibatalkan", textClass: "text-rose-600" },
};

function getShortDeliveryLabel(method: string): string {
  const norm = (method || "").toUpperCase();
  if (norm === "GOSEND" || norm === "INSTANT_COURIER") return "GoSend";
  if (norm === "PICKUP" || norm === "PICKUP_STORE") return "Pick Up";
  if (norm === "SCHEDULED") return "Terjadwal";
  if (norm === "WALK_IN") return "Walk-In";
  return method || "Apotek";
}

function resolveTabFromParam(tabParam: string | null): CustomerProfileTab {
  if (tabParam === "transactions") return "transactions";
  if (tabParam === "chat") return "chat";
  if (tabParam === "orders") return "orders";
  return "biodata";
}

function isOrderCompletedOrCancelled(status: string): boolean {
  const s = status.toLowerCase();
  return s === "completed" || s === "cancelled";
}

export function CustomerProfileView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loadingAuth, refreshAuth, logout, showToast } = useHopeCare();

  const [activeTab, setActiveTab] = useState<CustomerProfileTab>(() =>
    resolveTabFromParam(searchParams.get("tab"))
  );
  const [trackedInvoice, setTrackedInvoice] = useState<string>(
    () => searchParams.get("invoice")?.trim() ?? ""
  );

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

  // Transaction list & invoice modal state
  const [transactions, setTransactions] = useState<CustomerTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txLoaded, setTxLoaded] = useState(false);
  const [selectedInvoice, setSelectedInvoice] =
    useState<CustomerTransaction | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setActiveTab(resolveTabFromParam(searchParams.get("tab")));
    const invParam = searchParams.get("invoice");
    if (invParam !== null) {
      setTrackedInvoice(invParam.trim());
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setPhone(user.phone ?? "");
    }
  }, [user]);

  const handleSelectTab = useCallback(
    (nextTab: CustomerProfileTab, invoiceNumber?: string) => {
      setActiveTab(nextTab);
      if (nextTab === "orders") {
        setTrackedInvoice(invoiceNumber?.trim() ?? "");
      }
      const qs = new URLSearchParams({ tab: nextTab });
      if (nextTab === "orders" && invoiceNumber?.trim()) {
        qs.set("invoice", invoiceNumber.trim());
      }
      router.replace(`/profile?${qs.toString()}`, { scroll: false });
    },
    [router]
  );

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

  const handleDownloadInvoicePdf = async (tx: CustomerTransaction) => {
    setDownloadingInvoiceId(tx.id);
    try {
      await exportCustomerInvoicePdf(tx);
    } catch {
      showToast("Gagal membuat file PDF invoice. Silakan coba lagi.", "error");
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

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
      <main className="flex-1 bg-[#F8FAFC] py-16 px-4 flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
          <span>Memuat profil akun...</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  const initials =
    user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "AK";

  const isEmailVerified =
    user.authProvider === "google" || user.authProvider === "hybrid";

  return (
    <main className="flex-1 bg-[#F8FAFC] py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* PERSISTENT LEFT SIDEBAR (Never unmounts across all account views) */}
          <CustomerAccountSidebar
            userName={user.name}
            userEmail={user.email}
            avatarUrl={user.avatarUrl}
            initials={initials}
            activeTab={activeTab}
            onSelectTab={(tab) => handleSelectTab(tab)}
            onLogoutClick={() => setLogoutDialogOpen(true)}
          />

          {/* RIGHT MAIN PANEL */}
          <section className="flex-1 min-w-0 w-full">
            <Card className="rounded-2xl border-slate-200/90 bg-white shadow-xs overflow-hidden">
              <CardContent className="p-5 sm:p-7">
                {activeTab === "biodata" && (
                  <div className="space-y-6">
                    <div className="pb-4 border-b border-slate-100">
                      <h1 className="text-base font-bold text-slate-900">
                        Profil &amp; Biodata Diri
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kelola informasi akun, kontak pengiriman, dan keamanan kata
                        sandi Anda.
                      </p>
                    </div>

                    <div className="flex flex-col md:flex-row gap-7 items-start">
                      {/* Left Column: Avatar Card + Password + Logout */}
                      <div className="w-full md:w-[240px] shrink-0 space-y-3">
                        <div className="p-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] space-y-3.5 text-center">
                          <div className="w-36 h-36 mx-auto rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                            {user.avatarUrl ? (
                              <img
                                src={user.avatarUrl}
                                alt={user.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#0B57D0] text-white flex items-center justify-center text-3xl font-extrabold">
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
                            className="w-full h-9 rounded-xl font-semibold text-xs border-slate-200 hover:bg-white hover:border-[#0B57D0]/40 hover:text-[#0B57D0]"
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

                          <p className="text-[11px] text-slate-500 leading-relaxed text-left">
                            Maksimum 2 MB. Format: <strong>.JPG .JPEG .PNG</strong>
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setPasswordError("");
                            setPasswordModalOpen(true);
                          }}
                          className="w-full h-10 rounded-xl font-semibold text-xs justify-start border-slate-200 hover:border-[#0B57D0]/40 hover:text-[#0B57D0]"
                        >
                          <KeyRound
                            className="w-4 h-4 text-[#0B57D0]"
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
                          className="w-full h-10 rounded-xl font-semibold text-xs justify-start md:hidden"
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
                            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{profileError}</span>
                          </div>
                        )}

                        <div className="space-y-4">
                          <h2 className="text-sm font-bold text-slate-900">
                            Biodata Diri
                          </h2>

                          <div className="grid sm:grid-cols-[135px_1fr] items-center gap-2 sm:gap-4">
                            <Label
                              htmlFor="profile-name"
                              className="text-slate-600 font-medium"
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

                        <div className="space-y-4">
                          <h2 className="text-sm font-bold text-slate-900">
                            Kontak
                          </h2>

                          <div className="grid sm:grid-cols-[135px_1fr] items-center gap-2 sm:gap-4">
                            <span className="text-xs font-medium text-slate-600">
                              Email
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                                <Mail
                                  className="w-3.5 h-3.5 text-[#0B57D0]"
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

                          <div className="grid sm:grid-cols-[135px_1fr] items-start gap-2 sm:gap-4">
                            <Label
                              htmlFor="profile-phone"
                              className="text-slate-600 font-medium sm:pt-2.5"
                            >
                              Nomor HP / WA
                            </Label>
                            <div className="space-y-1.5 max-w-md w-full">
                              <div className="relative">
                                <Phone
                                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                                <p className="text-[11px] text-slate-500">
                                  Tambahkan nomor WhatsApp aktif untuk konfirmasi
                                  pesanan.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="pt-1">
                          <Button
                            type="submit"
                            disabled={savingProfile}
                            className="rounded-xl font-semibold px-6 h-10 bg-[#0B57D0] hover:bg-[#0842A0] text-white"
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
                  </div>
                )}

                {activeTab === "transactions" && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <h1 className="text-base font-bold text-slate-900">
                          Daftar Transaksi
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Riwayat pembelian dan invoice resmi akun {user.email}.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={loadingTx}
                        onClick={() => void loadTransactions()}
                        className="rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#0B57D0] hover:border-[#BFDBFE]"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            loadingTx ? "animate-spin" : ""
                          }`}
                        />
                        <span>Segarkan</span>
                      </Button>
                    </div>

                    {loadingTx ? (
                      <div className="py-14 flex items-center justify-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
                        <span>Memuat daftar transaksi...</span>
                      </div>
                    ) : transactions.length === 0 ? (
                      <div className="py-14 text-center space-y-3 bg-[#F8FAFC] rounded-2xl border border-slate-200/80">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center mx-auto">
                          <ShoppingBag className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">
                            Belum Ada Transaksi
                          </p>
                          <p className="text-xs text-slate-500 max-w-xs mx-auto">
                            Pesanan yang Anda lakukan setelah login akan tampil
                            di halaman ini lengkap dengan invoice resmi.
                          </p>
                        </div>
                        <Button
                          asChild
                          size="sm"
                          className="rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white"
                        >
                          <Link href="/katalog">Mulai Belanja Obat</Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {transactions.map((tx) => {
                          const statusMeta = STATUS_META[tx.status] ?? {
                            label: tx.status,
                            textClass: "text-[#0B57D0]",
                          };
                          const firstItem = tx.items[0];
                          const extraItemsCount = Math.max(
                            0,
                            tx.items.length - 1
                          );
                          const showTrackButton = !isOrderCompletedOrCancelled(
                            tx.status
                          );

                          return (
                            <article
                              key={tx.id}
                              className="rounded-xl border border-slate-200/90 bg-white overflow-hidden hover:border-[#BFDBFE] transition-colors"
                            >
                              {/* Row 1: Compact Store & Status Header */}
                              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0 text-xs">
                                  <Store
                                    className="w-3.5 h-3.5 text-[#0B57D0] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="font-semibold text-slate-900 truncate">
                                    HopeCare {tx.branch?.shortName || "Apotek"}
                                  </span>
                                  <span className="text-slate-300 hidden sm:inline">
                                    &middot;
                                  </span>
                                  <span className="text-[11px] text-slate-500 hidden sm:inline tabular-nums shrink-0">
                                    {formatDateTimeWIB(tx.createdAt)}
                                  </span>
                                </div>
                                <span
                                  className={`text-xs font-semibold uppercase tracking-wide shrink-0 ${statusMeta.textClass}`}
                                >
                                  {statusMeta.label}
                                </span>
                              </div>

                              {/* Row 2: Single-Focus Product Row */}
                              {firstItem && (
                                <div className="px-4 py-3.5 flex items-center gap-3.5">
                                  <div className="w-14 h-14 rounded-xl bg-[#F8FAFC] border border-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                                    {firstItem.imageUrl ? (
                                      <img
                                        src={firstItem.imageUrl}
                                        alt={firstItem.productName}
                                        className="w-full h-full object-contain p-1"
                                      />
                                    ) : (
                                      <Pill
                                        className="w-5 h-5 text-slate-300"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <p className="text-[13px] sm:text-sm font-medium text-slate-900 truncate">
                                      {firstItem.productName}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                                      x{firstItem.qty}
                                      {extraItemsCount > 0
                                        ? ` · +${extraItemsCount} produk lainnya`
                                        : ""}{" "}
                                      &middot;{" "}
                                      {getShortDeliveryLabel(tx.deliveryMethod)}{" "}
                                      &middot;{" "}
                                      {getInvoicePaymentLabel(tx.paymentMethod)}
                                    </p>
                                  </div>

                                  <p className="text-xs text-slate-600 tabular-nums shrink-0">
                                    {formatIDR(
                                      resolveInvoiceItemTotal(firstItem)
                                    )}
                                  </p>
                                </div>
                              )}

                              {/* Row 3: Shopee-Style Total & Actions Footer */}
                              <div className="px-4 py-3 bg-[#FAFCFF] border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                <div className="text-xs text-slate-500">
                                  <span>Total Pesanan:</span>
                                  <span className="ml-1.5 text-sm sm:text-base font-bold text-[#0B57D0] tabular-nums">
                                    {formatIDR(tx.totalSales)}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {showTrackButton && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSelectTab(
                                          "orders",
                                          tx.invoiceNumber
                                        )
                                      }
                                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                      <PackageCheck className="w-3.5 h-3.5 text-[#0B57D0]" />
                                      <span>Lacak</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedInvoice(tx)}
                                    className="px-3.5 py-1.5 rounded-lg bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Invoice</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={downloadingInvoiceId === tx.id}
                                    onClick={() =>
                                      void handleDownloadInvoicePdf(tx)
                                    }
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                                    aria-label={`Unduh PDF ${tx.invoiceNumber}`}
                                  >
                                    {downloadingInvoiceId === tx.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Download className="w-3.5 h-3.5" />
                                    )}
                                    <span>PDF</span>
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })}

                        <p className="text-[11px] text-slate-500 pt-1">
                          Catatan: Barang yang sudah dibeli tidak dapat
                          dikembalikan. Rincian lengkap tersedia pada dokumen
                          invoice resmi.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "chat" && <PrescriptionChatPageView embedded />}

                {activeTab === "orders" && (
                  <OrderTrackingView embedded initialInvoice={trackedInvoice} />
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>

      {/* INVOICE MODAL (Matches Admin Laporan Keuangan Template) */}
      <CustomerInvoiceModal
        invoice={selectedInvoice}
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        onDownloadError={(msg) => showToast(msg, "error")}
      />

      {/* PASSWORD MODAL (CREATE OR CHANGE) */}
      <Dialog open={passwordModalOpen} onOpenChange={setPasswordModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0B57D0]" />
              <span>
                {user.hasPassword ? "Ubah Kata Sandi" : "Buat Kata Sandi"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {user.hasPassword
                ? "Masukkan kata sandi saat ini dan kata sandi baru akun Anda."
                : "Anda masuk menggunakan Google SSO. Buat kata sandi agar juga bisa masuk lewat Email & Kata Sandi."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {passwordError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-900"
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
              <Button
                type="submit"
                disabled={savingPassword}
                className="bg-[#0B57D0] hover:bg-[#0842A0] text-white"
              >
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
