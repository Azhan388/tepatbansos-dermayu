'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ClipboardCheck,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  QrCode,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { StudioProcessOverlay } from '@/components/StudioProcessOverlay';
import { message, request } from '../_portal/common';
import '../_staff/staff.css';

type DemoAccount = { role: string; email: string; password: string };

const ROLE_META: Record<string, { title: string; desc: string; icon: typeof ShieldCheck }> = {
  Admin: {
    title: 'Admin Dinas Sosial',
    desc: 'Kelola data warga, kuota, & pengawasan',
    icon: ShieldCheck,
  },
  Verifikator: {
    title: 'Petugas Verifikator',
    desc: 'Input survei lapangan & kondisi rumah',
    icon: ClipboardCheck,
  },
  'Merchant e-Warong': {
    title: 'Kasir e-Warong Bangodua',
    desc: 'MCC 5411 terkunci · Belanja sembako & pangan',
    icon: Store,
  },
  'Merchant Indomaret': {
    title: 'Kasir Indomaret Mitra',
    desc: 'MCC 5411 terkunci · Ritel pangan mitra resmi',
    icon: Store,
  },
  'Merchant Apotek': {
    title: 'Kasir Apotek Desa Sindang',
    desc: 'MCC 5912 terkunci · Obat & kebutuhan faskes',
    icon: Store,
  },
};

export default function Login({
  accounts,
  nextPath = null,
}: {
  accounts: DemoAccount[];
  nextPath?: string | null;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [authStep, setAuthStep] = useState(0);
  const [error, setError] = useState('');
  const reduced = useReducedMotion();

  const isKasirRedirect = Boolean(nextPath && nextPath.startsWith('/kasir'));

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setAuthStep(1);
    setError('');
    try {
      const { user } = await request<{ user: { role: string } }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      setAuthStep(2);
      await new Promise((r) => window.setTimeout(r, 260));
      setAuthStep(3);
      if (user.role === 'MERCHANT' && isKasirRedirect && nextPath) {
        location.replace(nextPath);
      } else if (user.role === 'ADMIN') {
        location.replace('/admin');
      } else if (user.role === 'MERCHANT') {
        location.replace('/kasir');
      } else {
        location.replace('/verifikator');
      }
    } catch (err) {
      setError(message(err));
      setBusy(false);
      setAuthStep(0);
    }
  }

  function fillDemo(acc: DemoAccount) {
    setEmail(acc.email);
    setPassword(acc.password);
    setSelectedRole(acc.role);
    setError('');
  }

  return (
    <main className="portal min-h-dvh bg-paper text-ink flex flex-col justify-center px-4 py-8 sm:px-6">
      <StudioProcessOverlay
        open={busy}
        phase="processing"
        badgeText="Autentikasi Aman"
        title="Memverifikasi Akun Petugas"
        subtitle="Memeriksa kredensial sesi dan menyiapkan ruang kerja sesuai peran Anda."
        steps={[
          { label: 'Memeriksa kredensial akun', done: authStep > 1, active: authStep === 1 },
          { label: 'Mengaktifkan sesi terenkripsi', done: authStep > 2, active: authStep === 2 },
          {
            label: isKasirRedirect ? 'Membuka Terminal Kasir Mitra' : 'Membuka portal petugas',
            done: false,
            active: authStep >= 3,
          },
        ]}
      />

      <motion.div
        initial={reduced ? false : { y: 6 }}
        animate={{ y: 0 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
        className="mx-auto w-full max-w-md space-y-5"
      >
        <div className="flex flex-nowrap items-center justify-between gap-2">
          <Link
            href="/"
            className="flex min-w-0 shrink items-center gap-2 text-[15px] sm:text-lg font-extrabold tracking-tight text-lumbung"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lumbung text-white shadow-xs shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="truncate whitespace-nowrap">
              TepatBansos <span className="text-accent-bata">Dermayu</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-hairline bg-bg-surface px-2.5 py-1.5 text-xs font-semibold text-secondary hover:border-lumbung hover:text-lumbung transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            Beranda
          </Link>
        </div>

        <section className="civic-card overflow-hidden">
          <div className="h-1.5 w-full bg-lumbung" />

          <form onSubmit={login} className="p-5 sm:p-7 space-y-5">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-bata">
                Kabupaten Indramayu
              </p>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink">
                {isKasirRedirect ? 'Masuk Kasir Mitra Merchant' : 'Masuk Portal Petugas'}
              </h1>
              <p className="text-xs sm:text-sm text-secondary">
                {isKasirRedirect
                  ? 'Masuk memakai akun Kasir Mitra resmi (e-Warong, Indomaret Mitra, atau Apotek) untuk memproses Kartu KKS yang baru dipindai.'
                  : 'Khusus Admin Dinas Sosial, Petugas Verifikator Lapangan, dan Kasir Mitra Merchant.'}
              </p>
            </div>

            {isKasirRedirect && (
              <div className="flex items-start gap-2.5 rounded-xl border border-lumbung bg-paper p-3 text-xs text-ink">
                <QrCode className="w-4 h-4 text-lumbung shrink-0 mt-0.5" />
                <span>
                  Setelah masuk sebagai <strong>Kasir Mitra</strong>, Anda akan diarahkan otomatis kembali ke Kartu KKS yang baru dipindai.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-bold text-ink">
                Alamat Email Petugas
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="username"
                  disabled={busy}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSelectedRole(null);
                  }}
                  placeholder="nama@indramayu.id"
                  className="w-full min-h-[46px] rounded-xl border border-border-strong bg-bg-surface pl-10 pr-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-lumbung focus:ring-2 focus:ring-lumbung/15 transition-colors disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-bold text-ink">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  disabled={busy}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setSelectedRole(null);
                  }}
                  placeholder="Masukkan kata sandi"
                  className="w-full min-h-[46px] rounded-xl border border-border-strong bg-bg-surface pl-10 pr-12 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-lumbung focus:ring-2 focus:ring-lumbung/15 transition-colors disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary hover:text-ink hover:bg-paper transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  role="alert"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg px-3.5 py-3 text-xs font-semibold text-status-danger-text"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={busy}
              whileTap={reduced || busy ? undefined : { scale: 0.98 }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover px-5 py-3 text-sm font-bold text-white shadow-xs transition-colors disabled:opacity-75 disabled:cursor-wait"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Masuk Sekarang</span>
            </motion.button>
          </form>

          {accounts.length > 0 && (
            <div className="border-t border-hairline bg-paper/80 p-5 sm:p-6 space-y-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-secondary">
                  {isKasirRedirect ? 'Akun Demo Kasir Mitra Resmi' : 'Akun Demo Cepat'}
                </h2>
                <p className="text-xs text-secondary mt-0.5">
                  Ketuk salah satu peran untuk mengisi otomatis, lalu tekan Masuk.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {(isKasirRedirect
                  ? accounts.filter((a) => a.role.startsWith('Merchant'))
                  : accounts
                ).map((acc) => {
                  const meta = ROLE_META[acc.role] ?? {
                    title: acc.role,
                    desc: acc.email,
                    icon: ShieldCheck,
                  };
                  const Icon = meta.icon;
                  const active = selectedRole === acc.role;
                  return (
                    <motion.button
                      key={acc.role}
                      type="button"
                      disabled={busy}
                      whileTap={reduced ? undefined : { scale: 0.99 }}
                      onClick={() => fillDemo(acc)}
                      className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                        active
                          ? 'border-lumbung bg-paper shadow-xs'
                          : 'border-hairline bg-bg-surface hover:border-border-strong'
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                          active ? 'bg-lumbung text-white' : 'bg-paper text-lumbung border border-hairline'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink leading-tight">{meta.title}</p>
                        <p className="text-xs text-secondary truncate mt-0.5">{meta.desc}</p>
                      </div>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-lumbung px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
                          <Check className="w-3 h-3" />
                          Terisi
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-secondary">
          Warga umum tidak perlu masuk akun.{' '}
          <Link href="/" className="font-bold text-lumbung hover:underline">
            Cek status bansos langsung di sini
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
