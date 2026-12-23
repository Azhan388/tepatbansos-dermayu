'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Badge, message, mono, request, score } from '../_portal/common';
import { type Family, useSave } from '../_staff/frame';

const ratings = [
  ['skorHunian','C3 · Kondisi hunian',['Permanen, kondisi baik','Permanen, rusak ringan','Semipermanen','Rusak berat','Tidak aman dihuni']],
  ['skorPekerjaan','C4 · Pekerjaan',['Tetap dan stabil','Kontrak rutin','Musiman','Serabutan tidak rutin','Tidak bekerja']],
  ['skorSanitasi','C5 · Sanitasi',['Jamban pribadi layak','Jamban bersama layak','Jamban umum terbatas','Jamban tidak layak','Tanpa akses jamban']],
] as const;
const fields = [
  ['nik','NIK'],['namaKepalaKeluarga','Nama kepala keluarga'],['desa','Desa / Kelurahan'],['alamat','Alamat lengkap'],
  ['penghasilanBulanan','C1 · Penghasilan bulanan (Rp)'],['jumlahTanggungan','C2 · Jumlah tanggungan'],
] as const;

export default function Survey({rows,area,areaId}:{rows:Family[];area:string;areaId:number}) {
  const [editing,setEditing] = useState<Family>();
  const [errors,setErrors] = useState<Record<string,string>>({});
  const [uploading,setUploading] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const {busy,save,error,setError,success,setSuccess} = useSave();
  const locked = busy || uploading;
  function edit(row?:Family) {
    setEditing(row); setErrors({}); setError(''); setSuccess('');
    form.current?.scrollIntoView({block:'start'});
  }
  function warning(key:string) {
    return errors[key] && <span id={`err-${key}`} className="mt-1 block text-sm text-status-danger-text">{errors[key]}</span>;
  }
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const current = e.currentTarget;
    const data = new FormData(current);
    const text = (key:string)=>String(data.get(key)??'').trim();
    const invalid:Record<string,string> = {};
    if (!/^\d{16}$/.test(text('nik'))) invalid.nik='NIK harus terdiri dari 16 digit.';
    else if (rows.some(k=>k.nik===text('nik') && k.id!==editing?.id)) invalid.nik='NIK sudah terdaftar.';
    const name = text('namaKepalaKeluarga');
    if (name.length<2 || !/\p{L}/u.test(name)) invalid.namaKepalaKeluarga='Masukkan nama lengkap.';
    if (text('desa').length<2) invalid.desa='Masukkan nama desa atau kelurahan.';
    if (text('alamat').length<3) invalid.alamat='Masukkan alamat lengkap.';
    for (const key of ['penghasilanBulanan','jumlahTanggungan']) {
      const min = key==='jumlahTanggungan'?1:0;
      if (!/^\d+$/.test(text(key)) || Number(text(key))<min || Number(text(key))>2147483647)
        invalid[key]=`Gunakan bilangan bulat dari ${min} hingga 2.147.483.647 tanpa pemisah.`;
    }
    for (const [key] of ratings) if (!text(key)) invalid[key]='Pilih kondisi yang sesuai.';
    const file = data.get('file');
    const photo = file instanceof File && file.name ? file : null;
    if (photo && (!photo.size || photo.size>2097152 || !['image/jpeg','image/png','image/webp'].includes(photo.type))) invalid.file='Pilih foto JPG, PNG, atau WebP hingga 2 MB.';
    setSuccess(''); setError(''); setErrors(invalid);
    if (Object.keys(invalid).length) {
      current.querySelector<HTMLElement>(`[name="${Object.keys(invalid)[0]}"]`)?.focus();
      return;
    }
    let fotoRumahUrl = editing?.fotoRumahUrl ?? null;
    if (photo) {
      setUploading(true);
      try {
        const body = new FormData(); body.append('file',photo);
        fotoRumahUrl = (await request<{url:string}>('/api/upload',{method:'POST',body})).url;
      } catch (err) { setErrors({file:message(err)}); return; }
      finally { setUploading(false); }
    }
    data.delete('file');
    const payload = {...Object.fromEntries(data),kecamatanId:areaId,fotoRumahUrl,
      penghasilanBulanan:Number(text('penghasilanBulanan')),jumlahTanggungan:Number(text('jumlahTanggungan')),
      ...Object.fromEntries(ratings.map(([key])=>[key,Number(text(key))])),
    };
    if (await save(editing?`/api/kpm/${editing.id}`:'/api/kpm',payload,`Survei ${name} tersimpan.`,editing?'PATCH':'POST')) {
      current.reset(); setEditing(undefined);
    }
  }
  const duplicate = error.includes('unik');
  return <>
    <form ref={form} key={editing?.id??'new'} onSubmit={submit} className="sheet space-y-5 p-5 sm:p-6" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2>{editing?'Ubah survei':'Tambah keluarga'}</h2><span className="text-sm text-secondary">Kecamatan {area}</span></div>
      <fieldset className="grid min-w-0 gap-4 md:grid-cols-2" disabled={locked}>
        {fields.map(([key,label])=>{
          const numeric = ['nik','penghasilanBulanan','jumlahTanggungan'].includes(key);
          return <label key={key}>{label}<input required name={key} defaultValue={editing?.[key]} inputMode={numeric?'numeric':'text'} className={numeric?mono:''}
            maxLength={key==='nik'?16:key==='alamat'?500:key==='desa'?100:120} aria-invalid={!!errors[key] || (key==='nik' && duplicate)} aria-describedby={`err-${key}`}/>
            {warning(key)}{key==='nik' && duplicate && <span className="text-status-danger-text">NIK sudah terdaftar.</span>}</label>;
        })}
        <div className="grid min-w-0 gap-4 md:col-span-2 xl:grid-cols-3">
          {ratings.map(([key,label,options])=><label key={key}>{label}
            <select required name={key} defaultValue={editing?.[key]??''} aria-invalid={!!errors[key]} aria-describedby={`err-${key}`}>
              <option value="">Pilih kondisi</option>{options.map((v,i)=><option key={v} value={i+1}>{i+1} · {v}</option>)}
            </select>{warning(key)}
          </label>)}
        </div>
        <label>Catatan verifikator (opsional)<textarea name="catatanVerifikator" rows={3} maxLength={2000} defaultValue={editing?.catatanVerifikator??''}/></label>
        <label>Foto rumah (opsional)<input name="file" type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={!!errors.file}/>
          <span className="text-sm font-normal text-secondary">JPG, PNG, atau WebP hingga 2 MB.</span>{warning('file')}
          {editing?.fotoRumahUrl && <img className="mt-2 max-h-32" src={editing.fotoRumahUrl} alt="Foto rumah saat ini"/>}
        </label>
      </fieldset>
      {Object.keys(errors).length>0 && <p role="alert">Periksa kolom yang ditandai.</p>}
      {error && <p role="alert">{duplicate?'Periksa kembali NIK keluarga.':error}</p>}
      {success && <p role="status">{success}</p>}
      <div className="flex flex-wrap gap-3"><button className="primary" disabled={locked}>{uploading?'Mengunggah…':busy?'Menyimpan…':editing?'Simpan perubahan':'Simpan survei'}</button>
        {editing && <button disabled={locked} type="button" className="outline-btn" onClick={()=>edit()}>Batal</button>}
      </div>
    </form>
    <section className="sheet overflow-hidden"><h2 className="p-5">Keluarga di Kecamatan {area}</h2>
      <div className="ledger records"><table><thead><tr>{['Kepala keluarga','Desa','Verifikasi','Skor SAW','Kategori','Tindakan'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(k=><tr key={k.id}><td data-label="Kepala keluarga">{k.namaKepalaKeluarga}<p className={mono}>{k.nik}</p></td><td data-label="Desa">{k.desa}</td><td data-label="Verifikasi"><Badge value={k.statusVerifikasi}/></td>
          <td data-label="Skor SAW" className={mono}>{score(k.skorAkhir)}</td><td data-label="Kategori"><Badge value={k.kategori}/></td><td data-label="Tindakan"><button className="outline-btn" disabled={locked} onClick={()=>edit(k)}>Ubah</button></td></tr>)}</tbody>
      </table></div>{!rows.length && <p className="p-5">Belum ada keluarga yang disurvei di kecamatan ini.</p>}
    </section>
  </>;
}
