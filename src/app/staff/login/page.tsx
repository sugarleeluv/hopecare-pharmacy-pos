"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Mail, Lock, Loader2, ArrowLeft, KeyRound } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { sanitizeCallbackUrl } from "@/lib/callback-url";

function StaffLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath =
    searchParams.get("callbackUrl") || searchParams.get("next") || "/admin";
  const authError = searchParams.get("authError");
  const { setAuthenticatedUser, showToast } = useHopeCare();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "staff" }),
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
    <main className="min-h-screen bg-navy flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-cleanwhite rounded-3xl shadow-2xl border border-royal/30 overflow-hidden">
        {/* Deep Navy Corporate Header */}
        <div className="bg-gradient-to-r from-navy via-royal to-navy p-6 text-white text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-cleanwhite mx-auto shadow-md">
            <img
              src="/logo-hopecare.jpeg"
              alt="HopeCare Internal"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <h1 className="text-xl font-black tracking-tight">
            Portal Internal <span className="text-cyan">HOPECARE</span>
          </h1>
          <p className="text-xs text-cyan-light">
            Khusus Apoteker (SIPA), Kasir / Admin Cabang, &amp; Pemilik (Owner)
          </p>
        </div>

        <div className="p-7 space-y-5">
          <div className="p-3 rounded-xl bg-softblue border border-royal/15 text-[11px] text-slate-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-royal shrink-0 mt-0.5" />
            <span>
              <strong>Segregation of Duties Aktif:</strong> Akses modul POS, Verifikasi
              Resep (SIPA), Inventori PBF, dan Laporan Akuntansi dibatasi secara otomatis
              sesuai peran &amp; cabang penugasan akun perusahaan Anda.
            </span>
          </div>

          {authError === "staff_only" && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
              Anda saat ini sedang masuk menggunakan akun pelanggan. Silakan masuk
              dengan akun resmi <strong>Staff / Apoteker / Owner</strong> di bawah
              untuk membuka Portal Internal.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="font-bold text-navy block mb-1.5">
                Email Resmi Perusahaan *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@hopecare.id"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-navy block mb-1.5">Password Akun *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password perusahaan"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-semibold focus:outline-none focus:ring-2 focus:ring-cyan"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy hover:bg-navy-light text-cyan font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>Masuk ke Portal Internal</span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-royal hover:text-navy font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Storefront Pelanggan
            </Link>
            <span>Tidak ada pendaftaran publik</span>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-navy flex items-center justify-center text-white text-xs">
          Memuat Portal Internal...
        </main>
      }
    >
      <StaffLoginInner />
    </Suspense>
  );
}
