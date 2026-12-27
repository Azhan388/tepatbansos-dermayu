'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Loader2,
  MapPin,
  MessageSquareWarning,
  Search as SearchIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, message, mono, Navbar, PortalFooter, request, score, usePeta } from './_portal/common';
import { OdometerNumber } from './_portal/motion';

const PublicMap = dynamic(() => import('./_portal/map'), {
  ssr: false,
  loading: () => (
    <div
      className="civic-card flex min-h-[340px] flex-col items-center justify-center gap-3 p-6 text-center"
      role="status"
      aria-label="Memuat peta 31 kecamatan"
    >
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-hairline bg-paper text-lumbung">
        <Loader2 className="h-5 w-5 animate-spin" />
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-ink">Menyiapkan Peta 31 Kecamatan</p>
        <p className="text-xs text-secondary">Memuat sebaran bantuan sosial Kabupaten Indramayu…</p>
      </div>
    </div>
  ),
});

type AlasanItem = { label: string; keterangan: string; tingkat: number };
type Family = {
  nik: string;
  namaKepalaKeluarga: string;
  desa: string;
  kecamatan: string;
  kategori: string;
  statusVerifikasi: 'TERVERIFIKASI' | 'MENUNGGU' | 'DITOLAK';
  statusKartuTampil: string;
  keteranganKartu: string;
  isKartuDitangguhkan: boolean;
  desil: number;
  labelDesilSingkat: string;
  labelDesilAwam: string;
  programLayak: string[];
  toneDesil: 'danger' | 'ok' | 'warn' | 'denied';
  alasanSederhana: AlasanItem[];
  rincianSAW: {
    r1: number;
    r2: number;
    r3: number;
    r4: number;
    r5: number;
    kontribusiC1: number;
    kontribusiC2: number;
    kontribusiC3: number;
    kontribusiC4: number;
    kontribusiC5: number;
  };
  total: number;
  skorAkhir: number;
  peringkat: number;
};

const approvals = {
  TERVERIFIKASI: ['ok', 'Data sudah diperiksa petugas Dinas Sosial.'],
  MENUNGGU: ['warn', 'Sedang menunggu pemeriksaan petugas lapangan.'],
  DITOLAK: ['denied', 'Belum disetujui pada tahap pemeriksaan saat ini.'],
} as const;

const desilToneBadge: Record<Family['toneDesil'], string> = {
  danger: 'bg-accent-bata text-white border-accent-bata',
  ok: 'bg-lumbung text-white border-lumbung',
  warn: 'bg-bg-surface text-[var(--civic-wait)] border-hairline',
  denied: 'bg-bg-surface text-secondary border-hairline',
};

function Result({ row }: { row: Family }) {
  const [state, approval] = approvals[row.statusVerifikasi];
  const [showTech, setShowTech] = useState(false);
  const reduced = useReducedMotion();
  const desilPercent = Math.max(10, Math.min(100, (11 - row.desil) * 10));

  return (
    <motion.article
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 32 }}
      className="mt-6 grid gap-6 border-t border-hairline pt-6 leading-relaxed lg:grid-cols-2"
    >
      {/* Layer 1: Jawaban Bahasa Sehari-hari untuk Warga */}
      <div className="min-w-0 space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-ink">{row.namaKepalaKeluarga}</h2>
            <Badge value={row.statusVerifikasi} />
          </div>
          <p className={`${mono} text-sm text-secondary`}>{row.nik}</p>
          <p className="text-sm text-secondary">
            Desa {row.desa}, Kec. {row.kecamatan}, Kabupaten Indramayu
          </p>
        </div>

        {/* Kartu Prioritas Bantuan */}
        <div className="rounded-2xl border border-hairline bg-paper p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
              Tingkat Prioritas Keluarga
            </span>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${
                desilToneBadge[row.toneDesil]
              }`}
            >
              Kelompok {row.desil} dari 10
            </span>
          </div>

          <div>
            <h3 className="text-lg font-extrabold text-ink">{row.labelDesilSingkat}</h3>
            <p className="mt-1 text-sm text-secondary">{row.labelDesilAwam}</p>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-secondary">
              <span>Prioritas Tertinggi</span>
              <span>Lebih Mampu</span>
            </div>
            <div className="h-2 w-full rounded-full bg-bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${desilPercent}%`,
                  background:
                    row.desil <= 2
                      ? 'var(--accent-bata)'
                      : row.desil <= 4
                        ? 'var(--brand-lumbung)'
                        : 'var(--civic-wait)',
                }}
              />
            </div>
          </div>

          {row.programLayak.length > 0 && (
            <div className="pt-1 flex flex-wrap gap-2">
              {row.programLayak.map((prog) => (
                <span
                  key={prog}
                  className="inline-flex items-center gap-1.5 rounded-full bg-bg-surface border border-hairline px-3 py-1 text-xs font-semibold text-lumbung shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  {prog}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Status Kartu Bantuan — menggunakan .stamp-note agar teks membungkus rapi di dalam kartu */}
        <div className="rounded-2xl border border-hairline bg-bg-surface p-4 space-y-2 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-secondary">
              <CreditCard className="w-3.5 h-3.5 text-lumbung shrink-0" />
              Status Kartu Bantuan (KKS)
            </span>
            <span
              className={`text-xs font-bold whitespace-nowrap ${
                row.isKartuDitangguhkan ? 'text-[var(--civic-wait)]' : 'text-lumbung'
              }`}
            >
              {row.statusKartuTampil}
            </span>
          </div>
          <p className="text-sm text-secondary break-words">{row.keteranganKartu}</p>
          <p className={`stamp-note ${state} pt-1`}>{approval}</p>
        </div>
      </div>

      {/* Kolom Kanan: 5 Alasan Sederhana + Layer 2 Detail Teknis */}
      <div className="min-w-0 space-y-4">
        <div className="rounded-2xl border border-hairline bg-bg-surface p-4 sm:p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
            Alasan Penilaian Kondisi Keluarga
          </h3>
          <ul className="mt-3.5 space-y-3.5">
            {row.alasanSederhana.map((item) => (
              <li key={item.label} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <strong className="text-ink">{item.label}</strong>
                  <span className="text-xs text-secondary">{item.keterangan}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${item.tingkat}%`,
                      background:
                        item.tingkat >= 75
                          ? 'var(--accent-bata)'
                          : item.tingkat >= 50
                            ? 'var(--civic-wait)'
                            : 'var(--brand-lumbung)',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Layer 2: Collapsible Technical Proof for Judges/Auditors */}
        <div className="rounded-2xl border border-hairline bg-paper overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTech((v) => !v)}
            aria-expanded={showTech}
            className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left text-sm font-bold text-lumbung hover:bg-bg-subtle/60 transition-colors"
          >
            <span>Lihat Detail Teknis (Rumus Penilaian SAW)</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${showTech ? 'rotate-180' : ''}`}
            />
          </button>
          <AnimatePresence initial={false}>
            {showTech && (
              <motion.div
                initial={reduced ? { opacity: 1 } : { height: 0, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.22 }}
                className="overflow-hidden border-t border-hairline"
              >
                <div className="p-4 space-y-2.5 text-xs text-secondary">
                  <p>
                    Peringkat ke-<b className={`${mono} text-ink`}>{row.peringkat}</b> dari{' '}
                    <b className={`${mono} text-ink`}>{row.total}</b> keluarga · Skor SAW{' '}
                    <b className={`${mono} text-ink`}>{score(row.skorAkhir)} / 100</b> (Desil {row.desil} DTSEN 2026).
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                    <div>
                      C1 Penghasilan (30%): <b className={mono}>{row.rincianSAW.kontribusiC1}</b>
                    </div>
                    <div>
                      C2 Tanggungan (20%): <b className={mono}>{row.rincianSAW.kontribusiC2}</b>
                    </div>
                    <div>
                      C3 Hunian (20%): <b className={mono}>{row.rincianSAW.kontribusiC3}</b>
                    </div>
                    <div>
                      C4 Pekerjaan (15%): <b className={mono}>{row.rincianSAW.kontribusiC4}</b>
                    </div>
                    <div>
                      C5 Sanitasi (15%): <b className={mono}>{row.rincianSAW.kontribusiC5}</b>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="text-sm text-secondary">
          Data tidak sesuai kenyataan di lapangan?{' '}
          <Link className="action" href="/sanggah">
            Ajukan Koreksi / Sanggah
          </Link>
        </p>
      </div>
    </motion.article>
  );
}

function Search() {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Family[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reduced = useReducedMotion();

  async function runSearch(rawQuery: string) {
    const q = rawQuery.trim();
    setRows(undefined);
    if (!/^\d{16}$/.test(q) && !(q.length >= 5 && /\p{L}/u.test(q))) {
      setError('Masukkan 16 digit NIK lengkap atau minimal 5 huruf dari nama kepala keluarga.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await request<{ data: Family[] }>(`/api/public/cek-status?q=${encodeURIComponent(q)}`);
      setRows(result.data);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch(query);
  }

  return (
    <section id="cek-status" className="civic-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="kicker">Layanan Warga · Kabupaten Indramayu</p>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-lumbung">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          NIK Tersamarkan
        </span>
      </div>

      <h1 className="mt-1">Cek Status Penerima Bansos</h1>
      <p className="mt-2 max-w-2xl text-sm text-secondary">
        Masukkan NIK atau nama kepala keluarga untuk melihat tingkat prioritas bantuan dan alasan penilaiannya dalam
        bahasa yang mudah dipahami.
      </p>

      <form className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={handleSubmit}>
        <label className="min-w-0 flex-1">
          NIK (16 digit) atau nama kepala keluarga (min. 5 huruf)
          <input
            className={mono}
            type="search"
            required
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            maxLength={120}
            readOnly={busy}
            placeholder="Contoh: Ratna Wulandari atau 3212000000000001"
          />
        </label>
        <motion.button
          type="submit"
          whileTap={reduced || busy ? undefined : { scale: 0.97 }}
          className="primary inline-flex items-center justify-center gap-2 sm:min-w-44"
          disabled={busy}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <SearchIcon className="w-4 h-4 shrink-0" />}
          {busy ? 'Mencari…' : 'Cek Status'}
        </motion.button>
      </form>

      {/* Quick 1-Tap Example */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-secondary">
        <span>Coba cepat:</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setQuery('Ratna Wulandari');
            void runSearch('Ratna Wulandari');
          }}
          className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1 font-semibold text-lumbung hover:border-lumbung transition-colors"
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          Ratna Wulandari
        </button>
      </div>

      <div className="mt-4 text-sm text-secondary" aria-live="polite">
        {error ? (
          <p role="alert">{error}</p>
        ) : !rows ? (
          <p className="text-xs text-secondary">
            Privasi terjaga: hasil hanya menampilkan sebagian NIK (format{' '}
            <span className={mono}>321200******0001</span>) tanpa identitas sensitif.
          </p>
        ) : !rows.length ? (
          <p>
            Data keluarga tidak ditemukan. Periksa NIK atau ejaan nama. Jika keluarga Anda layak namun belum terdata,{' '}
            <Link href="/sanggah" className="action">
              ajukan usulan di sini
            </Link>
            .
          </p>
        ) : (
          <>
            {rows.length === 15 && (
              <p className="mb-2 text-xs">
                Menampilkan 15 hasil pertama. Gunakan 16 digit NIK untuk hasil yang paling spesifik.
              </p>
            )}
            {rows.map((row) => (
              <Result key={`${row.nik}-${row.peringkat}`} row={row} />
            ))}
          </>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const { peta, notice } = usePeta();

  const metrics = [
    {
      label: 'Keluarga Terdata',
      key: 'totalKK' as const,
      icon: Users,
      accent: 'text-lumbung',
      bg: 'bg-paper border border-hairline text-lumbung',
    },
    {
      label: 'Prioritas Utama',
      key: 'prioritasUtama' as const,
      icon: ShieldAlert,
      accent: 'text-accent-bata',
      bg: 'bg-paper border border-hairline text-accent-bata',
    },
    {
      label: 'Kecamatan Tercakup',
      key: 'totalKecamatan' as const,
      icon: MapPin,
      accent: 'text-lumbung',
      bg: 'bg-paper border border-hairline text-lumbung',
    },
    {
      label: 'Laporan Sanggah',
      key: 'sanggahAktif' as const,
      icon: MessageSquareWarning,
      accent: 'text-[var(--civic-wait)]',
      bg: 'bg-paper border border-hairline text-[var(--civic-wait)]',
    },
  ];

  return (
    <>
      <Navbar />
      <main className="portal mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
        <Search />

        {/* 4 KPI Cards */}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(({ label, key, icon: Icon, accent, bg }) => (
            <div key={key} className="civic-card civic-card-interactive flex flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <dt className="text-xs font-semibold text-secondary leading-snug">{label}</dt>
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${bg}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <dd className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${accent}`}>
                {peta ? <OdometerNumber value={peta.kpi[key]} /> : <span className="text-secondary/50">—</span>}
              </dd>
            </div>
          ))}
        </dl>

        {/* Plain-Language Security Banner (Zero-Login Public Verifier) */}
        <section className="civic-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-bg-surface">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lumbung text-white shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-lumbung">
                Keamanan &amp; Keaslian Data
              </p>
              <h2 className="text-base sm:text-lg font-bold text-ink">
                Pastikan Data Bansos Tidak Diubah Diam-Diam
              </h2>
              <p className="text-xs sm:text-sm text-secondary">
                Setiap perubahan data warga tercatat permanen dan saling mengunci otomatis. Siapa pun bisa mengecek
                keasliannya tanpa perlu masuk akun.
              </p>
            </div>
          </div>
          <Link
            href="/verifikasi-audit"
            className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs"
          >
            Cek Keamanan Data
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </section>

        {/* 3-Step Plain-Language Explainer */}
        <section className="civic-card p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-hairline">
            <h2 className="text-lg sm:text-2xl font-bold tracking-tight">
              Bagaimana Bantuan Dijaga Tetap Tepat Sasaran
            </h2>
            <p className="text-xs text-secondary">
              Acuan BPS 2026: Kemiskinan Indramayu <b className={mono}>10,65%</b> · Garis Kemiskinan{' '}
              <b className={mono}>Rp640.341</b>/kapita/bln
            </p>
          </div>
          <ol className="mt-5 divide-y divide-hairline md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
            {(
              [
                [
                  '01',
                  'Penilaian Adil & Terkunci',
                  'Prioritas keluarga dihitung transparan berdasarkan kondisi rumah, penghasilan, dan tanggungan, lalu dikunci agar tidak bisa dimanipulasi.',
                  'anomali',
                  'data janggal terdeteksi',
                ],
                [
                  '02',
                  'Kartu Bansos 3 Kebutuhan',
                  'Saldo bantuan hanya dapat dibelanjakan untuk Pangan, Pendidikan, dan Kesehatan di agen resmi wilayah Indramayu.',
                  'kartuAktif',
                  'kartu bantuan aktif',
                ],
                [
                  '03',
                  'Cegah Salah Pakai & Judi Online',
                  'Transaksi di luar wilayah atau ke rekening terlarang langsung diblokir otomatis demi melindungi hak keluarga penerima.',
                  'diblokir',
                  'transaksi terlarang diblokir',
                ],
              ] as const
            ).map(([n, title, text, key, label]) => (
              <li
                key={n}
                className="flex flex-col gap-2 py-4 md:px-5 md:py-0 md:first:pl-0 md:last:pr-0"
              >
                <span className={`${mono} text-sm font-bold text-accent-bata`}>{n}</span>
                <h3 className="font-bold text-ink">{title}</h3>
                <p className="mb-2 text-sm leading-6 text-secondary">{text}</p>
                <p className="mt-auto text-sm text-lumbung">
                  <strong className="text-xl">
                    {peta ? <OdometerNumber value={peta.kpi[key]} /> : '—'}
                  </strong>{' '}
                  {label}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section id="peta" className="pt-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Peta Sebaran Bantuan 31 Kecamatan Indramayu
            </h2>
            <Link
              href="/peta"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-lumbung hover:underline whitespace-nowrap"
            >
              Buka Halaman Peta Penuh
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {notice ?? (peta && <PublicMap areas={peta.data} />)}
        </section>
      </main>

      <PortalFooter />
    </>
  );
}
