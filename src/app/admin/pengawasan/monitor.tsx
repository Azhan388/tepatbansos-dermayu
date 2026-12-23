'use client';

import { useState, type ReactNode } from 'react';
import type { pengawasan } from '@/lib/pengawasan';
import { useSave } from '../../_staff/frame';

type Data = Awaited<ReturnType<typeof pengawasan>>;
const rupiah = (n:number)=>`Rp${n.toLocaleString('id-ID')}`;
const tanggal = new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'});
const uji = [
  ['PANGAN','Uji Belanja Beras e-Warong (Rp150.000)'],
  ['PENDIDIKAN','Uji Beli Perlengkapan Sekolah (Rp100.000)'],
  ['TERLARANG_JUDOL','Uji Top-Up Situs Judi Online / Merchant Terlarang (Rp200.000)'],
] as const;

function Tabel({judul,kolom,rows}:{judul:string;kolom:string[];rows:{id:string|number;isi:ReactNode[]}[]}) {
  return <section className="sheet min-w-0 overflow-hidden">
    <h2 className="p-4">{judul} · <span className="font-mono tabular-nums">{rows.length}</span></h2>
    <div className="ledger records"><table aria-label={judul} style={{whiteSpace:'normal'}}>
      <thead><tr>{kolom.map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{rows.map(r=><tr key={r.id}>{r.isi.map((v,i)=><td className="align-top" data-label={kolom[i]} key={kolom[i]}><div className="max-w-full [overflow-wrap:anywhere]">{v}</div></td>)}</tr>)}</tbody>
    </table></div>{!rows.length && <p className="p-4">Belum ada catatan.</p>}
  </section>;
}

export default function Monitor({audit,transaksi,kartu}:Data) {
  const [tab,setTab] = useState(0);
  const [anomali,setAnomali] = useState(false);
  const [id,setId] = useState(0);
  const {save,busy,error,success,setSuccess,setError} = useSave();
  const aktif = kartu.filter(k=>k.statusKartu==='AKTIF');
  const pilihan = aktif.find(k=>k.id===id);
  const bahaya = error || success.startsWith('DIBLOKIR');
  const flags = audit.filter(a=>a.isAnomali);
  const blokir = transaksi.filter(t=>t.status==='DIBLOKIR');
  const angka = 'font-mono tabular-nums';
  const merah = 'font-bold text-status-danger-text';
  return <div className="min-w-0 space-y-5">
    <div className="flex flex-wrap gap-x-6 gap-y-2 border-y border-hairline py-4 text-sm">
      {[[flags.length,'anomali audit'],[aktif.length,'kartu aktif'],[blokir.length,'transaksi diblokir']].map(([n,label])=><p key={label}><strong className={`${angka} text-xl text-lumbung`}>{n}</strong> {label}</p>)}
    </div>
    <div className="flex flex-wrap gap-2">{['A · Jejak audit','B · Kartu & transaksi','C · Simulator'].map((label,i)=><button key={i} disabled={busy} aria-pressed={tab===i} className={tab===i?'primary':'outline-btn'} onClick={()=>{setTab(i);setSuccess('');setError('');}}>{label}</button>)}</div>
    {(busy||success||error) && <p role={bahaya?'alert':'status'} className={bahaya?'border-l-4 border-status-danger-text bg-status-danger-text p-4 text-bg-surface':'border-l-4 border-lumbung pl-4 text-lumbung'}>{error||success||'Mencatat perubahan…'}</p>}
    {tab===0 && <>
      <label className="block text-sm">Filter jejak audit
        <select className="mt-2 block w-full max-w-sm border border-border-strong bg-bg-surface p-3" value={Number(anomali)} onChange={e=>setAnomali(e.target.value==='1')}><option value="0">Semua Log</option><option value="1">Indikasi Intervensi / Anomali</option></select>
      </label>
      <Tabel judul="Jejak Audit & Deteksi Intervensi Desil" kolom={['Waktu (WIB)','Pelaksana','Keluarga / Aksi','Sebelum → Sesudah','Alasan','Penanda']} rows={(anomali?flags:audit).map(a=>({id:a.id,isi:[
        <span className={angka}>{tanggal.format(a.createdAt)}</span>,<>{a.actorName}<p className="text-xs text-secondary">{a.actorRole}</p></>,
        <>{a.kpm.namaKepalaKeluarga}<p className="text-xs text-secondary">{a.aksi.replaceAll('_',' ')}</p></>,
        <>{a.nilaiSebelum} → <strong>{a.nilaiSesudah}</strong></>,a.alasan,a.isAnomali?<span className={merah}>⚑ Anomali</span>:'—'
      ]}))}/>
    </>}
    {tab===1 && <>
      <Tabel judul="Riwayat penggunaan dana" kolom={['Waktu (WIB)','Keluarga','Merchant / Kategori','Nominal','Status']} rows={transaksi.map(t=>({id:t.id,isi:[
        <span className={angka}>{tanggal.format(t.createdAt)}</span>,t.kpm.namaKepalaKeluarga,<>{t.merchantName}<p className="text-xs text-secondary">{t.kategori.replaceAll('_',' ')}</p></>,
        <span className={angka}>{rupiah(t.nominal)}</span>,<strong className={t.status==='DIBLOKIR'?merah:'text-lumbung'}>{t.status}</strong>
      ]}))}/>
      <Tabel judul="Monitor Kartu PKH" kolom={['Keluarga / KKS','Pangan','Pendidikan','Kesehatan','Status','Tindakan']} rows={[...kartu].sort((a,b)=>b.statusKartu.localeCompare(a.statusKartu)).map(k=>{
        const beku = k.statusKartu==='DIBEKUKAN';
        return {id:k.id,isi:[<>{k.namaKepalaKeluarga}<p className={angka}>{k.nomorKartuPKH}</p></>,
          ...[k.saldoPangan,k.saldoPendidikan,k.saldoKesehatan].map(n=><span className={angka}>{rupiah(n)}</span>),
          <strong className={beku?merah:'text-lumbung'}>{k.statusKartu}</strong>,
          <button className="outline-btn" disabled={busy} onClick={()=>void save('/api/admin/pengawasan',{kpmId:k.id,statusKartu:beku?'AKTIF':'DIBEKUKAN'},`Kartu ${k.namaKepalaKeluarga} ${beku?'aktif kembali':'dibekukan'}.`)}>{beku?'Aktifkan kembali':'Bekukan'}</button>]};
      })}/>
    </>}
    {tab===2 && <section className="sheet space-y-4 p-5">
      <h2>Simulator Uji Blokir Anti-Judol</h2>
      <p className="text-sm text-secondary">Uji ini mengubah saldo dan status kartu di basis data aplikasi. Tidak ada transfer bank.</p>
      <label className="block">Penerima aktif
        <select className="mt-2 block w-full min-w-0 border border-border-strong p-3" disabled={busy} value={pilihan?.id??0} onChange={e=>{setId(Number(e.target.value));setSuccess('');setError('');}}>
          <option value={0}>{aktif.length?'Pilih keluarga':'Tidak ada kartu aktif'}</option>
          {aktif.map(k=><option key={k.id} value={k.id}>{k.namaKepalaKeluarga} · {k.nomorKartuPKH}</option>)}
        </select>
      </label>
      {pilihan && <p className="text-sm">Pangan {rupiah(pilihan.saldoPangan)} · Pendidikan {rupiah(pilihan.saldoPendidikan)} · Kesehatan {rupiah(pilihan.saldoKesehatan)}</p>}
      <div className="grid gap-3">{uji.map(([kategori,label])=>{
        const bahaya = kategori==='TERLARANG_JUDOL';
        return <button key={kategori} className={`border p-3 text-left font-semibold disabled:opacity-60 ${bahaya?'border-status-danger-text text-status-danger-text':'border-lumbung text-lumbung'}`} disabled={busy||!pilihan} onClick={()=>pilihan && void save('/api/admin/simulasi-transaksi',{kpmId:pilihan.id,kategori},bahaya?`DIBLOKIR OTOMATIS OLEH SISTEM. Kartu ${pilihan.namaKepalaKeluarga} DIBEKUKAN. Saldo tidak dipotong.`:`DISETUJUI · Saldo ${kategori.toLowerCase()} ${pilihan.namaKepalaKeluarga} diperbarui.`,'POST')}>{label}</button>;
      })}</div>
    </section>}
  </div>;
}
