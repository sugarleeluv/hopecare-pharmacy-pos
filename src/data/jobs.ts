export interface JobListing {
  slug: string;
  title: string;
  unit: string;
  division: string;
  divisionCategory: string;
  level: "Entry / Junior" | "Mid-Level" | "Senior / Lead";
  employmentType: "Full-time" | "Shift";
  workSystem: "On-site" | "Hybrid";
  location: "Semarang Tengah" | "Banyumanik" | "Yogyakarta" | "Hybrid";
  branch: "Semarang Tengah" | "Banyumanik" | "Yogyakarta" | "HopeCare Digital";
  salaryLabel: string;
  salaryMinJt: number;
  salaryMaxJt: number;
  postedRelative: string;
  postedDate: string;
  tag: string;
  iconVariant: "light" | "solid";
  requiresPharmacistLicense: boolean;
  roleSummaryBold: string;
  roleDescription: string;
  responsibilities: string[];
  qualifications: string[];
}

export const JOBS: JobListing[] = [
  {
    slug: "apoteker-penanggung-jawab",
    title: "Apoteker Penanggung Jawab (APJ)",
    unit: "HopeCare Apotek",
    division: "Kefarmasian, Klinis & Operasional",
    divisionCategory: "Kefarmasian & Klinis",
    level: "Senior / Lead",
    employmentType: "Full-time",
    workSystem: "On-site",
    location: "Semarang Tengah",
    branch: "Semarang Tengah",
    salaryLabel: "Rp 6,5 jt – Rp 8,5 jt / bulan",
    salaryMinJt: 6.5,
    salaryMaxJt: 8.5,
    postedRelative: "2 hari lalu",
    postedDate: "24 Des 2026",
    tag: "Apoteker Ber-SIPA",
    iconVariant: "light",
    requiresPharmacistLicense: true,
    roleSummaryBold:
      "Memimpin pelayanan kefarmasian secara profesional, bertanggung jawab penuh atas validasi resep, tata kelola obat, dan kepatuhan klinis di apotek.",
    roleDescription:
      "Sebagai Apoteker Penanggung Jawab (APJ) di HopeCare Apotek, Anda akan memegang peran kunci dalam menjamin keamanan, keaslian, dan ketepatan pelayanan kefarmasian bagi pasien. Tugas Anda mencakup pengawasan teknis seluruh sediaan farmasi, melakukan telaah dan validasi resep dokter secara teliti sebelum proses pembayaran, serta memastikan operasional apotek mematuhi regulasi Kemenkes dan standar klinis HopeCare.",
    responsibilities: [
      "Melakukan telaah klinis dan validasi resep dokter secara manual sebelum penyiapan obat.",
      "Mengawasi pengelolaan, penyimpanan, dan pencatatan sediaan farmasi serta alat kesehatan.",
      "Memberikan konseling, edukasi obat, dan rekomendasi klinis yang akurat kepada pasien.",
      "Memastikan kepatuhan apotek terhadap standar regulasi kefarmasian (STRA & SIPA aktif).",
      "Membimbing dan mengarahkan asisten apoteker/tenaga teknis kefarmasian (TTK).",
    ],
    qualifications: [
      "Pendidikan minimal S1 Farmasi & Profesi Apoteker (S.Farm., apt.).",
      "Memiliki STRA aktif dan bersedia mengurus SIPA untuk cabang HopeCare Semarang Tengah.",
      "Pengalaman minimal 1–2 tahun sebagai APJ (fresh graduate dengan pengalaman magang dipersilakan).",
      "Memiliki pemahaman kuat tentang regulasi farmasi, komunikasi pasien, dan manajemen stok.",
    ],
  },
  {
    slug: "apoteker-pendamping-yogyakarta",
    title: "Apoteker Pendamping",
    unit: "HopeCare Apotek",
    division: "Kefarmasian & Klinis",
    divisionCategory: "Kefarmasian & Klinis",
    level: "Mid-Level",
    employmentType: "Full-time",
    workSystem: "On-site",
    location: "Yogyakarta",
    branch: "Yogyakarta",
    salaryLabel: "Rp 5 jt – Rp 6,5 jt / bulan",
    salaryMinJt: 5.0,
    salaryMaxJt: 6.5,
    postedRelative: "3 hari lalu",
    postedDate: "23 Des 2026",
    tag: "Full-time",
    iconVariant: "solid",
    requiresPharmacistLicense: true,
    roleSummaryBold:
      "Mendukung pelayanan kefarmasian harian dengan memastikan skrining resep, konseling pasien, dan swamedikasi berjalan aman serta empatik.",
    roleDescription:
      "Sebagai Apoteker Pendamping di cabang Yogyakarta, Anda bekerja berdampingan dengan Apoteker Penanggung Jawab dan tim operasional untuk memberikan pengalaman layanan yang cepat, akurat, dan terukur. Peran ini mencakup validasi resep masuk, edukasi aturan pakai kepada pasien secara langsung maupun pesanan daring, serta pengawasan mutu penyimpanan obat sesuai standar CDOB.",
    responsibilities: [
      "Melakukan skrining administratif, farmasetik, dan klinis pada setiap resep dokter sebelum obat diserahkan.",
      "Memberikan layanan swamedikasi dan konseling penggunaan obat yang rasional bagi pasien.",
      "Berkoordinasi dengan tim TTK dalam peracikan, penyiapan, pelabelan, dan verifikasi akhir pesanan.",
      "Memantau suhu penyimpanan, tanggal kedaluwarsa (FEFO), serta pencatatan obat tertentu secara tertib.",
      "Mendokumentasikan pelayanan informasi obat dan laporan evaluasi klinis harian bersama APJ.",
    ],
    qualifications: [
      "Pendidikan minimal S1 Farmasi & Profesi Apoteker (S.Farm., apt.).",
      "Memiliki STRA aktif dan bersedia mengurus SIPA sebagai Apoteker Pendamping di cabang Yogyakarta.",
      "Pengalaman minimal 1 tahun di apotek ritel atau klinik menjadi nilai tambah.",
      "Komunikatif, teliti, berorientasi pada keselamatan pasien, dan nyaman menggunakan sistem digital apotek.",
    ],
  },
  {
    slug: "tenaga-teknis-kefarmasian-banyumanik",
    title: "Tenaga Teknis Kefarmasian (TTK)",
    unit: "HopeCare Apotek",
    division: "Operasional Apotek",
    divisionCategory: "Operasional Apotek",
    level: "Entry / Junior",
    employmentType: "Shift",
    workSystem: "On-site",
    location: "Banyumanik",
    branch: "Banyumanik",
    salaryLabel: "Rp 3,2 jt – Rp 4,2 jt / bulan",
    salaryMinJt: 3.2,
    salaryMaxJt: 4.2,
    postedRelative: "5 hari lalu",
    postedDate: "21 Des 2026",
    tag: "Shift",
    iconVariant: "light",
    requiresPharmacistLicense: false,
    roleSummaryBold:
      "Menjaga kelancaran operasional harian apotek melalui penyiapan sediaan farmasi yang presisi, penataan stok FEFO, dan layanan pasien yang ramah.",
    roleDescription:
      "Sebagai Tenaga Teknis Kefarmasian (TTK) di HopeCare Apotek cabang Banyumanik, Anda menjadi garda terdepan yang mendukung apoteker dalam menyiapkan resep dan pesanan obat harian. Anda akan bertanggung jawab pada ketepatan pengambilan sediaan, kerapian rak, pemantauan persediaan barang, serta pencatatan penerimaan stok dari distributor resmi.",
    responsibilities: [
      "Menyiapkan, meracik, dan mengemas obat resep maupun non-resep di bawah supervisi apoteker.",
      "Melakukan penerimaan barang, pengecekan nomor batch dan tanggal kedaluwarsa, serta penataan rak dengan prinsip FEFO.",
      "Membantu pelaksanaan stock opname berkala dan memastikan kesesuaian stok fisik dengan sistem.",
      "Menjaga kebersihan, kerapian, dan pencatatan suhu harian ruang penyimpanan maupun lemari pendingin obat.",
      "Mendukung pelayanan ramah dan pengemasan rapi untuk pasien ambil di tempat maupun layanan antar.",
    ],
    qualifications: [
      "Pendidikan minimal D3 Farmasi atau S1 Farmasi.",
      "Memiliki STRTTK aktif dan bersedia mengurus SIPTTK untuk cabang HopeCare Banyumanik.",
      "Terbiasa bekerja dalam sistem shift, teliti, cekatan, dan mampu bekerja sama dalam tim.",
      "Diutamakan memiliki pengalaman minimal 6 bulan–1 tahun di apotek (fresh graduate dipersilakan melamar).",
    ],
  },
  {
    slug: "apoteker-telekonsultasi-klinis",
    title: "Apoteker Telekonsultasi & Klinis",
    unit: "HopeCare Digital",
    division: "Telekonsultasi & Klinis",
    divisionCategory: "Telekonsultasi & Klinis",
    level: "Mid-Level",
    employmentType: "Full-time",
    workSystem: "Hybrid",
    location: "Hybrid",
    branch: "HopeCare Digital",
    salaryLabel: "Rp 5,5 jt – Rp 7 jt / bulan",
    salaryMinJt: 5.5,
    salaryMaxJt: 7.0,
    postedRelative: "1 minggu lalu",
    postedDate: "19 Des 2026",
    tag: "Hybrid",
    iconVariant: "solid",
    requiresPharmacistLicense: true,
    roleSummaryBold:
      "Menghadirkan konsultasi kefarmasian daring yang hangat, responsif, dan berbasis bukti klinis bagi pasien di seluruh layanan digital HopeCare.",
    roleDescription:
      "Sebagai Apoteker Telekonsultasi & Klinis di unit HopeCare Digital, Anda akan mendampingi pasien melalui kanal konsultasi daring untuk menjawab pertanyaan seputar gejala ringan, dosis aman, interaksi obat, dan verifikasi awal foto resep dokter. Anda juga berkolaborasi dengan tim produk dan operasional cabang untuk meningkatkan mutu edukasi farmasi digital.",
    responsibilities: [
      "Melayani konsultasi pasien secara daring terkait gejala ringan, pemilihan obat yang tepat, dan aturan pakai.",
      "Melakukan telaah awal terhadap foto resep dokter yang diunggah pasien sebelum diteruskan ke cabang.",
      "Mengidentifikasi potensi interaksi obat, duplikasi terapi, dan kondisi red flag untuk rujukan medis.",
      "Menyusun konten panduan edukasi pasien dan memperbarui basis pengetahuan klinis internal.",
      "Berkolaborasi dengan apoteker cabang guna memastikan kesinambungan layanan pasien dari chat hingga penyerahan obat.",
    ],
    qualifications: [
      "Pendidikan minimal S1 Farmasi & Profesi Apoteker (S.Farm., apt.) dengan STRA aktif.",
      "Pengalaman minimal 1 tahun di layanan kefarmasian klinis, apotek komunitas, atau telefarmasi.",
      "Memiliki kemampuan komunikasi tertulis yang jelas, empatik, dan mudah dipahami pasien awam.",
      "Nyaman bekerja dalam sistem kerja hybrid serta mahir mengoperasikan aplikasi komunikasi dan sistem digital.",
    ],
  },
];

export const WORK_SYSTEM_OPTIONS = [
  { value: "", label: "On-site & Hybrid" },
  { value: "Semua", label: "Semua Sistem" },
  { value: "On-site", label: "On-site" },
  { value: "Hybrid", label: "Hybrid" },
];

export const LOCATION_OPTIONS = [
  { value: "", label: "Cabang / Lokasi" },
  { value: "Semua", label: "Semua Lokasi" },
  { value: "Semarang Tengah", label: "Semarang Tengah" },
  { value: "Banyumanik", label: "Banyumanik" },
  { value: "Yogyakarta", label: "Yogyakarta" },
  { value: "Hybrid", label: "Hybrid" },
];

export const DIVISION_OPTIONS = [
  "Kefarmasian & Klinis",
  "Operasional Apotek",
  "Telekonsultasi & Klinis",
];

export const LEVEL_OPTIONS = [
  "Entry / Junior",
  "Mid-Level",
  "Senior / Lead",
];

export const SALARY_RANGE_OPTIONS = [
  { value: "under-5", label: "< Rp 5 jt" },
  { value: "5-to-7", label: "Rp 5 jt – Rp 7 jt" },
  { value: "above-7", label: "> Rp 7 jt" },
];

export const BRANCH_OPTIONS = [
  "Semarang Tengah",
  "Banyumanik",
  "Yogyakarta",
  "HopeCare Digital",
];

export function getJobBySlug(slug: string): JobListing | undefined {
  return JOBS.find((job) => job.slug === slug);
}
