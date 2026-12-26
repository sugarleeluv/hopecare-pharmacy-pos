"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2 } from "lucide-react";

interface AddressMapPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  onGeolocationError?: (message: string) => void;
}

function createPinIcon() {
  return L.divIcon({
    className: "hopecare-map-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;transform:translate(-50%,-100%);">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="#0B57D0" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 3px 6px rgba(11,87,208,0.4));">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
        <circle cx="12" cy="10" r="3" fill="#FFFFFF" stroke="none"></circle>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function AddressMapPicker({
  lat,
  lng,
  onChange,
  onGeolocationError,
}: AddressMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [locating, setLocating] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onChangeRef.current(pos.lat, pos.lng);
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChangeRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure tiles size properly after Dialog open animation
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external lat/lng updates (e.g. geolocation or modal reopen)
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      marker.setLatLng([lat, lng]);
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true });
    }
  }, [lat, lng]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      onGeolocationError?.("Browser Anda tidak mendukung deteksi lokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const nextLat = position.coords.latitude;
        const nextLng = position.coords.longitude;
        markerRef.current?.setLatLng([nextLat, nextLng]);
        mapRef.current?.setView([nextLat, nextLng], 17, { animate: true });
        onChangeRef.current(nextLat, nextLng);
      },
      () => {
        setLocating(false);
        onGeolocationError?.(
          "Gagal mendapatkan lokasi Anda. Pastikan izin lokasi diaktifkan."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="h-44 w-full rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/15 relative bg-slate-100 dark:bg-slate-800">
      <div ref={containerRef} className="w-full h-full z-0" />

      <button
        type="button"
        disabled={locating}
        onClick={handleUseMyLocation}
        className="absolute bottom-2.5 right-2.5 z-[500] bg-white/95 hover:bg-white text-xs font-semibold text-[#0B57D0] px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-70"
      >
        {locating ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{locating ? "Mencari..." : "Gunakan Lokasi Saya"}</span>
      </button>
    </div>
  );
}
