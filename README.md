# TepatBansos Dermayu

Portal layanan bantuan sosial Kabupaten Indramayu. Warga dapat memeriksa data keluarga dan menyampaikan laporan. Petugas menggunakan hasil survei untuk menyusun peringkat dengan metode Simple Additive Weighting (SAW). Peringkat membantu pemeriksaan, bukan keputusan otomatis pemberian bantuan.

## Fitur menurut peran

- **Warga** — di `/`, cari berdasarkan NIK lengkap atau nama kepala keluarga. Hasil menyamarkan sebagian NIK. Peta menampilkan ringkasan tiap kecamatan. Di `/sanggah`, ajukan usulan atau sanggahan, lampirkan foto bila perlu, lalu simpan nomor tiket untuk melacak tanggapan.
- **Verifikator** — di `/verifikator`, tambah dan ubah survei keluarga di kecamatan tugas, termasuk foto rumah dan catatan. Periksa skor dan status verifikasi.
- **Admin** — di `/admin`, cari dan saring peringkat, periksa rincian perhitungan, verifikasi atau tolak data, serta ekspor peringkat kabupaten ke CSV. Di `/admin/sanggah`, perbarui status dan tanggapi laporan warga.

## Perhitungan SAW

Acuan dihitung dari seluruh keluarga di kabupaten sebelum penyaringan wilayah. Untuk keluarga i dan kriteria j, `xᵢⱼ` adalah nilai survei dan `rᵢⱼ` adalah hasil normalisasi.

| Kriteria | Bobot | Normalisasi |
| --- | ---: | --- |
| C1 Penghasilan bulanan (Rp) | 30% | Biaya: minimum / penghasilan |
| C2 Jumlah tanggungan (minimal 1) | 20% | Manfaat: nilai / maksimum |
| C3 Kondisi hunian (1–5) | 20% | Manfaat: nilai / maksimum |
| C4 Pekerjaan (1–5) | 15% | Manfaat: nilai / maksimum |
| C5 Sanitasi (1–5) | 15% | Manfaat: nilai / maksimum |

Untuk C1, penghasilan nol mendapat nilai normalisasi 1. Saat mencari minimum, nol diwakili Rp50.000; penghasilan positif tetap memakai nilai aslinya. Setiap kriteria manfaat memakai maksimum kolomnya sendiri. Skor kondisi yang lebih tinggi menandakan kebutuhan lebih besar.

`Skorᵢ = 100 × Σⱼ(wⱼ × rᵢⱼ)`, dengan bobot dalam pecahan desimal. Hasil dibulatkan sekali menjadi dua angka desimal, lalu diurutkan dari tertinggi. Skor sama mengikuti urutan masukan.

- ≥ 75: Prioritas Utama
- ≥ 55 dan < 75: Layak
- ≥ 40 dan < 55: Perlu Verifikasi
- < 40: Tidak Layak

Implementasi: `src/lib/saw.ts`. Uji perhitungan: `node --import tsx --test tests/saw.test.mts`. Tampilkan peringkat basis data lokal dengan `npm run test:ranking`.

## Teknologi

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Plus Jakarta Sans dan IBM Plex Mono melalui Fontsource, Prisma 6 dengan PostgreSQL, Leaflet dan React Leaflet dengan peta dasar OpenStreetMap, Zod, bcryptjs, jose (JWT), serta Sharp untuk foto. Token antarmuka mengikuti `DESIGN.md`.

## Instalasi lokal

Siapkan Git, Node.js 24 LTS dan npm. Gunakan satu lingkungan untuk instalasi dan menjalankan aplikasi agar modul native sesuai sistem operasi. Peta dasar memerlukan akses internet.

1. Ganti `<URL_REPOSITORI>` dengan alamat repositori proyek. Jika sudah memiliki salinan lokal, langsung masuk ke folder proyek.

   ```sh
   git clone <URL_REPOSITORI> tepatbansos-dermayu
   cd tepatbansos-dermayu
   npm install
   cp .env.example .env
   ```

2. Jika `.env` sudah ada, jangan timpa. Isi `DATABASE_URL` dengan URL PostgreSQL pengembangan dan pasang `DEMO_MODE=true` untuk seed. Isi `JWT_SECRET` dengan nilai acak unik minimal 32 byte. Untuk membuat nilai baru, jalankan perintah berikut dan salin hasilnya ke `.env` saja:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Pastikan basis data yang dituju khusus pengembangan. Buat skema, isi data contoh, lalu jalankan aplikasi:

   ```sh
   npx prisma db push
   npx prisma db seed
   npm run dev
   ```

4. Buka http://localhost:3000 untuk portal warga atau http://localhost:3000/login untuk petugas. Untuk memeriksa kompilasi produksi, jalankan `npm run build`.

## Deploy ke Vercel + Neon PostgreSQL

1. Buat database PostgreSQL khusus demo di Neon atau Supabase. Impor repositori di Vercel (Next.js, Node.js 24, build `npm run build`).
2. Di Environment Variables Vercel untuk Production, isi `DATABASE_URL` (URL pooled dengan SSL), `JWT_SECRET` acak tersendiri, dan `DEMO_MODE=true` untuk demo.
3. Di terminal lokal tepercaya, arahkan `DATABASE_URL` ke URL langsung database produksi demo yang sama dan set `DEMO_MODE=true`. Pastikan target benar, lalu jalankan di CMD atau Bash sebelum deploy:

   ```sh
   npx prisma db push && npx prisma db seed
   ```

4. Deploy dan periksa login serta pencarian. Seed memakai upsert dan tidak memindahkan data SQLite. Foto produksi disimpan sebagai Data URL WebP di PostgreSQL, bukan di filesystem Vercel. Jangan gunakan seed demo untuk data warga nyata.

## Mode dan akun demo

`DEMO_MODE=true` menampilkan tombol pengisian akun di halaman masuk. Saat `npm run dev`, tombol juga tampil karena aplikasi berjalan dalam mode pengembangan. Pilih peran lalu tekan **Masuk**. Kata sandi tetap diperiksa terhadap basis data. Mode demo tidak membuat akun dan tidak memisahkan perubahan data; akun dibuat oleh seed.

| Peran | Email | Kata sandi demo |
| --- | --- | --- |
| Admin | admin@tepatbansos.indramayu.id | `admin123` |
| Verifikator Sindang | verifikator@sindang.indramayu.id | `verif123` |

Gunakan data rekaan untuk demonstrasi. Jangan gunakan basis data demo untuk layanan publik. Untuk produksi, gunakan HTTPS, `DEMO_MODE=false`, kunci JWT tersendiri, dan akun petugas baru. Menyembunyikan tombol tidak menonaktifkan akun demo. Jangan publikasikan `.env`, basis data, atau foto warga.
