'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Blocks,
  Camera,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { formatAuditAction, formatRoleLabel } from '@/lib/audit-labels';
import type { GateCheckResult } from '@/lib/kartu';
import type { AnchorReceipt, LedgerVerificationResult } from '@/lib/ledger';
import type { pengawasan } from '@/lib/pengawasan';
import { KksDigitalCard } from '@/components/KksDigitalCard';
import { SearchableSelect } from '@/components/SearchableSelect';
import { showToast } from '@/components/ToastProvider';
import { Badge, message, mono, request } from '../../_portal/common';
import { HoldToConfirmButton, OdometerNumber, SlidingTabs } from '../../_portal/motion';
import { useSave } from '../../_staff/frame';

type Data = Awaited<ReturnType<typeof pengawasan>>;

type OnChainAnchorRecord = {
  id: string;
  merkleRoot: string;
  totalBlocks: number;
  chainId: number;
  network?: string;
  networkName?: string;
  txHash: string;
  explorerUrl: string;
  relayerAddress: string;
  blockNumber: string | null;
  status: string;
  createdAt: string;
};

type OnChainStatusPayload = {
  relayer: {
    configured: boolean;
    address: string | null;
    balanceEth: string | null;
    network: string;
    chainId: number;
    explorerBase: string;
  };
  anchors: OnChainAnchorRecord[];
};

type SessionRecord = {
  id: string;
  jti: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  user?: {
    name: string;
    email: string;
    role: string;
  };
};

type LoginAttemptRecord = {
  id: string;
  email: string;
  ipAddress: string | null;
  success: boolean;
  reason: string | null;
  createdAt: string;
};

const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;
const tanggal = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});

const roleLabel = formatRoleLabel;

const SWITCH_TEST_PRESETS = [
  {
    id: 'atm',
    label: 'Tarik Tunai ATM / Agen (MCC 6011)',
    desc: 'Meniru mesin ATM atau agen tarik tunai yang mencoba mencairkan saldo bansos.',
    mccCode: '6011',
    merchantName: 'ATM Tarik Tunai Tanpa Belanja',
    nominal: 250_000,
    offsetLat: 0.01,
    offsetLng: 0.01,
  },
  {
    id: 'judol',
    label: 'Top-Up Judi Online (MCC 7995)',
    desc: 'Meniru payment gateway ilegal; pada jaringan live otomatis membekukan kartu (pada sandbox kartu produksi tetap aman).',
    mccCode: '7995',
    merchantName: 'PG-Slot88 Gateway (Judi Online)',
    nominal: 200_000,
    fixedLat: -6.1751,
    fixedLng: 106.865,
  },
  {
    id: 'geo',
    label: 'Merchant Luar Wilayah >25 km',
    desc: 'Simulasi QRIS bodong/penyamaran toko sembako (MCC 5411) lintas kota di Jakarta (~158 km) di luar radius KPM.',
    mccCode: '5411',
    merchantName: 'Gateway Online Lintas Kota (Jakarta)',
    nominal: 120_000,
    fixedLat: -6.1751,
    fixedLng: 106.865,
  },
] as const;

export default function Monitor({
  audit,
  transaksi,
  kartu,
  ledgerStatus: initialLedger,
  initialSection = 'pos',
  hideSectionSwitcher = false,
}: Data & { initialSection?: 'pos' | 'audit' | 'switch'; hideSectionSwitcher?: boolean }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [kartuList, setKartuList] = useState(kartu);
  const [section, setSection] = useState<'pos' | 'audit' | 'switch'>(initialSection);
  const [anomaliOnly, setAnomaliOnly] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<number>(
    kartu.find((k) => k.statusKartu === 'AKTIF')?.id ?? kartu[0]?.id ?? 0,
  );
  const [mccCode, setMccCode] = useState('6011');
  const [merchantName, setMerchantName] = useState('ATM Tarik Tunai Tanpa Belanja');
  const [nominal, setNominal] = useState(250_000);
  const [merchantLat, setMerchantLat] = useState<string>('');
  const [merchantLng, setMerchantLng] = useState<string>('');
  const [lastGates, setLastGates] = useState<GateCheckResult[] | null>(null);
  const [lastApproved, setLastApproved] = useState<boolean | null>(null);
  const [posBusy, setPosBusy] = useState(false);
  const [photoModal, setPhotoModal] = useState<{ src: string; merchant: string; penerima: string; meta: string } | null>(null);

  const [ledger, setLedger] = useState<LedgerVerificationResult>(initialLedger);
  const [receipt, setReceipt] = useState<AnchorReceipt | null>(null);
  const [ledgerBusy, setLedgerBusy] = useState(false);

  // Layer 2 Progressive Disclosure toggles
  const [showTechProof, setShowTechProof] = useState(false);
  const [showChainTech, setShowChainTech] = useState(false);
  const [showAuditHashes, setShowAuditHashes] = useState(false);

  // Invisible Web3 On-Chain Anchoring state
  const [onChain, setOnChain] = useState<OnChainStatusPayload | null>(null);
  const [onChainBusy, setOnChainBusy] = useState(false);

  // Server-Side Sessions & Login Attempts state
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [attempts, setAttempts] = useState<LoginAttemptRecord[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const { save, busy, error, success, setSuccess, setError } = useSave();

  const activeSection = hideSectionSwitcher ? initialSection : section;
  const aktif = kartuList.filter((k) => k.statusKartu === 'AKTIF');
  const pilihan = kartuList.find((k) => k.id === selectedCardId);
  const flags = audit.filter((a) => a.isAnomali);
  const blokir = transaksi.filter((t) => t.status === 'DIBLOKIR');

  const balanceNum = onChain?.relayer.balanceEth != null ? Number(onChain.relayer.balanceEth) : null;
  const needsGas = Boolean(onChain?.relayer.configured) && balanceNum !== null && balanceNum <= 0;

  const loadAuditExtras = useCallback(async () => {
    // Load fast DB sessions independently so slow Base Sepolia RPC never blocks Sesi Aktif
    request<{ sessions: SessionRecord[]; attempts: LoginAttemptRecord[] }>('/api/admin/sessions')
      .then((sessRes) => {
        setSessions(sessRes.sessions ?? []);
        setAttempts(sessRes.attempts ?? []);
      })
      .catch(() => {
        // keep current state on transient error
      })
      .finally(() => {
        setSessionsLoaded(true);
      });

    request<OnChainStatusPayload>('/api/admin/anchor-onchain')
      .then((chainRes) => {
        setOnChain(chainRes);
      })
      .catch(() => {
        // keep current state on transient RPC error
      });
  }, []);

  useEffect(() => {
    if (activeSection === 'audit') {
      void loadAuditExtras();
    }
  }, [activeSection, loadAuditExtras]);

  function applyPreset(preset: (typeof SWITCH_TEST_PRESETS)[number]) {
    setMccCode(preset.mccCode);
    setMerchantName(preset.merchantName);
    setNominal(preset.nominal);
    if ('fixedLat' in preset) {
      setMerchantLat(String(preset.fixedLat));
      setMerchantLng(String(preset.fixedLng));
    } else if (pilihan) {
      setMerchantLat((pilihan.kecamatan.latitude + preset.offsetLat).toFixed(4));
      setMerchantLng((pilihan.kecamatan.longitude + preset.offsetLng).toFixed(4));
    }
    setSuccess('');
    setError('');
  }

  async function runPosValidation() {
    if (!pilihan) return;
    setPosBusy(true);
    setError('');
    setSuccess('');
    setLastGates(null);
    setLastApproved(null);
    try {
      const lat = merchantLat.trim() ? Number(merchantLat) : pilihan.kecamatan.latitude;
      const lng = merchantLng.trim() ? Number(merchantLng) : pilihan.kecamatan.longitude;
      const res = await request<{
        data: { status: string; alasanBlokir: string | null };
        evaluation: { approved: boolean; shouldFreeze: boolean; gates: GateCheckResult[]; alasanBlokir: string | null };
      }>('/api/admin/pos-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kpmId: pilihan.id,
          mccCode,
          merchantName,
          nominal: Number(nominal),
          merchantLat: Number.isFinite(lat) ? lat : null,
          merchantLng: Number.isFinite(lng) ? lng : null,
        }),
      });
      setLastGates(res.evaluation.gates);
      setLastApproved(res.evaluation.approved);
      if (res.evaluation.approved) {
        const okMsg = `SANDBOX DRY-RUN LOLOS · Sinyal ${merchantName} (${rupiah(nominal)}) lulus 4 Gerbang. Saldo warga & segel audit Base Sepolia tidak diubah.`;
        setSuccess(okMsg);
        showToast(okMsg, 'ok');
      } else {
        const blkMsg = `SANDBOX DRY-RUN DIBLOKIR · ${res.evaluation.alasanBlokir}${res.evaluation.shouldFreeze ? ' (Pada jaringan live, kartu langsung dibekukan otomatis).' : ''} Data produksi tetap aman.`;
        setError(blkMsg);
        showToast(blkMsg, 'error');
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setPosBusy(false);
    }
  }

  async function verifyChainNow() {
    setLedgerBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await request<{ data: LedgerVerificationResult }>('/api/admin/audit-verify');
      setLedger(res.data);
      if (res.data.valid) {
        const msg = `DATA UTUH · Seluruh ${res.data.totalBlocks} catatan audit lolos pemeriksaan keutuhan.`;
        setSuccess(msg);
        showToast(msg, 'ok');
      } else {
        setError(`PERINGATAN MANIPULASI · Catatan rusak di urutan #${res.data.brokenAtSequence}: ${res.data.reason}`);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setLedgerBusy(false);
    }
  }

  async function runLedgerAction(action: 'anchor' | 'tamper_demo' | 'restore_demo') {
    setLedgerBusy(true);
    setError('');
    setSuccess('');
    try {
      if (action === 'anchor') {
        const res = await request<{ data: { verification: LedgerVerificationResult; receipt: AnchorReceipt } }>(
          '/api/admin/audit-verify',
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) },
        );
        setLedger(res.data.verification);
        setReceipt(res.data.receipt);
        setSuccess(`Merkle Root berhasil di-anchor (${res.data.receipt.mode}).`);
      } else {
        const res = await request<{ data: LedgerVerificationResult }>('/api/admin/audit-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        setLedger(res.data);
        if (action === 'tamper_demo') {
          setShowTechProof(true);
          setError(
            `SIMULASI OKNUM TERDETEKSI · Catatan #${res.data.brokenAtSequence} diubah langsung di database tanpa segel resmi.`,
          );
        } else {
          setSuccess('Catatan audit dipulihkan ke kondisi utuh & tersegel ulang.');
        }
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setLedgerBusy(false);
    }
  }

  async function anchorToBaseSepolia() {
    setOnChainBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await request<{ anchor?: OnChainAnchorRecord; data?: OnChainAnchorRecord; message?: string }>(
        '/api/admin/anchor-onchain',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      );
      const tx = res.anchor?.txHash ?? res.data?.txHash ?? '';
      const anchorMsg = res.message || (tx ? `Berhasil dikunci ke Base Sepolia · Tx: ${tx.slice(0, 18)}…` : 'Berhasil dikunci ke Base Sepolia.');
      setSuccess(anchorMsg);
      showToast(anchorMsg, 'ok');
      await loadAuditExtras();
    } catch (e) {
      setError(message(e));
    } finally {
      setOnChainBusy(false);
    }
  }

  async function revokeSession(sessionId: string) {
    setError('');
    setSuccess('');
    try {
      await request('/api/admin/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      setSuccess('Sesi petugas berhasil dikeluarkan dari server.');
      showToast('Sesi petugas berhasil dikeluarkan dari server.', 'ok');
      await loadAuditExtras();
    } catch (e) {
      setError(message(e));
    }
  }

  const cardOptions = kartuList.map((k) => ({
    value: String(k.id),
    label: k.namaKepalaKeluarga,
    sublabel: `Kec. ${k.kecamatan.nama} · Desil ${k.desil}`,
    badge: k.statusKartu,
    badgeTone: (k.statusKartu === 'DIBEKUKAN' ? 'danger' : 'ok') as 'danger' | 'ok',
  }));

  return (
    <div className="min-w-0 space-y-5">
      {!hideSectionSwitcher && (
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
          <SlidingTabs<'pos' | 'audit' | 'switch'>
            layoutId="pengawasan-sub-pill"
            ariaLabel="Sub-bagian pengawasan"
            active={section}
            onChange={(next) => {
              setSection(next);
              setError('');
              setSuccess('');
            }}
            items={[
              { id: 'pos', label: 'Kartu KKS', count: aktif.length },
              { id: 'audit', label: 'Keamanan', count: audit.length },
              { id: 'switch', label: 'Uji Switch' },
            ]}
          />
          <div className="flex flex-wrap gap-4 text-xs text-secondary">
            <span>
              Anomali: <strong className={`${mono} text-accent-bata`}>{flags.length}</strong>
            </span>
            <span>
              Diblokir: <strong className={`${mono} text-[var(--civic-denied)]`}>{blokir.length}</strong>
            </span>
          </div>
        </div>
      )}

      {(busy || posBusy || ledgerBusy || onChainBusy || success || error) && (
        <div
          role={error ? 'alert' : 'status'}
          className={`rounded-2xl border p-4 text-sm font-semibold flex items-start gap-3 ${
            error
              ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
              : 'border-status-ok-border bg-status-ok-bg text-status-ok-text'
          }`}
        >
          {error ? (
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span className="min-w-0 break-words">{error || success || 'Memproses validasi sistem…'}</span>
        </div>
      )}

      {/* ==================== BAGIAN POS & KARTU KKS ==================== */}
      {activeSection === 'pos' && (
        <div className="space-y-6 min-w-0 max-w-full">
          <section className="civic-card p-5 sm:p-6">
            <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
              {/* Kolom Kiri: SearchableSelect + Kartu KKS Digital Realistis */}
              <div className="space-y-4 min-w-0">
                <SearchableSelect
                  id="select-kks-holder"
                  label="Pilih Penerima Kartu KKS Digital"
                  value={String(pilihan?.id ?? '')}
                  onChange={(val) => {
                    setSelectedCardId(Number(val));
                    setLastGates(null);
                    setLastApproved(null);
                  }}
                  options={cardOptions}
                  placeholder="Pilih penerima KKS..."
                  searchPlaceholder="Cari nama, kecamatan, atau status..."
                />

                {pilihan && (
                  <KksDigitalCard
                    kpmId={pilihan.id}
                    nama={pilihan.namaKepalaKeluarga}
                    nomorKartu={pilihan.nomorKartuPKH ?? `KKS-3212-0000-${String(pilihan.id).padStart(4, '0')}`}
                    kecamatan={pilihan.kecamatan.nama}
                    statusKartu={pilihan.statusKartu}
                    desil={pilihan.desil}
                    saldoPangan={pilihan.saldoPangan}
                    saldoPendidikan={pilihan.saldoPendidikan}
                    saldoKesehatan={pilihan.saldoKesehatan}
                    qrToken={pilihan.qrToken}
                  />
                )}

                {pilihan && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-paper p-3.5">
                    <span className="text-xs font-semibold text-secondary">Kontrol Darurat Kartu</span>
                    {pilihan.statusKartu === 'AKTIF' ? (
                      <HoldToConfirmButton
                        label="Tahan 1,2d · Bekukan Kartu"
                        holdingLabel="Membekukan…"
                        disabled={busy}
                        onConfirm={() =>
                          void save(
                            '/api/admin/pengawasan',
                            { kpmId: pilihan.id, statusKartu: 'DIBEKUKAN' },
                            `Kartu ${pilihan.namaKepalaKeluarga} dibekukan dan dicatat ke buku audit.`,
                          )
                        }
                      />
                    ) : (
                      <button
                        type="button"
                        className="outline-btn btn-tactile text-xs"
                        disabled={busy}
                        onClick={() =>
                          void save(
                            '/api/admin/pengawasan',
                            { kpmId: pilihan.id, statusKartu: 'AKTIF' },
                            `Kartu ${pilihan.namaKepalaKeluarga} diaktifkan kembali.`,
                          )
                        }
                      >
                        Aktifkan Kembali
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Kolom Kanan: Pusat Pengawasan Murni (Tanpa Form Belanja) */}
              <div className="space-y-4 min-w-0">
                <div>
                  <p className="kicker">Pengawasan Dinas Sosial · Pemisahan Peran</p>
                  <h2>Pusat Pengawasan Kartu KKS</h2>
                  <p className="mt-1.5 text-sm text-secondary leading-relaxed">
                    Admin Dinas Sosial memantau saldo, riwayat transaksi, dan bukti foto serah-terima secara real-time.
                    Pemotongan saldo hanya dilakukan oleh kasir mitra resmi (e-Warong, Indomaret Mitra, Toko Buku, Apotek)
                    setelah memindai QR Kartu KKS warga di Terminal Kasir.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-hairline bg-paper p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                      Transaksi Lolos
                    </span>
                    <p className={`${mono} mt-1 text-xl font-bold text-lumbung`}>
                      {transaksi.filter((t) => t.status === 'DISETUJUI').length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-hairline bg-paper p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                      Percobaan Diblokir
                    </span>
                    <p className={`${mono} mt-1 text-xl font-bold text-status-danger-text`}>
                      {blokir.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-hairline bg-paper p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                      Bukti Foto Audit
                    </span>
                    <p className={`${mono} mt-1 text-xl font-bold text-ink`}>
                      {transaksi.filter((t) => Boolean(t.buktiFotoData)).length}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-hairline bg-paper p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs uppercase tracking-wider text-ink">
                      Aturan 4 Gerbang Proteksi Aktif
                    </strong>
                    <Badge value="AKTIF" label="AKTIF 24/7" />
                  </div>
                  <ol className="grid gap-2 sm:grid-cols-2 text-xs text-secondary">
                    <li className="rounded-xl border border-hairline bg-bg-surface p-2.5">
                      <strong className="text-ink block">1. Status Kartu &amp; Plafon Kantong</strong>
                      Menolak debet jika kartu dibekukan atau saldo kantong Pangan/Pendidikan/Kesehatan tidak cukup.
                    </li>
                    <li className="rounded-xl border border-hairline bg-bg-surface p-2.5">
                      <strong className="text-ink block">2. Whitelist MCC &amp; Merchant Resmi</strong>
                      Hanya 5411, 5942, 5912 lewat mitra terdaftar Dinas; MCC 6011 &amp; 7995 diblokir keras.
                    </li>
                    <li className="rounded-xl border border-hairline bg-bg-surface p-2.5">
                      <strong className="text-ink block">3. Geofencing Radius 25 km</strong>
                      Menolak terminal atau QRIS penyamaran di luar radius 25 km dari kecamatan domisili KPM.
                    </li>
                    <li className="rounded-xl border border-hairline bg-bg-surface p-2.5">
                      <strong className="text-ink block">4. Velocity &amp; Split-Withdraw</strong>
                      Mendeteksi percobaan transaksi ditolak atau pecah nominal berulang dalam 10 menit.
                    </li>
                  </ol>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href="/kasir"
                    className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
                  >
                    <Store className="w-3.5 h-3.5 text-lumbung shrink-0" />
                    Buka Terminal Kasir Merchant
                  </Link>
                  {!hideSectionSwitcher && (
                    <button
                      type="button"
                      onClick={() => {
                        setSection('switch');
                        setError('');
                        setSuccess('');
                      }}
                      className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-status-danger-text shrink-0" />
                      Uji Switch Pembayaran (Juri)
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Fintech Transaction Feed */}
          <section className="civic-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-4">
              <h2 className="text-base sm:text-lg font-bold text-ink">
                Riwayat Transaksi Kartu KKS · <span className={mono}>{transaksi.length}</span>
              </h2>
              <span className="text-xs text-secondary">Terurut terbaru (WIB)</span>
            </div>

            {!transaksi.length ? (
              <p className="p-5 text-sm text-secondary">Belum ada catatan transaksi.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {transaksi.map((t) => {
                  const blocked = t.status === 'DIBLOKIR';
                  return (
                    <li
                      key={t.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-paper/50 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-xl border bg-paper shrink-0 ${
                            blocked
                              ? 'border-status-danger-border text-status-danger-text'
                              : 'border-hairline text-lumbung'
                          }`}
                        >
                          {blocked ? <ShieldAlert className="w-4 h-4" /> : <Store className="w-4 h-4" />}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-sm text-ink break-words">{t.merchantName}</strong>
                            <span
                              className={`${mono} rounded-md bg-paper border border-hairline px-1.5 py-0.5 text-[11px] font-semibold text-secondary whitespace-nowrap`}
                            >
                              MCC {t.mccCode}
                            </span>
                          </div>
                          <p className="text-xs text-secondary">
                            <span className="font-semibold text-ink">{t.kpm.namaKepalaKeluarga}</span> ·{' '}
                            <span className={mono}>{tanggal.format(new Date(t.createdAt))}</span> ·{' '}
                            <span className={mono}>
                              {t.distanceKm != null ? `${t.distanceKm} km` : 'Lokal'}
                            </span>
                          </p>
                          {t.alasanBlokir && (
                            <p className="text-xs font-medium text-status-danger-text border-l-2 border-status-danger-text bg-paper/70 pl-2.5 pr-2 py-1 mt-1.5">
                              {t.alasanBlokir}
                            </p>
                          )}
                          {t.buktiFotoData && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoModal({
                                    src: t.buktiFotoData!,
                                    merchant: t.merchantName,
                                    penerima: t.kpm.namaKepalaKeluarga,
                                    meta: `MCC ${t.mccCode} · ${rupiah(t.nominal)} · ${tanggal.format(new Date(t.createdAt))}`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-lumbung transition-colors whitespace-nowrap"
                              >
                                <Camera className="w-3.5 h-3.5 text-lumbung shrink-0" />
                                Lihat Bukti Foto
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pl-12 sm:pl-0 shrink-0">
                        <strong className={`${mono} text-sm sm:text-base text-ink whitespace-nowrap`}>
                          {rupiah(t.nominal)}
                        </strong>
                        <Badge value={t.status} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ==================== BAGIAN KEAMANAN & AUDIT (2-LAYER PLAIN LANGUAGE) ==================== */}
      {activeSection === 'audit' && (
        <div className="space-y-6 min-w-0 max-w-full">
          {/* Panel 1: Keutuhan Data Bantuan (Layer 1 Ramah Awam + Layer 2 Bukti Teknis) */}
          <section className="civic-card space-y-4 p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="kicker inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-lumbung shrink-0" />
                  Keamanan Data · Anti-Ubah Diam-Diam
                </p>
                <h2>Keutuhan Catatan Bantuan</h2>
                <p className="mt-1 text-sm text-secondary">
                  Setiap perubahan survei, buka NIK, dan pembekuan kartu dikunci berurutan agar tidak bisa diubah diam-diam.
                </p>
              </div>
              <Badge
                value={ledger.valid ? 'TERVERIFIKASI' : 'ANOMALI'}
                label={ledger.valid ? 'AMAN & UTUH' : 'ADA PERUBAHAN ANEH'}
              />
            </div>

            <div className="grid gap-3 rounded-2xl border border-hairline bg-paper p-4 sm:grid-cols-2">
              <div>
                <span className="text-xs text-secondary">Total Catatan Terkunci</span>
                <p className="mt-1 text-2xl font-bold text-lumbung">
                  <OdometerNumber value={ledger.totalBlocks} />
                </p>
              </div>
              <div>
                <span className="text-xs text-secondary">Status Pemeriksaan</span>
                <p className="mt-1 text-sm font-bold text-ink">
                  {ledger.valid
                    ? 'Semua catatan utuh dan belum pernah dimanipulasi.'
                    : `Ditemukan perubahan tidak sah di urutan #${ledger.brokenAtSequence}.`}
                </p>
              </div>
            </div>

            {!ledger.valid && (
              <div
                role="alert"
                className="rounded-xl border border-status-danger-border bg-status-danger-bg p-3.5 text-xs text-status-danger-text space-y-1"
              >
                <p className="font-bold">
                  Catatan rusak di urutan #{ledger.brokenAtSequence} ({ledger.brokenAtBlockId})
                </p>
                <p>{ledger.reason}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                className="primary btn-tactile inline-flex items-center gap-1.5 text-xs"
                disabled={ledgerBusy}
                onClick={verifyChainNow}
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${ledgerBusy ? 'animate-spin' : ''}`} />
                Periksa Keutuhan Data
              </button>

              {!ledger.valid && (
                <button
                  type="button"
                  className="outline-btn btn-tactile text-xs"
                  disabled={ledgerBusy}
                  onClick={() => runLedgerAction('restore_demo')}
                >
                  Pulihkan Catatan
                </button>
              )}

              <button
                type="button"
                aria-expanded={showTechProof}
                onClick={() => setShowTechProof((prev) => !prev)}
                className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
              >
                <span>Lihat Bukti Teknis (Auditor &amp; Juri)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    showTechProof ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Layer 2: Bukti Teknis Kriptografi (Collapsible) */}
            <AnimatePresence initial={false}>
              {showTechProof && (
                <motion.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 space-y-3 rounded-2xl border border-hairline bg-paper p-4 text-xs">
                    <div>
                      <span className="text-secondary block">Kode Segel Utama · Merkle Root (SHA-256)</span>
                      <p className={`${mono} mt-1 break-all font-semibold text-ink`}>{ledger.merkleRoot}</p>
                    </div>

                    {!ledger.valid && ledger.expectedHash && (
                      <div className={`${mono} space-y-0.5 text-[11px] text-status-danger-text`}>
                        <p>Expected: {ledger.expectedHash.slice(0, 32)}…</p>
                        <p>Actual: {ledger.actualHash?.slice(0, 32)}…</p>
                      </div>
                    )}

                    {receipt && (
                      <div role="status" className="space-y-1 rounded-xl border border-status-ok-border bg-bg-surface p-3">
                        <strong>Bukti Anchor Tersimpan ({receipt.mode})</strong>
                        <p className={`${mono} break-all text-ink`}>{receipt.txHash}</p>
                        <p className="text-secondary">{receipt.note}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-hairline">
                      <button
                        type="button"
                        className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
                        onClick={() => {
                          const proof = {
                            system: 'TepatBansos Dermayu · Hybrid Verifiable Ledger',
                            exportedAt: new Date().toISOString(),
                            valid: ledger.valid,
                            totalBlocks: ledger.totalBlocks,
                            merkleRoot: ledger.merkleRoot,
                            brokenAtSequence: ledger.brokenAtSequence ?? null,
                            anchorReceipt: receipt,
                            recentBlocks: audit.slice(0, 20).map((a) => ({
                              sequence: a.sequence,
                              aksi: a.aksi,
                              actorRole: a.actorRole,
                              payloadHash: a.payloadHash,
                              prevHash: a.prevHash,
                              blockHash: a.blockHash,
                              anchorTxHash: a.anchorTxHash,
                              createdAt: a.createdAt,
                            })),
                          };
                          const blob = new Blob([JSON.stringify(proof, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const link = document.createElement('a');
                          link.href = url;
                          link.download = `tepatbansos-merkle-proof-${ledger.merkleRoot.slice(0, 10)}.json`;
                          link.click();
                          URL.revokeObjectURL(url);
                        }}
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        Unduh Bukti (.json)
                      </button>

                      <button
                        type="button"
                        className="danger-outline-btn btn-tactile text-xs"
                        disabled={ledgerBusy}
                        onClick={() => runLedgerAction('tamper_demo')}
                      >
                        Simulasi Oknum Ubah DB (Demo Juri)
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Panel 2: Kunci Bukti ke Jaringan Publik (Honest Status + Layer 2) */}
          <section className="civic-card space-y-4 p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <p className="kicker inline-flex items-center gap-1.5">
                  <Blocks className="w-3.5 h-3.5 text-lumbung shrink-0" />
                  Catatan Publik Permanen · Tanpa MetaMask
                </p>
                <h2>Kunci Bukti ke Jaringan Publik</h2>
                <p className="text-xs sm:text-sm text-secondary">
                  Server mengunci kode segel data ke jaringan publik Base Sepolia agar siapa pun bisa mengecek keaslian catatan tanpa perlu dompet kripto.
                </p>
              </div>
              <Link
                href="/verifikasi-audit"
                className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs whitespace-nowrap self-start shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-lumbung shrink-0" />
                Halaman Cek Publik
              </Link>
            </div>

            {needsGas && (
              <div className="rounded-xl border border-status-warn-border bg-status-warn-bg px-3.5 py-2.5 text-xs text-status-warn-text">
                <strong>Status Testnet:</strong> Relayer server sudah terpasang, tetapi saldo gas testnet masih{' '}
                <span className={mono}>0 ETH</span> (0 transaksi terkirim). Isi saldo gratis dari faucet Base Sepolia agar tombol kunci dapat mengirim transaksi live.
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-hairline bg-paper p-4 text-xs">
              <div>
                <span className="text-secondary block">Status Kunci Publik</span>
                <p className="mt-1 font-bold text-ink">
                  {onChain == null
                    ? 'Memeriksa jaringan…'
                    : !onChain.relayer.configured
                      ? 'Belum dikonfigurasi di server'
                      : needsGas
                        ? 'Siap pakai · Menunggu saldo gas testnet'
                        : 'Aktif & siap mengunci bukti'}
                </p>
              </div>
              <div>
                <span className="text-secondary block">Total Bukti Terkunci</span>
                <p className={`${mono} mt-1 font-bold text-lumbung`}>
                  {onChain == null ? 'Memeriksa…' : `${onChain.anchors.length} transaksi`}
                </p>
              </div>
              <div>
                <span className="text-secondary block">Status Sinkron On-Chain</span>
                <p className="mt-1 font-bold">
                  {onChain == null ? (
                    <span className="text-secondary">Memeriksa Base Sepolia…</span>
                  ) : onChain.anchors.length === 0 ? (
                    <span className="text-secondary">Belum ada bukti terkunci</span>
                  ) : !ledger.valid ? (
                    <span className="text-status-danger-text">Terindikasi Manipulasi</span>
                  ) : onChain.anchors[0].merkleRoot.toLowerCase() === ledger.merkleRoot.toLowerCase() ? (
                    <span className="text-status-ok-text">COCOK 100% · Base Sepolia</span>
                  ) : (
                    <span className="text-status-warn-text">Ada Perubahan Baru · Perlu Kunci Ulang</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className="primary btn-tactile inline-flex items-center gap-2 text-xs"
                disabled={onChainBusy || !ledger.valid || !onChain?.relayer.configured}
                onClick={() => void anchorToBaseSepolia()}
              >
                <Blocks className="w-4 h-4 shrink-0" />
                {onChainBusy ? 'Mengirim ke Base Sepolia…' : 'Kunci Bukti ke Jaringan Publik'}
              </button>

              <button
                type="button"
                aria-expanded={showChainTech}
                onClick={() => setShowChainTech((prev) => !prev)}
                className="outline-btn btn-tactile inline-flex items-center gap-1.5 text-xs"
              >
                <span>Detail Teknis Blockchain</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    showChainTech ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showChainTech && (
                <motion.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-hairline bg-paper p-4 text-xs">
                    <div className="min-w-0 sm:col-span-2">
                      <span className="text-secondary block">Relayer Wallet (Server-Side)</span>
                      <p className={`${mono} mt-1 font-semibold text-ink break-all`}>
                        {onChain?.relayer.address ?? 'Belum dikonfigurasi'}
                      </p>
                    </div>
                    <div>
                      <span className="text-secondary block">Saldo Gas · Jaringan</span>
                      <p className={`${mono} mt-1 font-semibold text-lumbung`}>
                        {onChain?.relayer.balanceEth != null ? `${onChain.relayer.balanceEth} ETH` : '—'} ·{' '}
                        {onChain?.relayer.network ?? 'Base Sepolia'} ({onChain?.relayer.chainId ?? 84532})
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {onChain && onChain.anchors.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-hairline">
                <p className="text-xs font-bold uppercase tracking-wider text-secondary">Riwayat Bukti di Base Sepolia</p>
                <ul className="space-y-2">
                  {onChain.anchors.slice(0, 5).map((anc) => (
                    <li
                      key={anc.id}
                      className="rounded-xl border border-hairline bg-paper p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className={`${mono} font-semibold text-ink truncate`}>
                          Root: {anc.merkleRoot.slice(0, 22)}… ({anc.totalBlocks} catatan)
                        </p>
                        <p className="text-secondary">
                          {tanggal.format(new Date(anc.createdAt))} · {anc.networkName ?? anc.network ?? 'Base Sepolia'}
                        </p>
                      </div>
                      <a
                        href={anc.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-lumbung hover:underline whitespace-nowrap"
                      >
                        Lihat di BaseScan
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Panel 3: Perangkat Sedang Login & Riwayat Masuk (Fixed API Field Mapping) */}
          <section className="civic-card space-y-4 p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="kicker inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-lumbung shrink-0" />
                  Kontrol Akses Petugas
                </p>
                <h2>Perangkat Sedang Login &amp; Riwayat Masuk</h2>
              </div>
              <button
                type="button"
                className="outline-btn btn-tactile text-xs inline-flex items-center gap-1.5"
                onClick={() => void loadAuditExtras()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Segarkan
              </button>
            </div>

            {!sessionsLoaded ? (
              <div className="space-y-2">
                <div className="skeleton h-12 w-full" />
                <div className="skeleton h-12 w-full" />
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2 min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                    Sesi Aktif ({sessions.filter((s) => !s.revokedAt).length})
                  </h3>
                  {sessions.length === 0 ? (
                    <p className="text-xs text-secondary">Belum ada sesi tercatat.</p>
                  ) : (
                    <ul className="space-y-2">
                      {sessions.slice(0, 6).map((s) => (
                        <li
                          key={s.id}
                          className="rounded-xl border border-hairline bg-paper p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-ink truncate">{s.user?.name ?? 'Petugas'}</p>
                              <span className="rounded-full border border-hairline bg-bg-surface px-2 py-0.5 text-[10px] font-semibold text-secondary whitespace-nowrap">
                                {roleLabel(s.user?.role)}
                              </span>
                            </div>
                            <p className={`${mono} mt-0.5 text-[11px] text-secondary break-words`}>
                              IP: {s.ipAddress ?? '—'} · {tanggal.format(new Date(s.createdAt))}
                            </p>
                          </div>
                          {s.revokedAt ? (
                            <span className="text-[11px] font-bold text-secondary whitespace-nowrap self-start sm:self-center">
                              Sudah Keluar
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void revokeSession(s.id)}
                              className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-lg border border-status-danger-border bg-bg-surface hover:bg-status-danger-bg hover:border-status-danger-text px-3 py-1.5 text-[11px] font-bold text-status-danger-text transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              Keluarkan
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2 min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                    Riwayat Percobaan Masuk ({attempts.length})
                  </h3>
                  {attempts.length === 0 ? (
                    <p className="text-xs text-secondary">Belum ada catatan percobaan masuk.</p>
                  ) : (
                    <ul className="space-y-2">
                      {attempts.slice(0, 6).map((a) => (
                        <li
                          key={a.id}
                          className="rounded-xl border border-hairline bg-paper p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-ink truncate">{a.email}</p>
                            <p className={`${mono} text-[11px] text-secondary break-words`}>
                              IP: {a.ipAddress ?? '—'} · {tanggal.format(new Date(a.createdAt))}
                            </p>
                          </div>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 bg-bg-surface ${
                              a.success
                                ? 'border-hairline text-lumbung'
                                : 'border-status-danger-border text-status-danger-text'
                            }`}
                          >
                            {a.success ? 'BERHASIL' : 'GAGAL'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Panel 4: Riwayat Perubahan Data */}
          <section className="civic-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-4">
              <h2 className="text-base sm:text-lg font-bold text-ink">
                Riwayat Perubahan Data · <span className={mono}>{(anomaliOnly ? flags : audit).length}</span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAuditHashes((prev) => !prev)}
                  className="outline-btn btn-tactile text-xs whitespace-nowrap"
                >
                  {showAuditHashes ? 'Sembunyikan Kode Segel' : 'Tampilkan Kode Segel (Auditor)'}
                </button>
                <div className="inline-flex rounded-xl bg-paper p-1 border border-hairline text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAnomaliOnly(false)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      !anomaliOnly ? 'bg-lumbung text-white' : 'text-secondary hover:text-ink'
                    }`}
                  >
                    Semua ({audit.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnomaliOnly(true)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      anomaliOnly ? 'bg-accent-bata text-white' : 'text-secondary hover:text-ink'
                    }`}
                  >
                    Anomali ({flags.length})
                  </button>
                </div>
              </div>
            </div>

            <ul className="divide-y divide-hairline">
              {(anomaliOnly ? flags : audit).map((a) => {
                const isBroken = !ledger.valid && ledger.brokenAtBlockId === a.id;
                return (
                  <li key={a.id} className="p-4 sm:px-5 space-y-2 hover:bg-paper/50 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className={`${mono} text-sm text-lumbung`}>#{a.sequence}</strong>
                        <strong className="text-sm text-ink">{a.actorName}</strong>
                        <span className="text-xs text-secondary">
                          ({roleLabel(a.actorRole)} · {formatAuditAction(a.aksi)})
                        </span>
                        {isBroken && <Badge value="ANOMALI" label="RUSAK" />}
                        {a.isAnomali && !isBroken && <Badge value="ANOMALI" label="Anomali" />}
                      </div>
                      <span className={`${mono} text-xs text-secondary`}>
                        {tanggal.format(new Date(a.createdAt))}
                      </span>
                    </div>

                    <p className="text-xs text-ink">
                      Warga: <strong>{a.kpm.namaKepalaKeluarga}</strong> · {a.nilaiSebelum} →{' '}
                      <strong>{a.nilaiSesudah}</strong>
                    </p>
                    <p className="text-xs text-secondary">{a.alasan}</p>

                    {showAuditHashes && (
                      <div className={`${mono} flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-secondary pt-1.5 border-t border-hairline/70`}>
                        <span>prev: {a.prevHash.slice(0, 14)}…</span>
                        <span className="font-semibold text-lumbung">segel: {a.blockHash.slice(0, 14)}…</span>
                        {a.anchorTxHash && <span className="text-accent-bata">anchor: {a.anchorTxHash.slice(0, 16)}…</span>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {/* ==================== BAGIAN UJI SWITCH PEMBAYARAN (SANDBOX JURI) ==================== */}
      {activeSection === 'switch' && (
        <div className="space-y-6 min-w-0 max-w-full">
          <section className="civic-card p-5 sm:p-6 space-y-5">
            <div className="rounded-2xl border border-hairline bg-paper p-4 space-y-1.5">
              <p className="kicker inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-status-danger-text shrink-0" />
                Sandbox Pengujian Juri · Simulator Switch Jaringan Pembayaran
              </p>
              <h2 className="text-lg font-bold text-ink">
                Simulasi Sinyal Webhook Bank, ATM, dan Gateway Ilegal
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Panel ini bukan menu kasir merchant, melainkan evaluasi sandbox dry-run aman untuk menguji 4 Gerbang
                Proteksi terhadap sinyal otorisasi jaringan luar (ATM, gateway judi online, maupun QRIS penyamaran lintas
                kota) tanpa memotong saldo warga, tanpa membekukan kartu produksi, dan tanpa mengubah segel audit on-chain.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
              <div className="space-y-4 min-w-0">
                <SearchableSelect
                  id="select-switch-kks"
                  label="Target Kartu KKS untuk Pengujian"
                  value={String(pilihan?.id ?? '')}
                  onChange={(val) => {
                    setSelectedCardId(Number(val));
                    setLastGates(null);
                    setLastApproved(null);
                  }}
                  options={cardOptions}
                  placeholder="Pilih kartu target..."
                  searchPlaceholder="Cari nama atau kecamatan..."
                />

                {pilihan && (
                  <div className="rounded-2xl border border-hairline bg-paper p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-ink">{pilihan.namaKepalaKeluarga}</strong>
                      <Badge value={pilihan.statusKartu} />
                    </div>
                    <p className="text-secondary">
                      Domisili: <strong className="text-ink">Kec. {pilihan.kecamatan.nama}</strong>
                    </p>
                    <p className={`${mono} text-secondary`}>
                      {pilihan.nomorKartuPKH ?? `KKS-3212-0000-${String(pilihan.id).padStart(4, '0')}`}
                    </p>
                    {pilihan.statusKartu === 'DIBEKUKAN' && (
                      <button
                        type="button"
                        className="outline-btn btn-tactile w-full text-xs mt-2"
                        disabled={busy}
                        onClick={() =>
                          void save(
                            '/api/admin/pengawasan',
                            { kpmId: pilihan.id, statusKartu: 'AKTIF' },
                            `Kartu ${pilihan.namaKepalaKeluarga} diaktifkan kembali setelah uji blokir.`,
                          )
                        }
                      >
                        Aktifkan Kembali Kartu
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-4 min-w-0">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-secondary">
                    1. Pilih Skenario Sinyal Terlarang
                  </p>
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                    {SWITCH_TEST_PRESETS.map((p) => {
                      const active = mccCode === p.mccCode && merchantName === p.merchantName;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className={`btn-tactile rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-status-danger-text bg-paper text-status-danger-text'
                              : 'border-hairline bg-bg-surface text-ink hover:border-status-danger-border'
                          }`}
                        >
                          <span className="block text-xs font-bold">{p.label}</span>
                          <span className="mt-1 block text-[11px] font-normal text-secondary leading-snug">
                            {p.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label>
                    Kode MCC Switch (4 digit)
                    <input className={mono} value={mccCode} onChange={(e) => setMccCode(e.target.value)} maxLength={4} />
                  </label>
                  <label>
                    Identitas Gateway / Terminal
                    <input value={merchantName} onChange={(e) => setMerchantName(e.target.value)} />
                  </label>
                  <label>
                    Nominal Debet (Rp)
                    <input
                      className={mono}
                      type="number"
                      min={1000}
                      step={1}
                      value={nominal}
                      onChange={(e) => setNominal(Number(e.target.value))}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="primary btn-tactile w-full sm:w-auto"
                    disabled={posBusy || !pilihan}
                    onClick={runPosValidation}
                  >
                    {posBusy ? 'Mengirim Sinyal ke 4 Gerbang…' : 'Kirim Sinyal Uji ke 4 Gerbang'}
                  </button>
                  <span className="text-xs text-secondary inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-lumbung shrink-0" />
                    Koordinat Sinyal:{' '}
                    <b className={mono}>
                      {merchantLat || pilihan?.kecamatan.latitude.toFixed(4)},{' '}
                      {merchantLng || pilihan?.kecamatan.longitude.toFixed(4)}
                    </b>
                  </span>
                </div>

                {lastGates && (
                  <div className="space-y-3 rounded-2xl border border-hairline bg-paper p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-sm text-ink">Respon API 4 Gerbang Proteksi</strong>
                      <Badge value={lastApproved ? 'DISETUJUI' : 'DIBLOKIR'} />
                    </div>
                    <ol className="grid gap-2.5 sm:grid-cols-2">
                      {lastGates.map((g, idx) => (
                        <motion.li
                          key={g.gate}
                          initial={reduced ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: reduced ? 0 : idx * 0.06, duration: 0.2 }}
                          className={`rounded-xl border p-3 text-xs ${
                            g.status === 'LOLOS'
                              ? 'border-status-ok-border bg-bg-surface'
                              : 'border-status-danger-border bg-bg-surface'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-ink">
                              Gerbang {g.gate} · {g.nama}
                            </strong>
                            <Badge value={g.status === 'LOLOS' ? 'AKTIF' : 'DIBLOKIR'} label={g.status} />
                          </div>
                          <p className="mt-1 text-secondary">{g.detail}</p>
                        </motion.li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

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
                  <h3 className="text-base font-bold text-ink break-words mt-0.5">{photoModal.merchant}</h3>
                  <p className="text-xs text-secondary mt-0.5">
                    <span className="font-semibold text-ink">{photoModal.penerima}</span> ·{' '}
                    <span className={mono}>{photoModal.meta}</span>
                  </p>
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
