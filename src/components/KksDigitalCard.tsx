'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Wifi,
  X,
} from 'lucide-react';

interface KksDigitalCardProps {
  kpmId: number;
  nama: string;
  nomorKartu: string;
  kecamatan: string;
  statusKartu: string;
  desil: number;
  saldoPangan: number;
  saldoPendidikan: number;
  saldoKesehatan: number;
  qrToken?: string;
}

const PROD_ORIGIN = 'https://tepatbansos-indramayu.vercel.app';
const rp = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

function buildKasirPath(nomorKartu: string, qrToken?: string) {
  const params = new URLSearchParams();
  params.set('kartu', nomorKartu);
  if (qrToken) params.set('sig', qrToken);
  return `/kasir?${params.toString()}`;
}

function buildAbsoluteKasirUrl(nomorKartu: string, qrToken?: string) {
  const path = buildKasirPath(nomorKartu, qrToken);
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return `${window.location.origin}${path}`;
  }
  return `${PROD_ORIGIN}${path}`;
}

function RealQrSvg({
  value,
  className,
  label,
}: {
  value: string;
  className?: string;
  label: string;
}) {
  const { size, pathD } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const margin = 2;
    const total = count + margin * 2;
    const segments: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.modules.get(r, c)) {
          segments.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return { size: total, pathD: segments.join('') };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label={label}
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      <path d={pathD} fill="#0D261C" />
    </svg>
  );
}

export function KksDigitalCard({
  kpmId,
  nama,
  nomorKartu,
  kecamatan,
  statusKartu,
  desil,
  saldoPangan,
  saldoPendidikan,
  saldoKesehatan,
  qrToken,
}: KksDigitalCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const frozen = statusKartu === 'DIBEKUKAN';

  const kasirPath = useMemo(() => buildKasirPath(nomorKartu, qrToken), [nomorKartu, qrToken]);
  const kasirUrl = useMemo(() => buildAbsoluteKasirUrl(nomorKartu, qrToken), [nomorKartu, qrToken]);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 5, ry: x * 6 });
  };

  const copyKasirLink = async () => {
    try {
      await navigator.clipboard.writeText(kasirUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  return (
    <>
      <div
        onMouseMove={onMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        className={`relative rounded-2xl overflow-hidden text-white select-none transition-transform duration-200 ease-out border ${
          frozen ? 'bg-[#7F1D1D] border-[#991B1B]' : 'bg-[#163A2B] border-[#21523E]'
        }`}
        style={{
          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          boxShadow: 'var(--shadow-kks)',
        }}
      >
        {/* Crisp subtle geometric architectural grid (Zero AI-Slop radial/linear gradients) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id={`kks-grid-${kpmId}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#kks-grid-${kpmId})`} />
        </svg>

        <div className="relative p-5 space-y-4">
          {/* Top Row: Brand + Solid Brass Chip + Crisp Solid Status Pill */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-white/75">
                Kartu KKS Digital · Indramayu
              </p>
              <div className="mt-2.5 flex items-center gap-2.5">
                {/* Solid Matte Brass EMV Chip */}
                <div className="w-9 h-7 rounded-md border border-[#E6C77A] bg-[#D4AF62] flex items-center justify-center shrink-0">
                  <div className="w-5 h-3.5 border border-[#7C5E21]/55 rounded-[2px]" />
                </div>
                <Wifi className="w-4 h-4 text-white/60 rotate-90 shrink-0" />
                <span className="text-[11px] font-semibold text-white/80 whitespace-nowrap">Desil {desil}</span>
              </div>
            </div>

            <span
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide shadow-sm bg-white ${
                frozen ? 'text-[#8C2318]' : 'text-[#163A2B]'
              }`}
            >
              {frozen ? (
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              {frozen ? 'DIBEKUKAN' : 'AKTIF'}
            </span>
          </div>

          {/* Holder & Card Number */}
          <div className="space-y-0.5">
            <p className="text-lg font-bold tracking-tight text-white truncate">{nama}</p>
            <p className="font-mono text-xs sm:text-sm tracking-[0.14em] text-white/85 whitespace-nowrap">
              {nomorKartu}
            </p>
          </div>

          {/* 3 Locked Wallets */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-white/70">Pangan</p>
              <p className="font-mono text-xs sm:text-sm font-bold text-white whitespace-nowrap mt-0.5">
                {rp(saldoPangan)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-white/70">Pendidikan</p>
              <p className="font-mono text-xs sm:text-sm font-bold text-white whitespace-nowrap mt-0.5">
                {rp(saldoPendidikan)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-white/70">Kesehatan</p>
              <p className="font-mono text-xs sm:text-sm font-bold text-white whitespace-nowrap mt-0.5">
                {rp(saldoKesehatan)}
              </p>
            </div>
          </div>

          {/* Bottom Row: Kecamatan + Real Scannable ISO QR Code */}
          <div className="flex items-end justify-between gap-3 pt-1">
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-semibold text-white/85 truncate">Kec. {kecamatan}</p>
              <p className="text-[10px] text-white/70 inline-flex items-center gap-1">
                {frozen ? (
                  <>
                    <ShieldAlert className="w-3 h-3 text-[#FCA5A5] shrink-0" />
                    <span>Saldo dikunci otomatis oleh sistem pengawasan</span>
                  </>
                ) : (
                  <span>4 Gerbang Proteksi · Pindai QR untuk Kasir</span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              title="Perbesar QR Kartu KKS atau buka Terminal Kasir /kasir"
              aria-label={`Perbesar QR Kartu KKS ${nomorKartu}`}
              className="group relative rounded-lg bg-white p-1 shadow-sm shrink-0 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RealQrSvg
                value={kasirUrl}
                className="w-16 h-16 block rounded-[4px]"
                label={`QR Asli Kartu KKS ${nomorKartu}`}
              />
              <span className="pointer-events-none absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#163A2B] text-white border border-white shadow-xs opacity-90 group-hover:opacity-100">
                <Maximize2 className="w-2.5 h-2.5" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Action Bar beneath card: Scan QR or Open /kasir directly */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-bg-surface px-3.5 py-2.5 text-xs">
        <span className="text-secondary font-medium">QR Asli Terverifikasi · Siap dipindai kamera HP</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1 font-bold text-ink hover:text-lumbung transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Perbesar QR
          </button>
          <span className="text-hairline">|</span>
          <Link
            href={kasirPath}
            className="inline-flex items-center gap-1 font-bold text-lumbung hover:underline whitespace-nowrap"
          >
            Buka Kasir
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Enlarged Scannable QR Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`QR Kartu KKS ${nama}`}
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-hairline bg-bg-surface p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-accent-bata">
                  QR Code Standar ISO · Kasir e-Warong
                </p>
                <h3 className="text-base font-extrabold text-ink truncate mt-0.5">{nama}</h3>
                <p className="font-mono text-xs text-secondary">{nomorKartu}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Tutup modal QR"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-paper text-secondary hover:text-ink transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-hairline bg-paper p-5">
              <RealQrSvg
                value={kasirUrl}
                className="w-56 h-56 block rounded-xl border border-hairline bg-white shadow-xs"
                label={`QR Besar Kartu KKS ${nomorKartu}`}
              />
              <p className="mt-3 text-center text-xs text-secondary leading-relaxed">
                Arahkan kamera HP ke QR di atas untuk membuka Terminal Kasir <span className="font-mono font-semibold text-ink">/kasir</span> dan menguji transaksi 4 Gerbang secara langsung.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                href={kasirPath}
                className="btn-tactile flex-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover px-4 py-2 text-xs font-bold text-white whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                Buka Halaman /kasir
              </Link>
              <button
                type="button"
                onClick={copyKasirLink}
                className="outline-btn btn-tactile inline-flex min-h-[42px] items-center justify-center gap-1.5 text-xs whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                {copied ? 'Tautan Tersalin' : 'Salin Tautan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
