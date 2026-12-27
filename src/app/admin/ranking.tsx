'use client';

import { useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileSearch,
  FileSpreadsheet,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { isInklusiError } from '@/lib/dtsen';
import { kontradiksi } from '@/lib/saw';
import { SearchableSelect } from '@/components/SearchableSelect';
import { StudioProcessOverlay } from '@/components/StudioProcessOverlay';
import { showToast } from '@/components/ToastProvider';
import { Badge, message, mono, request, score } from '../_portal/common';
import { HoldToConfirmButton } from '../_portal/motion';
import { type Family, useSave } from '../_staff/frame';

const rupiah = (value: number) => `Rp${value.toLocaleString('id-ID')}`;
const decimal = (value: number) =>
  value.toLocaleString('id-ID', { minimumFractionDigits: 4, maximumFractionDigits: 6 });

function maskNik(nik: string): string {
  if (!nik || nik.length < 10) return '****************';
  return `${nik.slice(0, 6)}******${nik.slice(-4)}`;
}

function formatLocation(desa: string, kecamatan: string): string {
  if (!desa || desa.trim().toLowerCase() === kecamatan.trim().toLowerCase()) {
    return `Kec. ${kecamatan}`;
  }
  return `Desa ${desa}, Kec. ${kecamatan}`;
}

function statusHumanLabel(status: string): string {
  if (status === 'TERVERIFIKASI') return 'Terverifikasi';
  if (status === 'DITOLAK') return 'Ditolak';
  return 'Menunggu Peninjauan';
}

const CATEGORY_FILTERS = [
  { id: '', label: 'Semua' },
  { id: 'PRIORITAS_UTAMA', label: 'Prioritas Utama' },
  { id: 'LAYAK', label: 'Layak' },
  { id: 'PERLU_VERIFIKASI', label: 'Rentan' },
  { id: 'TIDAK_LAYAK', label: 'Di Luar Ambang' },
] as const;

type VerificationStatus = 'TERVERIFIKASI' | 'DITOLAK' | 'MENUNGGU';

interface OverlayState {
  open: boolean;
  phase: 'processing' | 'success' | 'error';
  step: number;
  targetName: string;
  targetStatus: VerificationStatus;
  title: string;
  subtitle: string;
  detailText?: string;
}

function Detail({ row: k, revealedNik }: { row: Family; revealedNik?: string }) {
  const values = [
    ['Penghasilan', rupiah(k.penghasilanBulanan), rupiah(k.minC1), k.r1, 0.3, k.kontribusiC1],
    ['Tanggungan', k.jumlahTanggungan, k.maxC2, k.r2, 0.2, k.kontribusiC2],
    ['Hunian', k.skorHunian, k.maxC3, k.r3, 0.2, k.kontribusiC3],
    ['Pekerjaan', k.skorPekerjaan, k.maxC4, k.r4, 0.15, k.kontribusiC4],
    ['Sanitasi', k.skorSanitasi, k.maxC5, k.r5, 0.15, k.kontribusiC5],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-ink">{k.namaKepalaKeluarga}</p>
          <p className={`${mono} text-xs text-secondary`}>{revealedNik ?? maskNik(k.nik)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
          {k.driftFlag === 'SURVEY_DRIFT' && <Badge value="SURVEY_DRIFT" label="Perubahan Drastis" />}
          {isInklusiError(k.desil, k.statusVerifikasi) && <Badge value="INKLUSI_ERROR" label="Perlu Tinjau" />}
        </div>
      </div>

      <p className="rounded-xl border border-hairline bg-paper p-3.5 text-sm text-ink">{k.dtsen.labelAwam}</p>

      <div className="ledger overflow-x-auto">
        <table>
          <thead>
            <tr>
              {['Kriteria', 'Mentah', 'Acuan', 'Normalisasi', 'Bobot', 'Kontribusi'].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {values.map(([label, raw, ref, r, w, c], i) => (
              <tr key={label} className={mono}>
                <td>
                  C{i + 1} · {label}
                </td>
                <td>{raw}</td>
                <td>
                  {i ? 'max' : 'min'}C{i + 1} = {ref}
                </td>
                <td>r{i + 1} = {decimal(r)}</td>
                <td>w{i + 1} = {score(w)}</td>
                <td>{decimal(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-subtle p-4">
        <strong className={`${mono} text-base sm:text-lg`}>
          Skor SAW = {score(k.skorAkhir)} · Desil {k.desil}
        </strong>
        <Badge value={k.statusVerifikasi} />
      </div>

      <p className="rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-xs text-secondary leading-relaxed">
        <strong className="text-ink">Catatan Metodologi:</strong> Kriteria penghasilan (C1) memakai batas bawah
        normalisasi objektif Rp50.000 agar satu data ekstrem tidak merusak peringkat keluarga lain, lalu dikalibrasi
        dengan Garis Kemiskinan Indramayu 2026 (Rp640.341/kapita).
      </p>

      <p className="text-sm text-secondary">
        {k.alamat}, {formatLocation(k.desa, k.kecamatan.nama)}
      </p>
      {k.previousC1 !== null && k.previousC1 !== undefined && (
        <p className="text-xs text-[var(--civic-wait)]">
          Riwayat penghasilan sebelumnya: {rupiah(k.previousC1)} → kini {rupiah(k.penghasilanBulanan)}
        </p>
      )}
      {k.catatanVerifikator && <p className="text-sm">Catatan petugas: {k.catatanVerifikator}</p>}
      {k.fotoRumahUrl && (
        <img className="max-h-64 rounded-xl border border-hairline" src={k.fotoRumahUrl} alt="Foto rumah" />
      )}
    </div>
  );
}

export default function Ranking({ rows, areas }: { rows: Family[]; areas: { id: number; nama: string }[] }) {
  const reduced = useReducedMotion();
  const [area, setArea] = useState('');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [visibleCount, setVisibleCount] = useState(15);
  const [selected, setSelected] = useState<Family>();
  const [revealedNiks, setRevealedNiks] = useState<Record<number, string>>({});
  const [revealingId, setRevealingId] = useState<number | null>(null);
  const [justUpdatedId, setJustUpdatedId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const reasonDialog = useRef<HTMLDialogElement>(null);
  const statusDialog = useRef<HTMLDialogElement>(null);

  const { save, busy, error, setError } = useSave();

  // Anomaly 2-layer override state
  const [decision, setDecision] = useState<{ k: Family; status: VerificationStatus }>();
  const [alasanOverride, setAlasanOverride] = useState('');

  // Standard Change Status / Reject Confirmation Sheet state
  const [manageTarget, setManageTarget] = useState<{
    k: Family;
    presetStatus?: VerificationStatus;
    mode: 'change' | 'confirm_reject';
  }>();
  const [manageNextStatus, setManageNextStatus] = useState<VerificationStatus>('MENUNGGU');
  const [manageNote, setManageNote] = useState('');

  // Centered Studio Processing Overlay state (replaces cheap bottom toast & button text swap)
  const [overlay, setOverlay] = useState<OverlayState>({
    open: false,
    phase: 'processing',
    step: 0,
    targetName: '',
    targetStatus: 'TERVERIFIKASI',
    title: '',
    subtitle: '',
  });

  const areaOptions = useMemo(
    () => [
      { value: '', label: 'Semua 31 Kecamatan' },
      ...areas.map((a) => ({ value: String(a.id), label: `Kec. ${a.nama}` })),
    ],
    [areas],
  );

  async function toggleRevealNik(kpmId: number) {
    if (revealedNiks[kpmId]) {
      setRevealedNiks((prev) => {
        const next = { ...prev };
        delete next[kpmId];
        return next;
      });
      return;
    }
    setRevealingId(kpmId);
    try {
      const res = await request<{ nik: string }>(`/api/kpm/${kpmId}/reveal-nik`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alasan: 'Pemeriksaan identitas KPM oleh Admin Dinas Sosial' }),
      });
      setRevealedNiks((prev) => ({ ...prev, [kpmId]: res.nik }));
      showToast('NIK dibuka dan tercatat otomatis di buku audit.', 'info');
    } catch (err) {
      const msg = message(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setRevealingId(null);
    }
  }

  async function executeDecision(k: Family, status: VerificationStatus, alasan?: string) {
    const labelStatus = statusHumanLabel(status);
    setOverlay({
      open: true,
      phase: 'processing',
      step: 1,
      targetName: k.namaKepalaKeluarga,
      targetStatus: status,
      title: `Memproses ${labelStatus}`,
      subtitle: `Memperbarui keputusan kelayakan untuk ${k.namaKepalaKeluarga} secara aman.`,
    });

    const stepTimer1 = window.setTimeout(() => {
      setOverlay((prev) => (prev.open && prev.phase === 'processing' ? { ...prev, step: 2 } : prev));
    }, 240);

    const ok = await save(
      `/api/kpm/${k.id}`,
      alasan ? { statusVerifikasi: status, alasan } : { statusVerifikasi: status },
      `Status ${k.namaKepalaKeluarga} diperbarui menjadi ${labelStatus}.`,
      'PATCH',
      true, // suppress cheap bottom toast; handled by Centered Studio Overlay
    );

    window.clearTimeout(stepTimer1);

    if (ok) {
      setOverlay((prev) => ({ ...prev, step: 3 }));
      await new Promise((r) => window.setTimeout(r, 220));
      const detailSummary =
        status === 'TERVERIFIKASI'
          ? `Status ${k.namaKepalaKeluarga} resmi Terverifikasi. Kartu KKS Digital aktif dan blok audit SHA-256 telah dikunci.`
          : status === 'DITOLAK'
            ? `Status ${k.namaKepalaKeluarga} diubah menjadi Ditolak. Penyaluran dinonaktifkan dan keputusan tercatat permanen di log audit.`
            : `Status ${k.namaKepalaKeluarga} dikembalikan ke Menunggu Peninjauan dan dicatat di log audit.`;

      setOverlay({
        open: true,
        phase: 'success',
        step: 4,
        targetName: k.namaKepalaKeluarga,
        targetStatus: status,
        title: `Keputusan ${labelStatus} Tersimpan`,
        subtitle: `${k.namaKepalaKeluarga} · ${formatLocation(k.desa, k.kecamatan.nama)}`,
        detailText: detailSummary,
      });

      setJustUpdatedId(k.id);
      window.setTimeout(() => {
        setJustUpdatedId((cur) => (cur === k.id ? null : cur));
      }, 2800);
    } else {
      setOverlay({
        open: true,
        phase: 'error',
        step: 0,
        targetName: k.namaKepalaKeluarga,
        targetStatus: status,
        title: 'Gagal Menyimpan Keputusan',
        subtitle: `Pembaruan status untuk ${k.namaKepalaKeluarga} belum dapat diproses.`,
        detailText: error || 'Periksa kembali koneksi atau alasan wajib konfirmasi 2 lapis.',
      });
    }
  }

  function startDecision(k: Family, status: VerificationStatus, requireConfirm = false) {
    if (status !== 'MENUNGGU' && kontradiksi(status, k.skorAkhir, k.driftFlag)) {
      setDecision({ k, status });
      setAlasanOverride('');
      reasonDialog.current?.showModal();
      return;
    }
    if (requireConfirm) {
      setManageTarget({ k, presetStatus: status, mode: 'confirm_reject' });
      setManageNextStatus(status);
      setManageNote('');
      statusDialog.current?.showModal();
      return;
    }
    void executeDecision(k, status);
  }

  function openStatusManager(k: Family) {
    const defaultNext: VerificationStatus =
      k.statusVerifikasi === 'TERVERIFIKASI' ? 'MENUNGGU' : 'TERVERIFIKASI';
    setManageTarget({ k, mode: 'change' });
    setManageNextStatus(defaultNext);
    setManageNote('');
    statusDialog.current?.showModal();
  }

  function submitStatusManager() {
    if (!manageTarget) return;
    const { k } = manageTarget;
    const nextStatus = manageNextStatus;
    const note = manageNote.trim();
    statusDialog.current?.close();

    if (nextStatus !== 'MENUNGGU' && kontradiksi(nextStatus, k.skorAkhir, k.driftFlag)) {
      setDecision({ k, status: nextStatus });
      setAlasanOverride(note);
      reasonDialog.current?.showModal();
      return;
    }
    void executeDecision(k, nextStatus, note || undefined);
  }

  function confirmAnomalyOverride() {
    if (!decision || !alasanOverride.trim()) return;
    const { k, status } = decision;
    const reason = alasanOverride.trim();
    reasonDialog.current?.close();
    void executeDecision(k, status, reason);
  }

  async function handleExportExcel() {
    if (exporting) return;
    setExporting(true);
    showToast('Menyiapkan laporan Excel (.xlsx) terformat rapi…', 'info');
    try {
      const res = await fetch('/api/admin/export-excel', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal mengunduh file Excel.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Laporan_Prioritas_Bansos_Indramayu_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Laporan Excel (.xlsx) berhasil diunduh.', 'ok');
    } catch (err) {
      showToast(message(err), 'error');
    } finally {
      setExporting(false);
    }
  }

  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (k) =>
      (!area || k.kecamatanId === Number(area)) &&
      (!category || k.kategori === category) &&
      (!onlyRisk || k.driftFlag === 'SURVEY_DRIFT' || isInklusiError(k.desil, k.statusVerifikasi)) &&
      (k.nik.includes(q) || k.namaKepalaKeluarga.toLowerCase().includes(q) || k.desa.toLowerCase().includes(q)),
  );
  const hasActiveFilter = Boolean(q || area || category || onlyRisk);
  const mobileRows = hasActiveFilter ? filtered : filtered.slice(0, visibleCount);
  const remainingMobile = hasActiveFilter ? 0 : Math.max(0, filtered.length - mobileRows.length);

  function show(k: Family) {
    setSelected(k);
    dialog.current?.showModal();
  }

  const processSteps = [
    { label: 'Validasi skor SAW & batas DTSEN', done: overlay.step > 1, active: overlay.step === 1 },
    { label: 'Perbarui status & Kartu KKS Digital', done: overlay.step > 2, active: overlay.step === 2 },
    { label: 'Kunci blok audit SHA-256 permanen', done: overlay.step > 3, active: overlay.step === 3 },
  ];

  return (
    <section className="space-y-4 min-w-0">
      {/* Centered Studio Processing & Confirmation Overlay */}
      <StudioProcessOverlay
        open={overlay.open}
        phase={overlay.phase}
        badgeText={
          overlay.phase === 'success'
            ? 'Tercatat di Audit'
            : overlay.phase === 'error'
              ? 'Gagal Diproses'
              : 'Verifikasi Sistem'
        }
        title={overlay.title}
        subtitle={overlay.subtitle}
        steps={overlay.phase === 'error' ? [] : processSteps}
        detailText={overlay.detailText}
        actionLabel={overlay.phase === 'error' ? 'Tutup' : 'Selesai'}
        onClose={() => setOverlay((prev) => ({ ...prev, open: false }))}
      />

      {/* Control Bar: Search + Custom Kecamatan Picker + Category Pills */}
      <div className="civic-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              Daftar Keluarga Penerima · <span className={mono}>{filtered.length} KK</span>
            </h2>
            <p className="text-xs text-secondary mt-0.5">
              NIK disamarkan otomatis sesuai UU PDP. Setiap akses &ldquo;Buka NIK&rdquo; tercatat permanen.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <motion.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.97 }}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                onlyRisk
                  ? 'bg-accent-bata text-white border-accent-bata'
                  : 'bg-paper text-ink border-hairline hover:border-border-strong'
              }`}
              onClick={() => setOnlyRisk(!onlyRisk)}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              {onlyRisk ? 'Hanya Kasus Risiko' : 'Filter Kasus Risiko'}
            </motion.button>
            <motion.button
              type="button"
              whileTap={reduced || exporting ? undefined : { scale: 0.97 }}
              disabled={exporting}
              onClick={() => void handleExportExcel()}
              className="outline-btn btn-tactile inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              )}
              {exporting ? 'Menyiapkan…' : 'Unduh Excel (.xlsx)'}
            </motion.button>
          </div>
        </div>

        {/* Search + Searchable Kecamatan Picker (Zero Native <select>) */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
            <input
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-bg-surface pl-10 pr-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-lumbung"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama kepala keluarga, desa, atau NIK…"
            />
          </div>

          <SearchableSelect
            value={area}
            onChange={setArea}
            options={areaOptions}
            placeholder="Semua 31 Kecamatan"
            searchPlaceholder="Ketik nama kecamatan…"
          />
        </div>

        {/* Category Filter Pills (Zero Native <select>) */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter kategori kelayakan">
          {CATEGORY_FILTERS.map((cat) => {
            const active = category === cat.id;
            return (
              <motion.button
                key={cat.id || 'all'}
                type="button"
                whileTap={reduced ? undefined : { scale: 0.96 }}
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-lumbung text-white border-lumbung shadow-xs'
                    : 'bg-paper text-secondary border-hairline hover:text-ink hover:border-border-strong'
                }`}
              >
                {cat.label}
              </motion.button>
            );
          })}
        </div>

        {error && <p role="alert" className="text-xs font-semibold text-status-danger-text">{error}</p>}
      </div>

      {/* Dialog Ubah Status / Konfirmasi Penolakan */}
      <dialog
        className="detail"
        ref={statusDialog}
        aria-label="Ubah status verifikasi keluarga"
        onClose={() => setManageTarget(undefined)}
      >
        {manageTarget && (
          <div className="space-y-4">
            <p className="kicker">
              {manageTarget.mode === 'confirm_reject' ? 'Konfirmasi Penolakan' : 'Ubah Keputusan Verifikasi'}
            </p>
            <h2 className="text-lg font-extrabold text-ink">
              {manageTarget.mode === 'confirm_reject'
                ? `Tolak kelayakan ${manageTarget.k.namaKepalaKeluarga}?`
                : `Atur ulang status ${manageTarget.k.namaKepalaKeluarga}`}
            </h2>
            <p className="text-xs sm:text-sm text-secondary leading-relaxed">
              Status saat ini:{' '}
              <strong className="text-ink">{statusHumanLabel(manageTarget.k.statusVerifikasi)}</strong> · Kelompok{' '}
              {manageTarget.k.desil} (Skor {score(manageTarget.k.skorAkhir)}). Setiap perubahan status tercatat
              permanen pada buku audit.
            </p>

            {manageTarget.mode === 'change' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['TERVERIFIKASI', 'MENUNGGU', 'DITOLAK'] as const)
                  .filter((st) => st !== manageTarget.k.statusVerifikasi)
                  .map((st) => {
                    const selectedChoice = manageNextStatus === st;
                    const selectedClass =
                      st === 'DITOLAK'
                        ? 'border-status-danger-text bg-status-danger-bg/45 ring-1 ring-status-danger-text/20 text-ink'
                        : st === 'MENUNGGU'
                          ? 'border-[var(--civic-wait)] bg-[var(--status-warn-bg)]/55 ring-1 ring-[var(--civic-wait)]/20 text-ink'
                          : 'border-lumbung bg-bg-surface ring-1 ring-lumbung/20 text-ink';
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setManageNextStatus(st)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                          selectedChoice
                            ? selectedClass
                            : 'border-hairline bg-paper text-secondary hover:border-border-strong hover:bg-bg-surface'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {st === 'TERVERIFIKASI' ? (
                            <CheckCircle2 className="w-4 h-4 text-lumbung" />
                          ) : st === 'MENUNGGU' ? (
                            <Clock className="w-4 h-4 text-[var(--civic-wait)]" />
                          ) : (
                            <XCircle className="w-4 h-4 text-status-danger-text" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className={`text-xs font-bold ${selectedChoice && st === 'DITOLAK' ? 'text-status-danger-text' : 'text-ink'}`}>{statusHumanLabel(st)}</p>
                          <p className="text-[11px] text-secondary mt-0.5 leading-snug">
                            {st === 'TERVERIFIKASI'
                              ? 'Aktifkan status penerima & Kartu KKS Digital.'
                              : st === 'MENUNGGU'
                                ? 'Kembalikan ke antrean peninjauan ulang.'
                                : 'Nonaktifkan kelayakan penerima bansos.'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-ink">
                Catatan perubahan (opsional, disarankan untuk audit)
              </span>
              <input
                className="block w-full rounded-xl border border-border-strong bg-bg-surface px-3.5 py-2.5 text-sm text-ink"
                value={manageNote}
                onChange={(e) => setManageNote(e.target.value)}
                placeholder="Contoh: Hasil verifikasi ulang dokumen RT/RW…"
                maxLength={500}
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-hairline">
              <button type="button" className="outline-btn" onClick={() => statusDialog.current?.close()}>
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={submitStatusManager}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors ${
                  manageNextStatus === 'DITOLAK'
                    ? 'bg-status-danger-text hover:opacity-90'
                    : 'bg-lumbung hover:bg-brand-lumbung-hover'
                }`}
              >
                {manageNextStatus === 'DITOLAK' ? (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>Konfirmasi Tolak</span>
                  </>
                ) : manageNextStatus === 'MENUNGGU' ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Kembalikan ke Menunggu</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Setujui &amp; Verifikasi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Dialog Override Anomali 2 Lapis */}
      <dialog
        className="detail"
        ref={reasonDialog}
        aria-label="Konfirmasi 2 lapis keputusan anomali"
        onClose={() => setDecision(undefined)}
      >
        {decision && (
          <div className="space-y-4">
            <p className="kicker">Pengaman Anti-Oknum · Konfirmasi 2 Lapis</p>
            <h2>Alasan keputusan wajib dicatat</h2>
            <p className="text-sm text-status-danger-text">
              <strong>{decision.k.namaKepalaKeluarga}</strong> · Kelompok {decision.k.desil} (Skor{' '}
              {score(decision.k.skorAkhir)}) → <strong>{statusHumanLabel(decision.status)}</strong>.
              {decision.k.driftFlag === 'SURVEY_DRIFT'
                ? ' Keluarga ini memiliki perubahan data survei yang cukup besar.'
                : ' Keputusan ini berbeda dari hasil penilaian sistem dan akan dicatat permanen.'}
            </p>
            <label>
              Alasan resmi tertulis (wajib)
              <input
                className="block w-full border border-border-strong p-3"
                value={alasanOverride}
                onChange={(e) => setAlasanOverride(e.target.value)}
                placeholder="Jelaskan dasar pemeriksaan lapangan atau bukti pendukung…"
                maxLength={1000}
              />
            </label>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="button" className="outline-btn" onClick={() => reasonDialog.current?.close()}>
                Batal
              </button>
              <HoldToConfirmButton
                label="Tahan 1,2 Detik untuk Simpan"
                holdingLabel="Mengunci catatan…"
                disabled={!alasanOverride.trim() || busy}
                tone="danger"
                onConfirm={confirmAnomalyOverride}
              />
            </div>
          </div>
        )}
      </dialog>

      {/* MOBILE VIEW: Clean Status-vs-Action Cards (Zero Dead Buttons) */}
      <div className="grid gap-3 lg:hidden">
        {mobileRows.map((k) => {
          const inklusi = isInklusiError(k.desil, k.statusVerifikasi);
          const revealed = revealedNiks[k.id];
          const isLoadingNik = revealingId === k.id;
          const isUpdated = justUpdatedId === k.id;

          return (
            <motion.article
              key={k.id}
              layout
              className={`civic-card p-4 space-y-3 transition-all ${
                isUpdated ? 'ring-2 ring-lumbung border-lumbung bg-status-ok-bg/20' : ''
              }`}
            >
              {/* Line 1: Rank + Name + Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`${mono} text-xs font-bold text-secondary`}>#{k.peringkat}</span>
                    <h3 className="text-base font-extrabold text-ink truncate">{k.namaKepalaKeluarga}</h3>
                  </div>
                  <p className="inline-flex items-center gap-1 text-xs text-secondary mt-0.5">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {formatLocation(k.desa, k.kecamatan.nama)}
                  </p>
                </div>
                <Badge value={k.statusVerifikasi} />
              </div>

              {/* Line 2: Masked NIK + Audited Reveal */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-paper border border-hairline px-3 py-2">
                <div className="min-w-0">
                  <p className={`${mono} text-xs font-semibold text-ink truncate`}>
                    {revealed ?? maskNik(k.nik)}
                  </p>
                  {revealed && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-lumbung mt-0.5">
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                      Tercatat di Audit
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={isLoadingNik}
                  onClick={() => void toggleRevealNik(k.id)}
                  className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-border-strong bg-bg-surface px-2.5 py-1.5 text-[11px] font-bold text-ink whitespace-nowrap shrink-0"
                >
                  {isLoadingNik ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : revealed ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  {revealed ? 'Tutup' : isLoadingNik ? 'Membuka NIK…' : 'Buka NIK'}
                </button>
              </div>

              {/* Line 3: Priority & SAW Detail */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
                  {k.driftFlag === 'SURVEY_DRIFT' && <Badge value="SURVEY_DRIFT" label="Drift" />}
                  {inklusi && <Badge value="INKLUSI_ERROR" label="Perlu Tinjau" />}
                </div>
                <button
                  type="button"
                  onClick={() => show(k)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-lumbung hover:underline whitespace-nowrap"
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  Detail ({score(k.skorAkhir)})
                </button>
              </div>

              {/* Line 4: Separated Status Strip vs Active Action Controls (NN/G 2025 Standard) */}
              <div className="pt-2.5 border-t border-hairline">
                {k.statusVerifikasi === 'MENUNGGU' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      type="button"
                      whileTap={reduced || busy ? undefined : { scale: 0.97 }}
                      disabled={busy}
                      onClick={() => startDecision(k, 'TERVERIFIKASI', false)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Setujui</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={reduced || busy ? undefined : { scale: 0.97 }}
                      disabled={busy}
                      onClick={() => startDecision(k, 'DITOLAK', true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-status-danger-border bg-bg-surface text-status-danger-text hover:bg-status-danger-bg text-xs font-bold transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Tolak</span>
                    </motion.button>
                  </div>
                ) : (
                  <div
                    className={`flex items-center justify-between gap-2.5 rounded-xl border border-hairline bg-paper px-3 py-2 border-l-4 ${
                      k.statusVerifikasi === 'TERVERIFIKASI'
                        ? 'border-l-lumbung'
                        : 'border-l-status-danger-text'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">
                        {k.statusVerifikasi === 'TERVERIFIKASI' ? 'Sudah Terverifikasi' : 'Keputusan: Ditolak'}
                      </p>
                      <p className="text-[11px] text-secondary truncate">
                        {k.statusVerifikasi === 'TERVERIFIKASI'
                          ? k.statusKartu === 'DIBEKUKAN'
                            ? 'Kartu KKS sedang dibekukan'
                            : 'Kartu KKS Digital aktif'
                          : 'Tidak masuk penyaluran aktif'}
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={reduced || busy ? undefined : { scale: 0.96 }}
                      disabled={busy}
                      onClick={() => openStatusManager(k)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-border-strong bg-bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-lumbung hover:text-lumbung transition-colors whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>{k.statusVerifikasi === 'TERVERIFIKASI' ? 'Ubah Status' : 'Tinjau Ulang'}</span>
                    </motion.button>
                  </div>
                )}
              </div>
            </motion.article>
          );
        })}

        {remainingMobile > 0 && (
          <div className="civic-card p-4 space-y-2.5 text-center">
            <p className="text-xs text-secondary">
              Menampilkan <strong className={`${mono} text-ink`}>{mobileRows.length}</strong> dari{' '}
              <strong className={`${mono} text-ink`}>{filtered.length}</strong> keluarga
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 15)}
                className="primary btn-tactile min-h-[42px] text-xs whitespace-nowrap"
              >
                Muat {Math.min(15, remainingMobile)} Berikutnya
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filtered.length)}
                className="outline-btn btn-tactile min-h-[42px] text-xs whitespace-nowrap"
              >
                Tampilkan Semua ({filtered.length})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DESKTOP VIEW: Structured Table with Zero Dead Buttons */}
      <div className="civic-card hidden lg:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline bg-paper text-xs font-bold uppercase tracking-wider text-secondary">
              <tr>
                <th className="px-4 py-3.5">Urut</th>
                <th className="px-4 py-3.5">Kepala Keluarga &amp; NIK</th>
                <th className="px-4 py-3.5">Wilayah</th>
                <th className="px-4 py-3.5">Prioritas</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((k) => {
                const inklusi = isInklusiError(k.desil, k.statusVerifikasi);
                const revealed = revealedNiks[k.id];
                const isLoadingNik = revealingId === k.id;
                const isUpdated = justUpdatedId === k.id;
                return (
                  <tr
                    key={k.id}
                    className={`transition-colors ${isUpdated ? 'bg-status-ok-bg/45' : 'hover:bg-paper/60'}`}
                  >
                    <td className={`px-4 py-3.5 font-bold text-secondary ${mono}`}>#{k.peringkat}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-ink">{k.namaKepalaKeluarga}</strong>
                        {k.driftFlag === 'SURVEY_DRIFT' && <Badge value="SURVEY_DRIFT" label="Drift" />}
                        {inklusi && <Badge value="INKLUSI_ERROR" label="Perlu Tinjau" />}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className={`${mono} text-xs text-secondary`}>{revealed ?? maskNik(k.nik)}</span>
                        <button
                          type="button"
                          disabled={isLoadingNik}
                          onClick={() => void toggleRevealNik(k.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-lumbung hover:underline whitespace-nowrap"
                        >
                          {isLoadingNik && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                          {revealed ? 'Sembunyikan' : isLoadingNik ? 'Membuka NIK…' : 'Buka NIK'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-secondary">{formatLocation(k.desa, k.kecamatan.nama)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
                        <button
                          type="button"
                          onClick={() => show(k)}
                          className={`${mono} text-xs font-semibold text-lumbung hover:underline`}
                        >
                          Detail ({score(k.skorAkhir)})
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge value={k.statusVerifikasi} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        {k.statusVerifikasi === 'MENUNGGU' ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => startDecision(k, 'TERVERIFIKASI', false)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover px-3.5 py-1.5 text-xs font-bold text-white transition-colors whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => startDecision(k, 'DITOLAK', true)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-status-danger-border bg-bg-surface hover:bg-status-danger-bg px-3.5 py-1.5 text-xs font-bold text-status-danger-text transition-colors whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openStatusManager(k)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border-strong bg-bg-surface hover:border-ink hover:bg-paper px-3.5 py-1.5 text-xs font-bold text-ink transition-colors whitespace-nowrap"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            {k.statusVerifikasi === 'TERVERIFIKASI' ? 'Ubah Status' : 'Tinjau Ulang'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {!filtered.length && (
        <div className="civic-card p-6 text-center text-sm text-secondary">
          {rows.length ? 'Tidak ada keluarga yang cocok dengan filter saat ini.' : 'Belum ada keluarga yang terdata.'}
        </div>
      )}

      <dialog className="detail" ref={dialog} aria-labelledby="detail-title" onClose={() => setSelected(undefined)}>
        <div className="mb-4 flex items-center justify-between border-b border-hairline pb-3">
          <h2 id="detail-title">Rincian Penilaian Keluarga</h2>
          <button type="button" className="outline-btn" onClick={() => dialog.current?.close()}>
            Tutup
          </button>
        </div>
        {selected && <Detail row={selected} revealedNik={revealedNiks[selected.id]} />}
      </dialog>
    </section>
  );
}
