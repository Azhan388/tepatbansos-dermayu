'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import './portal.css';

export type Area = {
  id: number; nama: string; latitude: number; longitude: number;
  totalKK: number; prioritasUtama: number; rataRataSkor: number;
};
type Peta = {
  data: Area[];
  daftarKecamatan: Pick<Area, 'id' | 'nama'>[];
  kpi: { anomali:number; diblokir:number; kartuAktif:number; totalKK: number; prioritasUtama: number; totalKecamatan: number; sanggahAktif: number };
};
export const mono = 'font-mono tabular-nums';
export const score = (n: number) => n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const message = (e: unknown) => e instanceof Error ? e.message : 'Silakan coba lagi.';

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...options }).catch(() => {
    throw new Error('Koneksi terputus. Periksa jaringan Anda.');
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.error || 'Layanan belum tersedia. Coba lagi nanti.');
  return body;
}

export function usePeta() {
  const [peta, setPeta] = useState<Peta>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request<Peta>('/api/public/peta', { signal: controller.signal })
      .then(setPeta).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);
  const notice = failed ? <p role="alert">Data kecamatan gagal dimuat. <button type="button" className="action" onClick={() => { setFailed(false); retry(attempt + 1); }}>Coba lagi</button></p>
    : !peta ? <p role="status">Memuat data kecamatan…</p> : !peta.data.length ? <p>Belum ada data kecamatan.</p> : null;
  return { peta, notice };
}

export function Badge({ value }: { value: string }) {
  const tone = ['DITOLAK','DIBEKUKAN','TIDAK_LAYAK'].includes(value) ? 'denied' : value === 'PRIORITAS_UTAMA' ? 'danger' : ['LAYAK','TERVERIFIKASI','SELESAI'].includes(value) ? 'ok'
    : ['BARU','DIPROSES','MENUNGGU','PERLU_VERIFIKASI'].includes(value) ? 'warn' : 'neutral';
  return <span className={`stamp ${tone} capitalize`}>{value.toLowerCase().replaceAll('_', ' ')}</span>;
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  return <header className="border-b border-hairline bg-bg-surface" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
    <div className="mx-auto flex min-h-18 max-w-6xl flex-wrap items-center justify-between px-4 sm:px-6">
      <Link href="/" className="text-xl font-extrabold tracking-tight text-lumbung">TepatBansos <span className="text-accent-bata">Dermayu</span></Link>
      <button className="outline-btn lg:hidden" aria-controls="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Tutup' : 'Menu'}</button>
      <nav id="menu" aria-label="Layanan publik" className={`${open ? 'flex' : 'hidden'} w-full flex-col pb-4 text-sm font-semibold lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-8 lg:pb-0`} onClick={() => setOpen(false)}>
        <Link href="/#cek-status">Cek Status</Link><Link href="/#peta">Peta Kemiskinan</Link>
        <Link href="/sanggah">Usul &amp; Sanggah</Link><a className="outline-btn" href="/login">Masuk Petugas</a>
      </nav>
    </div>
  </header>;
}
