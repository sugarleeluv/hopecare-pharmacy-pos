"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Bell,
  CheckCircle2,
  FileText,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  BRANCH_OPTIONS,
  DIVISION_OPTIONS,
  LOCATION_OPTIONS,
  type JobListing,
} from "@/data/jobs";

export interface SavedJobAlert {
  id: string;
  email: string;
  division: string;
  location: string;
  workSystem: string;
  createdAt: string;
}

const ALERTS_STORAGE_KEY = "hopecare-career-alerts";

export function useCareerAlerts() {
  const [alerts, setAlerts] = useState<SavedJobAlert[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setAlerts(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = (next: SavedJobAlert[]) => {
    setAlerts(next);
    try {
      window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const addAlert = (item: Omit<SavedJobAlert, "id" | "createdAt">) => {
    const newAlert: SavedJobAlert = {
      ...item,
      id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    };
    persist([newAlert, ...alerts]);
    return newAlert;
  };

  const removeAlert = (id: string) => {
    persist(alerts.filter((a) => a.id !== id));
  };

  return { alerts, hydrated, addAlert, removeAlert };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const inputClass =
  "w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F1C] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15 transition-colors";

const labelClass =
  "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5";

interface TalentPoolModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TalentPoolModal({ open, onOpenChange }: TalentPoolModalProps) {
  const { showToast } = useHopeCare();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [division, setDivision] = useState(DIVISION_OPTIONS[0]);
  const [location, setLocation] = useState("Semarang Tengah");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleClose = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setTimeout(() => {
        setSubmitted(false);
        setError(null);
      }, 200);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !whatsapp.trim()) {
      setError("Mohon lengkapi Nama Lengkap, Email, dan No. WhatsApp.");
      return;
    }
    setError(null);
    setSubmitted(true);
    showToast(
      "Terima kasih! Profil Anda telah terdaftar di Talent Pool HopeCare.",
      "success"
    );
  };

  const handleResetForm = () => {
    setFullName("");
    setEmail("");
    setWhatsapp("");
    setDivision(DIVISION_OPTIONS[0]);
    setLocation("Semarang Tengah");
    setCvFile(null);
    setNote("");
    setSubmitted(false);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto dark:bg-[#11192B] dark:border-white/10 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
            Gabung Talent Pool HopeCare
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Belum menemukan posisi yang cocok saat ini? Daftarkan profil Anda
            agar tim rekrutmen HopeCare dapat menghubungi saat ada lowongan
            sesuai minat Anda.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Profil Berhasil Terdaftar
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Data Anda untuk divisi{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {division}
                </strong>{" "}
                ({location}) telah tersimpan. Tim kami akan menghubungi melalui{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {email}
                </strong>
                .
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetForm}
                className="rounded-lg border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Kirim Profil Lain
              </button>
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="rounded-lg bg-[#0B57D0] hover:bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-1">
            {error && (
              <p className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="tp-name" className={labelClass}>
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                id="tp-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: apt. Rina Kartika, S.Farm."
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tp-email" className={labelClass}>
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  id="tp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="tp-wa" className={labelClass}>
                  No. WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  id="tp-wa"
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tp-division" className={labelClass}>
                  Minat Divisi
                </label>
                <select
                  id="tp-division"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className={inputClass}
                >
                  {DIVISION_OPTIONS.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                  <option value="Manajemen & Operasional Umum">
                    Manajemen &amp; Operasional Umum
                  </option>
                </select>
              </div>
              <div>
                <label htmlFor="tp-location" className={labelClass}>
                  Preferensi Lokasi
                </label>
                <select
                  id="tp-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputClass}
                >
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tp-cv" className={labelClass}>
                Upload CV (PDF, opsional)
              </label>
              <input
                ref={fileInputRef}
                id="tp-cv"
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setCvFile(file);
                }}
              />
              {cvFile ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText
                      className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {cvFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(cvFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCvFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Hapus file CV"
                    className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white/70 dark:hover:bg-white/10"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/[0.02] hover:border-[#0B57D0]/60 px-4 py-3.5 flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#0B57D0] dark:text-blue-400" aria-hidden="true" />
                  <span>Pilih file CV (.pdf, maks. 5 MB)</span>
                </button>
              )}
            </div>

            <div>
              <label htmlFor="tp-note" className={labelClass}>
                Catatan Singkat
              </label>
              <textarea
                id="tp-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ceritakan pengalaman singkat, status STRA/SIPA, atau posisi yang Anda minati..."
                className={inputClass}
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="rounded-lg border border-slate-200 dark:border-white/15 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B57D0] hover:bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Kirim Profil Talent Pool
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface JobAlertModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alerts: SavedJobAlert[];
  onAddAlert: (item: Omit<SavedJobAlert, "id" | "createdAt">) => void;
  onRemoveAlert: (id: string) => void;
  defaultDivision?: string;
  defaultLocation?: string;
  defaultWorkSystem?: string;
}

export function JobAlertModal({
  open,
  onOpenChange,
  alerts,
  onAddAlert,
  onRemoveAlert,
  defaultDivision = "Semua Divisi",
  defaultLocation = "Semua Lokasi",
  defaultWorkSystem = "On-site & Hybrid",
}: JobAlertModalProps) {
  const { showToast } = useHopeCare();
  const [email, setEmail] = useState("");
  const [division, setDivision] = useState(defaultDivision);
  const [location, setLocation] = useState(defaultLocation);
  const [workSystem, setWorkSystem] = useState(defaultWorkSystem);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDivision(defaultDivision || "Semua Divisi");
      setLocation(defaultLocation || "Semua Lokasi");
      setWorkSystem(defaultWorkSystem || "On-site & Hybrid");
      setError(null);
    }
  }, [open, defaultDivision, defaultLocation, defaultWorkSystem]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Mohon masukkan alamat email yang valid.");
      return;
    }
    setError(null);
    onAddAlert({
      email: email.trim(),
      division,
      location,
      workSystem,
    });
    setEmail("");
    showToast("Notifikasi lowongan berhasil diaktifkan.", "success");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto dark:bg-[#11192B] dark:border-white/10 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0B57D0] dark:text-blue-400" aria-hidden="true" />
            <span>Notifikasi Lowongan Saya</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Dapatkan kabar via email segera saat HopeCare Apotek membuka
            lowongan baru sesuai preferensi posisi dan cabang pilihan Anda.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 mt-1">
          {error && (
            <p className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="alert-email" className={labelClass}>
              Email Penerima Notifikasi <span className="text-rose-500">*</span>
            </label>
            <input
              id="alert-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="alert-division" className={labelClass}>
                Divisi
              </label>
              <select
                id="alert-division"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className={inputClass}
              >
                <option value="Semua Divisi">Semua Divisi</option>
                {DIVISION_OPTIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-location" className={labelClass}>
                Cabang / Lokasi
              </label>
              <select
                id="alert-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={inputClass}
              >
                <option value="Semua Lokasi">Semua Lokasi</option>
                {LOCATION_OPTIONS.filter(
                  (opt) => opt.value && opt.value !== "Semua"
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alert-system" className={labelClass}>
                Sistem Kerja
              </label>
              <select
                id="alert-system"
                value={workSystem}
                onChange={(e) => setWorkSystem(e.target.value)}
                className={inputClass}
              >
                <option value="On-site & Hybrid">On-site &amp; Hybrid</option>
                <option value="On-site">On-site</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-[#0B57D0] hover:bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors"
          >
            Simpan Notifikasi Lowongan
          </button>
        </form>

        {/* Active Alerts List */}
        <div className="pt-4 mt-2 border-t border-slate-200 dark:border-white/10 space-y-2.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Notifikasi Aktif ({alerts.length})
          </p>

          {alerts.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 dark:border-white/15 px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada notifikasi tersimpan. Tambahkan email dan preferensi di
              atas untuk mulai menerima info lowongan.
            </p>
          ) : (
            <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] px-3 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {alert.email}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {alert.division} · {alert.location} · {alert.workSystem}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Dibuat {alert.createdAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveAlert(alert.id);
                      showToast("Notifikasi lowongan dihapus.", "info");
                    }}
                    aria-label={`Hapus notifikasi ${alert.email}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface JobApplicationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: JobListing;
}

export function JobApplicationModal({
  open,
  onOpenChange,
  job,
}: JobApplicationModalProps) {
  const { showToast } = useHopeCare();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleClose = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setTimeout(() => {
        setSubmitted(false);
        setError(null);
      }, 200);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !whatsapp.trim()) {
      setError("Mohon lengkapi Nama Lengkap, Email, dan No. WhatsApp.");
      return;
    }
    if (!cvFile) {
      setError("Mohon unggah file CV dalam format PDF.");
      return;
    }
    setError(null);
    setSubmitted(true);
    showToast(`Lamaran untuk ${job.title} berhasil dikirim.`, "success");
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto dark:bg-[#11192B] dark:border-white/10 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
            Lamar: {job.title}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 dark:text-slate-400">
            {job.unit} · {job.location} ({job.workSystem})
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Lamaran Berhasil Dikirim
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Terima kasih,{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {fullName}
                </strong>
                . Berkas lamaran Anda untuk posisi{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {job.title}
                </strong>{" "}
                telah kami terima. Tim rekrutmen akan menghubungi Anda melalui
                email atau WhatsApp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleClose(false)}
              className="rounded-full bg-[#0B57D0] hover:bg-blue-700 px-6 py-2.5 text-sm font-medium text-white transition-colors"
            >
              Kembali ke Detail Lowongan
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-1">
            {error && (
              <p className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="apply-name" className={labelClass}>
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                id="apply-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={
                  job.requiresPharmacistLicense
                    ? "Contoh: apt. Nadia Safira, S.Farm."
                    : "Contoh: Budi Santoso, A.Md.Farm."
                }
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="apply-email" className={labelClass}>
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  id="apply-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="apply-wa" className={labelClass}>
                  No. WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  id="apply-wa"
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="apply-license" className={labelClass}>
                {job.requiresPharmacistLicense
                  ? "Nomor STRA / SIPA"
                  : "Nomor STRTTK / STRA / SIPA"}{" "}
                <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="apply-license"
                type="text"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder={
                  job.requiresPharmacistLicense
                    ? "Contoh: 1995xxxx/STRA-..."
                    : "Contoh: Nomor STRTTK aktif jika ada"
                }
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="apply-cv" className={labelClass}>
                Upload CV (PDF) <span className="text-rose-500">*</span>
              </label>
              <input
                ref={fileInputRef}
                id="apply-cv"
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setCvFile(file);
                  if (file) setError(null);
                }}
              />
              {cvFile ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText
                      className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {cvFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(cvFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCvFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Hapus file CV"
                    className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white/70 dark:hover:bg-white/10"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/[0.02] hover:border-[#0B57D0]/60 px-4 py-3.5 flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#0B57D0] dark:text-blue-400" aria-hidden="true" />
                  <span>Unggah CV dalam format PDF</span>
                </button>
              )}
            </div>

            <div>
              <label htmlFor="apply-message" className={labelClass}>
                Pesan Singkat{" "}
                <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <textarea
                id="apply-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Sampaikan alasan Anda tertarik bergabung bersama HopeCare Apotek..."
                className={inputClass}
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#0B57D0] hover:bg-blue-700 px-6 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Kirim Lamaran
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
