export const GARIS_KEMISKINAN_INDRAMAYU_2026 = 640_341; // BPS 2026 (Rp / kapita / bulan)
export const PERSEN_MISKIN_INDRAMAYU_2026 = 10.65;
export const PERSEN_MISKIN_JABAR_2026 = 6.54;
export const TOTAL_KECAMATAN_INDRAMAYU = 31;
export const KEPMENSOS_JUDOL_REF = 'Keputusan Menteri Sosial Nomor 22/HUK/2026';

export interface InfoDesilDTSEN {
  desil: number; // 1..10
  kelompok: 'PRIORITAS_SANGAT_TINGGI' | 'PRIORITAS_LAYAK' | 'RENTAN_PANTAU' | 'DI_LUAR_AMBANG';
  labelSingkat: string;
  labelAwam: string;
  programLayak: string[];
  tone: 'danger' | 'ok' | 'warn' | 'denied';
  penghasilanPerKapita: number;
  diBawahGarisKemiskinan: boolean;
}

/**
 * Kalibrasi skor preferensi SAW (0..100) + penghasilan/kapita terhadap Garis Kemiskinan
 * Indramayu 2026 (Rp 640.341/kapita/bulan) ke skala DTSEN 2026 Desil 1–10.
 */
export function hitungDesilDTSEN(
  skorAkhir: number,
  penghasilanBulanan: number,
  jumlahTanggungan: number,
): InfoDesilDTSEN {
  const tanggunganAman = Math.max(1, jumlahTanggungan);
  const perKapita = Math.round(penghasilanBulanan / tanggunganAman);
  const diBawahGK = perKapita <= GARIS_KEMISKINAN_INDRAMAYU_2026;

  let desil: number;
  if (skorAkhir >= 84) desil = 1;
  else if (skorAkhir >= 75) desil = 2;
  else if (skorAkhir >= 65) desil = 3;
  else if (skorAkhir >= 55) desil = 4;
  else if (skorAkhir >= 45) desil = 5;
  else if (skorAkhir >= 38) desil = 6;
  else if (skorAkhir >= 31) desil = 7;
  else if (skorAkhir >= 24) desil = 8;
  else if (skorAkhir >= 17) desil = 9;
  else desil = 10;

  // Kalibrasi batas objektif: jika per kapita <= Garis Kemiskinan Indramayu, desil tidak boleh > 4;
  // jika per kapita > 3x Garis Kemiskinan (> Rp1,92 juta/kapita/bln), desil minimal 6.
  if (diBawahGK && desil > 4) desil = 4;
  if (perKapita > GARIS_KEMISKINAN_INDRAMAYU_2026 * 3 && desil < 6) desil = 6;

  if (desil <= 2) {
    return {
      desil,
      kelompok: 'PRIORITAS_SANGAT_TINGGI',
      labelSingkat: `Desil ${desil} · Prioritas Utama`,
      labelAwam: `Keluarga Anda masuk Kelompok Prioritas Sangat Tinggi (Desil ${desil} dari 10). Berhak Program PKH, Sembako (BPNT), dan PBI JKN.`,
      programLayak: ['PKH', 'Sembako (BPNT)', 'PBI JKN'],
      tone: 'danger',
      penghasilanPerKapita: perKapita,
      diBawahGarisKemiskinan: diBawahGK,
    };
  }
  if (desil <= 4) {
    return {
      desil,
      kelompok: 'PRIORITAS_LAYAK',
      labelSingkat: `Desil ${desil} · Prioritas Layak`,
      labelAwam: `Keluarga Anda masuk Kelompok Prioritas Layak (Desil ${desil} dari 10). Berhak Program PKH atau Sembako (BPNT).`,
      programLayak: ['PKH / Sembako (BPNT)', 'PBI JKN'],
      tone: 'ok',
      penghasilanPerKapita: perKapita,
      diBawahGarisKemiskinan: diBawahGK,
    };
  }
  if (desil === 5) {
    return {
      desil,
      kelompok: 'RENTAN_PANTAU',
      labelSingkat: 'Desil 5 · Rentan / Pantau',
      labelAwam: 'Keluarga Anda masuk Kelompok Rentan (Desil 5 dari 10). Berhak Jaminan Kesehatan (PBI JKN) dan dalam pemantauan berkala.',
      programLayak: ['PBI JKN'],
      tone: 'warn',
      penghasilanPerKapita: perKapita,
      diBawahGarisKemiskinan: diBawahGK,
    };
  }
  return {
    desil,
    kelompok: 'DI_LUAR_AMBANG',
    labelSingkat: `Desil ${desil} · Di Luar Ambang`,
    labelAwam: `Keluarga Anda berada di Kelompok Mampu (Desil ${desil} dari 10). Saat ini di luar ambang penerima bansos reguler.`,
    programLayak: [],
    tone: 'denied',
    penghasilanPerKapita: perKapita,
    diBawahGarisKemiskinan: diBawahGK,
  };
}

export function isInklusiError(desil: number, statusVerifikasi: string): boolean {
  return statusVerifikasi === 'TERVERIFIKASI' && desil >= 6;
}

export interface DriftResult {
  isDrift: boolean;
  driftFlag: 'SURVEY_DRIFT' | null;
  reasons: string[];
}

export function deteksiSurveyDrift(
  before: { penghasilanBulanan: number; skorHunian: number; skorSanitasi: number },
  after: { penghasilanBulanan?: number; skorHunian?: number; skorSanitasi?: number },
): DriftResult {
  const reasons: string[] = [];
  const nextC1 = after.penghasilanBulanan ?? before.penghasilanBulanan;
  const nextHunian = after.skorHunian ?? before.skorHunian;
  const nextSanitasi = after.skorSanitasi ?? before.skorSanitasi;

  if (before.penghasilanBulanan > 0 && nextC1 < before.penghasilanBulanan * 0.5) {
    const pct = Math.round(((before.penghasilanBulanan - nextC1) / before.penghasilanBulanan) * 100);
    reasons.push(`Penghasilan turun drastis ${pct}% dalam satu kali ubah survei`);
  }
  if (nextHunian - before.skorHunian >= 2) {
    reasons.push(`Skor kerentanan hunian melonjak +${nextHunian - before.skorHunian} tingkat`);
  }
  if (nextSanitasi - before.skorSanitasi >= 2) {
    reasons.push(`Skor kerentanan sanitasi melonjak +${nextSanitasi - before.skorSanitasi} tingkat`);
  }

  const isDrift = reasons.length > 0;
  return { isDrift, driftFlag: isDrift ? 'SURVEY_DRIFT' : null, reasons };
}

export interface AlasanAwamItem {
  label: string;
  keterangan: string;
  tingkat: number; // 0..100 untuk visual bar ramah mata
}

export function alasanBahasaAwam(kpm: {
  penghasilanBulanan: number;
  jumlahTanggungan: number;
  skorHunian: number;
  skorPekerjaan: number;
  skorSanitasi: number;
}): AlasanAwamItem[] {
  const perKapita = Math.round(kpm.penghasilanBulanan / Math.max(1, kpm.jumlahTanggungan));
  const items: AlasanAwamItem[] = [
    {
      label: 'Penghasilan per anggota keluarga',
      keterangan:
        perKapita <= GARIS_KEMISKINAN_INDRAMAYU_2026
          ? 'Di bawah garis kemiskinan Indramayu (Rp640.341/orang/bulan)'
          : perKapita <= GARIS_KEMISKINAN_INDRAMAYU_2026 * 2
            ? 'Mendekati batas rentan ekonomi Kabupaten Indramayu'
            : 'Di atas batas garis kemiskinan Indramayu',
      tingkat: perKapita <= GARIS_KEMISKINAN_INDRAMAYU_2026 ? 95 : perKapita <= 1_200_000 ? 60 : 20,
    },
    {
      label: 'Jumlah tanggungan keluarga',
      keterangan:
        kpm.jumlahTanggungan >= 5
          ? `${kpm.jumlahTanggungan} orang tanggungan (beban keluarga tinggi)`
          : kpm.jumlahTanggungan >= 3
            ? `${kpm.jumlahTanggungan} orang tanggungan keluarga`
            : `${kpm.jumlahTanggungan} orang tanggungan`,
      tingkat: Math.min(100, Math.round((kpm.jumlahTanggungan / 6) * 100)),
    },
    {
      label: 'Kondisi rumah & tempat tinggal',
      keterangan:
        kpm.skorHunian >= 4
          ? 'Kondisi lantai/dinding butuh perbaikan segera'
          : kpm.skorHunian === 3
            ? 'Rumah semipermanen, perlu perhatian'
            : 'Kondisi bangunan relatif layak huni',
      tingkat: kpm.skorHunian * 20,
    },
    {
      label: 'Kestabilan pekerjaan',
      keterangan:
        kpm.skorPekerjaan >= 4
          ? 'Pekerjaan tidak tetap / serabutan / rentan musim'
          : kpm.skorPekerjaan === 3
            ? 'Pekerjaan musiman'
            : 'Pekerjaan relatif stabil',
      tingkat: kpm.skorPekerjaan * 20,
    },
    {
      label: 'Akses sanitasi & air bersih',
      keterangan:
        kpm.skorSanitasi >= 4
          ? 'Akses jamban dan sanitasi belum layak'
          : kpm.skorSanitasi === 3
            ? 'Menggunakan fasilitas sanitasi terbatas'
            : 'Memiliki akses sanitasi layak',
      tingkat: kpm.skorSanitasi * 20,
    },
  ];
  return items;
}

export function maskingStatusKartuPublik(statusKartu: string): {
  statusTampil: string;
  keterangan: string;
  isDitangguhkan: boolean;
} {
  if (statusKartu === 'DIBEKUKAN') {
    return {
      statusTampil: 'Ditangguhkan Sementara',
      keterangan: 'Penyaluran Ditangguhkan Sementara. Silakan Hubungi Pendamping PKH Desa.',
      isDitangguhkan: true,
    };
  }
  if (statusKartu === 'AKTIF') {
    return {
      statusTampil: 'Aktif (Siap Digunakan)',
      keterangan: 'Kartu KKS aktif untuk belanja pangan, pendidikan, dan kesehatan di e-Warong resmi.',
      isDitangguhkan: false,
    };
  }
  return {
    statusTampil: 'Belum Aktif',
    keterangan: 'Kartu akan diaktifkan setelah proses verifikasi lapangan selesai disetujui.',
    isDitangguhkan: false,
  };
}
