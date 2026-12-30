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
  ArrowLeft,
  AlertCircle,
  FileText,
  ShoppingBag,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  isReportRoute,
  sanitizeCallbackUrl,
  sanitizeLoginCallbackUrl,
} from "@/lib/callback-url";
import { canAccessReports } from "@/lib/session-token";
import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";

interface CustomerAuthFormProps {
  mode: "login" | "register";
  googleEnabled: boolean;
  googleConfigError?: string;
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
    "Layanan masuk dengan Google belum aktif di server. Silakan masuk menggunakan email dan kata sandi.",
  oauth_invalid_public_key:
    "Konfigurasi kunci publik Supabase tidak valid (terdeteksi secret key di NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Ganti dengan Publishable/Anon key lalu restart server.",
  oauth_provider_disabled:
    "Provider Google belum diaktifkan di Supabase Dashboard (Authentication → Providers → Google).",
  oauth_pkce_failed:
    "Verifikasi sesi Google (PKCE) gagal. Pastikan cookies browser aktif dan coba masuk kembali.",
  oauth_db_failed:
    "Gagal menyinkronkan akun Google ke database. Periksa koneksi database server.",
  oauth_secret_missing:
    "Konfigurasi AUTH_SECRET di server produksi belum diatur (minimal 16 karakter).",
  oauth_provider_error:
    "Google / Supabase menolak permintaan login. Periksa Redirect URL dan status publikasi Google OAuth.",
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
  googleConfigError,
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
  const isStaffPortal =
    mode === "login" && (initialPortal === "staff" || queryPortalStaff);

  const reason = searchParams.get("reason");
  const isCheckoutFlow =
    reason === "checkout" || safeCallbackUrl.startsWith("/checkout");
  const isRxGuideFlow =
    reason === "rx" || safeCallbackUrl.startsWith("/panduan-resep");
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

  const handleGoogleSignIn = async () => {
    setFormError("");
    if (!googleEnabled) {
      setFormError(
        (googleConfigError && OAUTH_ERROR_MESSAGES[googleConfigError]) ||
          OAUTH_ERROR_MESSAGES.oauth_not_configured
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const oauthCtx = encodeURIComponent(
        JSON.stringify({ mode, next: safeCallbackUrl })
      );
      document.cookie = `hopecare_oauth_ctx=${oauthCtx}; Path=/; Max-Age=600; SameSite=Lax`;
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        const msg = (error.message || "").toLowerCase();
        setFormError(
          msg.includes("provider is not enabled") ||
            msg.includes("unsupported provider")
            ? OAUTH_ERROR_MESSAGES.oauth_provider_disabled
            : OAUTH_ERROR_MESSAGES.oauth_failed
        );
        setGoogleLoading(false);
      }
    } catch {
      const params = new URLSearchParams({
        mode,
        callbackUrl: safeCallbackUrl,
      });
      window.location.assign(`/api/auth/google?${params.toString()}`);
    }
  };

  const handleForgotPassword = () => {
    showToast(
      "Silakan hubungi Apoteker / WhatsApp cabang HopeCare atau masuk menggunakan Google untuk reset kata sandi.",
      "info"
    );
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
      router.refresh();
    } catch {
      setFormError("Gagal terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-10 sm:py-16 px-4 flex items-center justify-center">
      <div className="max-w-md w-full">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>

        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-7 sm:p-8">
          {/* Header Rata Tengah */}
          <div className="text-center">
            <img
              src="/logo-hopecare.webp"
              alt="HopeCare Apotek"
              className="h-10 w-auto mx-auto mb-4 rounded-xl object-contain"
            />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === "register"
                ? "Daftar Akun HopeCare"
                : "Masuk ke Akun HopeCare"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {mode === "register"
                ? "Buat akun untuk melanjutkan pesanan & tebus resep"
                : "Masuk untuk melanjutkan pesanan & tebus resep"}
            </p>
          </div>

          {isCheckoutFlow && (
            <div className="mt-5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-slate-700 dark:text-slate-200 text-xs flex items-start gap-2.5">
              <ShoppingBag
                className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                Akun diperlukan untuk melanjutkan pesanan.{" "}
                {cartCount > 0
                  ? `Keranjang Anda (${cartCount} item) tetap tersimpan.`
                  : "Keranjang Anda tetap tersimpan setelah masuk."}
              </span>
            </div>
          )}

          {!isCheckoutFlow && isRxGuideFlow && (
            <div className="mt-5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-slate-700 dark:text-slate-200 text-xs flex items-start gap-2.5">
              <FileText
                className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                {mode === "register"
                  ? "Buat akun HopeCare terlebih dahulu. Setelah selesai, Anda akan langsung diarahkan ke Panduan Unggah Resep Online."
                  : "Masuk ke akun HopeCare Anda untuk melanjutkan ke Panduan Unggah Resep Online."}
              </span>
            </div>
          )}

          {activeError && (
            <div
              role="alert"
              className="mt-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{activeError}</span>
            </div>
          )}

          {/* Tombol Google (Utama di Atas) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={handleGoogleSignIn}
            className="w-full mt-6 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 py-2.5 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />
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
          </button>

          {/* Divider Halus */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200/80 dark:bg-white/10" />
            <span className="text-xs text-slate-400 whitespace-nowrap">
              {mode === "login"
                ? "atau masuk dengan email"
                : "atau daftar dengan email"}
            </span>
            <div className="h-px flex-1 bg-slate-200/80 dark:bg-white/10" />
          </div>

          {/* Form Email & Kata Sandi */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === "register" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    disabled={isBusy}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Hendra Darmadi"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Alamat Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isBusy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Contoh: nama@email.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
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
                      ? "Masukkan kata sandi"
                      : "Minimal 6 karakter"
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] pl-10 pr-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {mode === "login" && (
                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full mt-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] active:scale-[0.99] text-white font-semibold text-sm py-3 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {submitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? mode === "login"
                    ? "Memproses..."
                    : "Mendaftar..."
                  : mode === "login"
                  ? "Masuk"
                  : "Daftar Sekarang"}
              </span>
            </button>
          </form>

          {/* Penutup Kartu */}
          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {mode === "login" ? (
              <>
                Belum punya akun?{" "}
                <Link
                  href={altAuthHref}
                  className="font-semibold text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] hover:underline"
                >
                  Daftar Sekarang
                </Link>
              </>
            ) : (
              <>
                Sudah punya akun?{" "}
                <Link
                  href={altAuthHref}
                  className="font-semibold text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] hover:underline"
                >
                  Masuk
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
