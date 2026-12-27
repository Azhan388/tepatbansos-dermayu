'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Camera,
  Check,
  Clock,
  Droplets,
  Eye,
  EyeOff,
  Home as HomeIcon,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Badge, message, mono, request } from '../_portal/common';
import { type Family, useSave } from '../_staff/frame';

type RatingKey = 'skorHunian' | 'skorPekerjaan' | 'skorSanitasi';

// Pilihan visual bahasa sehari-hari menggantikan <select> bawaan browser/Android
const RATING_GROUPS: ReadonlyArray<{
  key: RatingKey;
  label: string;
  helper: string;
  icon: typeof HomeIcon;
  options: ReadonlyArray<{ value: number; title: string; note: string }>;
}> = [
  {
    key: 'skorHunian',
    label: 'Kondisi Rumah & Tempat Tinggal',
    helper: 'Pilih kondisi fisik rumah yang paling sesuai saat kunjungan.',
    icon: HomeIcon,
    options: [
      { value: 1, title: 'Rumah permanen, kondisi baik', note: 'Tembok utuh, lantai keramik' },
      { value: 2, title: 'Rumah permanen, rusak ringan', note: 'Ada bagian bocor atau retak ringan' },
      { value: 3, title: 'Rumah semipermanen', note: 'Setengah tembok / papan kayu' },
      { value: 4, title: 'Bilik / kayu rusak berat', note: 'Lantai tanah atau dinding rapuh' },
      { value: 5, title: 'Tidak layak & tidak aman dihuni', note: 'Darurat, perlu prioritas tinggi' },
    ],
  },
  {
    key: 'skorPekerjaan',
    label: 'Kestabilan Pekerjaan Kepala Keluarga',
    helper: 'Pilih jenis penghasilan utama keluarga saat ini.',
    icon: Briefcase,
    options: [
      { value: 1, title: 'Pekerjaan tetap & stabil', note: 'Gaji rutin bulanan' },
      { value: 2, title: 'Pekerja kontrak rutin', note: 'Penghasilan cukup teratur' },
      { value: 3, title: 'Pekerja musiman', note: 'Tani atau nelayan musiman' },
      { value: 4, title: 'Buruh harian lepas / serabutan', note: 'Penghasilan tidak menentu' },
      { value: 5, title: 'Tidak bekerja / tidak mampu bekerja', note: 'Lansia, disabilitas, atau menganggur' },
    ],
  },
  {
    key: 'skorSanitasi',
    label: 'Akses Sanitasi & Air Bersih',
    helper: 'Pilih fasilitas jamban dan air bersih yang digunakan sehari-hari.',
    icon: Droplets,
    options: [
      { value: 1, title: 'Jamban pribadi layak & air bersih', note: 'Fasilitas lengkap di dalam rumah' },
      { value: 2, title: 'Jamban bersama layak', note: 'Dipakai bersama beberapa keluarga' },
      { value: 3, title: 'Jamban umum terbatas', note: 'Jarak jauh atau antre' },
      { value: 4, title: 'Jamban tidak layak / tanpa septik tank', note: 'Berisiko terhadap kesehatan' },
      { value: 5, title: 'Tidak memiliki akses jamban layak', note: 'Kebutuhan mendesak' },
    ],
  },
];

const TEXT_FIELDS = [
  ['nik', 'NIK (16 digit)', '3212000000000001'],
  ['namaKepalaKeluarga', 'Nama Kepala Keluarga', 'Contoh: Siti Aminah'],
  ['desa', 'Desa / Kelurahan', 'Contoh: Panyindangan Kulon'],
  ['alamat', 'Alamat Lengkap (RT/RW)', 'Contoh: Blok Krajan RT 02 / RW 01'],
  ['penghasilanBulanan', 'Perkiraan Penghasilan per Bulan (Rp)', 'Contoh: 950000'],
  ['jumlahTanggungan', 'Jumlah Anggota Keluarga Ditanggung', 'Contoh: 4'],
] as const;

function maskNik(nik: string): string {
  if (!nik || nik.length < 10) return '****************';
  return `${nik.slice(0, 6)}******${nik.slice(-4)}`;
}

export default function Survey({ rows, area, areaId }: { rows: Family[]; area: string; areaId: number }) {
  const router = useRouter();
  const reduced = useReducedMotion();

  // List-First State: Form opens on demand via "+ Tambah Data Warga" or "Ubah Survei"
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Family | undefined>();
  const [searchQuery, setSearchQuery] = useState('');

  // Controlled visual choice card values (zero native <select>)
  const [scores, setScores] = useState<Record<RatingKey, number | ''>>({
    skorHunian: '',
    skorPekerjaan: '',
    skorSanitasi: '',
  });
  const [photoName, setPhotoName] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [driftNotice, setDriftNotice] = useState<string[]>([]);
  const [revealedNiks, setRevealedNiks] = useState<Record<number, string>>({});
  const [revealingId, setRevealingId] = useState<number | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const { busy, save, error, setError, success, setSuccess } = useSave();
  const locked = busy || uploading;

  const waitingCount = useMemo(
    () => rows.filter((r) => r.statusVerifikasi === 'MENUNGGU').length,
    [rows],
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.namaKepalaKeluarga.toLowerCase().includes(q) ||
        r.desa.toLowerCase().includes(q) ||
        r.nik.includes(q),
    );
  }, [rows, searchQuery]);

  function openNewForm() {
    setEditing(undefined);
    setScores({ skorHunian: '', skorPekerjaan: '', skorSanitasi: '' });
    setPhotoName('');
    setErrors({});
    setError('');
    setSuccess('');
    setDriftNotice([]);
    setFormOpen(true);
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function openEditForm(row: Family) {
    setEditing(row);
    setScores({
      skorHunian: row.skorHunian,
      skorPekerjaan: row.skorPekerjaan,
      skorSanitasi: row.skorSanitasi,
    });
    setPhotoName('');
    setErrors({});
    setError('');
    setSuccess('');
    setDriftNotice([]);
    setFormOpen(true);
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(undefined);
    setErrors({});
    setError('');
  }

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
        body: JSON.stringify({ alasan: 'Verifikasi lapangan identitas KPM oleh Verifikator' }),
      });
      setRevealedNiks((prev) => ({ ...prev, [kpmId]: res.nik }));
    } catch (err) {
      setError(message(err));
    } finally {
      setRevealingId(null);
    }
  }

  function warning(key: string) {
    return (
      errors[key] && (
        <span id={`err-${key}`} className="mt-1 block text-xs font-semibold text-status-danger-text">
          {errors[key]}
        </span>
      )
    );
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const current = e.currentTarget;
    const data = new FormData(current);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    const invalid: Record<string, string> = {};

    if (!/^\d{16}$/.test(text('nik'))) invalid.nik = 'NIK harus terdiri dari 16 digit angka.';
    else if (rows.some((k) => k.nik === text('nik') && k.id !== editing?.id)) invalid.nik = 'NIK sudah terdaftar.';

    const name = text('namaKepalaKeluarga');
    if (name.length < 2 || !/\p{L}/u.test(name)) invalid.namaKepalaKeluarga = 'Masukkan nama lengkap kepala keluarga.';
    if (text('desa').length < 2) invalid.desa = 'Masukkan nama desa atau kelurahan.';
    if (text('alamat').length < 3) invalid.alamat = 'Masukkan alamat lengkap RT/RW.';

    for (const key of ['penghasilanBulanan', 'jumlahTanggungan']) {
      const min = key === 'jumlahTanggungan' ? 1 : 0;
      if (!/^\d+$/.test(text(key)) || Number(text(key)) < min || Number(text(key)) > 2147483647) {
        invalid[key] = `Masukkan angka bulat minimal ${min} tanpa titik atau koma.`;
      }
    }

    for (const group of RATING_GROUPS) {
      if (!scores[group.key]) invalid[group.key] = 'Pilih salah satu kondisi di bawah ini.';
    }

    const file = data.get('file');
    const photo = file instanceof File && file.name ? file : null;
    if (
      photo &&
      (!photo.size || photo.size > 2097152 || !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type))
    ) {
      invalid.file = 'Pilih foto JPG, PNG, atau WebP maksimal 2 MB.';
    }

    setSuccess('');
    setError('');
    setDriftNotice([]);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const firstKey = Object.keys(invalid)[0];
      current.querySelector<HTMLElement>(`[name="${firstKey}"], [data-field="${firstKey}"]`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    let fotoRumahUrl = editing?.fotoRumahUrl ?? null;
    if (photo) {
      setUploading(true);
      try {
        const body = new FormData();
        body.append('file', photo);
        fotoRumahUrl = (await request<{ url: string }>('/api/upload', { method: 'POST', body })).url;
      } catch (err) {
        setErrors({ file: message(err) });
        return;
      } finally {
        setUploading(false);
      }
    }

    data.delete('file');
    const payload = {
      ...Object.fromEntries(data),
      kecamatanId: areaId,
      fotoRumahUrl,
      penghasilanBulanan: Number(text('penghasilanBulanan')),
      jumlahTanggungan: Number(text('jumlahTanggungan')),
      skorHunian: Number(scores.skorHunian),
      skorPekerjaan: Number(scores.skorPekerjaan),
      skorSanitasi: Number(scores.skorSanitasi),
    };

    if (editing) {
      try {
        setError('');
        const res = await request<{ data: unknown; driftWarning?: string[] | null }>(`/api/kpm/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.driftWarning?.length) {
          setDriftNotice(res.driftWarning);
          setSuccess(
            `Survei ${name} tersimpan. Perubahan data cukup besar dan akan diperiksa ulang oleh Admin Dinas.`,
          );
        } else {
          setSuccess(`Pembaruan survei ${name} berhasil disimpan.`);
        }
        setFormOpen(false);
        setEditing(undefined);
        router.refresh();
      } catch (err) {
        setError(message(err));
      }
      return;
    }

    if (await save('/api/kpm', payload, `Survei lapangan ${name} berhasil disimpan.`, 'POST')) {
      setFormOpen(false);
      setEditing(undefined);
    }
  }

  const duplicate = error.includes('unik');

  return (
    <div ref={topRef} className="space-y-5">
      {/* Feedback Banners (Visible on List View after Save) */}
      <AnimatePresence>
        {success && !formOpen && (
          <motion.div
            role="status"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-status-ok-border bg-status-ok-bg px-4 py-3.5 text-sm font-semibold text-status-ok-text flex items-start gap-2.5"
          >
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{success}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {driftNotice.length > 0 && !formOpen && (
        <div
          role="status"
          className="rounded-2xl border border-status-warn-border bg-status-warn-bg/70 p-4 text-sm text-ink flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-[var(--civic-wait)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <strong className="block">Perubahan data cukup besar — diteruskan ke Admin Dinas untuk konfirmasi.</strong>
            <ul className="mt-1 list-disc pl-5 text-xs text-secondary">
              {driftNotice.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {formOpen ? (
          /* ON-DEMAND SURVEY FORM VIEW (Zero Native <select>) */
          <motion.form
            key={editing ? `edit-${editing.id}` : 'new-survey'}
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 32 }}
            onSubmit={submit}
            className="civic-card space-y-6 p-5 sm:p-7"
            noValidate
          >
            {/* Form Header with Back Button */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
              <div className="space-y-1 min-w-0">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={locked}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-lumbung hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali ke Daftar Warga
                </button>
                <h2 className="text-xl font-extrabold text-ink pt-0.5">
                  {editing ? `Ubah Survei: ${editing.namaKepalaKeluarga}` : 'Tambah Data Survei Warga'}
                </h2>
                <p className="text-xs sm:text-sm text-secondary">
                  Isi sesuai kondisi nyata di lapangan. Sistem menghitung prioritas bantuan secara otomatis.
                </p>
              </div>
              <span className="stamp ok whitespace-nowrap">Kec. {area}</span>
            </div>

            <fieldset className="space-y-6 min-w-0" disabled={locked}>
              {/* Bagian 1: Identitas & Ekonomi */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                  1. Identitas &amp; Ekonomi Keluarga
                </h3>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                  {TEXT_FIELDS.map(([key, label, placeholder]) => {
                    const numeric = ['nik', 'penghasilanBulanan', 'jumlahTanggungan'].includes(key);
                    return (
                      <label key={key} className="block">
                        {label}
                        <input
                          required
                          name={key}
                          defaultValue={editing?.[key]}
                          placeholder={placeholder}
                          inputMode={numeric ? 'numeric' : 'text'}
                          className={numeric ? mono : ''}
                          maxLength={key === 'nik' ? 16 : key === 'alamat' ? 500 : key === 'desa' ? 100 : 120}
                          aria-invalid={!!errors[key] || (key === 'nik' && duplicate)}
                          aria-describedby={`err-${key}`}
                        />
                        {warning(key)}
                        {key === 'nik' && duplicate && (
                          <span className="mt-1 block text-xs font-semibold text-status-danger-text">
                            NIK sudah terdaftar di sistem.
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Bagian 2: Visual Choice Cards (Pengganti 3 <select> Native) */}
              <div className="space-y-5 pt-2 border-t border-hairline">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                    2. Kondisi Lapangan (Ketuk Pilihan yang Sesuai)
                  </h3>
                </div>

                {RATING_GROUPS.map((group) => {
                  const Icon = group.icon;
                  const currentVal = scores[group.key];
                  return (
                    <div
                      key={group.key}
                      data-field={group.key}
                      className="rounded-2xl border border-hairline bg-paper/70 p-4 space-y-3"
                    >
                      <input type="hidden" name={group.key} value={currentVal} />
                      <div className="flex items-start gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-bg-surface border border-hairline text-lumbung shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink">{group.label}</p>
                          <p className="text-xs text-secondary">{group.helper}</p>
                        </div>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label={group.label}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        {group.options.map((opt) => {
                          const selected = currentVal === opt.value;
                          return (
                            <motion.button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              whileTap={reduced ? undefined : { scale: 0.985 }}
                              onClick={() => {
                                setScores((prev) => ({ ...prev, [group.key]: opt.value }));
                                setErrors((prev) => {
                                  if (!prev[group.key]) return prev;
                                  const next = { ...prev };
                                  delete next[group.key];
                                  return next;
                                });
                              }}
                              className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 text-left transition-all ${
                                selected
                                  ? 'border-lumbung bg-status-ok-bg/80 ring-2 ring-lumbung/15 shadow-xs'
                                  : 'border-hairline bg-bg-surface hover:border-border-strong'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className={`text-xs sm:text-sm font-bold leading-snug ${selected ? 'text-lumbung' : 'text-ink'}`}>
                                  {opt.title}
                                </p>
                                <p className="text-[11px] text-secondary mt-0.5 leading-snug">{opt.note}</p>
                              </div>
                              <span
                                className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  selected
                                    ? 'border-lumbung bg-lumbung text-white'
                                    : 'border-border-strong bg-paper'
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" />}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                      {warning(group.key)}
                    </div>
                  );
                })}
              </div>

              {/* Bagian 3: Catatan & Foto */}
              <div className="grid min-w-0 gap-4 md:grid-cols-2 pt-2 border-t border-hairline">
                <label className="block">
                  Catatan Kunjungan Lapangan (Opsional)
                  <textarea
                    name="catatanVerifikator"
                    rows={3}
                    maxLength={2000}
                    placeholder="Misal: rumah dekat tambak, ada anggota keluarga lansia."
                    defaultValue={editing?.catatanVerifikator ?? ''}
                  />
                </label>

                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-ink">Foto Kondisi Rumah (Opsional)</span>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border-strong bg-paper/70 px-4 py-3.5 hover:border-lumbung transition-colors">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-bg-surface border border-hairline text-lumbung shrink-0">
                      <Camera className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-ink truncate">
                        {photoName || 'Ketuk untuk pilih foto rumah'}
                      </p>
                      <p className="text-[11px] text-secondary">JPG, PNG, atau WebP maksimal 2 MB</p>
                    </div>
                    <input
                      name="file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      aria-invalid={!!errors.file}
                      className="hidden"
                      onChange={(e) => setPhotoName(e.target.files?.[0]?.name ?? '')}
                    />
                  </label>
                  {warning('file')}
                  {editing?.fotoRumahUrl && (
                    <img
                      className="mt-2 max-h-32 rounded-xl border border-hairline"
                      src={editing.fotoRumahUrl}
                      alt="Foto rumah saat ini"
                    />
                  )}
                </div>
              </div>
            </fieldset>

            {Object.keys(errors).length > 0 && (
              <p role="alert" className="rounded-xl border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-xs font-semibold text-status-danger-text">
                Masih ada bagian yang belum lengkap. Periksa tanda merah di atas.
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-xs font-semibold text-status-danger-text">
                {duplicate ? 'NIK sudah terdaftar di sistem.' : error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:items-center pt-2 border-t border-hairline">
              <motion.button
                type="submit"
                disabled={locked}
                whileTap={reduced || locked ? undefined : { scale: 0.98 }}
                className="primary inline-flex min-h-[46px] items-center justify-center gap-2 w-full sm:w-auto px-6"
              >
                {locked && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>
                  {uploading
                    ? 'Mengunggah foto…'
                    : busy
                      ? 'Menyimpan survei…'
                      : editing
                        ? 'Simpan Perubahan'
                        : 'Simpan Data Survei'}
                </span>
              </motion.button>
              <button
                disabled={locked}
                type="button"
                className="outline-btn btn-tactile min-h-[46px] w-full sm:w-auto"
                onClick={closeForm}
              >
                Batal
              </button>
            </div>
          </motion.form>
        ) : (
          /* LIST-FIRST OPERATIONAL VIEW AT TOP */
          <motion.section
            key="verifikator-list"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="space-y-4"
          >
            {/* Compact Summary + Primary "+ Tambah Data Warga" CTA */}
            <div className="civic-card p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center divide-x divide-hairline">
                <div className="flex items-center gap-2.5 pr-5">
                  <Users className="w-4 h-4 text-lumbung shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold text-secondary leading-none">Warga Kec. {area}</p>
                    <p className={`${mono} text-lg font-extrabold text-ink mt-1 leading-none`}>{rows.length} KK</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 pl-5">
                  <Clock className={`w-4 h-4 shrink-0 ${waitingCount > 0 ? 'text-accent-bata' : 'text-secondary'}`} />
                  <div>
                    <p className="text-[11px] font-semibold text-secondary leading-none">Menunggu Admin</p>
                    <p className={`${mono} text-lg font-extrabold mt-1 leading-none ${waitingCount > 0 ? 'text-accent-bata' : 'text-ink'}`}>
                      {waitingCount} KK
                    </p>
                  </div>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={reduced ? undefined : { scale: 0.97 }}
                onClick={openNewForm}
                className="primary inline-flex min-h-[46px] items-center justify-center gap-2 px-5 py-2.5 w-full sm:w-auto whitespace-nowrap shadow-xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                Tambah Data Warga
              </motion.button>
            </div>

            {/* Search Filter Bar */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Cari nama kepala keluarga atau desa di Kec. ${area}…`}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-bg-surface pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-muted shadow-xs focus:border-lumbung"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <h2 className="text-base font-bold text-ink">
                Daftar Keluarga ({filteredRows.length})
              </h2>
              <p className="text-xs text-secondary">
                NIK disamarkan otomatis. Ketuk &ldquo;Buka NIK&rdquo; untuk verifikasi identitas.
              </p>
            </div>

            {!filteredRows.length ? (
              <div className="civic-card p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-ink">
                  {rows.length ? 'Tidak ada keluarga yang cocok dengan pencarian.' : 'Belum ada data warga di kecamatan ini.'}
                </p>
                {!rows.length && (
                  <button type="button" onClick={openNewForm} className="action text-sm">
                    Catat data warga pertama
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredRows.map((k) => {
                  const revealed = revealedNiks[k.id];
                  const isLoadingNik = revealingId === k.id;
                  return (
                    <article
                      key={k.id}
                      className="civic-card civic-card-interactive flex flex-col justify-between gap-3 p-4"
                    >
                      <div className="space-y-2.5">
                        {/* Line 1: Name + Status */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-base font-extrabold text-ink truncate">{k.namaKepalaKeluarga}</h3>
                            <p className="inline-flex items-center gap-1 text-xs text-secondary mt-0.5">
                              <MapPin className="w-3 h-3 shrink-0" />
                              Desa {k.desa}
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
                            className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-border-strong bg-bg-surface px-2.5 py-1.5 text-[11px] font-bold text-ink hover:border-lumbung whitespace-nowrap shrink-0"
                          >
                            {isLoadingNik ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                Membuka NIK…
                              </>
                            ) : revealed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5 shrink-0" />
                                Tutup
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                Buka NIK
                              </>
                            )}
                          </button>
                        </div>

                        {/* Priority Pills */}
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge value={k.kategori} label={`Kelompok ${k.desil}`} />
                          {k.driftFlag === 'SURVEY_DRIFT' && (
                            <Badge value="SURVEY_DRIFT" label="Perlu Cek Admin" />
                          )}
                        </div>
                      </div>

                      {/* Line 3: Penghasilan + Primary Action */}
                      <div className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
                        <span className="text-xs text-secondary">
                          <b className={`${mono} text-ink`}>Rp{k.penghasilanBulanan.toLocaleString('id-ID')}</b>/bln
                        </span>
                        <motion.button
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.96 }}
                          className="outline-btn inline-flex items-center gap-1.5 text-xs whitespace-nowrap"
                          disabled={locked}
                          onClick={() => openEditForm(k)}
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          Ubah Survei
                        </motion.button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
