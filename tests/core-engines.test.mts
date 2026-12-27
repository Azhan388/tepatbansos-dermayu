import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alasanBahasaAwam,
  deteksiSurveyDrift,
  GARIS_KEMISKINAN_INDRAMAYU_2026,
  hitungDesilDTSEN,
  isInklusiError,
  maskingStatusKartuPublik,
} from '../src/lib/dtsen.ts';
import { evaluatePos4Gate, hitungJarakKm } from '../src/lib/kartu.ts';
import {
  anchorMerkleRoot,
  computeBlockHash,
  computeMerkleRoot,
  computePayloadHash,
  GENESIS_HASH,
  scrubPii,
  verifyLedgerChain,
} from '../src/lib/ledger.ts';
import { checkRateLimit, resetRateLimits } from '../src/lib/ratelimit.ts';
import { hitungRankingSAW, kontradiksi } from '../src/lib/saw.ts';

test('DTSEN 2026: kalibrasi Desil 1-10, garis kemiskinan Indramayu, dan inklusi error', () => {
  const miskinEkstrem = hitungDesilDTSEN(88.5, 450_000, 5);
  assert.equal(miskinEkstrem.desil, 1);
  assert.equal(miskinEkstrem.diBawahGarisKemiskinan, true);
  assert.ok(miskinEkstrem.penghasilanPerKapita <= GARIS_KEMISKINAN_INDRAMAYU_2026);
  assert.equal(isInklusiError(miskinEkstrem.desil, 'TERVERIFIKASI'), false);

  const mampu = hitungDesilDTSEN(25.0, 7_800_000, 2);
  assert.ok(mampu.desil >= 6 && mampu.desil <= 10);
  assert.equal(isInklusiError(mampu.desil, 'TERVERIFIKASI'), true);
  assert.equal(isInklusiError(mampu.desil, 'DITOLAK'), false);

  const alasan = alasanBahasaAwam({
    penghasilanBulanan: 450_000,
    jumlahTanggungan: 5,
    skorHunian: 5,
    skorPekerjaan: 5,
    skorSanitasi: 4,
  });
  assert.equal(alasan.length, 5);
  assert.match(alasan[0].keterangan, /640\.341/);
});

test('Anti-Collusion Survey Drift Detector mendeteksi penurunan penghasilan >50% dan lonjakan skor >=2', () => {
  const driftC1 = deteksiSurveyDrift(
    { penghasilanBulanan: 2_400_000, skorHunian: 2, skorSanitasi: 2 },
    { penghasilanBulanan: 850_000 },
  );
  assert.equal(driftC1.isDrift, true);
  assert.equal(driftC1.driftFlag, 'SURVEY_DRIFT');

  const driftHunian = deteksiSurveyDrift(
    { penghasilanBulanan: 1_500_000, skorHunian: 2, skorSanitasi: 2 },
    { skorHunian: 4 },
  );
  assert.equal(driftHunian.isDrift, true);

  const normal = deteksiSurveyDrift(
    { penghasilanBulanan: 1_500_000, skorHunian: 2, skorSanitasi: 2 },
    { penghasilanBulanan: 1_200_000, skorHunian: 3 },
  );
  assert.equal(normal.isDrift, false);
  assert.equal(kontradiksi('TERVERIFIKASI', 82, 'SURVEY_DRIFT'), true);
});

test('Policy What-If Lab: SAW mendukung bobot dinamis dan tetap mengubah peringkat', () => {
  const sampel = [
    { id: 1, penghasilanBulanan: 500_000, jumlahTanggungan: 2, skorHunian: 1, skorPekerjaan: 2, skorSanitasi: 2 },
    { id: 2, penghasilanBulanan: 1_500_000, jumlahTanggungan: 5, skorHunian: 5, skorPekerjaan: 5, skorSanitasi: 5 },
  ];
  const fokusPenghasilan = hitungRankingSAW(sampel, { c1: 0.80, c2: 0.05, c3: 0.05, c4: 0.05, c5: 0.05 });
  const fokusHunian = hitungRankingSAW(sampel, { c1: 0.05, c2: 0.05, c3: 0.70, c4: 0.10, c5: 0.10 });
  assert.equal(fokusPenghasilan[0].id, 1);
  assert.equal(fokusHunian[0].id, 2);
});

test('Merkle Audit Ledger: validasi rantai utuh, deteksi manipulasi DB, dan scrubbing PII', async () => {
  assert.equal(scrubPii('NIK 3212170102030004 diperiksa'), 'NIK 321217******0004 diperiksa');

  const t1 = '2026-12-24T01:00:00.000Z';
  const t2 = '2026-12-24T01:05:00.000Z';
  const p1 = computePayloadHash({
    actorName: 'Admin', actorRole: 'ADMIN', aksi: 'KPM_VERIFY',
    nilaiSebelum: 'MENUNGGU', nilaiSesudah: 'TERVERIFIKASI', alasan: 'Sesuai survei', isAnomali: false,
  });
  const b1 = computeBlockHash({ prevHash: GENESIS_HASH, createdAtIso: t1, actorRole: 'ADMIN', aksi: 'KPM_VERIFY', payloadHash: p1 });

  const p2 = computePayloadHash({
    actorName: 'SISTEM', actorRole: 'SISTEM', aksi: 'CARD_FREEZE',
    nilaiSebelum: 'AKTIF', nilaiSesudah: 'DIBEKUKAN', alasan: 'Judol MCC 7995', isAnomali: true,
  });
  const b2 = computeBlockHash({ prevHash: b1, createdAtIso: t2, actorRole: 'SISTEM', aksi: 'CARD_FREEZE', payloadHash: p2 });

  const chain = [
    {
      id: 'blk-1', sequence: 1, createdAt: t1, actorName: 'Admin', actorRole: 'ADMIN', aksi: 'KPM_VERIFY',
      nilaiSebelum: 'MENUNGGU', nilaiSesudah: 'TERVERIFIKASI', alasan: 'Sesuai survei', isAnomali: false,
      payloadHash: p1, prevHash: GENESIS_HASH, blockHash: b1,
    },
    {
      id: 'blk-2', sequence: 2, createdAt: t2, actorName: 'SISTEM', actorRole: 'SISTEM', aksi: 'CARD_FREEZE',
      nilaiSebelum: 'AKTIF', nilaiSesudah: 'DIBEKUKAN', alasan: 'Judol MCC 7995', isAnomali: true,
      payloadHash: p2, prevHash: b1, blockHash: b2,
    },
  ];

  const ok = verifyLedgerChain(chain);
  assert.equal(ok.valid, true);
  assert.equal(ok.totalBlocks, 2);
  assert.equal(ok.merkleRoot, computeMerkleRoot([b1, b2]));

  // Simulasi oknum mengubah alasan langsung di DB
  const tampered = [{ ...chain[0], alasan: 'Sesuai survei [DIUBAH]' }, chain[1]];
  const fail = verifyLedgerChain(tampered);
  assert.equal(fail.valid, false);
  assert.equal(fail.brokenAtSequence, 1);
  assert.equal(fail.brokenAtBlockId, 'blk-1');

  const receipt = await anchorMerkleRoot(ok.merkleRoot);
  assert.equal(receipt.mode, 'LOCAL_HMAC_RECEIPT');
  assert.ok(receipt.txHash.startsWith('hmac-sha256:'));
});

test('4-Gate Programmable POS: MCC whitelist, judol 7995 freeze, ATM 6011, Geo-Fence >25km, Velocity >=3', () => {
  const baseCard = {
    statusVerifikasi: 'TERVERIFIKASI',
    statusKartu: 'AKTIF',
    nomorKartuPKH: 'KKS-3212-0000-0001',
    saldoPangan: 600_000,
    saldoPendidikan: 400_000,
    saldoKesehatan: 300_000,
    kecamatanLat: -6.3401, // Sindang, Indramayu
    kecamatanLng: 108.3112,
    recentBlockedCount: 0,
  };

  // 1. Transaksi e-Warong 5411 di Sindang (lolos semua 4 gate)
  const ok = evaluatePos4Gate({
    ...baseCard, mccCode: '5411', nominal: 150_000, merchantLat: -6.345, merchantLng: 108.315,
  });
  assert.equal(ok.approved, true);
  assert.equal(ok.shouldFreeze, false);
  assert.equal(ok.gates.every((g) => g.status === 'LOLOS'), true);

  // 2. Transaksi Judi Online 7995 -> blokir keras + auto freeze + Kepmensos 22/HUK/2026
  const judol = evaluatePos4Gate({
    ...baseCard, mccCode: '7995', nominal: 200_000, merchantLat: -6.345, merchantLng: 108.315,
  });
  assert.equal(judol.approved, false);
  assert.equal(judol.shouldFreeze, true);
  assert.ok(judol.riskFlags.includes('JUDOL_MCC'));
  assert.match(judol.alasanBlokir ?? '', /22\/HUK\/2026/);

  // 3. Tarik Tunai ATM 6011 -> blokir TARIK_TUNAI_TAK_WAJAR
  const atm = evaluatePos4Gate({
    ...baseCard, mccCode: '6011', nominal: 200_000, merchantLat: -6.345, merchantLng: 108.315,
  });
  assert.equal(atm.approved, false);
  assert.equal(atm.kategori, 'TARIK_TUNAI_TAK_WAJAR');

  // 4. Geo-Fence Haversine: merchant di Jakarta (~160 km dari Indramayu) -> blokir GEO_ANOMALY
  const jarak = hitungJarakKm(-6.3401, 108.3112, -6.1751, 106.8650);
  assert.ok(jarak > 150);
  const geo = evaluatePos4Gate({
    ...baseCard, mccCode: '5411', nominal: 100_000, merchantLat: -6.1751, merchantLng: 106.8650,
  });
  assert.equal(geo.approved, false);
  assert.ok(geo.riskFlags.includes('GEO_ANOMALY'));

  // 5. Velocity >= 3 percobaan gagal dalam 10 menit -> auto freeze
  const velocity = evaluatePos4Gate({
    ...baseCard, mccCode: '6011', nominal: 100_000, recentBlockedCount: 2,
  });
  assert.equal(velocity.approved, false);
  assert.equal(velocity.shouldFreeze, true);
  assert.equal(velocity.gates[3].status, 'BLOKIR');
});

test('Security: Rate Limiter & Anti-Stigma Public Card Masking', () => {
  resetRateLimits();
  assert.equal(checkRateLimit('test', '1.2.3.4', 2, 60_000, 1000).allowed, true);
  assert.equal(checkRateLimit('test', '1.2.3.4', 2, 60_000, 2000).allowed, true);
  assert.equal(checkRateLimit('test', '1.2.3.4', 2, 60_000, 3000).allowed, false);

  const masked = maskingStatusKartuPublik('DIBEKUKAN');
  assert.equal(masked.isDitangguhkan, true);
  assert.doesNotMatch(masked.keterangan, /judol|judi/i);
  assert.match(masked.keterangan, /Pendamping PKH Desa/);
});
