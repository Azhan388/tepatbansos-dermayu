'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { formatAuditAction, formatRoleLabel } from '@/lib/audit-labels';
import { Navbar, PortalFooter } from '@/app/_portal/common';
import { showToast } from '@/components/ToastProvider';

interface VerifyAuditPayload {
  chain: {
    valid: boolean;
    totalBlocks: number;
    merkleRoot: string;
    brokenAtSequence: number | null;
    reason: string | null;
  };
  anchors: Array<{
    id: string;
    merkleRoot: string;
    totalBlocks: number;
    networkName: string;
    txHash: string;
    blockNumber: string | null;
    explorerUrl: string;
    anchoredBy: string;
    createdAt: string;
  }>;
  latestOnChainVerification: {
    status: 'MATCH' | 'MISMATCH' | 'NOT_FOUND' | 'RPC_ERROR';
    verified: boolean;
    txHash: string;
    explorerUrl: string;
    onChainMerkleRoot: string | null;
    onChainBlocks: number | null;
    blockNumber: string | null;
    detail: string;
  } | null;
  onChainMatch?: {
    status: 'MATCHED' | 'STALE' | 'UNANCHORED' | 'BROKEN' | 'RPC_ERROR';
    headline: string;
    detail: string;
    newBlocksSinceAnchor: number;
    dbMerkleRoot: string;
    dbTotalBlocks: number;
    onChainMerkleRoot: string | null;
    onChainBlocks: number | null;
    txHash: string | null;
    blockNumber: string | null;
    explorerUrl: string | null;
  };
  relayer: {
    configured: boolean;
    address: string | null;
    funded: boolean;
    network: string;
    chainId: number;
  };
  recentBlocks: Array<{
    id: string;
    sequence: number;
    createdAt: string;
    actorRole: string;
    aksi: string;
    isAnomali: boolean;
    alasan: string;
    blockHash: string;
    prevHash: string;
    anchorTxHash: string | null;
  }>;
  checkedAt: string;
}

export default function VerifikasiAuditPage() {
  const [data, setData] = useState<VerifyAuditPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showTechnical, setShowTechnical] = useState(false);
  const [showBlockHashes, setShowBlockHashes] = useState(false);
  const reduced = useReducedMotion();

  const load = async (manual = false) => {
    setLoading(true);
    try {
      const res = await fetch('/api/public/verify-audit', { cache: 'no-store' });
      if (res.ok) {
        const payload = (await res.json()) as VerifyAuditPayload;
        setData(payload);
        if (manual) {
          showToast('Pemeriksaan keaslian data selesai diperbarui.', 'ok');
        }
      } else if (manual) {
        showToast('Gagal memeriksa data saat ini. Coba lagi sebentar.', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
  }, []);

  const copyRoot = async () => {
    if (!data?.chain.merkleRoot) return;
    await navigator.clipboard.writeText(data.chain.merkleRoot);
    setCopied(true);
    showToast('Merkle Root SHA-256 disalin ke clipboard.', 'info');
    setTimeout(() => setCopied(false), 1800);
  };

  const matchStatus = data?.onChainMatch?.status ?? (data?.latestOnChainVerification?.verified ? 'MATCHED' : 'UNANCHORED');

  return (
    <div className="portal min-h-screen flex flex-col bg-paper text-ink">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-7 space-y-6">
        {/* Layer 1 Plain-Language Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-lumbung hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Beranda
            </Link>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-bata pt-1">
              Verifikasi Otomatis 1-Klik · Tanpa Masuk Akun
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Keamanan &amp; Keaslian Data
            </h1>
            <p className="text-sm text-secondary max-w-2xl leading-relaxed">
              Sistem mencocokkan sidik jari catatan bansos di database langsung ke jaringan publik Base Sepolia secara otomatis tanpa perlu salin hash manual.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={reduced || loading ? undefined : { scale: 0.97 }}
            onClick={() => void load(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover text-white text-sm font-semibold whitespace-nowrap shadow-xs disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Memeriksa…' : 'Uji Ulang Sekarang'}
          </motion.button>
        </div>

        {loading && !data ? (
          <section
            role="status"
            aria-live="polite"
            className="civic-card flex flex-col items-center justify-center gap-4 px-6 py-12 text-center"
          >
            <div className="relative flex h-16 w-16 items-center justify-center">
              {!reduced && (
                <motion.span
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-hairline border-t-lumbung border-r-accent-bata"
                />
              )}
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-lumbung text-white shadow-xs">
                <ShieldCheck className="w-6 h-6" />
              </span>
            </div>
            <div className="max-w-sm space-y-1">
              <p className="text-base font-extrabold text-ink">Mencocokkan Data ke Base Sepolia…</p>
              <p className="text-xs text-secondary leading-relaxed">
                Memeriksa keutuhan rantai catatan lokal dan membandingkan Merkle Root dengan transaksi blockchain publik.
              </p>
            </div>
          </section>
        ) : data ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
            className="space-y-6"
          >
            {/* Hero Auto-Verify Banner: Solid Editorial White Surface + 4px Left Accent Bar */}
            <section
              className={`civic-card p-5 sm:p-6 space-y-4 border-l-4 ${
                matchStatus === 'MATCHED'
                  ? 'border-l-lumbung'
                  : matchStatus === 'BROKEN'
                    ? 'border-l-status-danger-text'
                    : matchStatus === 'STALE'
                      ? 'border-l-status-warn-text'
                      : 'border-l-border-strong'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-ink">
                  {matchStatus === 'MATCHED' ? (
                    <CheckCircle2 className="w-5 h-5 text-status-ok-text shrink-0" />
                  ) : matchStatus === 'BROKEN' ? (
                    <ShieldAlert className="w-5 h-5 text-status-danger-text shrink-0" />
                  ) : matchStatus === 'STALE' ? (
                    <AlertTriangle className="w-5 h-5 text-status-warn-text shrink-0" />
                  ) : (
                    <Clock className="w-5 h-5 text-secondary shrink-0" />
                  )}
                  Hasil Pencocokan Otomatis Base Sepolia
                </span>
                <span
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                    matchStatus === 'MATCHED'
                      ? 'bg-lumbung text-white border-lumbung'
                      : matchStatus === 'BROKEN'
                        ? 'bg-status-danger-text text-white border-status-danger-text'
                        : matchStatus === 'STALE'
                          ? 'bg-status-warn-text text-white border-status-warn-text'
                          : 'bg-paper text-secondary border-hairline'
                  }`}
                >
                  {matchStatus === 'MATCHED'
                    ? 'COCOK 100%'
                    : matchStatus === 'BROKEN'
                      ? 'TIDAK COCOK'
                      : matchStatus === 'STALE'
                        ? 'ADA PERUBAHAN BARU'
                        : matchStatus === 'RPC_ERROR'
                          ? 'RPC SIBUK'
                          : 'BELUM DIKUNCI'}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
                {data.onChainMatch?.headline ?? 'Status Verifikasi Publik'}
              </h2>
              <p className="text-sm text-ink/85 leading-relaxed">
                {data.onChainMatch?.detail ??
                  'Catatan lokal siap dicocokkan otomatis dengan jaringan publik Base Sepolia.'}
              </p>

              {data.onChainMatch?.explorerUrl && (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <a
                    href={data.onChainMatch.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-lumbung hover:bg-brand-lumbung-hover text-xs sm:text-sm font-bold text-white shadow-xs whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    Buka Transaksi Asli di BaseScan
                  </a>
                  {data.onChainMatch.txHash && data.onChainMatch.txHash.startsWith('0x') && (
                    <a
                      href={`https://base-sepolia.blockscout.com/tx/${data.onChainMatch.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="outline-btn btn-tactile inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      Buka di Blockscout
                    </a>
                  )}
                  {data.onChainMatch.blockNumber && (
                    <span className="font-mono text-xs font-semibold text-secondary">
                      Blok #{data.onChainMatch.blockNumber} · {data.onChainMatch.onChainBlocks ?? data.chain.totalBlocks} catatan
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Layer 1: Two Clear Human-Friendly Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Card 1: Keutuhan Catatan Data */}
              <div className="civic-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                    1. Keutuhan Catatan Lokal
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                      data.chain.valid
                        ? 'bg-bg-surface text-lumbung border-hairline'
                        : 'bg-status-danger-text text-white border-status-danger-text'
                    }`}
                  >
                    {data.chain.valid ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                    {data.chain.valid ? `${data.chain.totalBlocks} Catatan Valid` : `Putus #${data.chain.brokenAtSequence}`}
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-ink">
                  {data.chain.valid ? 'Semua Catatan Utuh & Aman' : 'Terdeteksi Perubahan Tidak Sah'}
                </h3>

                <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                  {data.chain.valid
                    ? 'Setiap perubahan survei, buka NIK, dan pembekuan kartu saling mengunci otomatis. Tidak ada catatan yang bisa dihapus diam-diam.'
                    : data.chain.reason || 'Ada ketidaksesuaian pada urutan catatan yang perlu diperiksa segera.'}
                </p>
              </div>

              {/* Card 2: Privasi Warga */}
              <div className="civic-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                    2. Perlindungan Privasi (UU PDP)
                  </span>
                  <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border bg-bg-surface text-ink border-hairline">
                    <Lock className="w-3.5 h-3.5 text-lumbung" />
                    Nol NIK On-Chain
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-ink">Data Pribadi Warga Tetap Terlindungi</h3>

                <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                  Hanya 1 sidik jari digital (32-byte) yang dikirim ke Base Sepolia. Nama, alamat, dan NIK 16 digit warga tidak pernah dipublikasikan ke blockchain.
                </p>
              </div>
            </div>

            {/* Layer 2: Collapsible Technical Proof Drawer for Auditors / Judges */}
            <section className="civic-card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTechnical((v) => !v)}
                aria-expanded={showTechnical}
                className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-paper/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-paper border border-hairline text-lumbung shrink-0">
                    <Lock className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">Lihat Bukti Teknis (Auditor &amp; Juri)</p>
                    <p className="text-xs text-secondary truncate">
                      Perbandingan Merkle Root DB vs Base Sepolia &amp; alamat relayer
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-secondary shrink-0 transition-transform duration-200 ${
                    showTechnical ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {showTechnical && (
                  <motion.div
                    initial={reduced ? { opacity: 1 } : { height: 0, opacity: 0 }}
                    animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: reduced ? 0 : 0.22 }}
                    className="overflow-hidden border-t border-hairline bg-paper/60"
                  >
                    <div className="p-5 space-y-3.5">
                      <div className="rounded-xl bg-bg-surface border border-hairline p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                            Merkle Root Database Lokal (SHA-256)
                          </span>
                          <button
                            type="button"
                            onClick={copyRoot}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-lumbung hover:underline whitespace-nowrap"
                          >
                            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied ? 'Tersalin' : 'Salin'}
                          </button>
                        </div>
                        <p className="font-mono text-xs text-ink break-all">{data.chain.merkleRoot}</p>
                      </div>

                      {data.onChainMatch?.onChainMerkleRoot && (
                        <div className="rounded-xl bg-bg-surface border border-hairline p-3.5 space-y-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block">
                            Merkle Root On-Chain (Base Sepolia RPC)
                          </span>
                          <p className="font-mono text-xs text-lumbung font-semibold break-all">
                            {data.onChainMatch.onChainMerkleRoot}
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-bg-surface border border-hairline p-3.5 space-y-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block">
                            Jaringan Blockchain
                          </span>
                          <p className="text-xs font-bold text-ink">
                            {data.relayer.network} (Chain ID {data.relayer.chainId})
                          </p>
                          <p className="text-[11px] text-secondary">
                            Verifikasi otomatis via panggilan RPC `eth_getTransactionByHash`.
                          </p>
                        </div>

                        {data.relayer.address && (
                          <div className="rounded-xl bg-bg-surface border border-hairline p-3.5 space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block">
                              Alamat Relayer Resmi
                            </span>
                            <p className="font-mono text-xs text-ink break-all">{data.relayer.address}</p>
                          </div>
                        )}
                      </div>

                      {data.latestOnChainVerification?.txHash && (
                        <div className="rounded-xl bg-bg-surface border border-hairline p-3.5 space-y-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block">
                            Transaction Hash Terbaru
                          </span>
                          <p className="font-mono text-xs text-ink break-all">
                            {data.latestOnChainVerification.txHash}
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* Public Sanitized Activity Log */}
            <section className="civic-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-ink">Riwayat Perubahan Data Terbaru</h2>
                  <p className="text-xs text-secondary mt-0.5">
                    12 aktivitas terbaru yang terkunci otomatis, tanpa menampilkan NIK atau identitas pribadi.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBlockHashes((v) => !v)}
                    className="outline-btn btn-tactile text-xs whitespace-nowrap"
                  >
                    {showBlockHashes ? 'Sembunyikan Kode Segel' : 'Tampilkan Kode Segel (Auditor)'}
                  </button>
                  <span className="font-mono text-xs text-secondary whitespace-nowrap">
                    {new Date(data.checkedAt).toLocaleTimeString('id-ID')} WIB
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {data.recentBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-hairline bg-paper/65 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-lumbung text-white whitespace-nowrap">
                          #{b.sequence}
                        </span>
                        <span className="text-xs font-bold text-ink">{formatAuditAction(b.aksi)}</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-bg-subtle text-secondary whitespace-nowrap">
                          {formatRoleLabel(b.actorRole)}
                        </span>
                      </div>
                      {b.isAnomali && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-status-danger-text text-white border border-status-danger-text whitespace-nowrap">
                          ANOMALI
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-secondary leading-relaxed">{b.alasan}</p>
                    {showBlockHashes && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-ink-muted pt-1.5 border-t border-hairline/70">
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="w-3 h-3 shrink-0" />
                          Segel: {b.blockHash.slice(0, 14)}…
                        </span>
                        <span>Sebelumnya: {b.prevHash.slice(0, 12)}…</span>
                        {b.anchorTxHash && b.anchorTxHash.startsWith('0x') && (
                          <>
                            <a
                              href={`https://sepolia.basescan.org/tx/${b.anchorTxHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-lumbung font-semibold hover:underline inline-flex items-center gap-1"
                            >
                              BaseScan <ExternalLink className="w-3 h-3" />
                            </a>
                            <a
                              href={`https://base-sepolia.blockscout.com/tx/${b.anchorTxHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-lumbung font-semibold hover:underline inline-flex items-center gap-1"
                            >
                              Blockscout <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </motion.div>
        ) : (
          <div className="civic-card p-6 text-center text-sm text-secondary">
            Gagal memuat data pemeriksaan. Coba muat ulang halaman.
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
