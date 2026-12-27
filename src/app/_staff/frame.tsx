'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  ClipboardCheck,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { showToast } from '@/components/ToastProvider';
import { message, request } from '../_portal/common';
import type { ranking } from '@/lib/kpm';
import './staff.css';

export type Family = Awaited<ReturnType<typeof ranking>>[number];
type Profile = { name: string; role: string; kecamatan: { nama: string } | null };

export function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function save(url: string, data: unknown, confirmation: string, method = 'PATCH', silentToast = false) {
    setSending(true);
    setError('');
    setSuccess('');
    try {
      await request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      setSuccess(confirmation);
      if (!silentToast) showToast(confirmation, 'ok');
      start(() => router.refresh());
      return true;
    } catch (e) {
      const msg = message(e);
      setError(msg);
      if (!silentToast) showToast(msg, 'error');
      return false;
    } finally {
      setSending(false);
    }
  }
  return { busy: sending || pending, save, error, setError, success, setSuccess };
}

export default function Frame({ user, title, children }: { user: Profile; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const reduced = useReducedMotion();
  const admin = user.role === 'ADMIN';

  const homeHref = admin ? '/admin' : '/verifikator';

  // Menu kerja internal tetap di dalam shell sidebar petugas (tidak pernah lompat ke topbar publik)
  const links = admin
    ? [
        { url: '/admin', label: 'Data Warga', desc: 'Daftar & prioritas penerima', icon: LayoutDashboard },
        { url: '/admin/sanggah', label: 'Usul & Sanggah', desc: 'Tindak lanjut laporan warga', icon: MessageSquareWarning },
        { url: '/admin/pengawasan', label: 'Pengawasan & Audit', desc: 'Kartu bantuan, keamanan & Base Sepolia', icon: ShieldAlert },
      ]
    : [
        { url: '/verifikator', label: 'Survei Warga', desc: 'Daftar & input kondisi rumah', icon: ClipboardCheck },
      ];

  // Tautan halaman publik dipisahkan eksplisit dan dibuka di tab baru agar sesi kerja tidak terputus
  const publicLinks = admin
    ? [
        { url: '/verifikasi-audit', label: 'Keamanan Data Publik', icon: ShieldCheck },
        { url: '/', label: 'Portal Warga', icon: Globe },
      ]
    : [
        { url: '/verifikasi-audit', label: 'Cek Audit Publik', icon: ShieldCheck },
      ];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setError('');
    try {
      await request('/api/auth/logout', { method: 'POST' });
      if (!reduced) {
        document.body.style.transition = 'opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)';
        document.body.style.opacity = '0';
        await new Promise((r) => window.setTimeout(r, 150));
      }
      location.replace('/login');
    } catch (e) {
      setLoggingOut(false);
      setError(message(e));
    }
  }

  const desktopSidebar = (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-4">
      <Link className="flex items-center gap-2 text-[16px] font-extrabold tracking-tight text-lumbung" href={homeHref}>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lumbung text-white shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </span>
        <span className="whitespace-nowrap">
          TepatBansos <span className="text-accent-bata">Dermayu</span>
        </span>
      </Link>

      <div className="space-y-5">
        <nav aria-label="Menu petugas" className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            {admin ? 'Ruang Kerja Admin' : 'Ruang Kerja Verifikator'}
          </p>
          {links.map(({ url, label, icon: Icon }) => {
            const active = path === url;
            return (
              <Link
                key={url}
                href={url}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active ? 'bg-lumbung text-white' : 'text-secondary hover:bg-paper hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-hairline pt-4 space-y-1">
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Tautan Publik
          </p>
          {publicLinks.map(({ url, label, icon: Icon }) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-secondary hover:bg-paper hover:text-ink transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
            </a>
          ))}
        </div>
      </div>

      <div className="mt-auto border-t border-hairline pt-5 text-sm">
        <strong className="block text-ink">{user.name}</strong>
        <p className="mt-0.5 text-xs text-secondary">{admin ? 'Admin Dinas Sosial' : 'Petugas Verifikator'}</p>
        {user.kecamatan && <p className="text-xs text-lumbung font-semibold mt-0.5">Kec. {user.kecamatan.nama}</p>}
        {error && (
          <p role="alert" className="mt-2 text-xs text-status-danger-text">
            {error}
          </p>
        )}
        <motion.button
          type="button"
          whileTap={reduced || loggingOut ? undefined : { scale: 0.97 }}
          disabled={loggingOut}
          data-loading={loggingOut ? 'true' : undefined}
          className="danger-outline-btn mt-4 w-full inline-flex items-center justify-center gap-2"
          onClick={logout}
        >
          {loggingOut ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" /> : <LogOut className="w-4 h-4 shrink-0" />}
          <span>Keluar</span>
        </motion.button>
      </div>
    </div>
  );

  return (
    <div className="portal staff lg:pl-[256px]">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[256px] border-r border-hairline bg-bg-surface lg:block">
        {desktopSidebar}
      </aside>

      {/* Mobile Strict Single-Row 64px Header + Spring Drawer */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-bg-surface/95 backdrop-blur-md lg:hidden">
        <div className="flex h-16 flex-nowrap items-center justify-between gap-2 px-3.5 sm:px-6">
          <Link
            href={homeHref}
            className="flex min-w-0 shrink items-center gap-2 text-[15px] sm:text-lg font-extrabold tracking-tight text-lumbung"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lumbung text-white shadow-xs shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="truncate whitespace-nowrap">
              TepatBansos <span className="text-accent-bata">Dermayu</span>
            </span>
          </Link>

          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            aria-controls="staff-mobile-drawer"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1.5 min-h-[40px] px-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap ${
              open
                ? 'border-lumbung bg-lumbung text-white shadow-xs'
                : 'border-border-strong bg-bg-surface text-ink hover:bg-paper'
            }`}
          >
            {open ? <X className="w-4 h-4 shrink-0" /> : <Menu className="w-4 h-4 shrink-0" />}
            <span>{open ? 'Tutup' : 'Menu'}</span>
          </motion.button>
        </div>

        <AnimatePresence>
          {open && (
            <>
              <motion.div
                key="staff-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.18 }}
                className="fixed inset-x-0 top-16 bottom-0 z-30 bg-ink/30 backdrop-blur-[2px]"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />
              <motion.nav
                id="staff-mobile-drawer"
                key="staff-drawer"
                aria-label="Menu petugas"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={
                  reduced
                    ? { duration: 0.1 }
                    : { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }
                }
                className="absolute inset-x-0 top-16 z-40 border-b border-hairline bg-bg-surface px-4 pb-5 pt-3 shadow-xl"
              >
                <div className="space-y-1.5">
                  <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    {admin ? 'Ruang Kerja Admin' : 'Ruang Kerja Verifikator'}
                  </p>
                  {links.map(({ url, label, desc, icon: Icon }) => {
                    const active = path === url;
                    return (
                      <Link
                        key={url}
                        href={url}
                        onClick={() => setOpen(false)}
                        className={`flex items-center gap-3 rounded-2xl p-3 transition-colors ${
                          active
                            ? 'bg-lumbung text-white'
                            : 'hover:bg-paper text-ink'
                        }`}
                      >
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                            active
                              ? 'bg-white/15 text-white'
                              : 'bg-paper border border-hairline text-lumbung'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold leading-tight">{label}</p>
                          <p className={`text-xs truncate mt-0.5 ${active ? 'text-white/80' : 'text-secondary'}`}>{desc}</p>
                        </div>
                      </Link>
                    );
                  })}

                  <div className="mt-3 pt-3 border-t border-hairline space-y-1">
                    <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      Tautan Publik (Tab Baru)
                    </p>
                    {publicLinks.map(({ url, label, icon: Icon }) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-secondary hover:bg-paper hover:text-ink transition-colors"
                      >
                        <span className="inline-flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0 text-lumbung" />
                          <span className="truncate">{label}</span>
                        </span>
                        <ArrowUpRight className="w-4 h-4 shrink-0 text-ink-muted" />
                      </a>
                    ))}
                  </div>
                </div>

                {/* Staff Profile & Logout */}
                <div className="mt-3 pt-3 border-t border-hairline flex items-center justify-between gap-3 px-1">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink truncate">{user.name}</p>
                    <p className="text-xs text-secondary truncate">
                      {admin ? 'Admin Dinas Sosial' : `Verifikator · Kec. ${user.kecamatan?.nama ?? '-'}`}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={reduced || loggingOut ? undefined : { scale: 0.96 }}
                    disabled={loggingOut}
                    data-loading={loggingOut ? 'true' : undefined}
                    onClick={logout}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border-[1.5px] border-[#991B1B] text-xs font-bold transition-colors whitespace-nowrap ${
                      loggingOut
                        ? 'bg-[#991B1B] text-white cursor-wait'
                        : 'bg-bg-surface text-[#991B1B] hover:bg-[#991B1B] hover:text-white active:bg-[#991B1B] active:text-white'
                    }`}
                  >
                    {loggingOut ? <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" /> : <LogOut className="w-3.5 h-3.5 shrink-0" />}
                    <span>Keluar</span>
                  </motion.button>
                </div>
              </motion.nav>
            </>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:p-8">
        <div>
          <p className="kicker">
            {admin ? 'Admin Dinas · Kabupaten Indramayu' : `Petugas Lapangan · Kec. ${user.kecamatan?.nama ?? 'Tanpa wilayah'}`}
          </p>
          <h1>{title}</h1>
        </div>
        {children}
      </main>
    </div>
  );
}
