'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  Type,
  X,
} from 'lucide-react';
import './portal.css';

export type Area = {
  id: number;
  nama: string;
  latitude: number;
  longitude: number;
  totalKK: number;
  prioritasUtama: number;
  rataRataSkor: number;
};

type Peta = {
  data: Area[];
  daftarKecamatan: Pick<Area, 'id' | 'nama'>[];
  kpi: {
    anomali: number;
    diblokir: number;
    kartuAktif: number;
    totalKK: number;
    prioritasUtama: number;
    totalKecamatan: number;
    sanggahAktif: number;
  };
};

export const mono = 'font-mono tabular-nums';
export const score = (n: number) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Silakan coba lagi.');

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...options }).catch(() => {
    throw new Error('Koneksi terputus. Periksa jaringan Anda.');
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.error || 'Layanan belum tersedia. Coba lagi nanti.');
  return body;
}

// Cache klien ringan (60 detik) agar perpindahan Beranda <-> Peta <-> Sanggah instan tanpa tunggu ulang
let petaCache: { data: Peta; ts: number } | null = null;
const PETA_TTL_MS = 60_000;

export function usePeta() {
  const fresh = petaCache && Date.now() - petaCache.ts < PETA_TTL_MS ? petaCache.data : undefined;
  const [peta, setPeta] = useState<Peta | undefined>(fresh);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (petaCache && Date.now() - petaCache.ts < PETA_TTL_MS && attempt === 0) {
      setPeta(petaCache.data);
      return;
    }
    const controller = new AbortController();
    fetch('/api/public/peta', { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body) throw new Error(body?.error || 'Gagal memuat data kecamatan.');
        return body as Peta;
      })
      .then((data) => {
        petaCache = { data, ts: Date.now() };
        setPeta(data);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const notice = failed ? (
    <p role="alert">
      Data kecamatan gagal dimuat.{' '}
      <button
        type="button"
        className="action"
        onClick={() => {
          setFailed(false);
          retry(attempt + 1);
        }}
      >
        Coba lagi
      </button>
    </p>
  ) : !peta ? (
    <div
      className="civic-card flex flex-col sm:flex-row items-center justify-center gap-3.5 p-6 text-center sm:text-left"
      role="status"
      aria-label="Memuat data 31 kecamatan"
    >
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-hairline bg-paper text-lumbung shrink-0">
        <Loader2 className="h-4 w-4 animate-spin" />
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-ink">Menyiapkan data 31 kecamatan Indramayu…</p>
        <p className="text-xs text-secondary">Menyelaraskan sebaran keluarga penerima dan prioritas.</p>
      </div>
    </div>
  ) : !peta.data.length ? (
    <p>Belum ada data kecamatan.</p>
  ) : null;
  return { peta, notice };
}

const SOLID_STAMPS = new Set(['DIBEKUKAN', 'ANOMALI', 'SURVEY_DRIFT', 'INKLUSI_ERROR', 'DIBLOKIR']);

export function Badge({ value, label }: { value: string; label?: string }) {
  const text = label ?? value.toLowerCase().replaceAll('_', ' ');
  if (SOLID_STAMPS.has(value)) {
    const extra = value === 'SURVEY_DRIFT' ? 'warn-solid' : '';
    return <span className={`stamp-solid whitespace-nowrap ${extra}`}>{text}</span>;
  }
  const tone = ['DITOLAK', 'TIDAK_LAYAK'].includes(value)
    ? 'denied'
    : value === 'PRIORITAS_UTAMA'
      ? 'danger'
      : ['LAYAK', 'TERVERIFIKASI', 'SELESAI', 'AKTIF', 'DISETUJUI'].includes(value)
        ? 'ok'
        : ['BARU', 'DIPROSES', 'MENUNGGU', 'PERLU_VERIFIKASI'].includes(value)
          ? 'warn'
          : 'neutral';
  return <span className={`stamp ${tone} capitalize whitespace-nowrap`}>{text}</span>;
}

const NAV_ITEMS = [
  {
    href: '/',
    label: 'Cek Status',
    mobileLabel: 'Cek Status Bansos',
    desc: 'Cari penerima dengan NIK atau nama',
    icon: Search,
    highlight: false,
  },
  {
    href: '/peta',
    label: 'Peta Wilayah',
    mobileLabel: 'Peta Wilayah',
    desc: 'Sebaran bantuan 31 kecamatan',
    icon: MapPin,
    highlight: false,
  },
  {
    href: '/sanggah',
    label: 'Usul & Sanggah',
    mobileLabel: 'Usul & Sanggah',
    desc: 'Laporkan data yang tidak sesuai',
    icon: MessageSquarePlus,
    highlight: false,
  },
  {
    href: '/verifikasi-audit',
    label: 'Keamanan Data',
    mobileLabel: 'Keamanan Data',
    desc: 'Cek keaslian & riwayat catatan',
    icon: ShieldCheck,
    highlight: true,
  },
] as const;

type StaffSession = {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'VERIFIKATOR' | 'MERCHANT';
  kecamatanId: number | null;
};

let cachedStaffSession: StaffSession | null | undefined = undefined;

function useStaffSession() {
  const pathname = usePathname();
  const [staff, setStaff] = useState<StaffSession | null>(cachedStaffSession ?? null);
  const [resolved, setResolved] = useState<boolean>(cachedStaffSession !== undefined);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return null;
        const body = await res.json().catch(() => null);
        return (body?.user as StaffSession | undefined) ?? null;
      })
      .then((user) => {
        cachedStaffSession = user;
        setStaff(user);
        setResolved(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          cachedStaffSession = null;
          setStaff(null);
          setResolved(true);
        }
      });
    return () => controller.abort();
  }, [pathname]);

  return { staff, resolved };
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const reduced = useReducedMotion();
  const { staff, resolved: sessionResolved } = useStaffSession();
  const dashboardHref = staff?.role === 'ADMIN' ? '/admin' : staff?.role === 'MERCHANT' ? '/kasir' : '/verifikator';
  const dashboardLabel = staff?.role === 'ADMIN' ? 'Dashboard Admin' : staff?.role === 'MERCHANT' ? 'Terminal Kasir' : 'Dashboard Verifikator';

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dermayu_large_text') === '1';
      setLargeText(saved);
      document.documentElement.dataset.largeText = saved ? 'true' : 'false';
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function toggleLargeText() {
    const next = !largeText;
    setLargeText(next);
    document.documentElement.dataset.largeText = next ? 'true' : 'false';
    try {
      localStorage.setItem('dermayu_large_text', next ? '1' : '0');
    } catch {}
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // tetap lanjutkan keluar ke halaman login
    }
    if (!reduced) {
      document.body.style.transition = 'opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)';
      document.body.style.opacity = '0';
      await new Promise((r) => window.setTimeout(r, 150));
    }
    window.location.replace('/login');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-bg-surface/95 backdrop-blur-md">
      {/* Strict single-row 64px header — never wraps on 360px */}
      <div className="mx-auto flex h-16 max-w-7xl flex-nowrap items-center justify-between gap-2 px-3.5 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 shrink items-center gap-2 text-[15px] sm:text-xl font-extrabold tracking-tight text-lumbung"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lumbung text-white shadow-xs shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span className="truncate whitespace-nowrap">
            TepatBansos <span className="text-accent-bata">Dermayu</span>
          </span>
        </Link>

        {/* Mobile menu trigger (single compact button on right) */}
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.96 }}
          className={`lg:hidden inline-flex shrink-0 items-center gap-1.5 min-h-[40px] px-3.5 rounded-2xl border-[1.5px] text-sm font-semibold transition-all whitespace-nowrap shadow-xs ${
            open
              ? 'border-lumbung bg-lumbung text-white'
              : 'border-border-strong bg-bg-surface text-ink hover:bg-paper'
          }`}
          aria-controls="mobile-nav-drawer"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="w-4 h-4 shrink-0" /> : <Menu className="w-4 h-4 shrink-0" />}
          <span>{open ? 'Tutup' : 'Menu'}</span>
        </motion.button>

        {/* Desktop horizontal nav with active page highlight */}
        <nav aria-label="Layanan publik" className="hidden lg:flex items-center gap-2 text-sm font-semibold">
          {NAV_ITEMS.map(({ href, label, icon: Icon, highlight }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-lumbung font-extrabold after:absolute after:inset-x-2.5 after:-bottom-[13px] after:h-[2.5px] after:rounded-full after:bg-lumbung'
                    : highlight
                      ? 'text-ink font-bold hover:text-lumbung'
                      : 'text-secondary hover:text-lumbung'
                }`}
              >
                {highlight && <Icon className="w-4 h-4 shrink-0" />}
                {label}
              </Link>
            );
          })}
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={toggleLargeText}
            aria-pressed={largeText}
            title="Perbesar teks untuk kemudahan baca"
            className={`ml-1 inline-flex min-h-[38px] items-center gap-1 px-3 rounded-xl border-[1.5px] text-xs font-bold whitespace-nowrap transition-all ${
              largeText
                ? 'bg-lumbung text-white border-lumbung shadow-xs'
                : 'bg-paper text-ink border-hairline hover:border-border-strong'
            }`}
          >
            <Type className="w-3.5 h-3.5 shrink-0" />
            Aa+
          </motion.button>
          {!sessionResolved ? (
            <div className="ml-1 h-[42px] w-[142px] rounded-xl bg-paper border border-hairline" aria-hidden="true" />
          ) : staff ? (
            <div className="ml-1 inline-flex items-center gap-1.5">
              <Link
                className="primary !min-h-[42px] !py-2 !px-3.5 !text-sm inline-flex items-center gap-2 whitespace-nowrap"
                href={dashboardHref}
                title={`Masuk sebagai ${staff.name}`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-300 shrink-0" aria-hidden="true" />
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                {dashboardLabel}
              </Link>
              <motion.button
                type="button"
                whileTap={reduced || loggingOut ? undefined : { scale: 0.97 }}
                onClick={handleLogout}
                disabled={loggingOut}
                data-loading={loggingOut ? 'true' : undefined}
                title="Keluar dari akun aktif"
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#991B1B] px-3.5 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
                  loggingOut
                    ? 'bg-[#991B1B] text-white cursor-wait'
                    : 'bg-bg-surface text-[#991B1B] hover:bg-[#991B1B] hover:text-white active:bg-[#991B1B] active:text-white'
                }`}
              >
                {loggingOut ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" /> : <LogOut className="w-4 h-4 shrink-0" />}
                <span>Keluar</span>
              </motion.button>
            </div>
          ) : (
            <Link
              className="primary ml-1 !min-h-[42px] !py-2 !px-4 !text-sm"
              href="/login"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              Masuk Petugas
            </Link>
          )}
        </nav>
      </div>

      {/* Spring-Animated Mobile Drawer with Active Page State */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="nav-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.18 }}
              className="fixed inset-x-0 top-16 bottom-0 z-30 bg-ink/30 backdrop-blur-[2px] lg:hidden"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.nav
              id="mobile-nav-drawer"
              key="nav-drawer"
              aria-label="Menu layanan publik"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={
                reduced
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }
              }
              className="absolute inset-x-0 top-16 z-40 border-b border-hairline bg-bg-surface px-4 pb-5 pt-3 shadow-xl lg:hidden"
            >
              <div className="space-y-1.5">
                {NAV_ITEMS.map(({ href, mobileLabel, desc, icon: Icon, highlight }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 rounded-2xl p-3 transition-colors active:scale-[0.99] ${
                        active
                          ? 'bg-paper border-[1.5px] border-lumbung text-lumbung'
                          : highlight
                            ? 'bg-paper/80 border border-hairline text-ink'
                            : 'hover:bg-paper text-ink'
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                          active || highlight
                            ? 'bg-lumbung text-white'
                            : 'bg-paper border border-hairline text-lumbung'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold leading-tight">{mobileLabel}</p>
                          {active && (
                            <span className="rounded-full bg-lumbung px-2 py-0.5 text-[10px] font-bold text-white">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-secondary truncate mt-0.5">{desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Accessibility Text Size Toggle inside Drawer */}
              <div className="mt-3 pt-3 border-t border-hairline flex items-center justify-between gap-3 px-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-paper border border-hairline text-ink shrink-0">
                    <Type className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink leading-tight">Ukuran Teks Besar</p>
                    <p className="text-xs text-secondary">Lebih nyaman dibaca di layar HP</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={largeText}
                  onClick={toggleLargeText}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                    largeText
                      ? 'bg-lumbung border-lumbung'
                      : 'bg-bg-subtle border-border-strong'
                  }`}
                >
                  <span className="sr-only">Aktifkan teks besar</span>
                  <motion.span
                    layout
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 35 }}
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs ${
                      largeText ? 'ml-6' : 'ml-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Staff Login / Active Session CTA */}
              <div className="mt-4 space-y-2">
                {staff ? (
                  <>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-paper px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-lumbung truncate">
                        <span className="h-2 w-2 rounded-full bg-lumbung shrink-0" aria-hidden="true" />
                        <span className="truncate">Aktif: {staff.name}</span>
                      </span>
                      <span className="rounded-full bg-lumbung px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                        {staff.role}
                      </span>
                    </div>
                    <Link
                      href={dashboardHref}
                      onClick={() => setOpen(false)}
                      className="primary flex w-full !min-h-[48px] items-center justify-center gap-2 text-sm font-bold"
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0" />
                      {dashboardLabel}
                    </Link>
                    <motion.button
                      type="button"
                      whileTap={reduced || loggingOut ? undefined : { scale: 0.98 }}
                      onClick={handleLogout}
                      disabled={loggingOut}
                      data-loading={loggingOut ? 'true' : undefined}
                      className={`flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl border-[1.5px] border-[#991B1B] px-4 py-2.5 text-sm font-bold transition-colors whitespace-nowrap ${
                        loggingOut
                          ? 'bg-[#991B1B] text-white cursor-wait'
                          : 'bg-bg-surface text-[#991B1B] hover:bg-[#991B1B] hover:text-white active:bg-[#991B1B] active:text-white'
                      }`}
                    >
                      {loggingOut ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" /> : <LogOut className="w-4 h-4 shrink-0" />}
                      <span>Keluar Akun</span>
                    </motion.button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="primary flex w-full !min-h-[48px] items-center justify-center gap-2 text-sm font-bold"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    Masuk Petugas
                  </Link>
                )}
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}

export function PortalFooter() {
  const { staff } = useStaffSession();
  const staffHref = staff
    ? staff.role === 'ADMIN'
      ? '/admin'
      : staff.role === 'MERCHANT'
        ? '/kasir'
        : '/verifikator'
    : '/login';
  const staffLabel = staff
    ? staff.role === 'ADMIN'
      ? 'Dashboard Admin'
      : staff.role === 'MERCHANT'
        ? 'Terminal Kasir'
        : 'Dashboard Verifikator'
    : 'Portal Petugas';

  return (
    <footer className="mt-10 border-t border-hairline bg-bg-surface py-8 text-xs text-secondary">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-bold text-ink text-sm">
            TepatBansos <span className="text-accent-bata">Dermayu</span>
          </p>
          <p>Layanan Transparansi Bansos Kabupaten Indramayu · Acuan DTSEN 2026</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-semibold">
          <Link href="/" className="hover:text-lumbung">Cek Status</Link>
          <Link href="/peta" className="hover:text-lumbung">Peta Wilayah</Link>
          <Link href="/sanggah" className="hover:text-lumbung">Usul &amp; Sanggah</Link>
          <Link href="/verifikasi-audit" className="text-lumbung hover:underline">Keamanan Data</Link>
          <Link href={staffHref} className="hover:text-lumbung">{staffLabel}</Link>
        </div>
      </div>
    </footer>
  );
}
