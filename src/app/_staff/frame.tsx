'use client';

import { useRef, useState, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { message, request } from '../_portal/common';
import type { ranking } from '@/lib/kpm';
import './staff.css';

export type Family = Awaited<ReturnType<typeof ranking>>[number];
type Profile = {name:string; role:string; kecamatan:{nama:string}|null};

export function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function save(url:string, data:unknown, confirmation:string, method='PATCH') {
    setSending(true); setError(''); setSuccess('');
    try {
      await request(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      setSuccess(confirmation);
      start(()=>router.refresh());
      return true;
    } catch (e) { setError(message(e)); return false; }
    finally { setSending(false); }
  }
  return {busy:sending||pending,save,error,setError,success,setSuccess};
}

export default function Frame({user,title,children}:{user:Profile;title:string;children:ReactNode}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const [error,setError] = useState('');
  const admin = user.role === 'ADMIN';
  const links = admin ? [['/admin','Peringkat SAW'],['/admin/sanggah','Usul & Sanggah'],['/admin/pengawasan','Pengawasan & Anti-Judol']] : [['/verifikator','Survei Keluarga']];
  async function logout() {
    try { await request('/api/auth/logout',{method:'POST'}); location.replace('/login'); }
    catch (e) { setError(message(e)); }
  }
  const panel = <div className="flex h-full flex-col gap-6 overflow-y-auto p-5">
    <button className="outline-btn lg:hidden" onClick={()=>drawer.current?.close()}>Tutup menu</button>
    <a className="brand" href="/">TepatBansos <span>Dermayu</span></a>
    <nav aria-label="Menu petugas">{links.map(([url,label])=><a key={url} href={url} aria-current={path===url?'page':undefined}>{label}</a>)}<a href="/">Portal publik</a></nav>
    <div className="mt-auto border-t border-hairline pt-5 text-sm">
      <strong>{user.name}</strong><p className="mt-1 text-secondary">{admin?'Admin Dinas':'Verifikator RT/Desa'}</p>
      {user.kecamatan && <p>Kec. {user.kecamatan.nama}</p>}
      {error && <p role="alert">{error}</p>}<button className="outline-btn mt-4 w-full" onClick={logout}>Keluar</button>
    </div>
  </div>;
  return <div className="portal staff lg:pl-[240px]">
    <aside className="fixed inset-y-0 left-0 hidden w-[240px] border-r border-hairline bg-bg-surface lg:block">{panel}</aside>
    <div className="flex items-center justify-between border-b border-hairline bg-bg-surface p-4 lg:hidden"><span className="brand">TepatBansos <span>Dermayu</span></span><button className="outline-btn" onClick={()=>drawer.current?.showModal()}>Menu</button></div>
    <dialog ref={drawer} aria-label="Navigasi" className="drawer">{panel}</dialog>
    <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:p-8">
      <div><p className="kicker">{admin?'Admin Dinas · Kabupaten Indramayu':`Verifikator · ${user.kecamatan?.nama ?? 'Tanpa wilayah'}`}</p><h1>{title}</h1></div>
      {children}
    </main>
  </div>;
}
