# DESIGN.md — TepatBansos Dermayu
Arah Visual: Editorial Civic Data Portal (Portal Data Layanan Publik Kabupaten Indramayu)

## 1. Prinsip Desain & Larangan Anti-Slop
Aplikasi ini adalah sistem pendukung keputusan berbasis data untuk verifikasi bantuan sosial dan pemetaan kemiskinan Kabupaten Indramayu. Tampilan WAJIB terasa kredibel, tenang, resmi, dan berorientasi keterbacaan data—bukan seperti landing page startup AI.

**DILARANG KERAS:**
- Gradasi warna ungu, biru neon, pink, cyan, atau mesh gradient latar belakang.
- Efek glassmorphism (`backdrop-blur`), glowing shadow, atau dekorasi blob/lingkaran mengambang.
- Bayangan tebal (`shadow-lg`, `shadow-xl`, `shadow-2xl`); gunakan garis tepi tipis 1px (`border`) untuk pemisah visual.
- Kartu fitur seragam 3 kolom dengan ikon warna-warni di dalam kotak bulat tanpa nilai data.
- Teks pemasaran klise ("Revolusi Digital", "Solusi Masa Depan Cerdas", "Platform Terdepan", "Transformasi Tanpa Batas").
- Animasi dekoratif (bounce, pulse hiasan, parallax). Gunakan transisi mikro cepat (`150ms ease`).
- Dark mode atau aksen neon.

## 2. Sistem Warna (Anti-AI Editorial Palette — Kertas Arsip & Hijau Lumbung)

**ATURAN KETAT IMPLEMENTASI WARNA:**
- DILARANG menulis kelas warna bawaan Tailwind seperti `slate-*`, `gray-*`, `zinc-*`, `blue-*`, `sky-*`, `indigo-*`, `violet-*`, `purple-*`, `teal-*`, atau `cyan-*` di komponen mana pun.
- Seluruh warna WAJIB didaftarkan sebagai CSS variables di `src/app/globals.css` dan dipetakan ke tema Tailwind (atau dipakai via `var(--...)`) agar nuansa kertas hangat tetap konsisten di seluruh halaman.

**Token Warna Utama (`globals.css`):**
```css
:root {
  /* Latar & Permukaan */
  --bg-paper: #F6F4EF;           /* Latar utama halaman (Kertas Arsip Hangat) */
  --bg-surface: #FFFFFF;         /* Kartu, tabel, modal, sidebar */
  --bg-subtle: #EFECE4;          /* Header tabel, latar input, hover baris */
  --border-hairline: #DDD8CE;    /* Garis tepi 1px utama */
  --border-strong: #C5BEB1;      /* Garis fokus input / pembatas tegas */

  /* Teks */
  --ink-primary: #1C1B18;        /* Teks utama (Tinta Hangat) */
  --ink-secondary: #5C5852;      /* Label, deskripsi, metadata */
  --ink-muted: #847E75;          /* Placeholder & catatan kaki */

  /* Brand & Aksen Indramayu */
  --brand-lumbung: #1B4332;      /* Hijau Lumbung Tua (Tombol primer, navigasi aktif) */
  --brand-lumbung-hover: #132E22;
  --accent-bata: #B84A27;        /* Bata / Gedong Gincu (Sorotan data, aksi sekunder) */
  --accent-bata-hover: #9A3B1E;

  /* Semantik Status (Earthy & Muted — Hanya untuk Badge, Peta, Alert) */
  --status-danger-text: #8C2D19;     /* Prioritas Utama / Miskin Ekstrem / Sanggah */
  --status-danger-bg: #FBECE8;
  --status-danger-border: #E8C2B8;

  --status-warn-text: #7C4A03;       /* Perlu Verifikasi / Rentan */
  --status-warn-bg: #FAF2DC;
  --status-warn-border: #E6D19A;

  --status-ok-text: #1B4D36;         /* Layak / Terverifikasi */
  --status-ok-bg: #EAF4EE;
  --status-ok-border: #BDD8C7;

  --status-neutral-text: #4A4741;    /* Tidak Layak / Ditolak */
  --status-neutral-bg: #EFEDE8;
  --status-neutral-border: #D4D0C7;
}