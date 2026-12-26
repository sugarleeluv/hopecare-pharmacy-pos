# Product Requirements Document (PRD): HOPECARE APOTEK

**Nama Produk:** HOPECARE APOTEK  
**Konsep Sistem:** E-Commerce Apotek Multi-Cabang, Hybrid Chatbot & "Tanya Apoteker", Kasir POS, Manajemen Stok, dan Pencatatan Akuntansi Simpel Terintegrasi  
**Slogan Utama (Tagline):** *"Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya."*  
**Slogan Pendukung (Sub-tagline):** *"Cek gejala, tanya apoteker, dan tebus kebutuhan kesehatan langsung dari cabang HopeCare terdekat."*  
**Versi Dokumen:** 2.2 (Revisi 26 Desember 2026 — Odoo-Lite SAK EMKM, Hybrid Auto-Posted + Manual Journal, CRUD Ketat COA & Jurnal, Master Rekanan)  
**Pemilik Produk:** Eka Aprilia Saputri (Super Admin / Product Manager)  
**Standar Akuntansi:** SAK EMKM (Metode Perpetual, Mata Uang IDR)  
**Tech Stack:** Next.js, TypeScript, Tailwind CSS, Prisma ORM, Supabase (PostgreSQL)

---

## Bagian 1: Identitas Produk & Ringkasan Eksekutif

### 1.1. Deskripsi Produk
**HOPECARE APOTEK** (`hopecare-pharmacy-pos`) adalah platform web apotek modern multi-cabang (Semarang Tengah, Banyumanik, Yogyakarta, serta tampilan Konsolidasi Pusat) yang menggabungkan pengalaman belanja obat *online* (*Direct Checkout* oleh pelanggan), konsultasi **Hopy AI & Apoteker SIPA**, pengunggahan resep dokter, sistem **POS Kasir**, manajemen stok & utang PBF, modul **Akuntansi Odoo-Lite (Hybrid Auto-Posted + Manual Journal, CRUD Ketat COA & Jurnal, Master Rekanan)**, serta **Laporan Keuangan Standar SAK EMKM**.

### 1.2. Aturan Jam Operasional (Tidak 24 Jam)
Berbeda dengan apotek 24 jam, setiap cabang **HOPECARE APOTEK** beroperasi mengikuti jam buka reguler **08.00 – 21.00 WIB**:
* **Saat Jam Buka Cabang:** Layanan pengiriman GoSend, ambil di apotek (*Pick Up*), dan konsultasi langsung **"Tanya Apoteker"** berstatus **AKTIF / ONLINE**.
* **Saat Jam Tutup Cabang:** Pelanggan **tetap dapat melakukan *checkout* barang di website** sebagai pesanan terjadwal (*Scheduled Order*) yang diproses saat cabang buka kembali esok pagi, serta tetap dapat berkonsultasi melalui **Hopy AI**.

### 1.3. Sistem Identitas Warna (Design System v3.0)

| Nama Warna | Kode Hex | Penggunaan Utama pada Komponen Antarmuka (UI) |
| :--- | :--- | :--- |
| **HopeCare Royal Blue** | `#0B57D0` | Warna utama merek (*Primary CTA*, menu sidebar aktif, tombol Setujui/Approve, tombol Kirim, badge counter, link & border aktif). Hover: `#0842A0` / `#0947AD`. |
| **Canvas Neutral** | `#F8FAFC` | Latar belakang utama halaman (*flat/editorial*, tanpa gradien berlebihan), input surface, dan area konten sekunder. |
| **Clean White** | `#FFFFFF` | Permukaan kartu (*card surface*), navbar floating pill, modal, drawer, dan tabel data dengan border tipis `slate-200` (`#E2E8F0`). |
| **Soft Blue Tint** | `#EFF6FF` | Badge status informatif (*Pesanan Diterima*, tag tipe jurnal), highlight tipis pada step aktif dan pilihan terpilih. |
| **Semantic Status** | Emerald / Amber / Rose | Semantik terbatas: Emerald (`#10B981`/`#047857`) untuk status Buka/Disetujui/Pembayaran QRIS; Amber untuk Menunggu/Perlu Diskusi/Kebijakan Transaksi; Rose untuk Ditolak/Utang Belum Lunas. |

---

## Bagian 2: Target Pengguna & Peran Akses (RBAC — 5 Role)

1. **Pelanggan (`customer`):**
   * Memilih cabang apotek terdekat (`Semarang Tengah`, `Banyumanik`, `Yogyakarta`) untuk melihat stok obat secara *real-time*.
   * Berbelanja obat/suplemen/alkes di katalog, berkonsultasi dengan **Hopy AI** atau **Apoteker SIPA**, mengunggah resep dokter, melakukan *checkout* (Pick Up / GoSend, pembayaran **QRIS** atau **Cash / Tunai**), dan melacak pesanan.
2. **Apoteker Cabang (`pharmacist`):**
   * Memiliki 3 menu terpisah di Portal Internal: **Konsultasi** (chat murni), **Persetujuan Resep** (panel `TINJAU RESEP DOKTER` + modal `Lihat Detail Resep` + Setujui/Perlu Diskusi/Tolak + chat), dan **Inventori**.
   * Mengirim kartu rekomendasi obat langsung ke chat pasien dan menyetujui resep dokter agar otomatis masuk ke antrean penyiapan obat cabang.
3. **Kasir & Admin Toko (`cashier_admin`):**
   * Memiliki 2 menu di Portal Internal: **Kasir POS** (transaksi *walk-in*, antrean web, shift kasir, riwayat & retur POS — **tanpa tab Kartu Piutang**) dan **Inventori** (restock PBF tunai/bank/kredit & pengajuan retur vendor).
   * **Tidak memiliki akses** ke modul Akuntansi maupun Laporan Keuangan (pemisahan tugas / *Segregation of Duties*).
4. **Staf Akuntansi Pusat (`accounting_staff` — lintas cabang, `branchId: null`):**
   * Akun resmi: **Jeje Dian** (`jeje.akuntansi@hopecare.id`).
   * Memiliki 2 menu terpisah di Portal Internal: **Akuntansi** (100% Auto-Journal: Jurnal Transaksi `PJ`/`PB`/`OP`, Validasi per Hari & Massal, Pelunasan Utang PBF, Catat Beban & Transfer Kas, COA & Tutup Buku) dan **Laporan Keuangan** (SAK EMKM: Laba Rugi, Neraca, Neraca Saldo, CALK + ekspor `.xlsx` & PDF A4).
5. **Super Admin / Pemilik Apotek (`super_admin` — lintas cabang, `branchId: null`):**
   * Akun resmi: **Eka Aprilia** (`eka.aprilia@hopecare.id`).
   * Akses penuh seluruh modul operasional (Kasir POS, Konsultasi, Persetujuan Resep, Inventori, Akuntansi, Laporan Keuangan SAK EMKM, Tim & Staf) serta pengaturan cabang & persetujuan retur vendor PBF.

---

## Bagian 3: Detail Struktur Halaman & Konten per Bagian (UI/UX Breakdown)

### 3.1. Top Bar & Header Navigasi (Multi-Cabang & Status Jam Buka)
* **Sisi Kiri:** Logo resmi **hopecare** (`#0B2545`) **APOTEK** (`#00B4D8`) dengan ikon Hati & Tangan (`#0077B6` $\rightarrow$ `#00B4D8`).
* **Sisi Tengah (Branch Selector):** *Dropdown* pemilih cabang aktif (contoh: *"Cabang Semarang Tengah"*, *"Cabang Banyumanik"*, *"Cabang Yogyakarta"*). Mengganti cabang akan memperbarui stok katalog secara *real-time*.
* **Indikator Jam Operasional:**
  * Saat Buka ($08:00 - 21:00\text{ WIB}$): *Badge* Hijau `"BUKA • Pengiriman Instan & Apoteker Aktif (08.00 - 21.00 WIB)"`.
  * Saat Tutup ($21:01 - 07:59\text{ WIB}$): *Badge* Kuning `"TUTUP • Tetap bisa Checkout (Diproses besok pukul 08.00 WIB)"`.
* **Sisi Kanan:** Tombol pintasan **"Tanya Apoteker"**, Ikon **Keranjang Belanja** (dengan *badge* jumlah item), dan tombol beralih ke **Dashboard Admin / POS**.

### 3.2. Hero Section (Banner Utama, Slogan Apotek & Pencarian Pintar)
* **Latar Visual:** Kombinasi warna `#0B2545` dan `#0077B6` dengan kartu informasi `#F4F9FC`.
* **Label Atas (Badge):** `"APOTEK RESMI MULTI-CABANG TERPERCAYA"` (`#00B4D8`).
* **Headline / Slogan Utama:**
  > **"Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya."**
* **Sub-headline Penjelas:**
  > *"Beli obat asli 100% resmi BPOM, konsultasi keluhan kesehatan via Chatbot & Apoteker, serta checkout langsung dari cabang HopeCare Apotek terdekat di kota Anda."*
* **Smart Search Bar:** Kolom pencarian utama dengan *placeholder*: `"Ketik nama obat, vitamin, atau gejala yang Anda rasakan (misal: demam, batuk, maag, kolesterol)..."` dilengkapi tombol **Cari Obat** (`#00B4D8`).
* **Dual Call-to-Action (CTA):**
  1. **Belanja Obat Sekarang** (Tombol `#00B4D8` teks `#0B2545`).
  2. **Tanya Apoteker / Cek Gejala** (Tombol `#FFFFFF` teks `#0B2545`).
* **3 Poin Keunggulan (Trust Badges):**
  * `100% Obat Asli & Resmi BPOM`
  * `Didampingi Apoteker Berlisensi (SIPA)`
  * `Stok Real-Time Multi-Cabang`

### 3.3. Section Layanan Utama (Quick Action Cards)
Tiga kartu interaktif dengan latar `#F4F9FC` dan aksen `#0077B6`:
1. **Chatbot Keluhan Umum (Saran Cepat):** *"Bingung pilih obat? Ceritakan gejala awal Anda, asisten pintar kami siap memberi rekomendasi obat bebas."* $\rightarrow$ CTA: **Mulai Cek Gejala**.
2. **Tanya Apoteker (Live Consultation):** *"Butuh konsultasi dosis, interaksi obat, atau tebus resep? Chat langsung dengan Apoteker cabang kami."* $\rightarrow$ CTA: **Hubungi Apoteker** (Menampilkan status *Online/Offline* sesuai jam buka cabang).
3. **Unggah Resep Dokter:** *"Punya foto resep fisik? Unggah di sini, apoteker kami akan menyiapkan rincian obat langsung ke keranjang Anda."* $\rightarrow$ CTA: **Upload Resep**.

### 3.4. Section Katalog & Kategori Produk (Berbasis Stok Cabang)
* **Filter Kategori & Keluhan:** `Semua Produk`, `Demam & Nyeri`, `Batuk & Flu`, `Lambung & Pencernaan`, `Vitamin & Suplemen`, `Ibu & Anak`, `Obat Resep`, `Alat Kesehatan`.
* **Komponen Kartu Produk (Product Card):**
  * Foto obat dan label golongan obat (`Obat Bebas`, `Obat Bebas Terbatas`, `Obat Keras / Wajib Resep`).
  * Nama produk, kemasan/satuan (per Strip / per Botol), dan Harga Jual (`#0B2545`).
  * **Indikator Stok Cabang:** Menampilkan sisa stok nyata di cabang terpilih (contoh: `"Stok Cabang Semarang Tengah: 35 Strip"`).
  * **Tombol Aksi (`#00B4D8`):** **"+ Keranjang"** untuk obat bebas, atau **"Konsultasi / Tebus via Apoteker"** untuk obat keras wajib resep.

### 3.5. Widget Hybrid Chatbot & "Tanya Apoteker" (Floating Panel)
Terletak di pojok kanan bawah layar dengan tombol mengambang `#00B4D8`:
* **Lapis 1 — Asisten Chatbot (Saran & Keluhan General):**
  * Menyediakan pilihan topik keluhan cepat (*Quick Replies*): `Demam & Pusing`, `Batuk & Flu`, `Maag / Lambung`, `Vitamin Anak & Dewasa`, `Jam Buka Cabang`.
  * Saat pelanggan memilih atau mengetik keluhan, Chatbot memberikan saran pertolongan pertama, menampilkan **Kartu Rekomendasi Obat** yang stoknya tersedia di cabang terpilih, lengkap dengan tombol **"+ Keranjang"** di dalam ruang *chat*.
* **Lapis 2 — Eskalasi ke "Tanya Apoteker" (Live Handover):**
  * Tersedia tombol **"Tanya Apoteker Sekarang"** (`#0077B6`) di bagian atas/bawah jendela *chat*.
  * Ketika diklik pada jam buka cabang, riwayat keluhan pelanggan di Chatbot langsung diteruskan ke layar Apoteker cabang yang bertugas sehingga pelanggan tidak perlu mengetik ulang keluhannya.
  * Apoteker dapat membalas pesan, memeriksa foto resep, dan mengirimkan rekomendasi obat langsung ke ruang *chat* pelanggan.

### 3.6. Halaman Keranjang & Direct Checkout Website
* **Informasi Cabang Pengirim:** Menampilkan nama cabang apotek yang melayani pesanan beserta status jam bukanya.
* **Daftar Item & Validasi Kuantitas:** Pengaturan jumlah barang (`-` / `+`) dengan validasi $\text{Qty}_{\text{order}} \le \text{Qty}_{\text{branch\_stock}}$.
* **Pilihan Metode Pengiriman / Pengambilan:**
  1. *Ambil di Apotek Cabang (Click & Collect)* — Bebas ongkos kirim, pesanan disiapkan di kasir cabang.
  2. *Kurir Instan Lokal Cabang* — Tersedia selama jam operasional cabang ($08:00 - 20:30\text{ WIB}$).
  3. *Pengiriman Terjadwal / Reguler* — Untuk pesanan di luar jam buka atau pengiriman luar area.
* **Metode Pembayaran:** QRIS Instan, Virtual Account Bank, E-Wallet, atau Bayar di Kasir (khusus *Click & Collect*).
* **Tombol "Bayar & Checkout Sekarang" (`#00B4D8`):** Menghasilkan nomor *Invoice*, memotong stok cabang secara *real-time*, mengirim pesanan ke layar POS Admin cabang, dan mencatat jurnal akuntansi otomatis.

### 3.7. Dashboard Admin Toko (POS, Stok Jual-Beli & Akuntansi Simpel)
Menggunakan *sidebar* berwarna `#0B2545` dan area kerja `#FFFFFF`:
1. **Menu Kasir (POS Offline & Antrean Pesanan Web):**
   * Pencarian cepat obat berdasarkan nama/SKU/barcode untuk melayani pembeli *walk-in* di toko fisik.
   * Ringkasan struk belanja, input diskon, pilihan metode bayar (`Tunai`, `QRIS`, `Debit`), kalkulator uang diterima & kembalian otomatis, serta cetak struk.
   * Panel **Antrean Pesanan Website** untuk memproses pesanan *online* yang masuk ke cabang tersebut.
2. **Menu Inventori & Pembelian Stok (Jual-Beli Cabang):**
   * Tabel daftar obat per cabang lengkap dengan Nomor *Batch*, Tanggal Kedaluwarsa (*Expired Date*), **Harga Beli / Modal (HPP)**, **Harga Jual**, dan indikator stok menipis (*Low Stock Alert*).
   * Formulir **"Input Pembelian Stok (Restock PBF/Supplier)"** baik secara Tunai maupun Kredit (Utang Dagang).
3. **Menu Pencatatan Akuntansi Simpel:**
   * Filter laporan berdasarkan **Cabang Tertentu** atau **Gabungan Semua Cabang**.
   * Formulir **"Catat Biaya Operasional Toko"** (listrik, gaji staf, plastik kemasan, biaya kirim lokal).
   * **Jurnal Umum Otomatis**, **Buku Kas Harian (Cashflow)**, dan **Laporan Laba Rugi Simpel**.

---

## Bagian 4: Spesifikasi Fungsional & User Stories

| Kode | Modul | User Story | Kriteria Penerimaan (Acceptance Criteria) |
| :--- | :--- | :--- | :--- |
| **US-01** | **Multi-Cabang & Non-24 Jam** | Sebagai **Pelanggan**, saya dapat memilih cabang apotek terdekat dan melihat status buka/tutup cabang secara jelas. | 1. Mengubah cabang di *header* otomatis memuat stok milik cabang tersebut.<br>2. Jika cabang sedang tutup, sistem menampilkan informasi jam buka esok hari dan mengubah mode *checkout* menjadi *Scheduled Order*. |
| **US-02** | **Hybrid Chatbot & Tanya Apoteker** | Sebagai **Pelanggan**, saya dapat berkonsultasi keluhan umum ke Chatbot dan beralih ke Apoteker jika membutuhkan konsultasi mendalam. | 1. Chatbot hanya merekomendasikan obat bebas/bebas terbatas yang tersedia di cabang terpilih.<br>2. Tombol **"Tanya Apoteker"** meneruskan transkrip percakapan ke Apoteker cabang pada jam operasional. |
| **US-03** | **Direct Checkout Website** | Sebagai **Pelanggan**, saya dapat langsung melakukan *checkout* dan pembayaran di website tanpa harus berpindah aplikasi. | 1. Sistem memvalidasi kuantitas beli tidak melebihi stok cabang.<br>2. Transaksi lunas otomatis mengurangi stok cabang, masuk ke antrean POS cabang, dan tercatat di modul akuntansi. |
| **US-04** | **POS Kasir & Stok Jual-Beli** | Sebagai **Admin Toko**, saya dapat melayani penjualan kasir (*offline*) dan mencatat pembelian stok baru (*restock*) pada cabang saya. | 1. Penjualan POS dan *Checkout* Website memotong tabel stok cabang yang sama secara *real-time*.<br>2. Input pembelian stok (*restock*) otomatis menambah stok cabang dan mencatat jurnal pembelian. |
| **US-05** | **Akuntansi Simpel Otomatis** | Sebagai **Admin / Pemilik**, saya dapat melihat Buku Kas dan Laporan Laba Rugi yang terbentuk otomatis dari aktivitas POS, Web, dan Stok. | 1. Setiap penjualan otomatis menghitung HPP dan laba kotor.<br>2. Admin dapat menginput biaya operasional toko.<br>3. Laporan Laba Rugi dan Arus Kas dapat dilihat per cabang maupun konsolidasi. |

---

## Bagian 5: Modul Akuntansi & Laporan Keuangan — REVISI V2.2 (Odoo-Lite SAK EMKM)

### 5.1. Prinsip Dasar & Batasan Ruang Lingkup
- **Standar Pencatatan:** SAK EMKM dengan metode persediaan perpetual, mata uang tunggal (IDR), dan dukungan multi-cabang (Semarang Tengah, Banyumanik, Yogyakarta, serta tampilan Konsolidasi Pusat).
- **Alur Jurnal Hybrid (Auto-Posted + Manual):**
  - Transaksi operasional rutin (Penjualan POS/Web, Restock PBF, Retur Vendor, Tutup Shift, Pelunasan Utang PBF, Beban Operasional, dan Transfer Kas) otomatis membentuk jurnal berstatus **`POSTED`** (*Terekam*) secara *real-time* tanpa perlu validasi manual harian.
  - Untuk transaksi non-rutin (setoran modal, prive, pendapatan lain-lain, penyesuaian akhir bulan), tersedia tombol **`+ Baru`** (*Entri Jurnal Manual*, tipe **`JU`**) dengan status awal **`DRAFT`** sebelum direkam menjadi **`POSTED`**.
- **Aturan CRUD Ketat Jurnal & Jurnal Koreksi:**
  - Jurnal berstatus **`DRAFT`** bebas diedit maupun dihapus permanen karena belum masuk ke Buku Besar dan Laporan Keuangan.
  - Jurnal yang sudah **`POSTED`** (baik otomatis maupun manual) dikunci mati dari Edit dan Hapus. Perbaikan hanya boleh dilakukan lewat fitur **Buat Jurnal Koreksi (`JK`)** dengan pilihan **Balikkan Penuh (*Reverse*)** atau **Koreksi & Input Ulang**, wajib mencantumkan alasan, dan otomatis tertaut ke jurnal asalnya.
  - Jurnal berstatus **`REVERSED`** dan **`JK`** bersifat *read-only*.
- **CRUD Ketat Bagan Akun (COA):**
  - 13 akun inti sistem (`isSystem: true`) dikunci mati (tidak bisa diubah kode/kategori/saldo normal atau dihapus).
  - Akun baru (`isSystem: false`) wajib memenuhi format `X-XXX`, prefix kode sesuai kategori, dan saldo normal otomatis (kecuali ditandai sebagai **Akun Kontra** / `isContra: true`).
  - Akun custom yang belum pernah dipakai (`usageCount === 0`) bebas diedit dan dihapus permanen; jika sudah pernah dipakai (`usageCount > 0`), kode/kategori/saldo normal dikunci dan hanya boleh edit nama atau diarsipkan (`isActive: false`).
- **Master Rekanan (Supplier & Pelanggan):** Staf dapat menginput manual data Supplier (PBF) dan Pelanggan (Customer) agar terhubung konsisten di POS, Restock PBF, Utang PBF, Umur Utang, dan kolom Rekanan di Entri Jurnal.
- **Cash & QRIS Only (Tanpa Piutang):** Fitur Kartu Piutang dan Umur Piutang dihapus total dari sistem, termasuk dari panel Kasir POS.
- **Out of Scope V1:** Validasi manual transaksi rutin harian, *Reset to Draft* untuk jurnal `POSTED`, Jadwal Depresiasi/Aktiva Tetap, Akuntansi Analitik, Multi-Ledger, Fiscal Position, Deferred Revenue/Expense, Pelaporan SPT, dan Chatter/Messaging ERP.

### 5.2. Hak Akses & Pemisahan Tugas (RBAC Modul Akuntansi & Laporan)
- **`accounting_staff` (Jeje Dian, `jeje.akuntansi@hopecare.id`, Pusat `branchId: null`):** Akses penuh ke menu Akuntansi & Laporan Keuangan semua cabang (pantau jurnal, CRUD jurnal manual/koreksi, CRUD COA custom, kelola Master Rekanan, bayar utang PBF, catat beban & transfer kas, atur Lock Dates, cetak laporan).
- **`super_admin` (Eka Aprilia, Pusat `branchId: null`):** Akses penuh ke seluruh modul aplikasi termasuk Akuntansi, Laporan Keuangan, audit jurnal, dan manajemen staf.
- **`cashier_admin` (Ajeng Dian, Per Cabang):** Menu Akuntansi & Laporan disembunyikan. Fokus operasional Kasir POS (bisa pilih atau tambah cepat Pelanggan), buka/tutup shift, penerimaan restock PBF, dan inventori cabang.
- **Keamanan API:** Endpoint `/api/accounting/*`, `/api/admin/journals/*`, `/api/admin/expenses`, `/api/admin/cash-transfers`, `/api/admin/periods`, dan `/api/admin/reports/*` dikunci hanya untuk `["accounting_staff", "super_admin"]`. Endpoint `/api/admin/partners` (`GET` & `POST` Pelanggan) boleh diakses `cashier_admin` untuk kebutuhan POS.

### 5.3. Arsitektur Menu & Spesifikasi Fitur

#### A. Menu 1: Akuntansi (5 Sub-Tab)
1. **Entri Jurnal (Hybrid + CRUD Ketat + Jurnal Koreksi):**
   - Kolom tabel: `Tanggal | Nomor | Rekanan | Referensi | Jenis Jurnal (PJ/PB/OP/JU/JK) | Total | Status | Aksi`.
   - Filter: Cabang (`Semua Cabang` / per cabang), rentang tanggal (`00:00:00` sampai `23:59:59 WIB`), pencarian bebas, filter pill status (`Semua`, `Terekam`, `Draft`, `Dibatalkan/Koreksi`), dan jumlah baris (`10`, `25`, `50`).
   - Form **`+ Baru`** (Manual): input Referensi, Tanggal Akuntansi, Cabang, Jenis Jurnal (`JU`), dan baris Item Jurnal (Akun COA aktif, Rekanan, Label, Debit, Kredit). Validasi wajib balance (`Total Debit === Total Kredit`, minimal 2 baris) dan cek Lock Date. Bisa simpan sebagai `DRAFT` atau langsung `POSTED`.
   - Detail Jurnal (*Odoo-Lite*): Status pipeline di atas (`Draft -> Terekam / Dibatalkan`), header info, tabel Item Jurnal 5 kolom + baris Total, tombol aksi sesuai status (`Edit`, `Rekam`, `Hapus` untuk `DRAFT`; tombol `Buat Jurnal Koreksi` untuk `POSTED`), serta panel **Riwayat Audit** (pembuat, waktu rekam, link ke jurnal koreksi, dan alasan).
2. **Utang PBF (Vendor Payables):**
   - Daftar pembelian kredit PBF (`2-101`) terhubung ke Master Supplier dengan filter `UNPAID`, `PARTIAL`, `PAID`, `Semua`, dan KPI ringkas (`Total Utang Aktif`, `Jumlah Faktur Belum Lunas`, `Terbayar Bulan Ini`).
   - Modal **Bayar Utang PBF**: mendukung cicilan/lunas, pilih sumber dana (`1-101` Kas atau `1-102` Bank), otomatis update status utang dan membuat auto-jurnal `POSTED`.
3. **Beban & Transfer Kas (Form Auto-Posted):**
   - **Form Catat Beban:** pilih cabang, akun beban dari COA (default `5-201` atau akun beban custom), kategori (`Listrik/Air`, `Gaji/Operasional`, `ATK`, `Biaya Admin QRIS`, `Biaya Admin Bank`, `Lainnya`), nominal, tanggal, sumber dana (Kas/Bank), catatan. Otomatis jurnal `POSTED`.
   - **Form Transfer Kas:** pilih tipe (`Setoran Tunai Kasir ke Bank` atau `Pencairan QRIS ke Bank`), cabang, nominal, tanggal, catatan. Otomatis jurnal `POSTED` Debit `1-102` vs Kredit `1-101`.
4. **Master Rekanan (Supplier PBF & Pelanggan):**
   - Filter pill **Pemasok / PBF (`SUPPLIER`)** dan **Pelanggan (`CUSTOMER`)** + pencarian + tombol **`+ Tambah Rekanan`**.
   - **Supplier:** Nama PBF, Kode (opsional), PIC, No. WA/Telepon, Alamat, Info Rekening Bank, Default Termin Jatuh Tempo (hari).
   - **Pelanggan:** Nama Pelanggan, No. HP/WA, Alamat, Kategori (`Umum`, `Member`, `Klinik/Instansi`). Terpisah dari tabel `User` agar pelanggan *walk-in* POS tidak perlu akun login.
5. **Bagan Akun (COA) & Lock Dates:**
   - **13 Akun Sistem (`isSystem: true`):**

| Kode Akun | Nama Akun | Kategori | Saldo Normal | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **1-101** | Kas | ASET | DEBIT | Akun Sistem |
| **1-102** | Bank | ASET | DEBIT | Akun Sistem |
| **1-104** | Persediaan Obat & Alkes | ASET | DEBIT | Akun Sistem |
| **2-101** | Utang Dagang PBF | KEWAJIBAN | CREDIT | Akun Sistem |
| **2-102** | Utang PPN 11% | KEWAJIBAN | CREDIT | Akun Sistem |
| **3-101** | Modal | EKUITAS | CREDIT | Akun Sistem |
| **3-102** | Prive | EKUITAS | DEBIT | `isContra: true` |
| **4-101** | Pendapatan Penjualan | PENDAPATAN | CREDIT | Akun Sistem |
| **4-102** | Diskon Penjualan | PENDAPATAN | DEBIT | `isContra: true` |
| **4-201** | Pendapatan Lain-lain | PENDAPATAN | CREDIT | Akun Sistem |
| **5-101** | Harga Pokok Penjualan / HPP | BEBAN | DEBIT | Akun Sistem |
| **5-201** | Beban Operasional | BEBAN | DEBIT | Akun Sistem |
| **5-209** | Selisih Kas | BEBAN | DEBIT | Akun Sistem |

   - **Fitur CRUD Ketat COA:** Search, filter kategori/status, tombol **`+ Tambah Akun`**, badge `Sistem`/`Custom`, kolom jumlah pemakaian (`usageCount`), aksi Edit/Arsip/Hapus sesuai aturan kunci.
   - **Lock Dates:** Pengaturan tanggal tutup buku (`OPEN`/`CLOSED`). Backend menolak input transaksi, jurnal manual, pelunasan utang, beban, atau koreksi pada tanggal `<= Lock Date`.

#### B. Menu 2: Laporan Keuangan (SAK EMKM & Rekap)
- **Sumber Data:** Ditarik *real-time* hanya dari jurnal berstatus **`POSTED`** (termasuk `JK` yang `POSTED`). Tampilkan info tipis jika ada jurnal `DRAFT` pada periode tersebut.
- **Filter:** Cabang (`Semua Cabang` / per cabang), Mode Periode (`Per Bulan`, `Rentang Tanggal`, `Per Tahun`).
- **Tab Laporan:**
  - **Statement SAK EMKM:** Laba Rugi, Posisi Keuangan (Neraca), Arus Kas, dan CALK.
  - **Ledgers:** Neraca Saldo (*Trial Balance*) dan Buku Besar Umum (filter per akun COA).
  - **Pendukung Apotek:** Umur Utang PBF (`Belum Jatuh Tempo`, `1-30 Hari`, `>30 Hari`), Valuasi Stok (`1-104` per cabang), Rekap PPN 11% (`2-102`).
- **Ekspor & Cetak:** Ekspor Excel (`.xlsx`) sesuai tab aktif dan Cetak PDF A4 resmi (logo HopeCare Apotek, standar SAK EMKM IDR, dan pengesahan Semarang oleh **Eka Aprilia**).

### 5.4. Matriks Otomatisasi & Status Jurnal

| Aktivitas / Sumber | Tipe | Debit | Kredit | Status |
| :--- | :---: | :--- | :--- | :---: |
| Penjualan POS/Web | `PJ` | `1-101`/`1-102`, `4-102` (opsional), `5-101` | `4-101`, `2-102` (opsional), `1-104` | `POSTED` |
| Tutup Shift Selisih Kurang | `OP` | `5-209` | `1-101` | `POSTED` |
| Restock PBF Kredit | `PB` | `1-104` | `2-101` | `POSTED` |
| Restock PBF Tunai/Transfer | `PB` | `1-104` | `1-101`/`1-102` | `POSTED` |
| Retur Pembelian PBF | `PB` | `2-101` | `1-104` | `POSTED` |
| Pelunasan Utang PBF | `OP` | `2-101` | `1-101`/`1-102` | `POSTED` |
| Catat Beban Operasional | `OP` | `5-201` (atau akun beban COA) | `1-101`/`1-102` | `POSTED` |
| Transfer Kas / Pencairan QRIS | `OP` | `1-102` | `1-101` | `POSTED` |
| Entri Jurnal Manual (`+ Baru`) | `JU` | Sesuai input akuntan (Modal, Prive, Pendapatan Lain, Penyesuaian) | Sesuai input akuntan | `DRAFT` → `POSTED` |
| Jurnal Koreksi | `JK` | Membalik posisi Debit & Kredit jurnal `POSTED` asal | Membalik posisi Debit & Kredit jurnal asal | Asal → `REVERSED`, Baru `JK` → `POSTED` |

### 5.5. Panduan UI/UX Modul Akuntansi & Laporan
- Flat minimalis HopeCare (`#F8FAFC` background, `#FFFFFF` card `rounded-2xl`, `border-slate-200`, aksen primer `#0B57D0`, tab aktif navy). Tanpa gradien, tanpa banner gelap bergelombang, tanpa efek glow atau kartu pastel pekat.

---

## Bagian 6: Struktur Database Inti & Perubahan Skema Prisma (V2.2)

1. **`User`:** tambah role `accounting_staff` (seed **Jeje Dian**, `jeje.akuntansi@hopecare.id`, `branchId: null`).
2. **`Partner` (Master Rekanan):** `id`, `code`, `name`, `type` (`SUPPLIER | CUSTOMER`), `category`, `phone`, `contactPerson`, `address`, `bankAccount`, `defaultDueDays` (default `30`), `isActive`, `createdAt`.
3. **`Account` (COA):** `code` (unique), `name`, `category`, `normalBalance`, `isSystem`, `isContra`, `isActive`, `createdBy`, `updatedAt`.
4. **`JournalEntry`:** `journalType` (`PJ | PB | OP | JU | JK`), `status` (`DRAFT | POSTED | REVERSED`, default `POSTED`), `isManual`, `partnerId`, `partnerName`, `correctedJournalId` (opsional, self-relation ke jurnal asal), `postedAt`, `postedBy`, `cancelReason`.
5. **`VendorPurchase`:** `partnerId`, `paidAmount` (default `0`), `paymentStatus` (`UNPAID | PARTIAL | PAID`), `dueDate`.
6. **`VendorPayablePayment`:** `id`, `vendorPurchaseId` (`onDelete: Cascade`), `amount`, `paymentSource` (`kas | bank`), `paidAt`, `paidBy`, `notes`.
7. **Seed Wajib V2.2:** 13 akun sistem COA, akun **Jeje Dian**, contoh 3 PBF + 3 Pelanggan, Jurnal Modal Awal (1 Des 2026: Dr Kas `Rp 25.000.000`, Dr Bank `Rp 125.000.000`, Cr Modal `Rp 150.000.000`), dan contoh transaksi Desember 2026 (`PJ`, `PB` kredit, `OP` beban, dan 1 `JU` `DRAFT`).


## Spesifikasi Halaman Detail Produk (`/katalog/[slug]`)

### 1. Akses & Navigasi
- User dapat mengklik area gambar atau nama produk pada kartu di halaman `/katalog` untuk membuka `/katalog/[slug]`.
- Tombol `+ Keranjang` / `Unggah Resep` di kartu katalog tetap berfungsi langsung tanpa memaksa pindah halaman (`e.stopPropagation()`).
- Breadcrumb ringkas di atas konten: `Beranda / Katalog / {Nama Produk}`.

### 2. Struktur Layout (3 Kolom ala Tokopedia, Style HopeCare `#0B57D0`)
- **Kolom Kiri (~32%):** Container foto produk persegi (`rounded-2xl bg-white border border-slate-200/80`). Jika produk memiliki `is_rx = true`, tampilkan badge tipis `Rx` di pojok kiri atas.
- **Kolom Tengah (~40%):**
  - Judul produk (`text-xl sm:text-2xl font-bold text-slate-900`).
  - Subjudul 1 baris: `{Kemasan} · {Kategori/Keluhan}` (contoh: `Botol 60 Tablet · Vitamin & Suplemen`).
  - Harga produk (`text-2xl font-bold text-slate-900 tabular-nums`).
  - Seksi **Detail Produk** (underline aktif `#0B57D0`) dengan key-value dinamis sesuai tipe produk:
    - **Obat Bebas / Vitamin & Suplemen** *(Blackmores, Paracetamol, Antasida, Promag, Sanmol, Siladex, OBH Combi, Cetirizine, Insto, Betadine, Oralit, Neurobion)*: tampilkan `Kemasan`, `Dosis / Aturan Pakai`, `Kategori`, dan `Deskripsi`.
    - **Obat Resep (`Rx`)** *(Amoxicillin 500mg, Metformin 500mg, Simvastatin 10mg, Amlodipine Besylate 5mg)*: tampilkan `Kemasan`, `Aturan Pakai` (`Sesuai resep dokter`), `Golongan` (`Obat Keras · Wajib Resep`), dan `Deskripsi`.
    - **Alat Kesehatan (Alkes)** *(Pulse Oximeter Digital, Termometer Digital Beurer)*: ganti label `Dosis` menjadi `Cara Penggunaan` / `Fungsi`, tetap tampilkan `Satuan` (`Pcs`), `Kategori` (`Alat Kesehatan`), dan `Deskripsi`.
- **Kolom Kanan (~28%, Sticky Card `Atur Jumlah`):**
  - **Jika Non-Rx (Obat Bebas, Suplemen, Alkes):**
    - Stepper jumlah (`- 1 +`) + indikator `Stok: {stokCabangAktif}` (tersinkron dengan cabang aktif di Navbar; jika stok 0, tombol dinonaktifkan dengan label `Stok Habis di Cabang Ini`).
    - Baris `Subtotal` dinamis (`harga * qty`).
    - Tombol utama solid `#0B57D0`: `+ Keranjang`.
    - Tombol sekunder outline `#0B57D0`: `Beli Langsung` (memasukkan item ke checkout dan langsung mengarahkan ke `/checkout`).
  - **Jika Obat Resep (`is_rx = true`):**
    - Sembunyikan stepper jumlah dan tombol `+ Keranjang`.
    - Tampilkan keterangan singkat 1 baris: `Memerlukan resep dokter yang valid.`
    - Tombol utama solid `#0B57D0`: `Unggah Resep` (mengarahkan ke alur unggah resep dengan produk terpilih).
  - **Aksi Bawah (Semua Tipe Produk):** 2 tombol teks tipis berdampingan: `Tanya Apoteker` (mengarah ke `/konsultasi?produk={slug}`) dan `Bagikan` (salin tautan halaman + toast singkat).

### 3. Guardrail Anti-Slop (Yang Dilarang Ditampilkan)
- **Jangan** tampilkan rating/ulasan dummy (`★ 4.9`, `Terjual 500+`), tombol `Wishlist`, atau atribut marketplace tidak relevan (`Kondisi: Baru`, `Berat Satuan`, `Min. Beli`, `Etalase`).
- **Jangan** tampilkan warna cyan/navy lama atau kotak peringatan kuning berlebihan.
- Pastikan semua data spesifikasi per produk diambil dari database/seed produk HopeCare (bukan teks generik).



## Bagian 7: Ringkasan Riwayat Revisi (Changelog v3.0 — Desember 2026)

| Area | Ringkasan Revisi yang Diimplementasikan |
| :--- | :--- |
| **Design System & Landing Page** | Penyelarasan seluruh antarmuka ke palet resmi HopeCare (`#0B57D0`, `#F8FAFC`, `#FFFFFF`, `border-slate-200`), redesign Landing Page bergaya 3D Clay (`/`), 4 kartu layanan Bento, 3 kartu cabang resmi (`Semarang Tengah`, `Banyumanik`, `Yogyakarta`), dan Footer bergaya Clay. |
| **Katalog, Keranjang & Checkout** | Katalog 5-kolom compact (`/katalog`), halaman Detail Produk 3-kolom (`/katalog/[slug]`), tombol & drawer Keranjang flat-list dengan progress bar **Gratis Ongkir ≥ Rp 300.000**, serta Checkout 2-kolom Tokopedia-style dengan kartu *Produk yang Dibeli* yang dapat diedit dan modal alamat berpeta interaktif (Leaflet + OpenStreetMap). |
| **Pembayaran & Kebijakan Retur** | Metode pembayaran dibatasi ketat menjadi **QRIS** dan **Cash / Tunai** (frontend & backend). Kebijakan penjualan customer: *"Barang yang sudah dibeli tidak dapat dikembalikan"* tanpa fitur refund customer; fitur retur/refund hanya berlaku untuk pembelian dari vendor PBF dengan persetujuan admin. Tab **Kartu Piutang** dihapus dari Kasir POS. |
| **Chat Hopy, Resep & Portal Apoteker** | Redesign drawer chat 3-state **Hopy** + floating toggle `Tanya Hopy`, kartu rekomendasi obat interaktif di chat, halaman panduan (`/panduan-resep`) & unggah resep 2-tahap (`/unggah-resep`), serta pemisahan menu Portal Apoteker menjadi **Konsultasi** (chat murni) dan **Persetujuan Resep** (`/admin/persetujuan-resep`) lengkap dengan panel adaptif `TINJAU RESEP DOKTER` dan modal **Lihat Detail Resep** (zoom & putar 90°). |
| **Lacak Pesanan** | Penyelarasan palet warna halaman **Lacak Pesanan** ke `#0B57D0` / `#F8FAFC` dan pembersihan teks filler (judul ringkas, stepper 1 baris, penghapusan `(-)` dan duplikasi `Pick Up - `, footer 1 baris). |
| **RBAC, Akuntansi Odoo-Lite (V2.2) & Laporan SAK EMKM** | Penambahan role `accounting_staff` (**Jeje Dian**, `jeje.akuntansi@hopecare.id`, lintas cabang) dan pembatasan ketat seluruh API akuntansi/laporan hanya untuk `["accounting_staff", "super_admin"]` (disembunyikan dari `cashier_admin`; `/api/admin/partners` GET/POST Pelanggan terbuka untuk POS `cashier_admin`). Pemisahan menu **Akuntansi** (5 sub-tab: *Entri Jurnal* Hybrid Auto-Posted + Manual `JU` `DRAFT -> POSTED` & *Jurnal Koreksi* `JK`, *Utang PBF*, *Beban & Transfer Kas*, *Master Rekanan* PBF/Pelanggan, *Bagan Akun COA* dengan CRUD ketat 13 akun sistem + *Lock Dates*) dan menu **Laporan Keuangan** (Statement SAK EMKM: *Laba Rugi*, *Neraca*, *Arus Kas*, *CALK*; Ledgers: *Neraca Saldo*, *Buku Besar Umum*; Pendukung: *Umur Utang PBF*, *Valuasi Stok*, *Rekap PPN 11%* + ekspor `.xlsx` & PDF A4 resmi berlogo HopeCare dengan pengesahan **Eka Aprilia**). |
