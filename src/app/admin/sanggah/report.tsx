'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import type { LaporanSanggah } from '@prisma/client';
import { Badge, mono } from '../../_portal/common';
import { useSave } from '../../_staff/frame';

const STATUS_OPTIONS = [
  { id: 'BARU', label: 'Baru' },
  { id: 'DIPROSES', label: 'Diproses' },
  { id: 'SELESAI', label: 'Selesai' },
  { id: 'DITOLAK', label: 'Ditolak' },
] as const;

function maskNik(nik: string): string {
  if (!nik || nik.length < 10) return '****************';
  return `${nik.slice(0, 6)}******${nik.slice(-4)}`;
}

export default function Report({ row: r }: { row: LaporanSanggah & { kecamatan: { nama: string } } }) {
  const reduced = useReducedMotion();
  const [status, setStatus] = useState(r.status);
  const { save, busy, error, success, setSuccess } = useSave();

  return (
    <article className="civic-card grid gap-6 p-5 xl:grid-cols-2">
      <div className="min-w-0 space-y-3 break-words text-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="kicker">{r.jenis}</span>
          <strong className={mono}>{r.kodeTiket}</strong>
          <Badge value={r.status} />
        </div>
        <h2 className="text-lg font-extrabold text-ink">
          {r.namaTarget} · Kec. {r.kecamatan.nama}
        </h2>
        <p className={`${mono} text-xs text-secondary`}>NIK {maskNik(r.nikTarget)}</p>
        <p className="text-xs text-secondary">
          Pelapor: <strong className="text-ink">{r.namaPelapor}</strong> ·{' '}
          <span className={mono}>{r.noHpPelapor}</span>
        </p>
        <p className="whitespace-pre-wrap border-t border-hairline pt-3 leading-relaxed text-ink">{r.alasan}</p>
        {r.buktiFotoUrl ? (
          <a href={r.buktiFotoUrl} target="_blank" rel="noreferrer">
            <img loading="lazy" className="mt-3 max-h-60 rounded-xl border border-hairline" src={r.buktiFotoUrl} alt="Foto bukti laporan" />
          </a>
        ) : (
          <p className="text-xs text-secondary">Tanpa foto bukti.</p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save(
            `/api/admin/sanggah/${r.id}`,
            { status, tanggapanAdmin: String(f.get('reply')).trim() || null },
            'Laporan berhasil diperbarui.',
          );
        }}
      >
        <fieldset className="min-w-0 space-y-4" disabled={busy} onChange={() => setSuccess('')}>
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-secondary">Status Penanganan</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Status penanganan">
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt.id;
                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    whileTap={reduced ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      setStatus(opt.id);
                      setSuccess('');
                    }}
                    className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      active
                        ? opt.id === 'DITOLAK'
                          ? 'bg-status-danger-text text-white border-status-danger-text shadow-xs'
                          : opt.id === 'DIPROSES'
                            ? 'bg-[var(--civic-wait)] text-white border-[var(--civic-wait)] shadow-xs'
                            : opt.id === 'BARU'
                              ? 'bg-ink text-white border-ink shadow-xs'
                              : 'bg-lumbung text-white border-lumbung shadow-xs'
                        : 'bg-paper text-secondary border-hairline hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <label className="block">
            Tanggapan Resmi Petugas
            <textarea rows={4} maxLength={3000} name="reply" defaultValue={r.tanggapanAdmin ?? ''} />
          </label>
          <p className="text-xs text-secondary">Warga dapat membaca tanggapan ini saat melacak nomor tiket.</p>
          <motion.button
            type="submit"
            whileTap={reduced || busy ? undefined : { scale: 0.98 }}
            className="primary inline-flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? 'Menyimpan…' : 'Simpan Tanggapan'}
          </motion.button>
          {error && <p role="alert" className="text-xs font-semibold text-status-danger-text">{error}</p>}
          {success && <p role="status" className="text-xs font-semibold text-status-ok-text">{success}</p>}
        </fieldset>
      </form>
    </article>
  );
}
