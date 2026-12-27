import type { KategoriTransaksi, Prisma } from '@prisma/client';
import { ApiError } from './api';
import { KEPMENSOS_JUDOL_REF } from './dtsen';
import { appendAuditBlock } from './ledger';

export function terbitkan(id: number) {
  const angka = String(id).padStart(8, '0');
  return {
    nomorKartuPKH: `KKS-3212-${angka.slice(0, -4)}-${angka.slice(-4)}`,
    statusKartu: 'AKTIF',
    saldoPangan: 600_000,
    saldoPendidikan: 400_000,
    saldoKesehatan: 300_000,
  };
}

export const MCC_DIRECTORY = {
  '5411': { label: 'e-Warong / Sembako & Pangan', kategori: 'PANGAN' as const, allowed: true },
  '5942': { label: 'Toko Buku & Perlengkapan Sekolah', kategori: 'PENDIDIKAN' as const, allowed: true },
  '5912': { label: 'Apotek & Fasilitas Kesehatan', kategori: 'KESEHATAN' as const, allowed: true },
  '7995': { label: 'Gambling / Situs Judi Online', kategori: 'TERLARANG_JUDOL' as const, allowed: false },
  '6011': { label: 'Tarik Tunai ATM / Agen Tunai', kategori: 'TARIK_TUNAI_TAK_WAJAR' as const, allowed: false },
  '5921': { label: 'Minuman Beralkohol / Rokok', kategori: 'TERLARANG_JUDOL' as const, allowed: false },
} as const;

export type MccCode = keyof typeof MCC_DIRECTORY;

const pos = {
  PANGAN: 'saldoPangan',
  PENDIDIKAN: 'saldoPendidikan',
  KESEHATAN: 'saldoKesehatan',
} as const;

export const MAX_GEOFENCE_KM = 25;
export const VELOCITY_WINDOW_MINUTES = 10;
export const VELOCITY_MAX_FAILURES = 3;

/** Hitung jarak permukaan bumi (kilometer) menggunakan rumus Haversine. */
export function hitungJarakKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export interface GateCheckResult {
  gate: 1 | 2 | 3 | 4;
  nama: string;
  status: 'LOLOS' | 'BLOKIR';
  detail: string;
}

export interface PosEvaluationInput {
  statusVerifikasi: string;
  statusKartu: string;
  nomorKartuPKH: string | null;
  saldoPangan: number;
  saldoPendidikan: number;
  saldoKesehatan: number;
  kecamatanLat: number;
  kecamatanLng: number;
  mccCode: string;
  nominal: number;
  merchantLat?: number | null;
  merchantLng?: number | null;
  recentBlockedCount: number; // jumlah percobaan gagal/blokir dalam 10 menit terakhir
}

export interface PosEvaluationOutput {
  approved: boolean;
  kategori: KategoriTransaksi;
  shouldFreeze: boolean;
  alasanBlokir: string | null;
  riskFlags: string[];
  distanceKm: number | null;
  gates: GateCheckResult[];
}

export function evaluatePos4Gate(input: PosEvaluationInput): PosEvaluationOutput {
  const gates: GateCheckResult[] = [];
  const riskFlags: string[] = [];
  let shouldFreeze = false;
  let alasanBlokir: string | null = null;

  const mccInfo = MCC_DIRECTORY[input.mccCode as MccCode];
  const kategori: KategoriTransaksi = mccInfo?.kategori ?? 'TERLARANG_JUDOL';
  const pocketKey =
    kategori === 'PANGAN' || kategori === 'PENDIDIKAN' || kategori === 'KESEHATAN'
      ? pos[kategori]
      : null;
  const saldoKantong = pocketKey ? input[pocketKey] : 0;

  // GATE 1: Status Kartu & Saldo Kantong
  const kartuAktif =
    input.statusVerifikasi === 'TERVERIFIKASI' &&
    input.statusKartu === 'AKTIF' &&
    Boolean(input.nomorKartuPKH);
  const saldoCukup = !pocketKey || saldoKantong >= input.nominal;
  if (!kartuAktif) {
    gates.push({
      gate: 1,
      nama: 'Status Kartu & Saldo',
      status: 'BLOKIR',
      detail: `Kartu berstatus ${input.statusKartu} (tidak aktif untuk transaksi).`,
    });
    alasanBlokir = 'Kartu KKS tidak aktif atau sedang dibekukan.';
    riskFlags.push('CARD_INACTIVE');
  } else if (!saldoCukup) {
    gates.push({
      gate: 1,
      nama: 'Status Kartu & Saldo',
      status: 'BLOKIR',
      detail: `Saldo kantong ${kategori.toLowerCase()} (Rp${saldoKantong.toLocaleString('id-ID')}) tidak mencukupi.`,
    });
    alasanBlokir = `Saldo kantong ${kategori.toLowerCase()} tidak mencukupi.`;
    riskFlags.push('INSUFFICIENT_POCKET');
  } else {
    gates.push({
      gate: 1,
      nama: 'Status Kartu & Saldo',
      status: 'LOLOS',
      detail: pocketKey
        ? `Kartu aktif · Saldo ${kategori.toLowerCase()} Rp${saldoKantong.toLocaleString('id-ID')} mencukupi.`
        : 'Kartu aktif, dilanjutkan ke pemeriksaan kode merchant (MCC).',
    });
  }

  // GATE 2: ISO 18245 MCC Whitelist / Blacklist
  if (!mccInfo || !mccInfo.allowed) {
    const isJudol = input.mccCode === '7995';
    const isAtm = input.mccCode === '6011';
    const detail = isJudol
      ? `MCC 7995 (Judi Online) diblokir keras · Kartu dibekukan otomatis sesuai ${KEPMENSOS_JUDOL_REF}.`
      : isAtm
        ? 'MCC 6011 (Tarik Tunai ATM/Agen) dilarang. Dana bansos terkunci hanya untuk belanja kebutuhan pokok.'
        : `MCC ${input.mccCode} (${mccInfo?.label ?? 'Tidak terdaftar di whitelist'}) ditolak sistem.`;
    gates.push({
      gate: 2,
      nama: 'ISO 18245 MCC Whitelist',
      status: 'BLOKIR',
      detail,
    });
    if (isJudol) {
      shouldFreeze = true;
      riskFlags.push('JUDOL_MCC');
    } else if (isAtm) {
      riskFlags.push('TARIK_TUNAI_TAK_WAJAR');
    } else {
      riskFlags.push('DISALLOWED_MCC');
    }
    if (!alasanBlokir) alasanBlokir = detail;
  } else {
    gates.push({
      gate: 2,
      nama: 'ISO 18245 MCC Whitelist',
      status: 'LOLOS',
      detail: `MCC ${input.mccCode} terverifikasi (${mccInfo.label}).`,
    });
  }

  // GATE 3: Geo-Fence Haversine (<= 25 km dari kecamatan KPM)
  let distanceKm: number | null = null;
  if (typeof input.merchantLat === 'number' && typeof input.merchantLng === 'number') {
    distanceKm = hitungJarakKm(
      input.kecamatanLat,
      input.kecamatanLng,
      input.merchantLat,
      input.merchantLng,
    );
    if (distanceKm > MAX_GEOFENCE_KM) {
      const detail = `Lokasi merchant berjarak ${distanceKm} km dari kecamatan KPM (melebihi batas ${MAX_GEOFENCE_KM} km).`;
      gates.push({
        gate: 3,
        nama: 'Geo-Fence Haversine',
        status: 'BLOKIR',
        detail,
      });
      riskFlags.push('GEO_ANOMALY');
      if (!alasanBlokir) alasanBlokir = detail;
    } else {
      gates.push({
        gate: 3,
        nama: 'Geo-Fence Haversine',
        status: 'LOLOS',
        detail: `Merchant berada di radius ${distanceKm} km (dalam zona wajar ≤ ${MAX_GEOFENCE_KM} km).`,
      });
    }
  } else {
    const detail = 'Koordinat GPS terminal merchant tidak tersedia (fail-closed geofencing).';
    gates.push({
      gate: 3,
      nama: 'Geo-Fence Haversine',
      status: 'BLOKIR',
      detail,
    });
    riskFlags.push('GEO_ANOMALY');
    if (!alasanBlokir) alasanBlokir = detail;
  }

  // GATE 4: Velocity & Split-Withdraw Check (>= 3 percobaan gagal/tarik tunai dalam 10 menit)
  const projectedBlocked = input.recentBlockedCount + (alasanBlokir ? 1 : 0);
  if (projectedBlocked >= VELOCITY_MAX_FAILURES) {
    const detail = `Terdeteksi ${projectedBlocked} percobaan ditolak/tarik tunai dalam ${VELOCITY_WINDOW_MINUTES} menit terakhir. Kartu dibekukan otomatis.`;
    gates.push({
      gate: 4,
      nama: 'Velocity & Split-Withdraw',
      status: 'BLOKIR',
      detail,
    });
    shouldFreeze = true;
    riskFlags.push('TARIK_TUNAI_TAK_WAJAR');
    if (!alasanBlokir) alasanBlokir = detail;
  } else {
    gates.push({
      gate: 4,
      nama: 'Velocity & Split-Withdraw',
      status: 'LOLOS',
      detail: `Aktivitas wajar (${input.recentBlockedCount} percobaan ditolak dalam ${VELOCITY_WINDOW_MINUTES} menit terakhir).`,
    });
  }

  const approved = gates.every((g) => g.status === 'LOLOS');
  return {
    approved,
    kategori: riskFlags.includes('TARIK_TUNAI_TAK_WAJAR') && !riskFlags.includes('JUDOL_MCC')
      ? 'TARIK_TUNAI_TAK_WAJAR'
      : kategori,
    shouldFreeze,
    alasanBlokir,
    riskFlags,
    distanceKm,
    gates,
  };
}

export interface PosTransactionRequest {
  kpmId: number;
  mccCode: string;
  merchantName: string;
  nominal: number;
  merchantLat?: number | null;
  merchantLng?: number | null;
  buktiFotoData?: string | null;
  id?: string;
  createdAt?: Date;
}

export async function eksekusiPos4Gate(
  tx: Prisma.TransactionClient,
  input: PosTransactionRequest,
  pemicu: string,
) {
  const kpm = await tx.keluargaKPM.findUnique({
    where: { id: input.kpmId },
    include: { kecamatan: { select: { nama: true, latitude: true, longitude: true } } },
  });
  if (!kpm) throw new ApiError(404, 'Data keluarga KPM tidak ditemukan.');

  const now = input.createdAt ?? new Date();
  const windowStart = new Date(now.getTime() - VELOCITY_WINDOW_MINUTES * 60_000);
  const recentBlockedCount = await tx.transaksiBansos.count({
    where: {
      kpmId: input.kpmId,
      status: 'DIBLOKIR',
      createdAt: { gte: windowStart, lte: now },
    },
  });

  const evaluation = evaluatePos4Gate({
    statusVerifikasi: kpm.statusVerifikasi,
    statusKartu: kpm.statusKartu,
    nomorKartuPKH: kpm.nomorKartuPKH,
    saldoPangan: kpm.saldoPangan,
    saldoPendidikan: kpm.saldoPendidikan,
    saldoKesehatan: kpm.saldoKesehatan,
    kecamatanLat: kpm.kecamatan.latitude,
    kecamatanLng: kpm.kecamatan.longitude,
    mccCode: input.mccCode,
    nominal: input.nominal,
    merchantLat: input.merchantLat,
    merchantLng: input.merchantLng,
    recentBlockedCount,
  });

  if (evaluation.approved) {
    const pocketKey = pos[evaluation.kategori as keyof typeof pos];
    const updated = await tx.keluargaKPM.updateMany({
      where: {
        id: input.kpmId,
        statusKartu: 'AKTIF',
        statusVerifikasi: 'TERVERIFIKASI',
        nomorKartuPKH: { not: null },
        [pocketKey]: { gte: input.nominal },
      },
      data: { [pocketKey]: { decrement: input.nominal } },
    });
    if (!updated.count) {
      throw new ApiError(409, 'Kartu tidak aktif atau saldo pos tidak mencukupi.');
    }
  } else if (evaluation.shouldFreeze && kpm.statusKartu === 'AKTIF') {
    await tx.keluargaKPM.updateMany({
      where: { id: input.kpmId, statusKartu: 'AKTIF' },
      data: { statusKartu: 'DIBEKUKAN' },
    });
    await appendAuditBlock(tx, {
      kpmId: input.kpmId,
      actorName: 'Pengawas 4-Gate POS',
      actorRole: 'SISTEM',
      aksi: 'BEKUKAN_KARTU',
      nilaiSebelum: 'AKTIF',
      nilaiSesudah: 'DIBEKUKAN',
      alasan: `${evaluation.alasanBlokir} · ${pemicu}`,
      isAnomali: true,
      createdAt: now,
    });
  } else if (!evaluation.approved) {
    await appendAuditBlock(tx, {
      kpmId: input.kpmId,
      actorName: 'Pengawas 4-Gate POS',
      actorRole: 'SISTEM',
      aksi: 'TX_BLOCKED',
      nilaiSebelum: `${input.merchantName} (MCC ${input.mccCode})`,
      nilaiSesudah: `DIBLOKIR · ${evaluation.riskFlags.join(', ')}`,
      alasan: `${evaluation.alasanBlokir} · ${pemicu}`,
      isAnomali: true,
      createdAt: now,
    });
  }

  const transaksi = await tx.transaksiBansos.create({
    data: {
      ...(input.id ? { id: input.id } : {}),
      kpmId: input.kpmId,
      merchantName: input.merchantName,
      mccCode: input.mccCode,
      merchantLat: input.merchantLat ?? null,
      merchantLng: input.merchantLng ?? null,
      distanceKm: evaluation.distanceKm,
      kategori: evaluation.kategori,
      nominal: input.nominal,
      status: evaluation.approved ? 'DISETUJUI' : 'DIBLOKIR',
      alasanBlokir: evaluation.alasanBlokir,
      gateResultJson: JSON.stringify(evaluation.gates),
      riskFlags: evaluation.riskFlags.length ? evaluation.riskFlags.join(',') : null,
      buktiFotoData: input.buktiFotoData ?? null,
      createdAt: now,
    },
  });

  return { transaksi, evaluation };
}

type PembayaranLama = {
  kpmId: number;
  kategori: keyof typeof pos | 'TERLARANG_JUDOL' | 'TARIK_TUNAI_TAK_WAJAR';
  nominal: number;
  merchantName: string;
  id?: string;
  createdAt?: Date;
};

const kategoriKeMcc: Record<PembayaranLama['kategori'], string> = {
  PANGAN: '5411',
  PENDIDIKAN: '5942',
  KESEHATAN: '5912',
  TERLARANG_JUDOL: '7995',
  TARIK_TUNAI_TAK_WAJAR: '6011',
};

/** Wrapper kompatibilitas yang langsung menjalankan mesin 4-Gate KKS. */
export async function bayar(tx: Prisma.TransactionClient, input: PembayaranLama, pemicu: string) {
  const { transaksi } = await eksekusiPos4Gate(
    tx,
    {
      id: input.id,
      kpmId: input.kpmId,
      mccCode: kategoriKeMcc[input.kategori],
      merchantName: input.merchantName,
      nominal: input.nominal,
      createdAt: input.createdAt,
    },
    pemicu,
  );
  return transaksi;
}
