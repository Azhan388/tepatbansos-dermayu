export interface KriteriaSAW {
  penghasilanBulanan: number;
  jumlahTanggungan: number;
  skorHunian: number;
  skorPekerjaan: number;
  skorSanitasi: number;
}

export function kontradiksi(status:string, skor:number) {
  return (status==='TERVERIFIKASI' && skor<40) || (status==='DITOLAK' && skor>=75);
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

export function hitungRankingSAW<T extends KriteriaSAW>(data: readonly T[]) {
  let minC1 = Infinity, maxC2 = 0, maxC3 = 0, maxC4 = 0, maxC5 = 0;
  const baris = data.map((kk, i) => {
    validasi(kk.penghasilanBulanan, 'penghasilanBulanan', i, 0);
    validasi(kk.jumlahTanggungan, 'jumlahTanggungan', i, 1);
    for (const nama of ['skorHunian', 'skorPekerjaan', 'skorSanitasi'] as const) validasi(kk[nama], nama, i, 1, 5);
    const c1 = kk.penghasilanBulanan;
    // Pengganti nol tidak boleh melebihi penghasilan positif terkecil.
    if (c1 === 0) minC1 = Math.min(minC1, 50000);
    else minC1 = Math.min(minC1, c1);
    maxC2 = Math.max(maxC2, kk.jumlahTanggungan); // Acuan manfaat: tanggungan terbanyak.
    maxC3 = Math.max(maxC3, kk.skorHunian); // Skor hunian tertinggi.
    maxC4 = Math.max(maxC4, kk.skorPekerjaan); // Skor pekerjaan tertinggi.
    maxC5 = Math.max(maxC5, kk.skorSanitasi); // Skor sanitasi tertinggi.
    return { kk, c1 };
  });
  return baris.map(({ kk, c1 }) => {
    const r1 = c1 === 0 ? 1 : minC1 / c1;
    const r2 = kk.jumlahTanggungan / maxC2; // Manfaat tanggungan relatif.
    const r3 = kk.skorHunian / maxC3; // Manfaat hunian relatif.
    const r4 = kk.skorPekerjaan / maxC4; // Manfaat pekerjaan relatif.
    const r5 = kk.skorSanitasi / maxC5; // Manfaat sanitasi relatif.
    // Kontribusi tiap kriteria = nilai normalisasi × bobot.
    const kontribusiC1 = r1 * .30, kontribusiC2 = r2 * .20, kontribusiC3 = r3 * .20;
    const kontribusiC4 = r4 * .15, kontribusiC5 = r5 * .15;
    // Ubah jumlah kontribusi ke skala 100 dan bulatkan sekali ke dua desimal.
    const skorAkhir = Math.round((kontribusiC1 + kontribusiC2 + kontribusiC3 + kontribusiC4 + kontribusiC5 + Number.EPSILON) * 10000) / 100;
    return { ...kk, minC1, maxC2, maxC3, maxC4, maxC5, r1, r2, r3, r4, r5, kontribusiC1, kontribusiC2, kontribusiC3, kontribusiC4, kontribusiC5, skorAkhir, kategori: kategoriSAW(skorAkhir) };
  }).sort((a, b) => b.skorAkhir - a.skorAkhir) // Saat seri, pertahankan urutan masukan.
    .map((hasil, i) => ({ ...hasil, peringkat: i + 1 }));
}
