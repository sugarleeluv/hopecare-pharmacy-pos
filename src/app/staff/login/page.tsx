"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { collectClientDeviceContext } from "@/lib/logger";

function StaffLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath =
    searchParams.get("callbackUrl") || searchParams.get("next") || "/admin";
  const authError = searchParams.get("authError");
  const { setAuthenticatedUser, showToast } = useHopeCare();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const clientContext = await collectClientDeviceContext();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          portal: "staff",
          clientContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login staff ditolak.");
        return;
      }

      if (data?.user) {
        setAuthenticatedUser(data.user);
      }
      showToast(`Login Portal Internal berhasil: ${data.user.name}`, "success");
      const target = sanitizeCallbackUrl(nextPath, "/admin", {
        role: data.user.role,
      });
      router.push(target);
    } catch {
      setError("Gagal terhubung ke server autentikasi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] dark:bg-[#0A0F1C] py-10 sm:py-16 px-4 flex items-center justify-center">
      <div className="max-w-md w-full">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0] dark:text-blue-400 hover:text-[#0947AD] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Kembali ke Storefront</span>
        </Link>

        <div className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-7 sm:p-8">
          {/* Header */}
          <div className="text-center">
            <img
              src="/logo-hopecare.webp"
              alt="HopeCare Apotek"
              className="h-10 w-auto mx-auto mb-4 rounded-xl object-contain"
            />
            <span className="inline-block text-[11px] font-semibold bg-[#0B57D0]/10 text-[#0B57D0] dark:text-blue-300 px-2.5 py-0.5 rounded-full mb-2">
              Portal Internal
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Masuk Akun Staf HopeCare
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Khusus Apoteker (SIPA), Kasir Cabang, &amp; Owner
            </p>
          </div>

          {authError === "staff_only" && (
            <div className="mt-5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 text-xs leading-relaxed">
              Anda sedang masuk dengan akun pelanggan. Silakan masuk menggunakan
              akun resmi Staf / Apoteker / Owner untuk membuka Portal Internal.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="staff-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Email Resmi Perusahaan *
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="staff-email"
                  type="email"
                  required
                  disabled={submitting}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@hopecare.id"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B57D0] !outline-none focus:!outline-none focus-visible:!outline-none focus:ring-0 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kata Sandi *
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={submitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi akun"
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
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-sm py-3 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {submitting ? "Memproses..." : "Masuk ke Portal Internal"}
              </span>
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Akun staf dikelola oleh Admin Pusat · Tidak ada pendaftaran publik
          </p>
        </div>
      </div>
    </main>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F8FAFC] dark:bg-[#0A0F1C] flex items-center justify-center text-slate-500 text-xs">
          Memuat Portal Internal...
        </main>
      }
    >
      <StaffLoginInner />
    </Suspense>
  );
}
