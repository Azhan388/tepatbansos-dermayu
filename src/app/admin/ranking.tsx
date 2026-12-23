'use client';
import { kontradiksi } from '@/lib/saw';

import { useRef, useState } from 'react';
import { Badge, mono, score } from '../_portal/common';
import { type Family, useSave } from '../_staff/frame';

const rupiah = (value:number) => `Rp${value.toLocaleString('id-ID')}`;
const decimal = (value:number) => value.toLocaleString('id-ID',{minimumFractionDigits:4,maximumFractionDigits:8});

function Detail({row:k}:{row:Family}) {
  const values = [
    ['Penghasilan',rupiah(k.penghasilanBulanan),rupiah(k.minC1),k.r1,.30,k.kontribusiC1],
    ['Tanggungan',k.jumlahTanggungan,k.maxC2,k.r2,.20,k.kontribusiC2],
    ['Hunian',k.skorHunian,k.maxC3,k.r3,.20,k.kontribusiC3],
    ['Pekerjaan',k.skorPekerjaan,k.maxC4,k.r4,.15,k.kontribusiC4],
    ['Sanitasi',k.skorSanitasi,k.maxC5,k.r5,.15,k.kontribusiC5],
  ] as const;
  return <div className="space-y-4">
    <p><strong>{k.namaKepalaKeluarga}</strong> · <span className={mono}>{k.nik}</span></p>
    <p className="text-sm text-secondary">Acuan memakai seluruh KK di kabupaten. Penghasilan memakai minimum dibagi nilai mentah. Untuk penghasilan nol, normalisasi bernilai satu. Kriteria lain memakai nilai mentah dibagi maksimum.</p>
    <div className="ledger overflow-x-auto"><table>
      <thead><tr>{['Kriteria','Mentah','Acuan','Normalisasi','Bobot','Kontribusi'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{values.map(([label,raw,ref,r,w,c],i)=><tr key={label} className={mono}>
        <td>C{i+1} · {label}</td><td>{raw}</td><td>{i?'max':'min'}C{i+1} = {ref}</td>
        <td>r{i+1} = {decimal(r)}</td><td>w{i+1} = {score(w)}</td><td>{decimal(c)}</td>
      </tr>)}</tbody>
    </table></div>
    <p className="text-sm">Kontribusi = normalisasi × bobot. Skor akhir dibulatkan setelah semua kontribusi dijumlahkan.</p>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-bg-subtle p-4"><strong className={`${mono} text-lg`}>V_i = Σ(r × w) × 100 = {score(k.skorAkhir)}</strong><Badge value={k.kategori}/></div>
    <p>{k.alamat}, {k.desa}, {k.kecamatan.nama}</p>
    {k.catatanVerifikator && <p>Catatan: {k.catatanVerifikator}</p>}
    {k.fotoRumahUrl && <img className="max-h-64" src={k.fotoRumahUrl} alt="Foto rumah"/>}
  </div>;
}

export default function Ranking({rows,areas}:{rows:Family[];areas:{id:number;nama:string}[]}) {
  const [area,setArea] = useState('');
  const [category,setCategory] = useState('');
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState<Family>();
  const dialog = useRef<HTMLDialogElement>(null);
  const {save,busy,error,success} = useSave();
  const [decision,setDecision] = useState<{k:Family,status:string}>();
  const reasonDialog = useRef<HTMLDialogElement>(null);
  function decide(k:Family,status:string) {
    if (kontradiksi(status,k.skorAkhir)) {
      setDecision({k,status});
      reasonDialog.current?.showModal();
    } else void save(`/api/kpm/${k.id}`,{statusVerifikasi:status},`Status ${k.namaKepalaKeluarga} diperbarui.`);
  }
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(k=>(!area || k.kecamatanId===Number(area)) && (!category || k.kategori===category)
    && (k.nik.includes(q) || k.namaKepalaKeluarga.toLowerCase().includes(q)));
  function show(k:Family) { setSelected(k); dialog.current?.showModal(); }
  return <section className="sheet min-w-0 overflow-hidden">
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2>Daftar keluarga · <span className={mono}>{filtered.length} KK</span></h2>
        <a className="outline-btn" href="/api/admin/export-csv" download title="Ekspor seluruh peringkat kabupaten">Ekspor CSV</a></div>
      <div className="grid gap-3 md:grid-cols-3">
        <label>Cari NIK atau nama<input className={mono} type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <label>Kecamatan<select value={area} onChange={e=>setArea(e.target.value)}><option value="">Semua kecamatan</option>{areas.map(a=><option key={a.id} value={a.id}>{a.nama}</option>)}</select></label>
        <label>Kategori kelayakan<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Semua kategori</option>
          <option value="PRIORITAS_UTAMA">Prioritas Utama</option><option value="LAYAK">Layak</option><option value="PERLU_VERIFIKASI">Perlu Verifikasi</option><option value="TIDAK_LAYAK">Tidak Layak</option>
        </select></label>
      </div>
      {busy && <p role="status">Memperbarui status verifikasi…</p>}
      {error && <p role="alert">{error}</p>}{success && <p role="status">{success}</p>}
    </div>
    <dialog className="detail" ref={reasonDialog} aria-label="Alasan keputusan" onClose={()=>setDecision(undefined)}>
      {decision && <form className="space-y-4" onSubmit={e=>{
        e.preventDefault();
        const alasan = String(new FormData(e.currentTarget).get('alasan')).trim();
        if (!alasan) return;
        reasonDialog.current?.close();
        void save(`/api/kpm/${decision.k.id}`,{statusVerifikasi:decision.status,alasan},'Keputusan dicatat sebagai anomali.');
      }}>
        <h2>Alasan keputusan wajib dicatat</h2>
        <p className="text-status-danger-text">{decision.k.namaKepalaKeluarga} · SAW {decision.k.skorAkhir} → {decision.status}. Keputusan ini bertentangan dengan skor dan akan ditandai untuk audit.</p>
        <label>Alasan<input className="block w-full border border-border-strong p-3" name="alasan" required pattern=".*\S.*" maxLength={1000}/></label>
        <div className="flex flex-wrap gap-3"><button type="button" className="outline-btn" onClick={()=>reasonDialog.current?.close()}>Batal</button><button className="primary">Catat keputusan</button></div>
      </form>}
    </dialog>
    <div className="ledger records"><table><thead><tr>{['Urut','Kepala keluarga','Desa / Kecamatan','Skor SAW','Kategori','Verifikasi','Tindakan'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{filtered.map(k=><tr key={k.id} className="cursor-pointer" onClick={()=>show(k)}>
        <td data-label="Urut" className={mono}>{k.peringkat}</td><td data-label="Kepala keluarga"><strong>{k.namaKepalaKeluarga}</strong><p className={mono}>{k.nik}</p><button className="action">Rincian SAW</button></td>
        <td data-label="Desa / Kecamatan">{k.desa}<p className="text-secondary">{k.kecamatan.nama}</p></td>
        <td data-label="Skor SAW"><strong className={mono}>{score(k.skorAkhir)}</strong><div className="mt-2 h-1 w-20 bg-border-strong"><div className="h-full bg-lumbung" style={{width:`${k.skorAkhir}%`}}/></div></td>
        <td data-label="Kategori"><Badge value={k.kategori}/></td><td data-label="Verifikasi"><Badge value={k.statusVerifikasi}/></td>
        <td data-label="Tindakan" onClick={e=>e.stopPropagation()}>{(['TERVERIFIKASI','DITOLAK'] as const).map(status=><button key={status} className="decision" disabled={busy||status===k.statusVerifikasi}
          onClick={()=>decide(k,status)}>{status==='DITOLAK'?'Tolak':'Verifikasi'}</button>)}</td>
      </tr>)}</tbody>
    </table></div>
    {!filtered.length && <p className="p-5">{rows.length ? 'Tidak ada keluarga yang cocok. Periksa nama, NIK, atau pilihan penyaring.' : 'Belum ada keluarga yang terdata.'}</p>}
    <dialog className="detail" ref={dialog} aria-labelledby="detail-title" onClose={()=>setSelected(undefined)}>
      <div className="mb-4 flex items-center justify-between"><h2 id="detail-title">Rincian SAW</h2><button className="outline-btn" onClick={()=>dialog.current?.close()}>Tutup</button></div>
      {selected && <Detail row={selected}/>}
    </dialog>
  </section>;
}
