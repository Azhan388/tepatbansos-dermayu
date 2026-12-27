import { hitungDesilDTSEN } from './dtsen';

export interface KriteriaSAW {
  penghasilanBulanan: number;
  jumlahTanggungan: number;
  skorHunian: number;
  skorPekerjaan: number;
  skorSanitasi: number;
}

export interface BobotSAW {
  c1: number; // Penghasilan (cost)
  c2: number; // Tanggungan (benefit)
  c3: number; // Hunian (benefit)
  c4: number; // Pekerjaan (benefit)
  c5: number; // Sanitasi (benefit)
}

export const BOBOT_DEFAULT: BobotSAW = {
  c1: 0.30,
  c2: 0.20,
  c3: 0.20,
  c4: 0.15,
  c5: 0.15,
};

export function normalisasiBobot(raw: BobotSAW): BobotSAW {
  const total = raw.c1 + raw.c2 + raw.c3 + raw.c4 + raw.c5;
  if (total <= 0) return BOBOT_DEFAULT;
  return {
    c1: raw.c1 / total,
    c2: raw.c2 / total,
    c3: raw.c3 / total,
    c4: raw.c4 / total,
    c5: raw.c5 / total,
  };
}

export function kontradiksi(status: string, skor: number, driftFlag?: string | null) {
  if (driftFlag === 'SURVEY_DRIFT' && status === 'TERVERIFIKASI') return true;
  return (status === 'TERVERIFIKASI' && skor < 40) || (status === 'DITOLAK' && skor >= 75);
}

export function kategoriSAW(skor: number) {
  if (skor >= 75) return 'PRIORITAS_UTAMA';
  if (skor >= 55) return 'LAYAK';
  if (skor >= 40) return 'PERLU_VERIFIKASI';
  return 'TIDAK_LAYAK';
}

function validasi(nilai: number, nama: string, baris: number, min?: number, max?: number) {
  if (!Number.isSafeInteger(nilai) || (min !== undefined && nilai < min) || (max !== undefined && nilai > max)) {
    throw new RangeError(`KK baris ${baris + 1}: nilai ${nama} tidak valid`);
  }
}

export function hitungRankingSAW<T extends KriteriaSAW>(data: readonly T[], bobot: BobotSAW = BOBOT_DEFAULT) {
  const w = normalisasiBobot(bobot);
  let minC1 = Infinity, maxC2 = 0, maxC3 = 0, maxC4 = 0, maxC5 = 0;
  const baris = data.map((kk, i) => {
    validasi(kk.penghasilanBulanan, 'penghasilanBulanan', i, 0);
    validasi(kk.jumlahTanggungan, 'jumlahTanggungan', i, 1);
    for (const nama of ['skorHunian', 'skorPekerjaan', 'skorSanitasi'] as const) validasi(kk[nama], nama, i, 1, 5);
    // Lantai normalisasi Rp50.000 mencegah 1 data outlier ekstrem merusak skor warga lain (anti rank-reversal).
    const c1 = Math.max(kk.penghasilanBulanan, 50_000);
    minC1 = Math.min(minC1, c1);
    maxC2 = Math.max(maxC2, kk.jumlahTanggungan);
    maxC3 = Math.max(maxC3, kk.skorHunian);
    maxC4 = Math.max(maxC4, kk.skorPekerjaan);
    maxC5 = Math.max(maxC5, kk.skorSanitasi);
    return { kk, c1 };
  });
  return baris.map(({ kk, c1 }) => {
    const r1 = minC1 / c1;
    const r2 = kk.jumlahTanggungan / maxC2;
    const r3 = kk.skorHunian / maxC3;
    const r4 = kk.skorPekerjaan / maxC4;
    const r5 = kk.skorSanitasi / maxC5;
    const kontribusiC1 = r1 * w.c1, kontribusiC2 = r2 * w.c2, kontribusiC3 = r3 * w.c3;
    const kontribusiC4 = r4 * w.c4, kontribusiC5 = r5 * w.c5;
    const skorAkhir = Math.round((kontribusiC1 + kontribusiC2 + kontribusiC3 + kontribusiC4 + kontribusiC5 + Number.EPSILON) * 10000) / 100;
    const dtsen = hitungDesilDTSEN(skorAkhir, kk.penghasilanBulanan, kk.jumlahTanggungan);
    return {
      ...kk,
      minC1, maxC2, maxC3, maxC4, maxC5,
      r1, r2, r3, r4, r5,
      kontribusiC1, kontribusiC2, kontribusiC3, kontribusiC4, kontribusiC5,
      skorAkhir,
      kategori: kategoriSAW(skorAkhir),
      desil: dtsen.desil,
      dtsen,
    };
  }).sort((a, b) => b.skorAkhir - a.skorAkhir)
    .map((hasil, i) => ({ ...hasil, peringkat: i + 1 }));
}
