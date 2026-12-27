'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  QrCode,
  Receipt,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { GateCheckResult } from '@/lib/kartu';
import { Badge, mono, Navbar, PortalFooter } from '@/app/_portal/common';
import { QrScannerPanel } from '@/components/QrScannerPanel';
import { showToast } from '@/components/ToastProvider';

type KasirCard = {
  id: number;
  namaKepalaKeluarga: string;
  nomorKartuPKH: string | null;
  statusKartu: string;
  desil: number;
  saldoPangan: number;
  saldoPendidikan: number;
  saldoKesehatan: number;
  kecamatan: { nama: string; latitude: number; longitude: number };
};

type KasirRecentTx = {
  id: string;
  merchantName: string;
  mccCode: string;
  nominal: number;
  status: string;
  alasanBlokir: string | null;
  distanceKm: number | null;
  buktiFotoData?: string | null;
  createdAt: string;
};

type SampleCard = {
  nama: string;
  nomorKartu: string;
  desil: number;
  kecamatan: string;
  sig: string;
};

type SessionUser = {
  name: string;
  email: string;
  role: 'ADMIN' | 'VERIFIKATOR' | 'MERCHANT';
};

type MerchantSession = {
  name: string;
  email: string;
  merchantName: string;
  merchantMcc: string;
  merchantLat: number | null;
  merchantLng: number | null;
  kecamatan: string;
};

const QUICK_NOMINALS = [50_000, 100_000, 150_000, 200_000];

const rp = (n: number) => `Rp${n.toLocaleString('id-ID')}`;
const tanggal = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});

async function compressImageFile(file: File): Promise<{ dataUrl: string; sizeKb: number }> {
  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Gagal membaca gambar')));
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Berkas bukan gambar yang valid'));
    el.src = bitmapUrl;
  });

  const encode = (maxWidth: number, quality: number) => {
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  let dataUrl = encode(960, 0.76);
  if (dataUrl.length > 210_000) {
    dataUrl = encode(720, 0.58);
  }
  if (dataUrl.length > 235_000) {
    dataUrl = encode(540, 0.48);
  }
  const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
  return { dataUrl, sizeKb: Math.max(1, Math.round(approxBytes / 1024)) };
}

export default function KasirClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();

  const [kartuParam, setKartuParam] = useState(searchParams.get('kartu')?.trim() ?? '');
  const [sigParam, setSigParam] = useState(searchParams.get('sig')?.trim() ?? '');

  useEffect(() => {
    setKartuParam(searchParams.get('kartu')?.trim() ?? '');
    setSigParam(searchParams.get('sig')?.trim() ?? '');
  }, [searchParams]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [card, setCard] = useState<KasirCard | null>(null);
  const [recentTx, setRecentTx] = useState<KasirRecentTx[]>([]);
  const [samples, setSamples] = useState<SampleCard[]>([]);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [merchantSession, setMerchantSession] = useState<MerchantSession | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [loggingOutKasir, setLoggingOutKasir] = useState(false);

  const [nominal, setNominal] = useState<number>(100_000);
  const [itemNote, setItemNote] = useState<string>('Beras 5 kg + Minyak Goreng 2L');
  const [buktiFotoName, setBuktiFotoName] = useState<string>('');
  const [buktiFotoPreview, setBuktiFotoPreview] = useState<string>('');
  const [buktiFotoKb, setBuktiFotoKb] = useState<number>(0);
  const [photoModal, setPhotoModal] = useState<{ src: string; title: string; subtitle: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    approved: boolean;
    alasanBlokir: string | null;
    distanceKm: number | null;
    merchantName: string;
    mccCode: string;
    nominal: number;
    buktiFotoData?: string | null;
    gates: GateCheckResult[];
  } | null>(null);

  const currentKasirPath =
    kartuParam && sigParam
      ? `/kasir?kartu=${encodeURIComponent(kartuParam)}&sig=${encodeURIComponent(sigParam)}`
      : '/kasir';

  const loadKasir = useCallback(async (k: string, s: string) => {
    setLoading(true);
    setError('');
    try {
      const url =
        k && s
          ? `/api/public/kasir?kartu=${encodeURIComponent(k)}&sig=${encodeURIComponent(s)}`
          : '/api/public/kasir';
      const res = await fetch(url, { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) {
        setCard(null);
        setError(body.error || 'Gagal memverifikasi QR Kartu KKS.');
        return;
      }
      setSessionUser(body.sessionUser ?? null);
      setMerchantSession(body.merchantSession ?? null);
      if (body.mode === 'verified_qr') {
        setCard(body.card);
        setRecentTx(body.recentTx ?? []);
        setSamples([]);
      } else {
        setCard(null);
        setRecentTx([]);
        setSamples(body.samples ?? []);
      }
    } catch {
      setError('Tidak dapat terhubung ke server validasi kasir.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKasir(kartuParam, sigParam);
  }, [kartuParam, sigParam, loadKasir]);

  const handleQrDecoded = useCallback(
    (newKartu: string, newSig: string) => {
      setShowScanner(false);
      setLastResult(null);
      setKartuParam(newKartu);
      setSigParam(newSig);
      const nextUrl = `/kasir?kartu=${encodeURIComponent(newKartu)}&sig=${encodeURIComponent(newSig)}`;
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', nextUrl);
      }
      showToast(`QR Kartu KKS ${newKartu} terbaca. Memuat data kartu…`, 'ok');
    },
    [],
  );

  const handleSwitchToMerchant = async () => {
    setSwitchingRole(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // tetap lanjutkan ke halaman login
    }
    window.location.href = `/login?next=${encodeURIComponent(currentKasirPath)}`;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Unggah berkas foto (JPG/PNG/WebP) untuk bukti serah-terima.', 'error');
      return;
    }
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file);
      setBuktiFotoName(file.name);
      setBuktiFotoPreview(dataUrl);
      setBuktiFotoKb(sizeKb);
    } catch {
      showToast('Gagal memproses foto. Coba pilih foto JPG atau PNG lain.', 'error');
    }
  };

  const clearPhoto = () => {
    setBuktiFotoName('');
    setBuktiFotoPreview('');
    setBuktiFotoKb(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card || !kartuParam || !sigParam || !merchantSession) return;
    if (!Number.isFinite(nominal) || nominal < 1000 || nominal > 5_000_000) {
      showToast('Nominal transaksi harus antara Rp1.000 hingga Rp5.000.000.', 'error');
      return;
    }
    if (!buktiFotoPreview) {
      showToast('Bukti foto serah-terima wajib diunggah sebelum memproses transaksi.', 'error');
      return;
    }

    setSubmitting(true);
    setLastResult(null);
    try {
      const res = await fetch('/api/public/kasir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kartu: kartuParam,
          sig: sigParam,
          nominal: Math.round(nominal),
          ...(itemNote.trim() ? { itemNote: itemNote.trim() } : {}),
          ...(buktiFotoName ? { buktiFotoNama: buktiFotoName } : {}),
          ...(buktiFotoPreview ? { buktiFotoData: buktiFotoPreview } : {}),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        showToast(body.error || 'Transaksi gagal diproses.', 'error');
        return;
      }

      if (body.card) setCard(body.card);
      if (body.recentTx) setRecentTx(body.recentTx);

      const evalData = body.evaluation as {
        approved: boolean;
        alasanBlokir: string | null;
        distanceKm: number | null;
        gates: GateCheckResult[];
      };

      setLastResult({
        approved: evalData.approved,
        alasanBlokir: evalData.alasanBlokir,
        distanceKm: evalData.distanceKm,
        merchantName: body.data?.merchantName ?? merchantSession.merchantName,
        mccCode: merchantSession.merchantMcc,
        nominal: Math.round(nominal),
        buktiFotoData: body.data?.buktiFotoData ?? null,
        gates: evalData.gates ?? [],
      });
      clearPhoto();

      if (evalData.approved) {
        showToast('Transaksi disetujui dan tercatat real-time di Dashboard Admin.', 'ok');
      } else {
        showToast('Transaksi diblokir otomatis oleh sistem 4 Gerbang.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server validasi 4 Gerbang.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const wrongRole = Boolean(sessionUser && sessionUser.role !== 'MERCHANT');
  const isGuest = !sessionUser;

  return (
    <div className="portal min-h-screen flex flex-col bg-paper text-ink">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-6 sm:py-8 space-y-5">
        {/* Header Bar */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-lumbung hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Portal Warga
            </Link>
            <div className="flex items-center gap-2">
              {merchantSession && card && (
                <button
                  type="button"
                  onClick={() => setShowScanner((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-bg-surface px-2.5 py-0.5 text-[11px] font-bold text-ink hover:border-lumbung whitespace-nowrap"
                >
                  <ScanLine className="w-3 h-3 text-lumbung shrink-0" />
                  {showScanner ? 'Tutup Pemindai' : 'Pindai Kartu Lain'}
                </button>
              )}
              {card && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-lumbung px-2.5 py-0.5 text-[11px] font-bold text-white whitespace-nowrap">
                  <QrCode className="w-3 h-3 shrink-0" />
                  QR Terverifikasi
                </span>
              )}
            </div>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-bata pt-1">
            Terminal Kasir Mitra · e-Warong, Minimarket &amp; Apotek Resmi
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Kasir Kartu KKS Digital
          </h1>
          <p className="text-xs sm:text-sm text-secondary leading-relaxed">
            Akses eksklusif kasir mitra resmi terdaftar (MCC 5411, 5942, 5912). Pindai QR Kartu KKS langsung dari kamera di halaman ini untuk memproses belanja kebutuhan pokok.
          </p>
        </div>

        {loading ? (
          <section
            role="status"
            className="civic-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-hairline bg-paper text-lumbung">
              <Loader2 className="h-5 w-5 animate-spin" />
            </span>
            <p className="text-sm font-bold text-ink">Memeriksa Sesi Kasir &amp; Verifikasi QR…</p>
          </section>
        ) : error ? (
          <section role="alert" className="civic-card p-5 space-y-3 border-l-4 border-l-status-danger-text">
            <div className="flex items-start gap-2.5 text-status-danger-text">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-extrabold">QR Kartu KKS Tidak Valid</h2>
                <p className="text-xs sm:text-sm text-secondary">{error}</p>
              </div>
            </div>
            <Link
              href="/kasir"
              className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
            >
              Kembali ke Terminal Kasir
            </Link>
          </section>
        ) : wrongRole && sessionUser ? (
          /* ROLE GATE 1: Logged in as ADMIN or VERIFIKATOR (Strictly Blocked from POS) */
          <section
            role="alert"
            className="civic-card p-5 space-y-4 border-l-4 border-l-status-danger-text"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-status-danger-border bg-paper text-status-danger-text shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </span>
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-status-danger-text">
                  Pemisahan Peran Aktif · Akses Kasir Dibatasi
                </p>
                <h2 className="text-base font-extrabold text-ink">
                  Anda Sedang Masuk sebagai{' '}
                  {sessionUser.role === 'ADMIN' ? 'Admin Dinas Sosial' : 'Petugas Verifikator'}
                </h2>
                <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                  Akun <strong>{sessionUser.name}</strong> hanya berwenang memantau dan memverifikasi data, tidak berwenang memotong saldo Kartu KKS warga. Keluar terlebih dahulu dan masuk memakai akun <strong>Kasir Mitra Merchant</strong> untuk memproses belanja.
                </p>
              </div>
            </div>

            {card && (
              <div className="rounded-xl border border-hairline bg-paper p-3 text-xs space-y-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                  Kartu KKS Terpindai (Tersimpan untuk Transaksi)
                </span>
                <p className="font-extrabold text-ink text-sm">{card.namaKepalaKeluarga}</p>
                <p className={`${mono} text-secondary`}>
                  {card.nomorKartuPKH} · Kec. {card.kecamatan.nama} · Status {card.statusKartu}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => void handleSwitchToMerchant()}
                className="primary btn-tactile flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] text-xs sm:text-sm font-bold"
              >
                {switchingRole ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    Mengalihkan ke Login Kasir…
                  </>
                ) : (
                  <>
                    <LogOut className="w-4 h-4 shrink-0" />
                    Keluar &amp; Masuk sebagai Kasir Mitra
                  </>
                )}
              </button>
              <Link
                href={sessionUser.role === 'ADMIN' ? '/admin/pengawasan' : '/verifikator'}
                className="outline-btn btn-tactile inline-flex items-center justify-center gap-1.5 min-h-[46px] text-xs sm:text-sm font-bold"
              >
                Kembali ke Dashboard {sessionUser.role === 'ADMIN' ? 'Admin' : 'Verifikator'}
              </Link>
            </div>
          </section>
        ) : isGuest ? (
          /* ROLE GATE 2: Guest / Unauthenticated (Strictly Requires MERCHANT Login) */
          <section className="civic-card p-5 space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-paper text-lumbung shrink-0">
                <Lock className="w-5 h-5" />
              </span>
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-lumbung">
                  Verifikasi Identitas Merchant Diperlukan
                </p>
                <h2 className="text-base font-extrabold text-ink">
                  Masuk sebagai Kasir Mitra Resmi
                </h2>
                <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                  Demi keamanan dana warga, pemotongan saldo Kartu KKS hanya dapat diproses oleh kasir mitra resmi (e-Warong, Indomaret Mitra, atau Apotek Desa) yang telah masuk dengan akun terdaftar.
                </p>
              </div>
            </div>

            {card && (
              <div className="rounded-xl border border-lumbung bg-paper p-3.5 text-xs space-y-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-lumbung">
                  QR Kartu KKS Terverifikasi
                </span>
                <p className="font-extrabold text-ink text-sm">{card.namaKepalaKeluarga}</p>
                <p className={`${mono} text-secondary`}>
                  {card.nomorKartuPKH} · Kec. {card.kecamatan.nama} · Status {card.statusKartu}
                </p>
              </div>
            )}

            <Link
              href={`/login?next=${encodeURIComponent(currentKasirPath)}`}
              className="primary btn-tactile w-full inline-flex items-center justify-center gap-2 min-h-[48px] text-sm font-bold"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              Masuk sebagai Kasir Mitra
            </Link>
          </section>
        ) : (
          /* AUTHENTICATED MERCHANT WORKSPACE */
          <>
            {/* Locked Merchant Terminal Identity Banner */}
            {merchantSession && (
              <section className="civic-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                      Identitas Terminal Kasir (Terkunci Server)
                    </p>
                    <p className="text-sm font-extrabold text-ink flex items-center gap-1.5 mt-0.5">
                      <Store className="w-4 h-4 text-lumbung shrink-0" />
                      <span className="truncate">{merchantSession.merchantName}</span>
                    </p>
                    <p className="text-xs text-secondary mt-0.5">
                      Kasir: {merchantSession.name} · Kec. {merchantSession.kecamatan}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-paper px-2 py-1 text-[11px] font-bold text-lumbung whitespace-nowrap">
                      <Lock className="w-3 h-3" />
                      Terkunci
                    </span>
                    <span className={`${mono} text-[11px] font-bold text-secondary whitespace-nowrap`}>
                      MCC {merchantSession.merchantMcc}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2 text-[11px] text-secondary">
                  <span>Kode MCC &amp; GPS terminal dikunci dari akun merchant resmi.</span>
                  <button
                    type="button"
                    disabled={loggingOutKasir}
                    data-loading={loggingOutKasir ? 'true' : undefined}
                    onClick={async () => {
                      if (loggingOutKasir) return;
                      setLoggingOutKasir(true);
                      try {
                        await fetch('/api/auth/logout', { method: 'POST' });
                      } catch {
                        // tetap lanjutkan keluar
                      }
                      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                        document.body.style.transition = 'opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)';
                        document.body.style.opacity = '0';
                        await new Promise((r) => window.setTimeout(r, 150));
                      }
                      window.location.replace('/login');
                    }}
                    className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#991B1B] px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      loggingOutKasir
                        ? 'bg-[#991B1B] text-white cursor-wait'
                        : 'bg-bg-surface text-[#991B1B] hover:bg-[#991B1B] hover:text-white active:bg-[#991B1B] active:text-white'
                    }`}
                  >
                    {loggingOutKasir ? <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" /> : <LogOut className="w-3.5 h-3.5 shrink-0" />}
                    <span>Keluar Kasir</span>
                  </button>
                </div>
              </section>
            )}

            {/* In-App QR Scanner Panel (shown by default when no card loaded, or toggled via button) */}
            {(!card || showScanner) && (
              <QrScannerPanel
                onDecoded={handleQrDecoded}
                onClose={card ? () => setShowScanner(false) : undefined}
                compact={Boolean(card)}
              />
            )}

            {!card ? (
              /* Quick-test sample cards for judges without printed QR */
              samples.length > 0 && (
                <section className="civic-card p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-ink">
                      Atau Pilih Kartu KKS Terverifikasi (Uji Cepat Juri)
                    </h2>
                    <p className="text-xs text-secondary mt-0.5">
                      Jalur uji cepat demo juri untuk komputer tanpa kamera/QR tercetak. Di lapangan, kasir wajib memindai QR fisik Kartu KKS milik warga.
                    </p>
                  </div>
                  <div className="space-y-2">
                    {samples.map((s) => (
                      <button
                        key={s.nomorKartu}
                        type="button"
                        onClick={() =>
                          router.push(
                            `/kasir?kartu=${encodeURIComponent(s.nomorKartu)}&sig=${encodeURIComponent(s.sig)}`,
                          )
                        }
                        className="btn-tactile w-full flex items-center justify-between gap-3 rounded-xl border border-hairline bg-paper hover:border-lumbung px-4 py-3 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink truncate">{s.nama}</p>
                          <p className={`${mono} text-xs text-secondary`}>
                            {s.nomorKartu} · Kec. {s.kecamatan}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-lumbung px-2.5 py-1 text-xs font-bold text-white whitespace-nowrap">
                          Buka Kartu
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )
            ) : (
              <>
                {/* Live KKS Card Summary */}
                <section
                  className={`rounded-2xl border p-4 sm:p-5 text-white space-y-3.5 ${
                    card.statusKartu === 'DIBEKUKAN'
                      ? 'bg-[#7F1D1D] border-[#991B1B]'
                      : 'bg-[#163A2B] border-[#21523E]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75 inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" />
                        Kartu KKS Terpindai · Desil {card.desil}
                      </p>
                      <h2 className="text-lg font-extrabold tracking-tight truncate mt-0.5">
                        {card.namaKepalaKeluarga}
                      </h2>
                      <p className={`${mono} text-xs text-white/85`}>
                        {card.nomorKartuPKH} · Kec. {card.kecamatan.nama}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap ${
                        card.statusKartu === 'DIBEKUKAN' ? 'text-[#8C2318]' : 'text-[#163A2B]'
                      }`}
                    >
                      {card.statusKartu}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-white/70">Pangan</p>
                      <p className={`${mono} text-xs sm:text-sm font-bold mt-0.5`}>{rp(card.saldoPangan)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-white/70">Pendidikan</p>
                      <p className={`${mono} text-xs sm:text-sm font-bold mt-0.5`}>{rp(card.saldoPendidikan)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-white/70">Kesehatan</p>
                      <p className={`${mono} text-xs sm:text-sm font-bold mt-0.5`}>{rp(card.saldoKesehatan)}</p>
                    </div>
                  </div>
                </section>

                {/* POS Transaction Form */}
                <form onSubmit={handleSubmit} className="civic-card p-5 space-y-5">
                  <div className="space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-secondary block">
                      1. Nominal &amp; Rincian Barang
                    </span>
                    <label className="block">
                      Nominal Belanja (Rp)
                      <input
                        type="number"
                        min={1000}
                        max={5000000}
                        step={1}
                        required
                        value={nominal}
                        onChange={(e) => setNominal(Number(e.target.value))}
                        className={`${mono} text-base font-bold`}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_NOMINALS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setNominal(amt)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${mono} ${
                            nominal === amt
                              ? 'border-lumbung bg-lumbung text-white'
                              : 'border-hairline bg-paper text-ink hover:border-lumbung'
                          }`}
                        >
                          {rp(amt)}
                        </button>
                      ))}
                    </div>
                    <label className="block">
                      Catatan Barang Serah-Terima (Opsional)
                      <input
                        type="text"
                        maxLength={120}
                        placeholder="Contoh: Beras 10 kg, Minyak Goreng 2L"
                        value={itemNote}
                        onChange={(e) => setItemNote(e.target.value)}
                      />
                    </label>
                  </div>

                  {/* Step 2: Handover Photo Proof */}
                  <div className="space-y-2 border-t border-hairline pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                        2. Bukti Foto Serah-Terima (Anti-Kolusi)
                      </span>
                      <span className="text-[11px] font-bold text-accent-bata whitespace-nowrap shrink-0">Wajib</span>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileChange}
                      className="hidden"
                      aria-label="Unggah foto bukti serah-terima barang"
                    />

                    {buktiFotoPreview ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-paper p-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={buktiFotoPreview}
                            alt="Pratinjau bukti serah-terima"
                            className="h-12 w-12 rounded-lg object-cover border border-hairline shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink truncate">{buktiFotoName}</p>
                            <p className="text-[11px] text-lumbung font-semibold">
                              Terkompresi {buktiFotoKb} KB · Siap disimpan ke audit
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={clearPhoto}
                          aria-label="Hapus foto bukti"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-status-danger-border bg-bg-surface text-status-danger-text hover:bg-status-danger-bg hover:border-status-danger-text transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center justify-between gap-3 rounded-xl border border-dashed border-border-strong bg-paper/70 hover:border-lumbung px-4 py-3 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-hairline bg-bg-surface text-lumbung shrink-0">
                            <Camera className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink">Ambil / Pilih Foto Barang</p>
                            <p className="text-[11px] text-secondary truncate">
                              Membantu audit acak memastikan bukan rokok atau tarik tunai
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg border border-hairline bg-bg-surface px-2.5 py-1 text-[11px] font-bold text-ink">
                          Pilih Foto
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Location & Submit */}
                  <div className="space-y-3 border-t border-hairline pt-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-lumbung shrink-0" />
                        Koordinat Terminal:
                      </span>
                      <span className={`${mono} font-semibold text-ink`}>
                        {(merchantSession?.merchantLat ?? card.kecamatan.latitude).toFixed(4)},{' '}
                        {(merchantSession?.merchantLng ?? card.kecamatan.longitude).toFixed(4)}
                      </span>
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={reduced || submitting ? undefined : { scale: 0.98 }}
                      disabled={submitting}
                      className="primary w-full inline-flex items-center justify-center gap-2 min-h-[48px] text-sm font-bold"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          Memeriksa 4 Gerbang Proteksi…
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          Proses Transaksi 4 Gerbang
                        </>
                      )}
                    </motion.button>
                  </div>
                </form>

                {/* Instant Digital Receipt & 4-Gate Result */}
                {lastResult && (
                  <motion.section
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`civic-card p-5 space-y-4 border-l-4 ${
                      lastResult.approved ? 'border-l-lumbung' : 'border-l-status-danger-text'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {lastResult.approved ? (
                          <CheckCircle2 className="w-5 h-5 text-lumbung shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-5 h-5 text-status-danger-text shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-secondary inline-flex items-center gap-1">
                            <Receipt className="w-3 h-3" />
                            Struk Validasi 4 Gerbang
                          </p>
                          <h3 className="text-base font-extrabold text-ink mt-0.5">
                            {lastResult.approved
                              ? 'Transaksi Disetujui & Saldo Terpotong'
                              : 'Transaksi Diblokir Otomatis'}
                          </h3>
                        </div>
                      </div>
                      <Badge value={lastResult.approved ? 'DISETUJUI' : 'DIBLOKIR'} />
                    </div>

                    <div className="rounded-xl border border-hairline bg-paper p-3 text-xs space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-secondary shrink-0 whitespace-nowrap">Merchant</span>
                        <strong className="text-ink text-right min-w-0 break-words">{lastResult.merchantName}</strong>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-secondary shrink-0 whitespace-nowrap">Kode MCC · Jarak</span>
                        <strong className={`${mono} text-ink text-right min-w-0`}>
                          MCC {lastResult.mccCode} · {lastResult.distanceKm ?? 0} km
                        </strong>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-secondary shrink-0 whitespace-nowrap">Nominal</span>
                        <strong className={`${mono} text-ink text-right shrink-0 whitespace-nowrap`}>
                          {rp(lastResult.nominal)}
                        </strong>
                      </div>
                      {lastResult.buktiFotoData && (
                        <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-hairline">
                          <span className="text-secondary shrink-0 whitespace-nowrap">Bukti Foto</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPhotoModal({
                                src: lastResult.buktiFotoData!,
                                title: lastResult.merchantName,
                                subtitle: `MCC ${lastResult.mccCode} · ${rp(lastResult.nominal)}`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-bg-surface px-2.5 py-1 text-[11px] font-bold text-ink hover:border-lumbung transition-colors whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5 text-lumbung shrink-0" />
                            Lihat Bukti Foto
                          </button>
                        </div>
                      )}
                    </div>

                    {lastResult.alasanBlokir && (
                      <p className="text-xs font-semibold text-status-danger-text border-l-2 border-status-danger-text bg-paper pl-3 pr-2 py-1.5">
                        {lastResult.alasanBlokir}
                      </p>
                    )}

                    <ol className="space-y-2">
                      {lastResult.gates.map((g) => (
                        <li
                          key={g.gate}
                          className="rounded-xl border border-hairline bg-bg-surface p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-ink">
                              Gerbang {g.gate} · {g.nama}
                            </strong>
                            <Badge value={g.status === 'LOLOS' ? 'AKTIF' : 'DIBLOKIR'} label={g.status} />
                          </div>
                          <p className="mt-1 text-secondary">{g.detail}</p>
                        </li>
                      ))}
                    </ol>
                  </motion.section>
                )}

                {/* Recent Card Transactions */}
                <section className="civic-card overflow-hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
                    <h2 className="text-sm font-extrabold text-ink">Riwayat Terbaru Kartu Ini</h2>
                    <span className={`${mono} text-xs text-secondary`}>{recentTx.length} catatan</span>
                  </div>
                  {!recentTx.length ? (
                    <p className="p-5 text-xs text-secondary">Belum ada transaksi tercatat untuk kartu ini.</p>
                  ) : (
                    <ul className="divide-y divide-hairline">
                      {recentTx.map((t) => {
                        const blocked = t.status === 'DIBLOKIR';
                        return (
                          <li key={t.id} className="p-4 flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-paper shrink-0 ${
                                  blocked
                                    ? 'border-status-danger-border text-status-danger-text'
                                    : 'border-hairline text-lumbung'
                                }`}
                              >
                                {blocked ? <ShieldAlert className="w-4 h-4" /> : <Store className="w-4 h-4" />}
                              </span>
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-xs font-bold text-ink break-words">{t.merchantName}</p>
                                <p className={`${mono} text-[11px] text-secondary`}>
                                  MCC {t.mccCode} · {tanggal.format(new Date(t.createdAt))}
                                </p>
                                {t.buktiFotoData && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPhotoModal({
                                        src: t.buktiFotoData!,
                                        title: t.merchantName,
                                        subtitle: `MCC ${t.mccCode} · ${rp(t.nominal)} · ${tanggal.format(new Date(t.createdAt))}`,
                                      })
                                    }
                                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-paper px-2.5 py-1 text-[11px] font-bold text-ink hover:border-lumbung transition-colors whitespace-nowrap"
                                  >
                                    <Camera className="w-3.5 h-3.5 text-lumbung shrink-0" />
                                    Lihat Bukti Foto
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <strong className={`${mono} text-xs text-ink whitespace-nowrap`}>
                                {rp(t.nominal)}
                              </strong>
                              <Badge value={t.status} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </main>
      <PortalFooter />

      <AnimatePresence>
        {photoModal && (
          <motion.div
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPhotoModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Bukti Foto Serah-Terima Barang"
          >
            <motion.div
              initial={reduced ? false : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-hairline bg-bg-surface p-5 space-y-3.5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                    Bukti Foto Serah-Terima · Audit Anti-Kolusi
                  </p>
                  <h3 className="text-base font-bold text-ink break-words mt-0.5">{photoModal.title}</h3>
                  <p className={`${mono} text-xs text-secondary mt-0.5`}>{photoModal.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhotoModal(null)}
                  aria-label="Tutup modal bukti foto"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-hairline bg-paper text-ink hover:border-lumbung shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-hidden rounded-xl border border-hairline bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoModal.src}
                  alt="Bukti foto serah-terima barang"
                  className="w-full max-h-[65vh] object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
