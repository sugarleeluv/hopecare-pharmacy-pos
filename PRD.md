# Product Requirements Document (PRD): HOPECARE APOTEK

**Nama Produk:** HOPECARE APOTEK  
**Konsep Sistem:** E-Commerce Apotek Multi-Cabang, Hybrid Chatbot & "Tanya Apoteker", Kasir POS, Manajemen Stok, dan Pencatatan Akuntansi Simpel Terintegrasi  
**Slogan Utama (Tagline):** *"Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya."*  
**Slogan Pendukung (Sub-tagline):** *"Cek gejala, tanya apoteker, dan tebus kebutuhan kesehatan langsung dari cabang HopeCare terdekat."*  
**Versi Dokumen:** 2.0 (Rincian Per Bagian Lengkap)

---

## Bagian 1: Identitas Produk & Ringkasan Eksekutif

### 1.1. Deskripsi Produk
**HOPECARE APOTEK** adalah platform web apotek modern yang menggabungkan pengalaman belanja obat *online* (*Direct Checkout* oleh pelanggan) dengan sistem operasional internal apotek (*Point of Sale* / POS Kasir, manajemen stok jual-beli multi-cabang, serta pencatatan akuntansi simpel otomatis).

### 1.2. Aturan Jam Operasional (Tidak 24 Jam)
Berbeda dengan apotek 24 jam, setiap cabang **HOPECARE APOTEK** beroperasi mengikuti jam buka reguler masing-masing cabang (contoh: **08.00 – 21.00 WIB**):
* **Saat Jam Buka Cabang:** Layanan pengiriman instan, ambil di toko (*Click & Collect*), dan konsultasi langsung **"Tanya Apoteker"** berstatus **AKTIF / ONLINE**.
* **Saat Jam Tutup Cabang:** Pelanggan **tetap dapat melakukan *checkout* barang di website** sebagai pesanan terjadwal (*Scheduled Order*) yang akan langsung diproses saat cabang buka kembali esok pagi, serta tetap dapat berkonsultasi mengenai keluhan umum melalui **Chatbot AI** yang siaga sepanjang waktu.

### 1.3. Sistem Identitas Warna (Design System)

| Nama Warna | Kode Hex | Penggunaan Utama pada Komponen Antarmuka (UI) |
| :--- | :--- | :--- |
| **Deep Navy** | `#0B2545` | Teks logo `"hopecare"`, *heading* utama (H1–H4), teks navigasi, *sidebar* dashboard Admin POS, dan *footer*. |
| **Royal Blue** | `#0077B6` | Gradasi ikon hati & tangan pada logo, *header banner*, *badge* kategori, *header* ruang *chat* Apoteker, dan *border* elemen aktif. |
| **Cyan / Bright Blue** | `#00B4D8` | Teks logo `"APOTEK"`, tombol aksi utama (*Primary CTA* seperti **"Checkout Sekarang"**, **"Tanya Apoteker"**, **"Bayar POS"**), dan tombol mengambang Chatbot. |
| **Soft Blue Tint** | `#F4F9FC` | *Background section* selang-seling, permukaan kartu (*card surface*), area *chat bubble* sistem, dan kolom ringkasan belanja. |
| **Clean White** | `#FFFFFF` | *Background* utama halaman, *modal pop-up*, tabel transaksi POS, dan *input field* formulir. |

* **Aturan Gradasi Merek (Brand Gradient):** Menggunakan gradasi linier dari **Royal Blue (`#0077B6`)** ke **Cyan (`#00B4D8`)** pada ikon Hati & Tangan serta elemen *Hero Banner*.

---

## Bagian 2: Target Pengguna & Peran Akses (User Personas)

1. **Pelanggan (End-User / Pembeli Website):**
   * Memilih cabang apotek terdekat untuk melihat ketersediaan stok obat secara akurat.
   * Mencari obat berdasarkan nama produk atau keluhan gejala.
   * Berkonsultasi cepat melalui **Chatbot** untuk keluhan umum atau terhubung langsung ke **Apoteker** melalui fitur **"Tanya Apoteker"**.
   * Melakukan *direct checkout* dan pembayaran langsung di website.
2. **Apoteker Cabang (Branch Pharmacist):**
   * Menerima dan membalas pesan konsultasi pada fitur **"Tanya Apoteker"** selama jam operasional cabang.
   * Memverifikasi unggahan resep dokter dan mengirimkan kartu rekomendasi obat langsung ke ruang *chat* pelanggan agar mudah di-*checkout*.
3. **Admin Toko / Kasir Cabang (Branch Admin & Cashier):**
   * Melayani pembeli yang datang langsung ke apotek fisik (*walk-in*) menggunakan layar **POS Kasir** serta menyiapkan pesanan *online* yang masuk dari website.
   * Mencatat transaksi pembelian barang masuk (*restock* / kulakan dari PBF/Supplier), memantau stok cabang, dan mencatat pengeluaran biaya operasional harian toko.
4. **Super Admin / Pemilik Apotek (Owner):**
   * Mengelola data master cabang (alamat, jam buka & tutup), memantau stok seluruh cabang, serta melihat **Laporan Akuntansi Simpel** (Jurnal Otomatis, Buku Kas, dan Laba Rugi) baik per cabang maupun gabungan (konsolidasi).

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

## Bagian 5: Integrasi POS, Stok, & Pencatatan Akuntansi Simpel

Setiap aktivitas jual-beli pada **Website Checkout** maupun **Kasir POS** terhubung langsung ke mesin pencatatan akuntansi simpel (*auto-journaling*) menggunakan metode **Perpetual Sederhana** sehingga stok dan laporan laba rugi selalu akurat setiap detik.

### 5.1. Daftar Akun Sederhana (Chart of Accounts / COA Ringkas)

| Kode Akun | Nama Akun | Kategori | Saldo Normal |
| :--- | :--- | :--- | :--- |
| **1-101** | Kas Tunai (Laci Kasir POS) | Aset Lancar | Debit |
| **1-102** | Bank / Kas Digital (QRIS, VA, Transfer Web) | Aset Lancar | Debit |
| **1-103** | Persediaan Obat & Alat Kesehatan | Aset Lancar | Debit |
| **2-101** | Utang Dagang (Pembelian Stok Tempo ke PBF) | Liabilitas | Kredit |
| **4-101** | Pendapatan Penjualan (POS & Website) | Pendapatan | Kredit |
| **5-101** | Harga Pokok Penjualan (HPP Obat) | Beban Pokok | Debit |
| **6-101** | Beban Operasional Toko (Listrik, Gaji, Kemasan) | Beban Operasional | Debit |

### 5.2. Aturan Otomatisasi Jurnal (Auto-Posting Triggers)

1. **Saat Terjadi Penjualan (Checkout Website Lunas / Transaksi Kasir POS Selesai):**
   * *Efek Inventori:* Stok obat di cabang berkurang sejumlah $\text{Qty}_{\text{terjual}}$.
   * *Efek Akuntansi (Otomatis membentuk 2 pasang jurnal):*
     * **[Debit]** Kas Tunai (`1-101`) atau Bank/Kas Digital (`1-102`) — sebesar $\text{Total Harga Jual}$
     * **[Kredit]** Pendapatan Penjualan (`4-101`) — sebesar $\text{Total Harga Jual}$
     * **[Debit]** Harga Pokok Penjualan / HPP (`5-101`) — sebesar $\sum (\text{Qty}_{\text{terjual}} \times \text{Harga Beli/HPP})$
     * **[Kredit]** Persediaan Obat & Alkes (`1-103`) — sebesar $\sum (\text{Qty}_{\text{terjual}} \times \text{Harga Beli/HPP})$

2. **Saat Admin Mencatat Pembelian Stok Obat (Restock / Kulakan dari Supplier):**
   * *Efek Inventori:* Stok obat di cabang bertambah sejumlah $\text{Qty}_{\text{beli}}$.
   * *Efek Akuntansi (Otomatis):*
     * **[Debit]** Persediaan Obat & Alkes (`1-103`) — sebesar $\text{Total Nilai Pembelian}$
     * **[Kredit]** Kas/Bank (`1-101`/`1-102`) atau Utang Dagang (`2-101`) — sebesar $\text{Total Nilai Pembelian}$

3. **Saat Admin Mencatat Biaya Operasional Cabang:**
   * *Efek Akuntansi (Otomatis):*
     * **[Debit]** Beban Operasional Toko (`6-101`) — sebesar $\text{Nominal Biaya}$
     * **[Kredit]** Kas Tunai / Bank (`1-101`/`1-102`) — sebesar $\text{Nominal Biaya}$

### 5.3. Rumus Perhitungan Laporan Keuangan Simpel

Sistem menampilkan 3 laporan utama secara *real-time* di Dashboard Admin:

1. **Laporan Laba Rugi Simpel (Profit & Loss Statement):**
   $$\text{Laba Kotor} = \text{Total Pendapatan Penjualan (Web + POS)} - \text{Total HPP}$$
   $$\text{Laba Bersih} = \text{Laba Kotor} - \text{Total Beban Operasional Toko}$$

2. **Buku Kas Harian (Cashflow Report):**
   $$\text{Saldo Akhir Kas} = \text{Saldo Awal} + \text{Kas Masuk (Penjualan Web + POS)} - \text{Kas Keluar (Beli Stok Tunai + Biaya Operasional)}$$

3. **Laporan Valuasi Persediaan Cabang:**
   $$\text{Total Nilai Persediaan Cabang} = \sum_{i=1}^{n} \left(\text{Stok Tersedia}_i \times \text{Harga Beli HPP}_i\right)$$

---

## Bagian 6: Struktur Database Inti (Entity Relationship Overview)

Untuk mendukung seluruh kebutuhan di atas, sistem menggunakan 7 tabel relasional utama:

1. **`branches` (Data Cabang & Jam Operasional):**
   * `id`, `code`, `name`, `address`, `phone`, `open_time` (misal `08:00`), `close_time` (misal `21:00`), `is_currently_open`.
2. **`users` (Pengguna & Hak Akses):**
   * `id`, `name`, `email`, `password_hash`, `role` (`customer`, `pharmacist`, `cashier_admin`, `super_admin`), `branch_id` (nullable untuk pelanggan).
3. **`products` (Master Katalog Obat & Gejala):**
   * `id`, `sku`, `name`, `unit` (`Strip`, `Botol`, `Box`), `category`, `drug_classification` (`bebas`, `bebas_terbatas`, `keras`), `symptom_tags` (array kata kunci keluhan untuk pencarian & Chatbot).
4. **`branch_inventories` (Stok & Harga per Cabang):**
   * `id`, `branch_id`, `product_id`, `batch_no`, `expired_date`, `stock_qty`, `min_stock_alert`, `buy_price_hpp`, `sell_price`.
5. **`consultations` (Sesi Chatbot & Tanya Apoteker):**
   * `id`, `customer_id`, `branch_id`, `pharmacist_id`, `mode` (`chatbot`, `pharmacist_live`), `status` (`active`, `closed`), `prescription_image_url`, `recommended_product_ids`.
6. **`transactions` (Transaksi Penjualan Web Checkout & Kasir POS):**
   * `id`, `invoice_number`, `branch_id`, `customer_id`, `channel` (`web_online`, `pos_offline`), `delivery_method` (`instant_courier`, `pickup_store`, `scheduled`), `payment_method`, `total_sales`, `total_hpp`, `status`, `created_at`.
7. **`accounting_journals` (Jurnal & Buku Kas Akuntansi Simpel):**
   * `id`, `branch_id`, `transaction_id` (nullable untuk biaya operasional/kulakan), `entry_date`, `account_code`, `account_name`, `debit`, `credit`, `description`.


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
