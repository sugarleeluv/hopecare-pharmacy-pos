# HOPECARE APOTEK

> *"Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya."*

Platform web apotek terpadu multi-cabang yang menggabungkan **E-Commerce Direct Checkout**, **Hybrid Chatbot AI & "Tanya Apoteker"**, **Kasir POS & Antrean Pesanan Web**, **Manajemen Inventori & Restock PBF**, **Mesin Akuntansi Perpetual Otomatis**, serta **Segregation of Duties (RBAC)**.

## Fitur Utama

1. **Multi-Cabang & Operasional Non-24 Jam (`08:00 - 21:00 WIB`)**
   - 3 cabang aktif: Semarang Tengah (`SMG`), Banyumanik (`BYM`), dan Yogyakarta (`YK`).
   - Stok katalog & Apoteker PJ berubah real-time saat cabang diganti.
   - Saat cabang tutup: Kurir Instan nonaktif, checkout otomatis berjalan sebagai **Scheduled Order** (diproses besok pukul `08:00 WIB`), dan Chatbot AI tetap aktif.
2. **Katalog, Smart Search & Direct Checkout**
   - Pencarian berdasarkan nama obat, SKU, maupun gejala (`symptom_tags`).
   - Validasi ketat `Qty_order <= Qty_branch_stock`, proteksi obat keras (`keras` wajib resep/apoteker), dan penguncian metode *Bayar di Kasir* khusus *Click & Collect*.
   - Halaman pelacakan pesanan pelanggan (`/pesanan`) dengan 4-step progress real-time.
3. **Widget Hybrid Chatbot & "Tanya Apoteker"**
   - **Lapis 1 (Chatbot AI):** Rekomendasi obat bebas tersedia di cabang terpilih + tombol `+ Keranjang` di dalam chat.
   - **Lapis 2 (Live Handover):** Meneruskan riwayat percakapan ke Apoteker cabang + dukungan unggah foto resep dokter & kartu tebus obat Rx terverifikasi.
4. **Dashboard Internal & Segregation of Duties (RBAC)**
   - **Portal Login Staff Terpisah (`/staff/login`)** dengan password ter-hash `scrypt` dan cookie `httpOnly` bertanda tangan HMAC-SHA256.
   - **Apoteker (`pharmacist`):** Ruang Chat & Verifikasi Resep (SIPA) + lihat stok cabang.
   - **Kasir / Admin Toko (`cashier_admin`):** POS Kasir + cetak struk thermal 80mm, Antrean Pesanan Web, Restock PBF, Biaya Operasional, dan Akuntansi cabang sendiri.
   - **Super Admin / Owner (`super_admin`):** Konsolidasi Akuntansi lintas cabang, audit stok, pengaturan jam buka/tutup, & penerbitan akun staff perusahaan.
5. **Mesin Akuntansi Perpetual Otomatis (COA `1-101` s/d `6-101`)**
   - Auto-journaling 2 pasang jurnal penjualan (`Kas/Bank` vs `Pendapatan`, `HPP` vs `Persediaan`), pembelian restock PBF (Tunai/Bank/Utang Dagang `2-101`), dan biaya operasional (`6-101`).
   - Laporan Laba Rugi Simpel, Buku Kas Harian, Valuasi Persediaan, dan Jurnal Umum dengan verifikasi *Trial Balance*.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS (Design System *Clinical Clarity*)
- **Database & ORM:** Prisma ORM + SQLite (siap migrasi ke PostgreSQL)
- **Validasi & Keamanan:** Zod, `crypto.scryptSync`, HMAC-SHA256 `httpOnly` cookie, Edge Middleware RBAC

## Cara Menjalankan di Lokal

1. **Install dependencies:**
   ```bash
   pnpm install
   ```
2. **Salin file environment:**
   ```bash
   cp .env.example .env
   ```
   *(Edit `AUTH_SECRET` di `.env` dengan string acak minimal 32 karakter.)*
3. **Push skema database & jalankan seed data:**
   ```bash
   pnpm run db:push
   pnpm run db:seed
   ```
4. **Jalankan development server:**
   ```bash
   pnpm dev
   ```

## Daftar Halaman

- `/` — Storefront Pelanggan, Katalog Multi-Cabang & Widget Hybrid Chatbot
- `/checkout` — Halaman Direct Checkout Pelanggan
- `/pesanan` — Pelacakan Status Pesanan & Pengiriman
- `/login` — Masuk & Registrasi Akun Pasien
- `/staff/login` — Portal Login Internal Perusahaan (Khusus Staff)
- `/admin` — Dashboard Internal (RBAC: POS, Chat Apoteker, Stok PBF, Akuntansi, Kelola Akun)

## Catatan Keamanan Produksi

- Jangan pernah commit file `.env`, `prisma/dev.db`, atau isi folder `public/uploads/` ke repository.
- Wajib isi `AUTH_SECRET` dengan secret acak yang kuat sebelum deploy produksi.
- Segera ganti atau hapus akun/password seed default pada lingkungan produksi.
