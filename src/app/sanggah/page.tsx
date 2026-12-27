'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Camera, Check, ImagePlus, Loader2, ShieldAlert, UserPlus, X } from 'lucide-react';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Badge, message, mono, Navbar, PortalFooter, request, usePeta } from '../_portal/common';
import { SlidingTabs } from '../_portal/motion';

type Ticket = { kodeTiket: string; status: string; tanggapanAdmin: string | null; updatedAt: string };
const endpoint = '/api/public/sanggah';

function Tracking({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  const [lookup, setLookup] = useState({ code: initial });
  const [ticket, setTicket] = useState<Ticket>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(Boolean(initial));
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!lookup.code) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const result = await request<Ticket>(`${endpoint}?tiket=${encodeURIComponent(lookup.code)}`, { signal });
        if (signal.aborted) return;
        setTicket(result);
        setError('');
        timer = setTimeout(check, 30000);
      } catch (e) {
        if (!signal.aborted) setError(message(e));
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [lookup]);

  function track(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTicket(undefined);
    const value = code.trim().toUpperCase();
    if (!/^SGH-\d{4}-[A-Z0-9]{4}$/.test(value)) {
      setError('Periksa nomor tiket. Formatnya SGH-2026-XXXX.');
      return;
    }
    setBusy(true);
    setLookup({ code: value });
    setError('');
  }

  return (
    <div className="space-y-5">
      <form onSubmit={track} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1">
          Nomor tiket laporan
          <input
            className={mono}
            required
            value={code}
            placeholder="SGH-2026-XXXX"
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setLookup({ code: '' });
              setTicket(undefined);
              setError('');
              setBusy(false);
            }}
          />
        </label>
        <button className="primary inline-flex items-center justify-center gap-2" disabled={busy}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? 'Memeriksa…' : 'Lacak Tiket'}
        </button>
      </form>
      {!ticket && !busy && !error && (
        <p className="text-sm text-secondary">Masukkan nomor tiket yang Anda terima setelah mengirim laporan.</p>
      )}
      {error && (
        <p className={mono} role="alert">
          {error} {ticket && 'Data terakhir masih ditampilkan.'}
        </p>
      )}
      {ticket && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          aria-live="polite"
          className="space-y-3 rounded-2xl border border-hairline bg-paper p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className={`${mono} text-xl font-bold`}>{ticket.kodeTiket}</h2>
              <button
                type="button"
                className="outline-btn !min-h-[36px] !px-3 !py-1 text-xs"
                onClick={() => {
                  navigator.clipboard?.writeText(ticket.kodeTiket);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                {copied ? 'Tersalin' : 'Salin Kode'}
              </button>
            </div>
            <Badge value={ticket.status} />
          </div>
          <p className="text-xs text-secondary">
            Pembaruan terakhir: {new Date(ticket.updatedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB
          </p>
          <div className="border-t border-hairline pt-3">
            <h3 className="text-sm font-bold text-ink">Tanggapan resmi petugas</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-secondary">
              {ticket.tanggapanAdmin || 'Petugas sedang meninjau laporan Anda.'}
            </p>
          </div>
        </motion.section>
      )}
    </div>
  );
}

function Submission({ done }: { done: (code: string, photo: string | null) => void }) {
  const { peta, notice } = usePeta();
  const reduced = useReducedMotion();
  const [jenis, setJenis] = useState<'USUL' | 'SANGGAH'>('USUL');
  const [kecamatanId, setKecamatanId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const nextFile = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!nextFile) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(nextFile.type)) {
      setError('Format foto harus JPG, PNG, atau WebP.');
      e.target.value = '';
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (nextFile.size > 2 * 1024 * 1024) {
      setError('Ukuran foto maksimal 2 MB.');
      e.target.value = '';
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    setError('');
    setSelectedFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  }

  function clearSelectedFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSelectedFile(null);
    setPreviewUrl(null);
  }

  const kecamatanOptions = useMemo(
    () => (peta?.daftarKecamatan ?? []).map((a) => ({ value: String(a.id), label: `Kec. ${a.nama}` })),
    [peta],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kecamatanId) {
      return setError('Pilih kecamatan terlebih dahulu.');
    }
    const data = new FormData(event.currentTarget);
    const file = data.get('file');
    data.delete('file');
    const fields = Object.fromEntries(data);
    for (const key of ['namaTarget', 'namaPelapor']) {
      const name = String(fields[key]).trim();
      if (name.length < 2 || !/\p{L}/u.test(name)) {
        return setError('Periksa nama warga dan nama pelapor (minimal 2 huruf).');
      }
    }
    if (String(fields.alasan).trim().length < 10) {
      return setError('Jelaskan kondisi keluarga atau alasan laporan minimal 10 karakter.');
    }
    setBusy(true);
    setError('');
    try {
      let buktiFotoUrl: string | null = null;
      if (file instanceof File && file.name) {
        if (!file.size || file.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          throw new Error('Pilih foto JPG, PNG, atau WebP hingga 2 MB.');
        }
        const upload = new FormData();
        upload.append('file', file);
        buktiFotoUrl = (
          await request<{ url: string }>('/api/upload', {
            method: 'POST',
            headers: { 'x-upload-context': 'public-sanggah' },
            body: upload,
          })
        ).url;
      }
      const result = await request<Ticket>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, jenis, kecamatanId: Number(kecamatanId), buktiFotoUrl }),
      });
      done(result.kodeTiket, buktiFotoUrl);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        {/* Visual Choice Cards replacing native <select name="jenis"> */}
        <div className="sm:col-span-2 space-y-2">
          <span className="block text-sm font-semibold text-ink">Jenis Laporan</span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Jenis laporan">
            {(
              [
                {
                  id: 'USUL' as const,
                  title: 'Usulkan Warga Layak',
                  desc: 'Keluarga kurang mampu yang belum terdata',
                  icon: UserPlus,
                },
                {
                  id: 'SANGGAH' as const,
                  title: 'Sanggah Tidak Sesuai',
                  desc: 'Penerima yang sudah mampu / tidak layak',
                  icon: ShieldAlert,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = jenis === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  whileTap={reduced ? undefined : { scale: 0.985 }}
                  onClick={() => setJenis(opt.id)}
                  className={`flex items-start justify-between gap-3 rounded-2xl border-[1.5px] p-3.5 text-left transition-all ${
                    selected
                      ? 'border-lumbung bg-status-ok-bg/80 ring-2 ring-lumbung/15 shadow-xs'
                      : 'border-hairline bg-paper/60 hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                        selected ? 'bg-lumbung text-white shadow-xs' : 'bg-bg-surface border border-hairline text-lumbung'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink leading-tight">{opt.title}</p>
                      <p className="text-xs text-secondary mt-0.5">{opt.desc}</p>
                    </div>
                  </div>
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-lumbung bg-lumbung text-white' : 'border-border-strong bg-bg-surface'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <label>
          Nama warga yang dilaporkan
          <input name="namaTarget" required minLength={2} maxLength={120} placeholder="Sesuai KK" />
        </label>
        <label>
          NIK warga (16 digit)
          <input
            className={mono}
            name="nikTarget"
            inputMode="numeric"
            required
            pattern="[0-9]{16}"
            maxLength={16}
            placeholder="3212xxxxxxxxxxxx"
            autoComplete="off"
          />
        </label>

        {/* SearchableSelect replacing native <select name="kecamatanId"> */}
        <div className="sm:col-span-2">
          <SearchableSelect
            label="Kecamatan"
            value={kecamatanId}
            onChange={setKecamatanId}
            options={kecamatanOptions}
            placeholder="Pilih kecamatan…"
            searchPlaceholder="Cari nama kecamatan…"
          />
        </div>

        {notice && <div className="sm:col-span-2">{notice}</div>}
        <label>
          Nama Anda (pelapor)
          <input name="namaPelapor" required minLength={2} maxLength={120} />
        </label>
        <label>
          Nomor HP aktif (WhatsApp/SMS)
          <input
            name="noHpPelapor"
            type="tel"
            required
            pattern="(?:0|[+]?62)8[0-9]{8,11}"
            title="Nomor HP Indonesia tanpa spasi"
            placeholder="08xxxxxxxxxx"
          />
        </label>
        <label className="sm:col-span-2">
          Alasan singkat
          <textarea
            required
            name="alasan"
            rows={3}
            minLength={10}
            maxLength={3000}
            placeholder="Ceritakan secara singkat kondisi ekonomi atau alasan usulan/sanggahan."
          />
        </label>
        <div className="sm:col-span-2 space-y-2">
          <span className="block text-sm font-semibold text-ink">
            Foto bukti kondisi rumah (opsional)
          </span>
          <input
            ref={fileInputRef}
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          {selectedFile && previewUrl ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-status-ok-border bg-status-ok-bg/60 p-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto bukti kondisi rumah"
                  className="h-14 w-14 rounded-xl object-cover border border-hairline shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{selectedFile.name}</p>
                  <p className="text-xs text-secondary mt-0.5">
                    {(selectedFile.size / 1024).toFixed(0)} KB · Siap diunggah
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="outline-btn !min-h-[36px] !px-3 !py-1 text-xs"
                >
                  Ganti
                </button>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  aria-label="Hapus foto terpilih"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-status-danger-border bg-bg-surface text-status-danger-text hover:bg-status-danger-bg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group flex w-full flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-border-strong bg-paper/70 px-4 py-4 text-left transition-colors hover:border-lumbung hover:bg-status-ok-bg/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-bg-surface border border-hairline text-lumbung group-hover:bg-lumbung group-hover:text-white transition-colors shrink-0">
                  <Camera className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">Unggah Foto Kondisi Rumah</p>
                  <p className="text-xs text-secondary mt-0.5">
                    Format JPG, PNG, atau WebP maksimal 2 MB
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-bg-surface px-3 py-2 text-xs font-bold text-lumbung group-hover:border-lumbung shrink-0">
                <ImagePlus className="w-3.5 h-3.5" />
                Pilih Foto
              </span>
            </button>
          )}
          <span className="block text-xs font-normal text-secondary">
            Hindari memotret KTP atau dokumen pribadi. Foto hanya dipakai untuk verifikasi lapangan.
          </span>
        </div>
        {error && (
          <p role="alert" className="sm:col-span-2">
            {error}
          </p>
        )}
        <button className="primary inline-flex items-center justify-center gap-2 sm:col-span-2 sm:justify-self-start" disabled={!peta?.daftarKecamatan.length || busy}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? 'Mengirim…' : 'Kirim Laporan'}
        </button>
      </fieldset>
    </form>
  );
}

export default function Sanggah() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<'submit' | 'track'>('submit');
  const [code, setCode] = useState('');
  const [copy, setCopy] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  async function copyTicket() {
    try {
      await navigator.clipboard.writeText(code);
      setCopy('Nomor tiket disalin.');
    } catch {
      setCopy('Pilih nomor tiket dan salin secara manual.');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Navbar />
      <main className="portal flex-1 mx-auto w-full max-w-3xl space-y-5 px-4 py-8 sm:px-6">
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 12 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="kicker">Partisipasi Warga · Kabupaten Indramayu</p>
          <h1>Usul &amp; Sanggah Bansos</h1>
          <p className="mt-1 text-sm text-secondary">
            Bantu menjaga ketepatan sasaran bantuan di desa Anda dalam satu formulir ringkas.
          </p>
        </motion.div>

        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <SlidingTabs<'submit' | 'track'>
            layoutId="sanggah-mode-pill"
            ariaLabel="Layanan laporan"
            active={tab}
            onChange={setTab}
            items={[
              { id: 'submit', label: 'Buat Laporan' },
              { id: 'track', label: 'Lacak Tiket' },
            ]}
          />
        </motion.div>

        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 14 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="civic-card p-5 sm:p-7"
        >
          <AnimatePresence mode="wait">
            {tab === 'submit' ? (
              <motion.div
                key="tab-submit"
                initial={reduced ? undefined : { opacity: 0, y: 8 }}
                animate={reduced ? undefined : { opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {code ? (
                  <section className="space-y-3 rounded-2xl bg-paper p-5 text-ink" role="status">
                    <h2 className="text-xl font-bold">Laporan diterima</h2>
                    <p className="text-sm text-secondary">
                      Simpan nomor tiket berikut untuk memantau tindak lanjut dari petugas Dinas Sosial.
                    </p>
                    <p className={`${mono} select-all text-2xl font-bold text-lumbung`}>{code}</p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <button type="button" className="outline-btn" onClick={copyTicket}>
                        Salin Tiket
                      </button>
                      <button type="button" className="primary" onClick={() => setTab('track')}>
                        Lacak Tiket
                      </button>
                    </div>
                    {photo && <img className="mt-3 max-h-48 rounded-xl border border-hairline" src={photo} alt="Foto bukti" />}
                    {copy && <p className="text-xs text-secondary">{copy}</p>}
                    <button
                      type="button"
                      className="action text-sm"
                      onClick={() => {
                        setCode('');
                        setCopy('');
                        setPhoto(null);
                      }}
                    >
                      Buat laporan baru
                    </button>
                  </section>
                ) : (
                  <Submission
                    done={(value, url) => {
                      setCode(value);
                      setPhoto(url);
                      setTab('submit');
                    }}
                  />
                )}
              </motion.div>
            ) : (
              <motion.div
                key="tab-track"
                initial={reduced ? undefined : { opacity: 0, y: 8 }}
                animate={reduced ? undefined : { opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <Tracking initial={code} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>
      <PortalFooter />
    </div>
  );
}
