import test from 'node:test';
import assert from 'node:assert/strict';
import { hitungRankingSAW, kategoriSAW } from '../src/lib/saw.ts';

const acuan = { nik: 'A', penghasilanBulanan: 0, jumlahTanggungan: 3, skorHunian: 5, skorPekerjaan: 5, skorSanitasi: 5 };
test('skor manual, normalisasi, dan data asli tetap utuh', () => {
  const lain = { nik: 'B', penghasilanBulanan: 100000, jumlahTanggungan: 1, skorHunian: 2, skorPekerjaan: 3, skorSanitasi: 4 };
  const data = Object.freeze([Object.freeze(lain), Object.freeze(acuan)]);
  const [a,b] = hitungRankingSAW(data);
  assert.deepEqual([a.nik,a.skorAkhir,a.peringkat,a.penghasilanBulanan], ['A',100,1,0]);
  assert.deepEqual([b.minC1,b.maxC2,b.maxC3,b.maxC4,b.maxC5], [50000,3,5,5,5]);
  assert.deepEqual([b.r1,b.r2,b.r3,b.r4,b.r5], [.5,1/3,.4,.6,.8]);
  // Dalam skala 100: 15 + 20/3 + 8 + 9 + 12 = 50,666... .
  assert.deepEqual([b.nik,b.skorAkhir,b.kategori,b.peringkat], ['B',50.67,'PERLU_VERIFIKASI',2]);
  assert.deepEqual(hitungRankingSAW([]), []);
});
test('C1 positif menggunakan minimum aktual', () => {
  const hasil = hitungRankingSAW([25000,50000].map(penghasilanBulanan => ({ ...acuan, penghasilanBulanan })));
  assert.deepEqual(hasil.map(h => h.r1), [1,0.5]);
});
test('batas kategori inklusif', () => {
  assert.deepEqual([75,74.99,55,54.99,40,39.99].map(kategoriSAW), ['PRIORITAS_UTAMA','LAYAK','LAYAK','PERLU_VERIFIKASI','PERLU_VERIFIKASI','TIDAK_LAYAK']);
});
test('menolak angka pecahan dan kriteria di luar batas', () => {
  for (const [nama, nilai] of Object.entries(acuan)) {
    if (typeof nilai !== 'number') continue;
    const salah = nama.startsWith('skor') ? [0,6,2.5] : nama === 'jumlahTanggungan' ? [0,1.5] : [-1,50000.5];
    for (const n of salah) assert.throws(() => hitungRankingSAW([{ ...acuan, [nama]: n }]), RangeError);
  }
});
