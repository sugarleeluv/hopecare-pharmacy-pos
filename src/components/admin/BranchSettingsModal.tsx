"use client";

import React, { useState, useEffect } from "react";
import { X, MapPin, Loader2, Save } from "lucide-react";
import type { BranchDTO } from "@/types/hopecare";

interface BranchSettingsModalProps {
  open: boolean;
  branch: BranchDTO | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
}

export function BranchSettingsModal({
  open,
  branch,
  onClose,
  onSaved,
  showToast,
}: BranchSettingsModalProps) {
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [operationalHours, setOperationalHours] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && branch) {
      setAddress(branch.address || "");
      setCity(branch.city || "");
      setWhatsapp(branch.whatsapp || branch.phone || "");
      setOperationalHours(
        branch.operationalHours ||
          `${branch.openTime || "08:00"} - ${branch.closeTime || "21:00"} WIB`
      );
      setMapsUrl(branch.mapsUrl || "");
    }
  }, [open, branch]);

  if (!open || !branch) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/branches/${branch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim(),
          city: city.trim(),
          phone: whatsapp.trim(),
          whatsapp: whatsapp.trim(),
          operationalHours: operationalHours.trim(),
          mapsUrl: mapsUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan pengaturan cabang", "error");
        return;
      }
      await onSaved();
      showToast(`Detail cabang ${branch.shortName} berhasil diperbarui`, "success");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/80 shadow-xl overflow-hidden"
      >
        <div className="bg-[#F4F8FF] border-b border-slate-200/70 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#EBF2FF] text-[#0B57D0] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Pengaturan Lokasi Cabang ({branch.code})
              </h3>
              <p className="text-[11px] text-slate-500">{branch.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/60 text-slate-500 flex items-center justify-center"
            aria-label="Tutup modal pengaturan cabang"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="font-bold text-slate-900 block mb-1">Alamat Lengkap *</label>
            <textarea
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-900 block mb-1">Kota / Area *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-900 block mb-1">Nomor WhatsApp *</label>
              <input
                type="text"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-900 block mb-1">Jam Operasional *</label>
              <input
                type="text"
                required
                value={operationalHours}
                onChange={(e) => setOperationalHours(e.target.value)}
                placeholder="08:00 - 21:00 WIB"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-900 block mb-1">Link Google Maps</label>
              <input
                type="url"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </form>
    </div>
  );
}
