'use client';

import { useState, type FormEvent } from 'react';
import { message, request } from '../_portal/common';
import '../_staff/staff.css';

export default function Login({ accounts }: { accounts: {role:string; email:string; password:string}[] }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function login(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const { user } = await request<{user:{role:string}}>('/api/auth/login', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password}),
      });
      location.replace(user.role === 'ADMIN' ? '/admin' : '/verifikator');
    } catch (err) { setError(message(err)); setBusy(false); }
  }
  return <main className="staff portal grid min-h-dvh place-items-center p-4">
    <div className="w-full max-w-md space-y-6">
      <a className="brand" href="/">TepatBansos <span>Dermayu</span></a>
      <section className="sheet overflow-hidden border-t-4 border-t-lumbung">
        <form onSubmit={login} className="space-y-5 p-6 sm:p-8">
          <p className="kicker">Kabupaten Indramayu</p><h1>Masuk Petugas</h1>
          <label>Alamat email<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Kata sandi<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
          {error && <p role="alert">{error}</p>}
          <button className="primary w-full" disabled={busy}>{busy?'Memeriksa…':'Masuk'}</button>
        </form>
        {!!accounts.length && <div className="border-t border-hairline bg-bg-subtle p-6">
          <h2>Akun demo</h2><p className="mb-4 text-sm text-secondary">Pilih akun untuk mengisi formulir, lalu tekan Masuk.</p>
          <div className="flex flex-wrap gap-2">{accounts.map(a=><button key={a.role} disabled={busy} className="outline-btn grow" onClick={()=>{setEmail(a.email);setPassword(a.password);setError('');}}>Isi Akun {a.role}</button>)}</div>
        </div>}
      </section><a className="action" href="/">Kembali ke portal publik</a>
    </div>
  </main>;
}
