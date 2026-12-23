'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { message, mono, Navbar, request, score, usePeta } from './_portal/common';

const PublicMap = dynamic(() => import('./_portal/map'), {
  ssr: false, loading: () => <div className="district-map grid place-items-center">Memuat peta…</div>,
});

type Family = {
  nik: string; namaKepalaKeluarga: string; desa: string; kecamatan: string;
  kategori: string; statusKartu:string; statusVerifikasi: 'TERVERIFIKASI'|'MENUNGGU'|'DITOLAK';
  total: number; penghasilan: string; tanggungan: string; hunian: string; sanitasi: string; skorAkhir: number; peringkat: number;
};

const approvals = {
  TERVERIFIKASI: ['ok', 'Data sudah diverifikasi. Penyaluran belum dipastikan.'],
  MENUNGGU: ['warn', 'Menunggu pemeriksaan petugas.'],
  DITOLAK: ['denied', 'Ditolak saat verifikasi.'],
};

function Result({row}: {row: Family}) {
  const n = row.skorAkhir;
  const [tone,title,reason] = n >= 75 ? ['danger','Desil 1 — Prioritas Utama','Termasuk keluarga paling membutuhkan bantuan.']
    : n >= 55 ? ['ok','Desil 2 — Layak Menerima','Memenuhi syarat penerima bantuan reguler berdasarkan penilaian ini.']
    : n >= 40 ? ['warn','Desil 3 — Perlu Survei Ulang','Berada di batas kelayakan, perlu verifikasi lapangan.']
    : ['denied','Desil 4+ — Belum Memenuhi Syarat','Kondisi ekonomi di atas batas prioritas bansos.'];
  const [state,approval] = approvals[row.statusVerifikasi];
  return <article className={`${tone} grid gap-5 border-t border-hairline py-5 leading-relaxed md:grid-cols-2`}>
    <div className="min-w-0 wrap-anywhere">
      <h2 className="text-lg font-bold text-ink">{row.namaKepalaKeluarga}</h2>
      <p className={mono}>{row.nik}</p><p>Desa {row.desa}, Kec. {row.kecamatan}</p>
      <div className="mt-4 border-l-2 pl-3" style={{borderColor:'var(--signal)'}}>
        <p>Kelompok ekonomi (desil)</p><h3 className="text-lg font-bold text-ink">{title}</h3><p>{reason}</p>
      </div>
      <p className="mt-2 text-xs">Perkiraan dari skor aplikasi, bukan desil resmi pemerintah.</p>
    </div>
    <div className="min-w-0">
      <p>Status persetujuan</p><p className={`stamp ${state}`}>{approval}</p>
      <p className="mt-3">Status Kartu PKH</p><strong className={row.statusKartu==='DIBEKUKAN'?'text-status-danger-text':'text-ink'}>{row.statusKartu.replace('_',' ')}</strong>
      <p className="mt-4 font-semibold text-ink">Urutan ke-<span className={mono}>{row.peringkat}</span> dari <span className={mono}>{row.total}</span> keluarga terdata</p>
      <div role="meter" aria-label="Tingkat kebutuhan" aria-valuenow={n} aria-valuemin={0} aria-valuemax={100} className="my-2 h-2 bg-bg-subtle"><div className="h-full" style={{background:'var(--signal)',width:`${n}%`}}/></div>
      <p className="text-xs">Semakin panjang garis, semakin tinggi kebutuhan.</p>
      <details className="mt-4 border-y border-hairline py-3">
        <summary className="cursor-pointer font-bold text-lumbung">Lihat Alasan &amp; Rincian Penilaian</summary>
        <ul className="my-2 space-y-1"><li>Penghasilan: {row.penghasilan}</li><li>Tanggungan: {row.tanggungan}</li><li>Hunian: {row.hunian}</li><li>Sanitasi: {row.sanitasi}</li></ul>
        Skor SAW: <b className={mono}>{score(n)} / 100</b>
      </details>
      <p className="mt-3">Data tidak sesuai kenyataan? <Link className="action" href="/sanggah">Ajukan Koreksi / Sanggah</Link></p>
    </div>
  </article>;
}

function Search() {
  const [rows, setRows] = useState<Family[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get('q')).trim();
    setRows(undefined);
    if (!/^\d{16}$/.test(q) && !(q.length >= 3 && /\p{L}/u.test(q))) {
      setError('Masukkan NIK lengkap (16 digit) atau minimal 3 huruf dari nama kepala keluarga.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await request<{ data: Family[] }>(`/api/public/cek-status?q=${encodeURIComponent(q)}`);
      setRows(result.data);
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return <section id="cek-status" className="sheet border-t-4 border-t-lumbung p-5 sm:p-8">
    <p className="kicker">Layanan warga · Kabupaten Indramayu</p>
    <h1>Cek Status Penerima Bansos</h1>
    <form className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={search}>
      <label className="min-w-0 flex-1">NIK atau nama kepala keluarga
        <input className={mono} type="search" required name="q" autoComplete="off" maxLength={120} readOnly={busy} placeholder="16 digit NIK atau nama sesuai KK" />
      </label>
      <button className="primary sm:min-w-44" disabled={busy}>{busy ? 'Mencari…' : 'Cek Status'}</button>
    </form>
    <div className="mt-4 text-sm text-secondary" aria-live="polite">
      {error ? <p role="alert">{error}</p> : !rows ? <p>Hasil pencarian hanya menampilkan sebagian NIK untuk menjaga privasi.</p>
        : !rows.length ? <p>Data keluarga tidak ditemukan. Periksa NIK atau ejaan nama. Jika keluarga belum terdata, <Link href="/sanggah" className="action">ajukan usulan</Link>.</p>
        : <>
          {rows.length === 20 && <p>Hanya 20 hasil pertama yang ditampilkan. Gunakan NIK untuk mencari satu keluarga.</p>}
          {rows.map(row => <Result key={row.peringkat} row={row}/>)}
        </>}
    </div>
  </section>;
}

export default function Home() {
  const { peta, notice } = usePeta();
  const metrics = [ ['Total KK Terdata', 'totalKK'], ['Prioritas Utama', 'prioritasUtama'],
    ['Kecamatan Tercakup', 'totalKecamatan'], ['Laporan Sanggah Aktif', 'sanggahAktif'] ] as const;
  return <><Navbar/><main className="portal mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
    <Search/>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(([label, key]) => <div key={key} className="sheet flex flex-col justify-between gap-2 p-4 sm:p-5">
        <dt className="text-sm font-medium text-secondary">{label}</dt>
        <dd className={`${mono} text-3xl font-semibold ${key === 'prioritasUtama' ? 'text-accent-bata' : 'text-lumbung'}`}>{peta?.kpi[key]?.toLocaleString('id-ID') ?? '—'}</dd>
      </div>)}
    </dl>
    <section className="border-y border-hairline py-6">
      <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Alur Pengawalan Bansos Tanpa Celah</h2>
      <ol className="mt-5 divide-y divide-hairline md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
        {([
          ['01','Penentuan Desil Transparan','Skor SAW memakai data survei. Jejak audit menandai keputusan yang bertentangan dengan skor.', 'anomali','anomali tercatat'],
          ['02','Penyaluran Kartu PKH Terarah','Saldo terkunci untuk tiga kebutuhan: pangan, pendidikan, dan kesehatan.', 'kartuAktif','kartu aktif'],
          ['03','Pengawasan Penggunaan Dana','Sistem mendeteksi dan memblokir transaksi terindikasi judi online secara otomatis.', 'diblokir','transaksi terlarang diblokir'],
        ] as const).map(([n,title,text,key,label])=><li key={n} className="flex flex-col gap-2 py-4 md:px-5 md:py-0 md:first:pl-0 md:last:pr-0">
          <span className={`${mono} text-accent-bata`}>{n}</span><h3 className="font-bold">{title}</h3>
          <p className="mb-2 text-sm leading-6 text-secondary">{text}</p>
          <p className="mt-auto text-sm text-lumbung"><strong className={`${mono} text-xl`}>{peta?.kpi[key]?.toLocaleString('id-ID') ?? '—'}</strong> {label}</p>
        </li>)}
      </ol>
      <p className="mt-4 text-xs text-secondary">Angka transaksi mencakup simulasi pengawasan.</p>
    </section>
    <section id="peta" className="pt-2">
      <h2 className="mb-4 text-xl font-bold tracking-tight sm:text-2xl">Peta Sebaran Kemiskinan Kabupaten Indramayu</h2>
      {notice ?? (peta && <PublicMap areas={peta.data}/>)}
    </section>
  </main></>;
}
