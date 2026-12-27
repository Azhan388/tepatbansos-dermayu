'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { MapPin, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { formatLocationLabel } from '@/lib/audit-labels';
import { BOBOT_DEFAULT, type BobotSAW, hitungRankingSAW, normalisasiBobot } from '@/lib/saw';
import { Badge, mono, score } from '../_portal/common';
import type { Family } from '../_staff/frame';

const PRESETS: { id: string; label: string; desc: string; bobot: BobotSAW }[] = [
  {
    id: 'default',
    label: 'Standar Dinas Sosial',
    desc: 'Penghasilan 30% · Tanggungan 20% · Hunian 20% · Pekerjaan 15% · Sanitasi 15%',
    bobot: BOBOT_DEFAULT,
  },
  {
    id: 'paceklik',
    label: 'Mode Paceklik Nelayan/Tani',
    desc: 'Memprioritaskan kerentanan penghasilan (40%) & pekerjaan musiman (25%)',
    bobot: { c1: 0.4, c2: 0.15, c3: 0.1, c4: 0.25, c5: 0.1 },
  },
  {
    id: 'hunian',
    label: 'Mode Darurat Hunian & Sanitasi',
    desc: 'Memprioritaskan rumah rusak berat (35%) & sanitasi tidak layak (25%)',
    bobot: { c1: 0.15, c2: 0.15, c3: 0.35, c4: 0.1, c5: 0.25 },
  },
];

const SLIDERS: { key: keyof BobotSAW; label: string; hint: string }[] = [
  { key: 'c1', label: 'Penghasilan Keluarga', hint: 'Makin rendah makin diprioritaskan' },
  { key: 'c2', label: 'Jumlah Tanggungan', hint: 'Makin banyak anggota keluarga' },
  { key: 'c3', label: 'Kondisi Hunian', hint: 'Lantai, dinding, dan atap rumah' },
  { key: 'c4', label: 'Kestabilan Pekerjaan', hint: 'Pekerjaan tidak tetap / musiman' },
  { key: 'c5', label: 'Akses Sanitasi', hint: 'Air bersih & kelayakan jamban' },
];

export default function PolicyLab({ rows }: { rows: Family[] }) {
  const reduced = useReducedMotion();
  const [rawWeights, setRawWeights] = useState<BobotSAW>(BOBOT_DEFAULT);
  const [appliedNotice, setAppliedNotice] = useState('');

  const normalized = useMemo(() => normalisasiBobot(rawWeights), [rawWeights]);
  const simulated = useMemo(() => hitungRankingSAW(rows, normalized).slice(0, 15), [rows, normalized]);
  const baselineRankById = useMemo(() => new Map(rows.map((r) => [r.id, r.peringkat])), [rows]);
  const baselineSkorById = useMemo(() => new Map(rows.map((r) => [r.id, r.skorAkhir])), [rows]);

  function setWeight(key: keyof BobotSAW, pct: number) {
    setAppliedNotice('');
    setRawWeights((prev) => ({ ...prev, [key]: Math.max(0.01, pct / 100) }));
  }

  const masukTop15 = simulated.filter((k) => (baselineRankById.get(k.id) ?? k.peringkat) > 15).length;
  const naik = simulated.filter((k) => (baselineRankById.get(k.id) ?? k.peringkat) - k.peringkat > 0).length;
  const turun = simulated.filter((k) => (baselineRankById.get(k.id) ?? k.peringkat) - k.peringkat < 0).length;
  const avgDelta = simulated.length
    ? simulated.reduce((acc, k) => acc + (k.skorAkhir - (baselineSkorById.get(k.id) ?? k.skorAkhir)), 0) /
      simulated.length
    : 0;

  return (
    <div className="space-y-5 min-w-0">
      <section className="civic-card space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-lumbung shrink-0" />
              Mode Pratinjau Aman · Data Resmi Tidak Berubah
            </p>
            <h2>Simulasi Prioritas Bantuan</h2>
            <p className="mt-1 text-sm text-secondary">
              Geser bobot kriteria penilaian untuk melihat bagaimana urutan 15 keluarga prioritas teratas bergeser secara langsung.
            </p>
          </div>
          <button
            type="button"
            className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs whitespace-nowrap"
            onClick={() => {
              setRawWeights(BOBOT_DEFAULT);
              setAppliedNotice('Bobot dikembalikan ke standar Dinas Sosial.');
            }}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            Reset Standar
          </button>
        </div>

        {/* Preset Skenario Cepat */}
        <div className="grid gap-3 md:grid-cols-3">
          {PRESETS.map((preset) => (
            <motion.button
              key={preset.id}
              type="button"
              whileTap={reduced ? undefined : { scale: 0.98 }}
              onClick={() => {
                setRawWeights(preset.bobot);
                setAppliedNotice(`Skenario "${preset.label}" aktif dalam mode pratinjau.`);
              }}
              className="rounded-xl border border-hairline bg-paper p-3.5 text-left transition-colors hover:border-lumbung hover:bg-bg-subtle"
            >
              <strong className="block text-sm text-lumbung">{preset.label}</strong>
              <span className="mt-1 block text-xs text-secondary leading-relaxed">{preset.desc}</span>
            </motion.button>
          ))}
        </div>

        {/* 5 Slider Auto-Normalize ke 100% */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SLIDERS.map(({ key, label, hint }) => {
            const pct = Math.round(normalized[key] * 100);
            return (
              <label key={key} className="rounded-xl border border-hairline bg-paper p-3 space-y-1.5">
                <span className="flex items-center justify-between gap-2 text-xs font-bold text-ink">
                  <span className="truncate">{label}</span>
                  <span className={`${mono} text-lumbung shrink-0`}>{pct}%</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={70}
                  step={1}
                  value={Math.round(rawWeights[key] * 100)}
                  onChange={(e) => setWeight(key, Number(e.target.value))}
                  className="w-full accent-[var(--brand-lumbung)]"
                />
                <span className="block text-[11px] text-secondary leading-snug">{hint}</span>
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 text-xs text-secondary">
          <span>
            Total bobot otomatis disetarakan ke <strong className={`${mono} text-ink`}>100%</strong>.
          </span>
          <button
            type="button"
            className="primary btn-tactile text-xs"
            onClick={() =>
              setAppliedNotice(
                `Rancangan bobot (Penghasilan ${Math.round(normalized.c1 * 100)}%, Tanggungan ${Math.round(normalized.c2 * 100)}%, Hunian ${Math.round(normalized.c3 * 100)}%, Pekerjaan ${Math.round(normalized.c4 * 100)}%, Sanitasi ${Math.round(normalized.c5 * 100)}%) siap dibawa ke rapat Dinas.`,
              )
            }
          >
            Simpan Rancangan Bobot
          </button>
        </div>
        {appliedNotice && (
          <p role="status" className="rounded-xl border border-status-ok-border bg-status-ok-bg px-3.5 py-2.5 text-xs font-semibold text-status-ok-text">
            {appliedNotice}
          </p>
        )}
      </section>

      {/* Ringkasan Dampak Kebijakan Real-Time */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="civic-card p-4">
          <p className="text-xs text-secondary">Masuk 15 Besar Baru</p>
          <p className={`${mono} mt-1 text-xl font-bold text-lumbung`}>+{masukTop15} KK</p>
        </div>
        <div className="civic-card p-4">
          <p className="text-xs text-secondary">Peringkat Naik</p>
          <p className={`${mono} mt-1 text-xl font-bold text-ink`}>{naik} KK</p>
        </div>
        <div className="civic-card p-4">
          <p className="text-xs text-secondary">Peringkat Turun</p>
          <p className={`${mono} mt-1 text-xl font-bold text-accent-bata`}>{turun} KK</p>
        </div>
        <div className="civic-card p-4">
          <p className="text-xs text-secondary">Rata-rata Perubahan Skor</p>
          <p className={`${mono} mt-1 text-xl font-bold text-ink`}>
            {avgDelta >= 0 ? '+' : ''}
            {avgDelta.toFixed(2).replace('.', ',')}
          </p>
        </div>
      </div>

      {/* Daftar 15 Prioritas Teratas: Kartu 3-Baris di Mobile + Tabel Bersih di Desktop */}
      <section className="civic-card overflow-hidden">
        <div className="border-b border-hairline px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">15 Keluarga Prioritas Teratas (Hasil Simulasi)</h3>
          <span className="text-xs text-secondary">Urutan bergeser otomatis saat bobot diubah</span>
        </div>

        {/* MOBILE VIEW: Kartu 3-Baris Ringkas */}
        <div className="divide-y divide-hairline lg:hidden">
          {simulated.map((k) => {
            const oldRank = baselineRankById.get(k.id) ?? k.peringkat;
            const delta = oldRank - k.peringkat;
            return (
              <motion.article
                key={k.id}
                layout={!reduced}
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 32 }}
                className="p-4 space-y-2"
              >
                {/* Baris 1: Peringkat + Nama + Pergeseran */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`${mono} text-xs font-extrabold text-lumbung shrink-0`}>#{k.peringkat}</span>
                    <strong className="text-sm font-extrabold text-ink truncate">{k.namaKepalaKeluarga}</strong>
                  </div>
                  <span
                    className={`${mono} shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      delta > 0
                        ? 'bg-status-ok-bg text-status-ok-text'
                        : delta < 0
                          ? 'bg-status-danger-bg text-status-danger-text'
                          : 'bg-paper text-secondary border border-hairline'
                    }`}
                  >
                    {delta > 0 ? `Naik +${delta}` : delta < 0 ? `Turun ${delta}` : 'Tetap'}
                  </span>
                </div>

                {/* Baris 2: Lokasi Tunggal */}
                <p className="inline-flex items-center gap-1 text-xs text-secondary">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
                  {formatLocationLabel(k.desa, k.kecamatan.nama)}
                </p>

                {/* Baris 3: Kelompok Desil + Skor */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
                  <span className={`${mono} text-xs font-bold text-ink`}>
                    Skor: <span className="text-lumbung">{score(k.skorAkhir)}</span>
                  </span>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* DESKTOP VIEW: Tabel Rapi */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-paper text-xs font-bold uppercase tracking-wider text-secondary">
              <tr>
                {['Peringkat', 'Perubahan', 'Kepala Keluarga', 'Wilayah', 'Skor Simulasi', 'Kelompok'].map((h) => (
                  <th key={h} className="px-4 py-3.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {simulated.map((k) => {
                const oldRank = baselineRankById.get(k.id) ?? k.peringkat;
                const delta = oldRank - k.peringkat;
                return (
                  <motion.tr
                    key={k.id}
                    layout={!reduced}
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 32 }}
                    className="hover:bg-paper/60 transition-colors"
                  >
                    <td className={`px-4 py-3.5 font-bold text-lumbung ${mono}`}>#{k.peringkat}</td>
                    <td className={`px-4 py-3.5 ${mono} text-xs`}>
                      {delta > 0 ? (
                        <span className="font-bold text-lumbung">▲ +{delta}</span>
                      ) : delta < 0 ? (
                        <span className="font-bold text-accent-bata">▼ {delta}</span>
                      ) : (
                        <span className="text-ink-muted">• tetap</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <strong className="text-ink">{k.namaKepalaKeluarga}</strong>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-secondary">
                      {formatLocationLabel(k.desa, k.kecamatan.nama)}
                    </td>
                    <td className={`px-4 py-3.5 font-semibold text-ink ${mono}`}>{score(k.skorAkhir)}</td>
                    <td className="px-4 py-3.5">
                      <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
