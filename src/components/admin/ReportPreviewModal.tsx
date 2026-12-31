"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";

interface ReportPreviewModalProps {
  html: string;
  subtitle: string;
  onClose: () => void;
}

export function ReportPreviewModal({ html, subtitle, onClose }: ReportPreviewModalProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handlePrint = () => {
    const frameWindow = frameRef.current?.contentWindow;
    if (!frameWindow) return;
    frameWindow.focus();
    frameWindow.print();
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-slate-950/40 flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pratinjau laporan"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden text-xs"
      >
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">Pratinjau Laporan</h3>
            <p className="mt-0.5 text-[11px] text-slate-500 truncate">
              {subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!ready}
              className="h-9 px-3.5 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 bg-slate-100 p-3 sm:p-4">
          <iframe
            ref={frameRef}
            srcDoc={html}
            onLoad={() => setReady(true)}
            title="Isi pratinjau laporan"
            className="w-full h-full bg-white border border-slate-200"
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
