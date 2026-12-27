'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Loader2, MapPin, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { mono, Navbar, PortalFooter, score, usePeta } from '../_portal/common';
import { OdometerNumber } from '../_portal/motion';

const PublicMap = dynamic(() => import('../_portal/map'), {
  ssr: false,
  loading: () => (
    <div
      className="civic-card flex min-h-[380px] flex-col items-center justify-center gap-3 p-6 text-center"
      role="status"
      aria-label="Menyiapkan peta interaktif 31 kecamatan"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-hairline bg-paper text-lumbung">
        <Loader2 className="h-5 w-5 animate-spin" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-bold text-ink">Menyiapkan Peta 31 Kecamatan</p>
        <p className="text-xs text-secondary">Memuat sebaran bantuan sosial Kabupaten Indramayu…</p>
      </div>
    </div>
  ),
});

export default function PetaWilayahPage() {
  const { peta, notice } = usePeta();
  const reduced = useReducedMotion();

  const topAreas = peta
    ? [...peta.data]
        .sort((a, b) => b.prioritasUtama - a.prioritasUtama || b.totalKK - a.totalKK)
        .slice(0, 6)
    : [];

  return (
    <div className="portal min-h-screen flex flex-col bg-paper text-ink">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 12 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-start justify-between gap-4"
        >
          <div className="space-y-1.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-lumbung hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Cek Status
            </Link>
            <p className="kicker pt-1">Pemetaan Transparan · Kabupaten Indramayu</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Peta Sebaran Bantuan 31 Kecamatan
            </h1>
            <p className="max-w-2xl text-sm text-secondary leading-relaxed">
              Pantau jumlah keluarga terdata, prioritas utama, dan rata-rata skor kelayakan di setiap kecamatan Kabupaten Indramayu.
            </p>
          </div>
          <Link
            href="/verifikasi-audit"
            className="outline-btn inline-flex items-center gap-2 text-xs sm:text-sm whitespace-nowrap"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Cek Keamanan Data
          </Link>
        </motion.div>

        {/* Ringkasan Angka Wilayah — bebas patah kata di layar 360px hingga 1440px */}
        <motion.dl
          initial={reduced ? undefined : { opacity: 0, y: 12 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-3 gap-2 sm:gap-3"
        >
          <div className="civic-card civic-card-interactive p-3 sm:p-4">
            <dt className="flex items-center gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wide text-secondary whitespace-nowrap">
              <MapPin className="h-3.5 w-3.5 text-lumbung shrink-0" />
              <span>Wilayah</span>
            </dt>
            <dd className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-lumbung">
              {peta ? <OdometerNumber value={peta.kpi.totalKecamatan} /> : '31'}
            </dd>
          </div>
          <div className="civic-card civic-card-interactive p-3 sm:p-4">
            <dt className="flex items-center gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wide text-secondary whitespace-nowrap">
              <Users className="h-3.5 w-3.5 text-lumbung shrink-0" />
              <span>Keluarga</span>
            </dt>
            <dd className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-ink">
              {peta ? <OdometerNumber value={peta.kpi.totalKK} /> : '—'}
            </dd>
          </div>
          <div className="civic-card civic-card-interactive p-3 sm:p-4">
            <dt className="flex items-center gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wide text-secondary whitespace-nowrap">
              <ShieldAlert className="h-3.5 w-3.5 text-accent-bata shrink-0" />
              <span>Prioritas</span>
            </dt>
            <dd className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-accent-bata">
              {peta ? <OdometerNumber value={peta.kpi.prioritasUtama} /> : '—'}
            </dd>
          </div>
        </motion.dl>

        {/* Peta Interaktif Penuh */}
        <motion.section
          initial={reduced ? undefined : { opacity: 0, y: 14 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Peta interaktif Indramayu"
        >
          {notice ?? (peta && <PublicMap areas={peta.data} />)}
        </motion.section>

        {/* 6 Kecamatan dengan Prioritas Utama Tertinggi */}
        {topAreas.length > 0 && (
          <motion.section
            initial={reduced ? undefined : { opacity: 0, y: 14 }}
            animate={reduced ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-ink">Kecamatan dengan Prioritas Utama Terbanyak</h2>
              <span className="text-xs text-secondary">Diurutkan dari jumlah keluarga Desil 1–2</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topAreas.map((area, index) => (
                <motion.article
                  key={area.id}
                  initial={reduced ? undefined : { opacity: 0, y: 10 }}
                  animate={reduced ? undefined : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.04 * index, ease: [0.22, 1, 0.36, 1] }}
                  className="civic-card civic-card-interactive p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                      #{index + 1} · Kec. {area.nama}
                    </p>
                    <p className="mt-1 text-sm text-secondary">
                      <strong className={`${mono} text-ink`}>{area.totalKK} KK</strong> terdata · Skor rata-rata{' '}
                      <strong className={`${mono} text-lumbung`}>{score(area.rataRataSkor)}</strong>
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-bg-surface border border-status-danger-border px-2.5 py-1.5 text-center">
                    <span className={`${mono} block text-base font-extrabold text-status-danger-text leading-none`}>
                      {area.prioritasUtama}
                    </span>
                    <span className="text-[10px] font-bold text-status-danger-text/80">Prioritas</span>
                  </span>
                </motion.article>
              ))}
            </div>
          </motion.section>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
