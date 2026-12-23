'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Badge, message, mono, Navbar, request, usePeta } from '../_portal/common';

type Ticket = { kodeTiket: string; status: string; tanggapanAdmin: string | null; updatedAt: string };
const endpoint = '/api/public/sanggah';

function Tracking({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  const [lookup, setLookup] = useState({ code: initial });
  const [ticket, setTicket] = useState<Ticket>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(Boolean(initial));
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
      } finally { if (!signal.aborted) setBusy(false); }
    }
    void check();
    return () => { controller.abort(); clearTimeout(timer); };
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
  return <div className="space-y-5">
    <form onSubmit={track} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="min-w-0 flex-1">Nomor tiket
        <input className={mono} required value={code} placeholder="SGH-2026-XXXX" onChange={e => {
          setCode(e.target.value.toUpperCase()); setLookup({ code: '' }); setTicket(undefined); setError(''); setBusy(false);
        }}/>
      </label>
      <button className="primary" disabled={busy}>{busy ? 'Memeriksa…' : 'Lacak Tiket'}</button>
    </form>
    {!ticket && !busy && !error && <p>Masukkan nomor tiket yang Anda terima setelah mengirim laporan.</p>}
    {error && <p className={mono} role="alert">{error} {ticket && 'Data terakhir masih ditampilkan. Lacak lagi untuk memperbarui.'}</p>}
    {ticket && <section aria-live="polite" className="space-y-3 rounded-lg bg-paper p-5">
      <h2 className={`${mono} text-xl`}>{ticket.kodeTiket}</h2>
      <p>Status penanganan: <Badge value={ticket.status}/></p>
      <p className="text-sm text-secondary">Pembaruan terakhir: {new Date(ticket.updatedAt).toLocaleString('id-ID', {timeZone:'Asia/Jakarta'})} WIB</p>
      <h3 className="font-bold">Tanggapan admin</h3>
      <p className="whitespace-pre-wrap break-words">{ticket.tanggapanAdmin || 'Admin belum memberikan tanggapan.'}</p>
    </section>}
  </div>;
}

function Submission({ done }: { done: (code: string, photo: string | null) => void }) {
  const { peta, notice } = usePeta();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get('file');
    data.delete('file');
    const fields = Object.fromEntries(data);
    for (const key of ['namaTarget', 'namaPelapor']) {
      const name = String(fields[key]).trim();
      if (name.length < 2 || !/\p{L}/u.test(name)) return setError('Periksa nama warga dan nama pelapor. Gunakan minimal 2 karakter.');
    }
    if (String(fields.alasan).trim().length < 10) return setError('Jelaskan alasan Anda dalam minimal 10 karakter.');
    setBusy(true);
    setError('');
    try {
      let buktiFotoUrl: string | null = null;
      if (file instanceof File && file.name) {
        if (!file.size || file.size > 2 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
          throw new Error('Pilih foto JPG, PNG, atau WebP hingga 2 MB.');
        }
        const upload = new FormData();
        upload.append('file', file);
        buktiFotoUrl = (await request<{ url: string }>('/api/upload', { method: 'POST', body: upload })).url;
      }
      const result = await request<Ticket>(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, kecamatanId: Number(fields.kecamatanId), buktiFotoUrl }),
      });
      done(result.kodeTiket, buktiFotoUrl);
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit}>
    <fieldset disabled={busy} className="grid min-w-0 gap-5 sm:grid-cols-2">
      <label className="sm:col-span-2">Jenis laporan
        <select name="jenis"><option value="USUL">USUL · Usulkan calon penerima</option><option value="SANGGAH">SANGGAH · Sanggah penerima</option></select>
      </label>
      <label>Nama warga yang dilaporkan<input name="namaTarget" required minLength={2} maxLength={120}/></label>
      <label>NIK warga<input className={mono} name="nikTarget" inputMode="numeric" required pattern="[0-9]{16}" maxLength={16} placeholder="16 digit NIK" autoComplete="off"/></label>
      <label className="sm:col-span-2">Kecamatan warga
        <select name="kecamatanId" required defaultValue=""><option disabled value="">Pilih kecamatan</option>
          {peta?.daftarKecamatan.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
        </select>
      </label>
      {notice && <div className="sm:col-span-2">{notice}</div>}
      <label>Nama pelapor<input name="namaPelapor" required minLength={2} maxLength={120}/></label>
      <label>Nomor HP pelapor<input name="noHpPelapor" type="tel" required pattern="(?:0|[+]?62)8[0-9]{8,11}" title="Nomor HP Indonesia tanpa spasi" placeholder="08… tanpa spasi"/></label>
      <label className="sm:col-span-2">Alasan laporan<textarea required name="alasan" rows={4} minLength={10} maxLength={3000} placeholder="Ceritakan kondisi keluarga dan alasan Anda mengajukan laporan."/></label>
      <label className="sm:col-span-2">Foto bukti (opsional)<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/>
        <span className="mt-2 block text-sm font-normal text-secondary">JPG, PNG, atau WebP hingga 2 MB. Hindari foto KTP atau dokumen pribadi.</span>
      </label>
      {error && <p role="alert" className="sm:col-span-2">{error}</p>}
      <button className="primary sm:col-span-2 sm:justify-self-start" disabled={!peta?.daftarKecamatan.length || busy}>{busy ? 'Mengirim…' : 'Kirim Laporan'}</button>
    </fieldset>
  </form>;
}

export default function Sanggah() {
  const [track, setTrack] = useState(false);
  const [code, setCode] = useState('');
  const [copy, setCopy] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  async function copyTicket() {
    try { await navigator.clipboard.writeText(code); setCopy('Nomor tiket disalin.'); }
    catch { setCopy('Pilih nomor tiket dan salin secara manual.'); }
  }
  return <><Navbar/><main className="portal mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <p className="kicker">Kabupaten Indramayu</p><h1>Usul &amp; Sanggah</h1>
    <div className="sheet mt-6">
      <div className="switcher grid grid-cols-2" role="group" aria-label="Layanan laporan">
        <button aria-pressed={!track} onClick={() => setTrack(false)}>Ajukan Usulan / Sanggahan</button>
        <button aria-pressed={track} onClick={() => setTrack(true)}>Lacak Nomor Tiket</button>
      </div>
      <div className="p-5 sm:p-8">
        <div hidden={track}>
          {code ? <section className="border-l-2 border-l-lumbung pl-4 text-ink" role="status">
            <h2 className="text-xl font-bold">Laporan diterima</h2><p className="my-2">Simpan nomor tiket ini untuk memeriksa tanggapan admin.</p>
            <p className={`${mono} mb-4 select-all text-2xl`}>{code}</p>
            <div className="flex flex-wrap gap-3"><button className="outline-btn" onClick={copyTicket}>Salin tiket</button><button className="primary" onClick={() => setTrack(true)}>Lacak tiket</button></div>
            {photo && <img className="mt-3 max-h-48 rounded-md" src={photo} alt="Foto bukti yang dikirim"/>}
            <p>{copy}</p><button className="action" onClick={() => { setCode(''); setCopy(''); setPhoto(null); }}>Buat laporan baru</button>
          </section> : <Submission done={(value, url) => { setCode(value); setPhoto(url); setTrack(false); }}/>}
        </div>
        {track && <Tracking initial={code}/>}
      </div>
    </div>
  </main></>;
}
