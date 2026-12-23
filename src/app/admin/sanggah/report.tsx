'use client';

import type { LaporanSanggah } from '@prisma/client';
import { Badge, mono } from '../../_portal/common';
import { useSave } from '../../_staff/frame';

export default function Report({row:r}:{row:LaporanSanggah & {kecamatan:{nama:string}}}) {
  const {save,busy,error,success,setSuccess} = useSave();
  return <article className="sheet grid gap-6 p-5 xl:grid-cols-2">
    <div className="min-w-0 space-y-3 break-words text-sm">
      <div className="flex flex-wrap items-center gap-3"><span className="kicker">{r.jenis}</span><strong className={mono}>{r.kodeTiket}</strong><Badge value={r.status}/></div>
      <h2>{r.namaTarget} · {r.kecamatan.nama}</h2>
      <p className={mono}>NIK {r.nikTarget}</p>
      <p>Pelapor: {r.namaPelapor} · <span className={mono}>{r.noHpPelapor}</span></p>
      <p className="whitespace-pre-wrap border-t border-hairline pt-3 leading-relaxed">{r.alasan}</p>
      {r.buktiFotoUrl ? <a href={r.buktiFotoUrl} target="_blank" rel="noreferrer"><img loading="lazy" className="mt-3 max-h-60 rounded-md" src={r.buktiFotoUrl} alt="Foto bukti laporan"/></a> : <p className="text-secondary">Tanpa foto bukti.</p>}
    </div>
    <form onSubmit={e=>{
      e.preventDefault(); const f = new FormData(e.currentTarget);
      void save(`/api/admin/sanggah/${r.id}`,{status:f.get('status'),tanggapanAdmin:String(f.get('reply')).trim()||null},'Laporan diperbarui.');
    }}><fieldset className="min-w-0 space-y-4" disabled={busy} onChange={()=>setSuccess('')}>
      <label>Status penanganan<select name="status" defaultValue={r.status}>{['BARU','DIPROSES','SELESAI','DITOLAK'].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Tanggapan resmi<textarea rows={4} maxLength={3000} name="reply" defaultValue={r.tanggapanAdmin??''}/></label>
      <p className="text-sm text-secondary">Warga dapat membaca tanggapan ini saat melacak tiket.</p>
      <button className="primary">{busy?'Menyimpan…':'Simpan tanggapan'}</button>
      {error && <p role="alert">{error}</p>}{success && <p role="status">{success}</p>}
    </fieldset></form>
  </article>;
}
