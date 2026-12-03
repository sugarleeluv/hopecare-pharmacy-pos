"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, User, Phone, Loader2, ShieldCheck, ArrowLeft } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { refreshAuth, showToast } = useHopeCare();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password, portal: "customer" }
          : { name, phone, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Autentikasi gagal");
        return;
      }

      await refreshAuth();
      showToast(
        mode === "login"
          ? `Selamat datang kembali, ${data.user.name}!`
          : `Akun pasien ${data.user.name} berhasil dibuat!`,
        "success"
      );
      router.push("/");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-softblue py-12 px-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-cleanwhite rounded-3xl shadow-xl border border-royal/15 p-7 space-y-6">
        <div className="space-y-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold text-royal hover:text-navy mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Storefront
          </Link>
          <div className="w-14 h-14 rounded-2xl overflow-hidden border border-royal/20 mx-auto">
            <img
              src="/logo-hopecare.jpeg"
              alt="HopeCare Apotek"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <h1 className="text-xl font-black text-navy">
            {mode === "login" ? "Masuk Akun Pasien" : "Daftar Akun Pasien Baru"}
          </h1>
          <p className="text-xs text-slate-500">
            Simpan riwayat tebus resep, konsultasi apoteker, dan pelacakan pengiriman Anda.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 p-1 bg-softblue rounded-xl border border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`py-2 rounded-lg font-bold transition ${
              mode === "login" ? "bg-navy text-white shadow-sm" : "text-slate-600"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`py-2 rounded-lg font-bold transition ${
              mode === "register" ? "bg-navy text-white shadow-sm" : "text-slate-600"
            }`}
          >
            Daftar Baru
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {mode === "register" && (
            <>
              <div>
                <label className="font-bold text-navy block mb-1">Nama Lengkap *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Bpk. Hendra Darmadi"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-medium focus:outline-none focus:ring-2 focus:ring-cyan"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-navy block mb-1">Nomor WhatsApp *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-medium focus:outline-none focus:ring-2 focus:ring-cyan"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="font-bold text-navy block mb-1">Alamat Email *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-medium focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-navy block mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-softblue border border-slate-200 text-navy font-medium focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === "login" ? "Masuk ke Akun Saya" : "Daftar Sekarang"}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-royal shrink-0" />
          <span>Data medis &amp; resep pasien dilindungi enkripsi standar Kemenkes RI.</span>
        </div>
      </div>
    </main>
  );
}
