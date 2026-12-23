"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  ShoppingBag,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  isReportRoute,
  sanitizeCallbackUrl,
  sanitizeLoginCallbackUrl,
} from "@/lib/callback-url";
import { canAccessReports } from "@/lib/session-token";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface CustomerAuthFormProps {
  mode: "login" | "register";
  googleEnabled: boolean;
  initialPortal?: "customer" | "staff";
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled:
    "Proses masuk dengan Google dibatalkan. Anda dapat mencoba lagi atau masuk menggunakan email dan kata sandi.",
  oauth_state_invalid:
    "Sesi verifikasi Google sudah kedaluwarsa atau tidak valid. Silakan ulangi kembali.",
  oauth_unverified_email:
    "Email pada akun Google Anda belum terverifikasi. Silakan gunakan akun Google dengan email terverifikasi.",
  oauth_not_configured:
    "Supabase Auth (Google Sign-In) belum aktif. Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (atau NEXT_PUBLIC_SUPABASE_ANON_KEY) di .env lalu aktifkan provider Google di Dashboard Supabase.",
  account_disabled:
    "Akun Anda sedang dinonaktifkan atau diblokir. Silakan hubungi layanan pelanggan HopeCare Apotek.",
  staff_portal_required:
    "Email ini terdaftar sebagai akun internal apotek. Harap masuk melalui Portal Internal Staff.",
  oauth_failed:
    "Autentikasi dengan Google gagal diproses. Silakan coba kembali beberapa saat lagi.",
};

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function CustomerAuthForm({
  mode,
  googleEnabled,
  initialPortal = "customer",
}: CustomerAuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedUser, showToast, cartCount } = useHopeCare();

  const rawCallback = searchParams.get("callbackUrl");
  const safeCallbackUrl = useMemo(
    () => sanitizeLoginCallbackUrl(rawCallback, "/"),
    [rawCallback]
  );

  const queryPortalStaff =
    searchParams.get("portal") === "staff" ||
    searchParams.get("role") === "staff";
  const [portalMode, setPortalMode] = useState<"customer" | "staff">(
    mode === "login" && (initialPortal === "staff" || queryPortalStaff)
      ? "staff"
      : "customer"
  );
  const isStaffPortal = mode === "login" && portalMode === "staff";

  const reason = searchParams.get("reason");
  const isCheckoutFlow =
    reason === "checkout" || safeCallbackUrl.startsWith("/checkout");
  const isReportFlow = isReportRoute(safeCallbackUrl);

  const queryErrorCode = searchParams.get("error");
  const initialQueryError = queryErrorCode
    ? OAUTH_ERROR_MESSAGES[queryErrorCode] ??
      "Terjadi kendala saat autentikasi. Silakan coba lagi."
    : "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const activeError = formError || initialQueryError;
  const isBusy = submitting || googleLoading;

  const altAuthHref = useMemo(() => {
    const base = mode === "login" ? "/register" : "/login";
    const params = new URLSearchParams();
    if (safeCallbackUrl !== "/") {
      params.set("callbackUrl", safeCallbackUrl);
    }
    if (reason) {
      params.set("reason", reason);
    }
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }, [mode, safeCallbackUrl, reason]);

  const handleGoogleSignIn = () => {
    setFormError("");
    if (!googleEnabled) {
      setFormError(OAUTH_ERROR_MESSAGES.oauth_not_configured);
      return;
    }

    setGoogleLoading(true);
    const params = new URLSearchParams({
      mode,
      callbackUrl: safeCallbackUrl,
    });
    window.location.assign(`/api/auth/google?${params.toString()}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setFormError("Masukkan alamat email yang valid.");
      return;
    }

    if (!password) {
      setFormError("Kata sandi wajib diisi.");
      return;
    }

    if (mode === "register") {
      if (name.trim().length < 2) {
        setFormError("Nama lengkap minimal 2 karakter.");
        return;
      }
      if (password.length < 6) {
        setFormError("Kata sandi minimal 6 karakter.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? {
              email: trimmedEmail,
              password,
              portal: isStaffPortal ? "staff" : "customer",
              callbackUrl:
                isStaffPortal && safeCallbackUrl === "/"
                  ? "/admin"
                  : safeCallbackUrl,
            }
          : { name: name.trim(), email: trimmedEmail, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(
          typeof data?.error === "string"
            ? data.error
            : "Autentikasi gagal. Periksa kembali data Anda."
        );
        return;
      }

      if (data?.user) {
        setAuthenticatedUser(data.user);
      }
      const targetPath =
        typeof data?.redirectTo === "string"
          ? data.redirectTo
          : sanitizeCallbackUrl(
              isStaffPortal && safeCallbackUrl === "/"
                ? "/admin"
                : safeCallbackUrl,
              isStaffPortal ? "/admin" : "/",
              {
                role: data?.user?.role,
              }
            );

      if (isReportFlow && !canAccessReports(data?.user?.role)) {
        showToast(
          "Akun Anda tidak memiliki izin membuka Laporan Keuangan.",
          "error"
        );
      } else {
        showToast(
          mode === "login"
            ? `Selamat datang kembali, ${data.user.name}!`
            : `Akun pasien ${data.user.name} berhasil dibuat!`,
          "success"
        );
      }
      router.push(targetPath);
    } catch {
      setFormError("Gagal terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-[#F4F9FC] py-10 sm:py-14 px-4 flex items-center justify-center">
      <div className="w-full max-w-[440px] space-y-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077B6] hover:text-[#0B2545] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <Card className="border-[#E2E8F0] shadow-md rounded-2xl overflow-hidden">
          <CardHeader className="text-center pb-4 pt-7 px-6 sm:px-8 space-y-2.5">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white mx-auto shadow-xs">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare Apotek"
                className="w-full h-full object-cover scale-125"
              />
            </div>

            <div className="space-y-1">
              <CardTitle className="text-xl font-extrabold text-[#0B2545] tracking-tight">
                {mode === "register"
                  ? "Daftar Akun Pasien"
                  : isStaffPortal
                  ? "Masuk Portal Internal"
                  : "Masuk ke Akun HopeCare"}
              </CardTitle>
              <CardDescription className="text-xs text-[#475569] leading-relaxed">
                {mode === "register"
                  ? "Buat akun singkat untuk berbelanja obat BPOM dan melacak pengiriman."
                  : isStaffPortal
                  ? "Khusus Apoteker (SIPA), Kasir / Admin Cabang, dan Owner menggunakan akun resmi."
                  : "Masuk untuk melanjutkan pesanan, memantau pengiriman, dan mengelola profil Anda."}
              </CardDescription>
            </div>

            {mode === "login" && (
              <div
                role="tablist"
                aria-label="Pilih mode masuk"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4F9FC] border border-[#E2E8F0] text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isStaffPortal}
                  onClick={() => {
                    setPortalMode("customer");
                    setFormError("");
                  }}
                  className={`py-2 px-3 rounded-lg font-bold transition-all ${
                    !isStaffPortal
                      ? "bg-white text-[#0B2545] shadow-2xs border border-[#E2E8F0]"
                      : "text-[#64748B] hover:text-[#0B2545]"
                  }`}
                >
                  Pelanggan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isStaffPortal}
                  onClick={() => {
                    setPortalMode("staff");
                    setFormError("");
                  }}
                  className={`py-2 px-3 rounded-lg font-bold transition-all ${
                    isStaffPortal
                      ? "bg-[#0B2545] text-white shadow-2xs"
                      : "text-[#64748B] hover:text-[#0B2545]"
                  }`}
                >
                  Staf / Internal
                </button>
              </div>
            )}
          </CardHeader>

          <CardContent className="px-6 sm:px-8 pb-6 space-y-5">
            {isStaffPortal && (
              <div className="p-3 rounded-xl bg-[#F4F9FC] border border-[#0077B6]/20 text-[#0B2545] text-[11px] flex items-start gap-2.5">
                <ShieldCheck
                  className="w-4 h-4 text-[#0077B6] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">
                  <strong>Mode Staf / Internal:</strong> Gunakan email resmi
                  perusahaan untuk mengakses Kasir POS, Verifikasi Resep,
                  Inventori, atau Laporan Keuangan.
                </span>
              </div>
            )}

            {!isStaffPortal && isReportFlow && (
              <div className="p-3 rounded-xl bg-[#F4F9FC] border border-[#0077B6]/25 text-[#0B2545] text-xs flex items-start gap-2.5">
                <ShieldCheck
                  className="w-4 h-4 text-[#0077B6] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">
                  <strong>Akses Laporan Keuangan:</strong> Masuk dengan akun{" "}
                  <strong>Admin / Owner / Kasir</strong> yang berwenang untuk
                  membuka halaman laporan.
                </span>
              </div>
            )}

            {!isStaffPortal && isCheckoutFlow && (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[#0B2545] text-xs flex items-start gap-2.5">
                <ShoppingBag
                  className="w-4 h-4 text-[#0077B6] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">
                  <strong>Akun diperlukan untuk melanjutkan pesanan.</strong>{" "}
                  {cartCount > 0
                    ? `Isi keranjang Anda (${cartCount} item) tetap tersimpan selama proses masuk.`
                    : "Isi keranjang Anda tetap tersimpan setelah masuk."}
                </span>
              </div>
            )}

            {activeError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEE2E2]/80 border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-start gap-2"
              >
                <AlertCircle
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{activeError}</span>
              </div>
            )}

            {!isStaffPortal && (
              <>
                {/* Google SSO Button */}
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isBusy}
                  onClick={handleGoogleSignIn}
                  className="w-full h-11 rounded-xl border-[#CBD5E1] bg-white hover:bg-[#F4F9FC] text-[#0B2545] font-semibold text-xs sm:text-[13px] shadow-2xs"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#0077B6]" />
                  ) : (
                    <GoogleMark />
                  )}
                  <span>
                    {googleLoading
                      ? "Menghubungkan ke Google..."
                      : mode === "login"
                      ? "Masuk dengan Google"
                      : "Daftar dengan Google"}
                  </span>
                </Button>

                <div className="relative flex items-center">
                  <Separator className="flex-1" />
                  <span className="px-3 text-[11px] font-medium text-[#64748B] uppercase tracking-wider">
                    atau dengan email
                  </span>
                  <Separator className="flex-1" />
                </div>
              </>
            )}

            {/* Email + Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === "register" && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">Nama Lengkap</Label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      disabled={isBusy}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Bpk. Hendra Darmadi"
                      className="pl-10 bg-[#F4F9FC]/60 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Alamat Email</Label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isBusy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="pl-10 bg-[#F4F9FC]/60 focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Kata Sandi</Label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    disabled={isBusy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "login"
                        ? "Masukkan kata sandi Anda"
                        : "Minimal 6 karakter"
                    }
                    className="pl-10 pr-10 bg-[#F4F9FC]/60 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#64748B] hover:text-[#0B2545] transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="cta"
                size="lg"
                disabled={isBusy}
                className="w-full h-11 rounded-xl text-sm font-bold shadow-sm"
              >
                {submitting && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? mode === "login"
                      ? "Memproses Masuk..."
                      : "Mendaftarkan Akun..."
                    : isStaffPortal
                    ? "Masuk ke Portal Internal"
                    : mode === "login"
                    ? isCheckoutFlow
                      ? "Masuk & Lanjut Checkout"
                      : "Masuk"
                    : isCheckoutFlow
                    ? "Daftar & Lanjut Checkout"
                    : "Daftar Sekarang"}
                </span>
              </Button>
            </form>

            {isStaffPortal ? (
              <p className="text-center text-[11px] text-[#64748B] pt-1">
                Akun staf dikelola oleh Admin Pusat. Tidak ada pendaftaran publik.
              </p>
            ) : (
              <p className="text-center text-xs text-[#475569] pt-1">
                {mode === "login" ? (
                  <>
                    Belum punya akun?{" "}
                    <Link
                      href={altAuthHref}
                      className="font-bold text-[#0077B6] hover:text-[#0B2545] underline underline-offset-4"
                    >
                      Daftar Sekarang
                    </Link>
                  </>
                ) : (
                  <>
                    Sudah punya akun?{" "}
                    <Link
                      href={altAuthHref}
                      className="font-bold text-[#0077B6] hover:text-[#0B2545] underline underline-offset-4"
                    >
                      Masuk di sini
                    </Link>
                  </>
                )}
              </p>
            )}
          </CardContent>

          <CardFooter className="px-6 sm:px-8 py-3.5 text-[11px] text-[#475569] flex items-center gap-2">
            <ShieldCheck
              className="w-4 h-4 text-[#0077B6] shrink-0"
              aria-hidden="true"
            />
            <span>
              Data pesanan dan riwayat resep terlindungi enkripsi privasi
              layanan farmasi.
            </span>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
