<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="TepatBansos Dermayu - Platform Pemeringkatan Bansos, Peta 31 Kecamatan, Kartu KKS 4 Gerbang, dan Audit Base Sepolia" width="100%" />
</p>

<p align="center">
  <a href="https://tepatbansos-indramayu.vercel.app"><strong>Demo Live Publik</strong></a> ·
  <a href="https://tepatbansos-indramayu.vercel.app/peta">Peta 31 Kecamatan</a> ·
  <a href="https://tepatbansos-indramayu.vercel.app/kasir">Terminal Kasir QR</a> ·
  <a href="https://tepatbansos-indramayu.vercel.app/verifikasi-audit">Verifikasi Audit Publik</a> ·
  <a href="https://youtu.be/osLXmp01dSQ">Video Demo (YouTube)</a>
  ·
  <a href="https://sepolia.basescan.org/tx/0xe2cac4b47f3f001a97b3b9162186c94230cd31b2c3f9a5f8c4a9c269a5d7aef5">Bukti BaseScan Testnet #77706949</a>
</p>

**TepatBansos Dermayu** adalah aplikasi web untuk mengelola penyaluran bantuan sosial di Kabupaten Indramayu, Jawa Barat. Sistem ini dikembangkan untuk **IT Competition 2026** oleh HIMATIF Politeknik Negeri Indramayu pada cabang **Web Development** dengan tema *"Empowering Innovation Through Technology"* dan subtema **Pelayanan Publik**.

Masalah utama yang ditangani ada tiga: warga sulit mengetahui dasar penilaian kelayakan bantuan, data survei dan pembukaan identitas NIK rentan diubah atau bocor tanpa jejak, dan dana bantuan pada kartu penyaluran rawan disalahgunakan di luar kebutuhan pokok seperti tarik tunai atau judi online.

Aplikasi ini menggabungkan pemeringkatan **Simple Additive Weighting (SAW)** terkalibrasi **DTSEN 2026**, peta interaktif 31 kecamatan Indramayu, kontrol transaksi **Kartu KKS Digital 3 kantong** dengan 4 gerbang proteksi dan terminal kasir QRIS, serta pencatatan hash **SHA-256** yang disegel ke jaringan publik **Base Sepolia** agar siapa saja bisa memeriksa keaslian data tanpa membuka identitas pribadi warga.

## Daftar Isi

1. [Fitur Utama per Peran](#fitur-utama-per-peran)
2. [Cuplikan Antarmuka Aplikasi (HD)](#cuplikan-antarmuka-aplikasi-hd)
3. [Arsitektur Sistem](#arsitektur-sistem)
4. [Alur Pipeline End-to-End](#alur-pipeline-end-to-end)
5. [Proteksi Transaksi KKS Digital (4 Gerbang)](#proteksi-transaksi-kks-digital-4-gerbang)
6. [Spesifikasi Teknologi](#spesifikasi-teknologi)
7. [Struktur Direktori](#struktur-direktori)
8. [Petunjuk Instalasi Lokal](#petunjuk-instalasi-lokal)
9. [Akun Uji Coba Juri](#akun-uji-coba-juri)
10. [Daftar Rute Aplikasi & API](#daftar-rute-aplikasi--api)
11. [Keamanan, Privasi UU PDP & Status Integrasi](#keamanan-privasi-uu-pdp--status-integrasi)
12. [Potensi Pengembangan Nasional](#potensi-pengembangan-nasional)
13. [Kesesuaian Guidebook IT Competition 2026](#kesesuaian-guidebook-it-competition-2026)

## Fitur Utama per Peran

| Peran | Rute | Kemampuan Utama |
| :--- | :--- | :--- |
| **Warga (Publik)** | `/`, `/peta`, `/sanggah` | Cek status kelayakan dengan nama atau NIK (otomatis disamarkan), pantau peta sebaran 31 kecamatan Indramayu (`Top 5 Kritis`, `Top 10 Kritis`), kirim usulan warga layak atau sanggahan beserta kode tiket pelacakan, dan aktifkan mode teks besar (`Aa+`). |
| **Verifikator Lapangan** | `/verifikator` | Catat survei keluarga baru dengan formulir ramah ponsel, perbarui kondisi ekonomi dan tempat tinggal, tinjau prioritas SAW otomatis, serta unggah bukti foto lapangan. |
| **Kasir Merchant Resmi** | `/kasir` | Pindai QR dinamis Kartu KKS Digital milik penerima via kamera perangkat atau token uji, pilih kantong belanja (`Pangan`, `Pendidikan`, `Kesehatan`), unggah wajib foto struk/barang, dan kirim debet melalui 4 gerbang proteksi server. |
| **Admin Dinas Sosial** | `/admin`, `/admin/pengawasan` | Kelola data 54 KK sampel di Command Center 4 tab (`Data Warga`, `Kartu KKS`, `Keamanan`, `Simulasi`), jalankan Policy Lab SAW what-if, buka NIK penuh dengan alasan wajib yang tercatat di log audit, uji skenario 4 gerbang di Uji Switch Sandbox, cabut sesi perangkat aktif, dan ekspor laporan Excel (`.xlsx`) 2 sheet. |
| **Auditor & Publik** | `/verifikasi-audit` | Uji kecocokan 1-klik antara rantai hash SHA-256 di database lokal dan Merkle Root permanen pada blok **Base Sepolia** lengkap dengan tautan langsung ke BaseScan dan Blockscout. |

## Cuplikan Antarmuka Aplikasi (HD)

Seluruh tangkapan layar berikut diambil langsung dari deployment produksi aktif pada resolusi desktop Retina.

<table>
  <tr>
    <td width="50%">
      <img src="./docs/assets/screenshots/01-portal-publik.png" alt="Portal Publik TepatBansos Dermayu" width="100%" />
      <br /><strong>1. Portal Publik &amp; Aksesibilitas Aa+</strong>: Pencarian status kelayakan berbasis nama atau NIK tersamarkan dengan navigasi ramah warga.
    </td>
    <td width="50%">
      <img src="./docs/assets/screenshots/02-peta-31-kecamatan.png" alt="Peta Sebaran 31 Kecamatan Indramayu" width="100%" />
      <br /><strong>2. Peta Sebaran 31 Kecamatan</strong>: Pemetaan kerentanan Indramayu berbasis Leaflet + CartoDB Positron dengan filter Top 5/Top 10 Kritis.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/assets/screenshots/03-admin-policy-lab.png" alt="Admin Command Center dan Policy Lab SAW" width="100%" />
      <br /><strong>3. Command Center &amp; Policy Lab SAW</strong>: Simulasi perubahan bobot kriteria dan ambang Desil 1-10 secara langsung tanpa mengubah data inti.
    </td>
    <td width="50%">
      <img src="./docs/assets/screenshots/04-pengawasan-4-gerbang.png" alt="Pengawasan Kartu KKS Digital dan 4 Gerbang Proteksi" width="100%" />
      <br /><strong>4. Pengawasan KKS Digital &amp; 4 Gerbang</strong>: Pemantauan saldo 3 kantong, status kartu aktif/beku, dan aturan 4 gerbang proteksi yang sinkron dengan backend.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/assets/screenshots/05-kasir-merchant-qr.png" alt="Terminal Kasir Merchant QRIS" width="100%" />
      <br /><strong>5. Terminal Kasir Merchant (/kasir)</strong>: Pemindaian QR KKS bertanda tangan, pemotongan kantong sesuai MCC toko, dan wajib bukti foto serah terima.
    </td>
    <td width="50%">
      <img src="./docs/assets/screenshots/06-uji-switch-sandbox.png" alt="Panel Uji Switch Sandbox Dry-Run" width="100%" />
      <br /><strong>6. Uji Switch Sandbox (Dry-Run Aman)</strong>: Simulasi pemblokiran top-up judi online (MCC 7995) dan QRIS penyamaran lintas kota (&gt;25 km) tanpa mutasi saldo produksi.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/assets/screenshots/07-verifikasi-audit-onchain.png" alt="Halaman Verifikasi Audit Publik Cocok 100 Persen" width="100%" />
      <br /><strong>7. Verifikasi Audit Publik 1-Klik</strong>: Pengecekan otomatis 37/37 rantai hash lokal terhadap Merkle Root Base Sepolia testnet Blok #77706949.
    </td>
    <td width="50%">
      <img src="./docs/assets/screenshots/08-basesepolia-block-76893574.png" alt="Bukti Transaksi Base Sepolia Block 76893574" width="100%" />
      <br /><strong>8. Bukti On-Chain Base Sepolia</strong>: Bukti snapshot transaksi anchor awal pada Blok #76893574; live web telah di-re-anchor ke Blok #77706949 (37/37 catatan valid, testnet) tanpa memuat NIK atau nama warga.
    </td>
  </tr>
</table>

## Arsitektur Sistem

Seluruh perhitungan skor SAW, penyamaran NIK, validasi input, pemeriksaan 4 gerbang kartu, dan pencatatan log audit dijalankan di sisi server (Next.js App Router). Browser tidak dipercaya untuk menentukan peran pengguna, skor kelayakan, ataupun status transaksi kartu.

<p align="center">
  <img src="./docs/assets/architecture-diagram.svg" alt="Diagram Arsitektur Sistem TepatBansos Dermayu" width="100%" />
</p>

Penjelasan singkat tiap lapisan:

- **Klien & Peran:** Antarmuka responsif (`360px` ponsel sampai `1440px` desktop) dengan pemisahan halaman yang jelas antara warga, verifikator, kasir merchant, admin, dan auditor publik.
- **App & Keamanan:** Next.js 16 dengan TypeScript 5 menangani rute halaman sekaligus endpoint API. Autentikasi memakai JWT yang bisa dicabut per sesi (`UserSession`), kata sandi di-hash dengan `bcryptjs`, setiap input disaring dengan skema Zod 4, dan akses login dibatasi oleh `RateLimitBucket` di database.
- **Mesin Logika Inti:** Empat modul utama di `src/lib/` memproses penilaian SAW & Desil BPS (`saw.ts`, `dtsen.ts`), deteksi anomali survei (`pengawasan.ts`), kontrol transaksi KKS 4 gerbang dan QR token (`kartu.ts`, `qr-token.ts`), serta rantai hash SHA-256 dan pengiriman Merkle Root (`ledger.ts`, `web3-anchor.ts`).
- **Penyimpanan & Infrastruktur Eksternal:** Database PostgreSQL dikelola melalui Prisma 6 dengan 10 model terindeks. Peta memakai Leaflet dengan layer CartoDB Positron dan Edge Cache, ekspor laporan memakai ExcelJS, sedangkan bukti integritas log disegel ke Base Sepolia melalui `viem`.

## Alur Pipeline End-to-End

Diagram berikut menjelaskan perjalanan data dari tahap pendataan warga hingga proses verifikasi publik tanpa login.

<p align="center">
  <img src="./docs/assets/pipeline-flowchart.svg" alt="Alur Pipeline End-to-End TepatBansos Dermayu" width="100%" />
</p>

Ringkasan 8 tahap dalam alur kerja sistem:

1. **Survei & Usul/Sanggah:** Verifikator lapangan memasukkan data keluarga baru, atau warga mengirim laporan ketidaktepatan lewat `/sanggah` untuk mendapatkan kode tiket pelacakan.
2. **Skor SAW & Desil 1-10:** Server menghitung skor prioritas secara otomatis memakai acuan garis kemiskinan BPS Indramayu sebesar **Rp640.341/kapita/bulan** untuk menentukan kelompok Desil DTSEN 2026.
3. **Verifikasi & Anti-Kolusi:** Admin atau verifikator meninjau daftar prioritas beserta penanda anomali bila terdapat lonjakan perubahan skor survei yang tidak wajar.
4. **Kartu KKS 3 Kantong:** Penerima terverifikasi memperoleh kuota bantuan terpisah untuk kebutuhan Pangan, Pendidikan, dan Kesehatan dengan QR token bertanda tangan.
5. **Kasir QR & 4 Gerbang POS:** Setiap transaksi di `/kasir` maupun pengujian di Uji Switch melewati 4 pemeriksaan berurutan di server sebelum saldo bisa didebet.
6. **Rantai Hash SHA-256:** Aksi sensitif seperti perubahan status verifikasi, pembukaan NIK penuh, dan pembekuan kartu saling mengunci dalam rantai hash lokal tanpa menyimpan nama asli atau 16 digit NIK di payload publik.
7. **Anchor Base Sepolia:** Relayer server mengirim 1 nilai **Merkle Root (32-byte)** mewakili seluruh catatan audit ke jaringan publik Base Sepolia (Chain ID `84532`).
8. **Uji Publik 1-Klik:** Siapa pun dapat membuka `/verifikasi-audit` dan menekan tombol verifikasi untuk memastikan seluruh blok lokal cocok 100% dengan transaksi di BaseScan.

## Proteksi Transaksi KKS Digital (4 Gerbang)

Mesin validasi transaksi (`src/lib/kartu.ts`) memisahkan dana bantuan menjadi 3 kantong terkunci (`Pangan`, `Pendidikan`, `Kesehatan`) dan memaksa setiap permintaan debet melewati 4 gerbang berurutan:

<p align="center">
  <img src="./docs/assets/four-gates-diagram.svg" alt="Diagram 4 Gerbang Proteksi Kartu KKS Digital" width="100%" />
</p>

- **Gerbang 1 - Status Kartu & Plafon Kantong:** Menolak debet jika kartu sedang dibekukan atau saldo kantong tujuan tidak mencukupi.
- **Gerbang 2 - Whitelist MCC & Registry Merchant Resmi:** Hanya mengizinkan kategori kebutuhan pokok (`MCC 5411` sembako/e-warong, `MCC 5942` toko buku/sekolah, `MCC 5912` apotek) pada merchant terdaftar Dinas. Transaksi tarik tunai ATM (`MCC 6011`) dan situs/top-up judi online (`MCC 7995`) diblokir keras; pada jaringan live pelanggaran judi online memicu pembekuan kartu otomatis sesuai acuan **Keputusan Menteri Sosial Nomor 22/HUK/2026**.
- **Gerbang 3 - Geofencing Radius 25 km:** Menghitung jarak Haversine antara titik terminal/QRIS dengan kecamatan domisili KPM. Mekanisme ini menangkap modus QRIS penyamaran toko sembako (`MCC 5411`) milik bandar luar kota (misalnya transaksi dari Jakarta berjarak sekitar 158 km dari Indramayu).
- **Gerbang 4 - Velocity & Split-Withdraw:** Mendeteksi percobaan transaksi ditolak berulang atau pola pecah nominal mencurigakan dalam jendela waktu 10 menit.

Panel **Uji Switch** di `/admin/pengawasan` berjalan dalam mode **Sandbox Dry-Run Aman** (tidak memotong saldo warga, tidak membekukan kartu produksi, dan tidak mengubah segel audit Base Sepolia), sedangkan transaksi nyata dilakukan di terminal `/kasir` dengan kewajiban unggah bukti foto barang/struk.

## Spesifikasi Teknologi

| Lapisan | Teknologi | Versi / Catatan |
| :--- | :--- | :--- |
| Framework Full-Stack | Next.js (App Router) + React | `next ^16`, `react ^19`, `TypeScript ^5` |
| Styling & Animasi | Tailwind CSS v4 + Framer Motion | `@tailwindcss/postcss ^4`, `framer-motion ^15.0.3` |
| Tipografi Lokal | Fontsource Variable | Plus Jakarta Sans & IBM Plex Mono (self-hosted) |
| Database & ORM | PostgreSQL + Prisma | `prisma ^6`, `@prisma/client ^6` (10 model, 6 enum) |
| Autentikasi & Validasi | `jose` + `bcryptjs` + `zod` | Cookie `HttpOnly`, sesi revocable, Zod `^4` |
| Pemetaan Interaktif | Leaflet + React Leaflet | `leaflet ^1.9.4`, `react-leaflet ^5`, CartoDB Positron |
| Pemindai QR & Kamera | `html5-qrcode` + HMAC QR Token | Pemindaian QR langsung di browser pada `/kasir` |
| Ekspor Laporan | ExcelJS | `exceljs ^4.4.0` (`.xlsx` 2 sheet berformat) |
| Kriptografi & Web3 | Node `crypto` SHA-256 + `viem` | `viem ^2.58.15`, Base Sepolia Testnet (`84532`) |
| Pemrosesan Gambar | Sharp | `sharp ^0.35.6` untuk unggahan bukti lapangan & kasir |

## Struktur Direktori

```text
tepatbansos-dermayu/
├── docs/
│   └── assets/
│       ├── hero-banner.svg               # Banner utama HD
│       ├── architecture-diagram.svg      # Diagram arsitektur 4 lapis
│       ├── pipeline-flowchart.svg        # Alur pipeline 8 tahap
│       ├── four-gates-diagram.svg        # Diagram 4 Gerbang Proteksi KKS
│       ├── roadmap-ekspansi.svg          # Roadmap ekspansi nasional
│       └── screenshots/                  # 8 tangkapan layar Retina produksi
├── prisma/
│   ├── schema.prisma                     # 10 model database & 6 enum PostgreSQL
│   ├── seed.ts                           # Data awal 31 kecamatan, 54 KK sampel, akun uji
│   └── coordinates.json                  # Koordinat geografis 31 kecamatan Indramayu
├── src/
│   ├── app/
│   │   ├── page.tsx                      # Portal publik cek status penerima bansos
│   │   ├── peta/page.tsx                 # Peta sebaran interaktif 31 kecamatan
│   │   ├── sanggah/page.tsx              # Form usul & sanggah + pelacakan tiket warga
│   │   ├── kasir/                        # Terminal kasir merchant QRIS & bukti foto
│   │   ├── verifikasi-audit/             # Audit publik 1-klik Base Sepolia
│   │   ├── login/                        # Halaman masuk staf dengan rate-limit
│   │   ├── verifikator/                  # Panel kerja petugas lapangan
│   │   ├── admin/                        # Command Center 4 tab, Policy Lab SAW & Pengawasan
│   │   └── api/                          # Endpoint REST (auth, kpm, public, admin, upload)
│   ├── components/                       # DesilChart, KksDigitalCard, QrScannerPanel, SearchableSelect
│   └── lib/                              # Logika inti (saw, dtsen, kartu, qr-token, ledger, web3-anchor, auth)
├── tests/                                # Pengujian unit engine inti & integrasi API
└── package.json
```

## Petunjuk Instalasi Lokal

### Prasyarat

- **Node.js** versi `20.x` atau lebih baru
- **npm** versi `10.x` atau lebih baru
- Instance **PostgreSQL** aktif (lokal, Supabase, atau Neon)

### 1. Clone Repositori & Pasang Dependensi

```bash
git clone https://github.com/Azhan388/tepatbansos-dermayu.git
cd tepatbansos-dermayu
npm install
```

Perintah `postinstall` akan otomatis menjalankan `prisma generate`.

### 2. Siapkan Variabel Lingkungan

Salin `.env.example` menjadi `.env` di akar proyek (jangan pernah commit `.env` ke repositori publik) lalu isi sesuai konfigurasi Anda:

```env
# Koneksi database PostgreSQL
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/tepatbansos?schema=public"

# Kunci rahasia server (gunakan string acak panjang minimal 32 karakter)
JWT_SECRET="ganti_dengan_string_acak_minimal_32_karakter"
LEDGER_HMAC_SECRET="ganti_dengan_secret_acak_untuk_hash_audit"

# Konfigurasi opsional untuk anchor on-chain Base Sepolia
BASE_SEPOLIA_RPC_URL="https://sepolia.base.org"
RELAYER_PRIVATE_KEY=""

# Set "true" hanya jika menampilkan label mode demo
DEMO_MODE="false"
NEXT_PUBLIC_DEMO_MODE="false"
```

Catatan: apabila `RELAYER_PRIVATE_KEY` dikosongkan pada lingkungan lokal, fitur audit lokal SHA-256 tetap berjalan penuh dan proses anchoring dapat memakai fallback tanda tangan lokal tanpa mematahkan aplikasi.

### 3. Sinkronisasi Skema & Isi Data Awal (Seed)

```bash
npx prisma db push
npx prisma db seed
```

Perintah seed akan membuat 31 data kecamatan Kabupaten Indramayu, 54 data keluarga sampel, akun pengujian Admin, Verifikator, dan Kasir Merchant, serta rantai audit awal.

### 4. Jalankan Aplikasi

Mode pengembangan:

```bash
npm run dev
```

Buka `http://localhost:3000` di browser.

Mode produksi lokal:

```bash
npm run build
npm run start
```

### 5. Uji Mesin Pemeringkatan & Engine Inti (Opsional)

```bash
npm run test:ranking
npx tsx --test tests/core-engines.test.mts
```

## Akun Uji Coba Juri

Untuk memudahkan penilaian Tahap I dan Babak Final pada versi produksi publik aktif di [https://tepatbansos-indramayu.vercel.app/login](https://tepatbansos-indramayu.vercel.app/login), berikut kredensial pengujian yang disediakan:

| Peran | Email | Kata Sandi | Akses Utama |
| :--- | :--- | :--- | :--- |
| **Admin Dinas Sosial** | `admin@tepatbansos.indramayu.id` | `admin123` | Command Center (`/admin`), Pengawasan KKS & Uji Switch (`/admin/pengawasan`), buka NIK berjejak, ekspor Excel, anchor on-chain |
| **Verifikator Lapangan** | `verifikator@sindang.indramayu.id` | `verif123` | Panel survei lapangan (`/verifikator`), tambah dan perbarui data keluarga |
| **Kasir Merchant Resmi** | `kasir.indomaret@indramayu.id` | `kasir123` | Terminal kasir merchant (`/kasir`), pindai QR KKS Digital, debet kantong, dan unggah bukti foto |

Warga dan auditor tidak memerlukan akun untuk membuka `/`, `/peta`, `/sanggah`, dan `/verifikasi-audit`.

## Daftar Rute Aplikasi & API

| Kelompok | Endpoint | Fungsi |
| :--- | :--- | :--- |
| Publik | `GET /api/public/cek-status` | Cari status penerima berdasarkan nama/NIK dengan output tersamarkan |
| Publik | `GET /api/public/peta` | Agregasi data 31 kecamatan untuk peta Leaflet (dukungan Edge Cache) |
| Publik | `GET/POST /api/public/sanggah` | Kirim laporan usul/sanggah baru dan lacak kode tiket |
| Publik | `GET /api/public/verify-audit` | Verifikasi rantai hash lokal terhadap anchor Base Sepolia |
| Kasir | `POST /api/public/kasir` | Validasi QR token KKS, cek 4 gerbang, unggah wajib foto, dan debet kantong merchant |
| Autentikasi | `POST /api/auth/login`, `logout`, `GET me` | Masuk/keluar dengan cookie `HttpOnly` dan validasi sesi aktif |
| Operasional | `GET/POST /api/kpm`, `GET/PATCH /api/kpm/[id]` | Manajemen data keluarga dan perhitungan ulang skor SAW |
| Privasi | `POST /api/kpm/[id]/reveal-nik` | Buka 16 digit NIK dengan alasan wajib yang tercatat di `AuditLog` |
| Admin | `POST /api/admin/pos-validate` | Evaluasi transaksi Kartu KKS 4 gerbang (mode dry-run sandbox maupun live) |
| Admin | `POST /api/admin/simulasi-transaksi` | Simulasi skenario belanja e-warong vs transaksi terlarang |
| Admin | `GET /api/admin/pengawasan` | Deteksi anomali/drift perubahan nilai survei dan ringkasan KKS |
| Admin | `GET/PATCH /api/admin/sanggah`, `[id]` | Tindak lanjut tiket usul dan sanggah warga |
| Admin | `GET/DELETE /api/admin/sessions` | Pantau dan cabut sesi login perangkat aktif |
| Admin | `POST /api/admin/anchor-onchain` | Kirim Merkle Root terbaru ke jaringan Base Sepolia |
| Admin | `GET /api/admin/audit-verify` | Inspeksi detail rantai blok lokal bagi auditor |
| Ekspor | `GET /api/admin/export-excel`, `export-csv` | Unduh laporan resmi 2 sheet `.xlsx` atau `.csv` dengan NIK tetap tersamarkan |
| Unggah | `POST /api/upload` | Unggah bukti foto lapangan dan struk kasir dengan validasi autentikasi |

## Keamanan, Privasi UU PDP & Status Integrasi

### Kontrol Keamanan yang Aktif

- **Masking NIK otomatis (`321208*******0001`):** Diterapkan di antarmuka publik, verifikator, kasir, admin, dan file ekspor Excel/CSV. Pembukaan NIK penuh hanya tersedia untuk Admin melalui endpoint khusus yang mewajibkan alasan tertulis dan mencatatnya ke `AuditLog`.
- **RBAC dan sesi revocable:** Middleware sisi server memisahkan akses `ADMIN`, `VERIFIKATOR`, dan `KASIR`. Admin dapat mencabut sesi perangkat aktif kapan saja.
- **Proteksi input & brute-force:** Validasi allowlist menggunakan Zod 4, pembatasan laju permintaan persisten di database (`RateLimitBucket`), 6 header keamanan HTTP (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), serta self-hosted fonts tanpa ketergantungan ke CDN font eksternal.
- **Nol data pribadi di blockchain:** Hanya sidik jari digital 32-byte (`Merkle Root`) yang ditulis ke Base Sepolia. Nama, alamat, dan NIK tidak pernah dikirim ke jaringan publik.

### Status Integrasi Jujur (Live vs Simulasi)

Sebagai bahan evaluasi objektif dewan juri, berikut status nyata setiap integrasi pada rilis saat ini:

- **Live terverifikasi:** Database PostgreSQL, pemeringkatan SAW + DTSEN 2026, peta 31 kecamatan dengan Edge Cache, ekspor `.xlsx` 2 sheet, terminal kasir QR `/kasir`, video demo lengkap (`https://youtu.be/osLXmp01dSQ`, durasi 5 menit 23 detik), serta **anchor transaksi on-chain Base Sepolia testnet** (`chainId: 84532`, Blok **`#77706949`**, **`37/37`** catatan valid, Merkle Root `414c3ffc5d286688eae1a058d4745af3da1cb18ae1f175b52dbf4a241be70bce`, tx hash `0xe2cac4b47f3f001a97b3b9162186c94230cd31b2c3f9a5f8c4a9c269a5d7aef5`).
- **Simulasi / prototipe terarah:** Pengujian transaksi Kartu KKS 4 gerbang (MCC 6011/7995, geo-fence 25 km, velocity, dan auto-freeze) berjalan pada mesin validasi server nyata menggunakan data kartu simulasi, belum terhubung ke jaringan EDC bank Himbara atau switch QRIS nasional. Basis data penduduk berisi 54 KK sampel representatif, belum terhubung ke API langsung Dukcapil atau DTSEN Kemensos.

## Potensi Pengembangan Nasional

Kabupaten Indramayu dipilih sebagai lokasi fokus percontohan pertama sebelum arsitektur modular ini diperluas ke tingkat provinsi dan nasional.

<p align="center">
  <img src="./docs/assets/roadmap-ekspansi.svg" alt="Roadmap Ekspansi Nasional TepatBansos Dermayu" width="100%" />
</p>

## Kesesuaian Guidebook IT Competition 2026

| Ketentuan Guidebook (Cabang Web Development) | Status di Proyek Ini |
| :--- | :--- |
| Tema *"Empowering Innovation Through Technology"* & Subtema **Pelayanan Publik** | Sesuai (transparansi, proteksi penyaluran, dan audit publik bansos Kabupaten Indramayu) |
| Repositori publik (GitHub) + database + `README.md` instalasi lengkap | README, skema Prisma, seed data, diagram SVG HD, dan tangkapan layar Retina lengkap di repositori publik |
| Website aktif di internet (live demo publik) | Aktif di [https://tepatbansos-indramayu.vercel.app](https://tepatbansos-indramayu.vercel.app) |
| Kriteria Penyisihan: Tema (20%), Fungsionalitas (30%), UI/UX (20%), Kode & README (20%), Kreativitas (10%) | Seluruh modul utama, audit responsif `360px - 1440px`, dan panduan instalasi tercakup |
| Proposal singkat PDF (6 bab sesuai hal. 23 guidebook) | Siap disusun dengan format `CABANGLOMBA_NAMAKELOMPOK_ASALKAMPUS` |
| Batas pengumpulan karya | **28 Desember 2026** (Penilaian Tahap I: 29 Des 2026 - 4 Jan 2027, Final Zoom: 10 Jan 2027) |
| Narahubung resmi cabang Web Development | `085129938813` - Mohamad Luckman Afandi (HIMATIF Polindra) |

---

Dibangun untuk **IT Competition 2026** - HIMATIF Politeknik Negeri Indramayu.
