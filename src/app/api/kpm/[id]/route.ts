import { ApiError, idParam, json, route, type IdContext } from '@/lib/api';
import { petugas } from '@/lib/auth';
import { deteksiSurveyDrift, hitungDesilDTSEN } from '@/lib/dtsen';
import { terbitkan } from '@/lib/kartu';
import { cekAkses, perubahan } from '@/lib/kpm';
import { appendAuditBlock } from '@/lib/ledger';
import { prisma } from '@/lib/prisma';
import { hitungRankingSAW, kontradiksi } from '@/lib/saw';

export const dynamic = 'force-dynamic';

export const PATCH = route(async (req: Request, ctx: IdContext) => {
  const { user, wilayah } = await petugas();
  const id = idParam.parse((await ctx.params).id);
  const { alasan, ...input } = perubahan.parse(await json(req, 3 * 1024 * 1024));
  cekAkses(wilayah, input);
  const status = input.statusVerifikasi;
  if (!Object.keys(input).length || (status && Object.keys(input).length > 1)) {
    throw new ApiError(400, 'Pisahkan perubahan survei dan keputusan verifikasi.');
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const where = { id, kecamatanId: wilayah };
      const before = await tx.keluargaKPM.findUniqueOrThrow({ where });
      const rows = await tx.keluargaKPM.findMany({
        select: {
          id: true,
          penghasilanBulanan: true,
          jumlahTanggungan: true,
          skorHunian: true,
          skorPekerjaan: true,
          skorSanitasi: true,
        },
      });

      const simulatedRows = rows.map((r) =>
        r.id === id
          ? {
              ...r,
              penghasilanBulanan: input.penghasilanBulanan ?? r.penghasilanBulanan,
              jumlahTanggungan: input.jumlahTanggungan ?? r.jumlahTanggungan,
              skorHunian: input.skorHunian ?? r.skorHunian,
              skorPekerjaan: input.skorPekerjaan ?? r.skorPekerjaan,
              skorSanitasi: input.skorSanitasi ?? r.skorSanitasi,
            }
          : r,
      );
      const rankedItem = hitungRankingSAW(simulatedRows).find((k) => k.id === id)!;
      const skor = rankedItem.skorAkhir;
      const desilBaru = hitungDesilDTSEN(
        skor,
        input.penghasilanBulanan ?? before.penghasilanBulanan,
        input.jumlahTanggungan ?? before.jumlahTanggungan,
      ).desil;

      // Deteksi Survey Drift saat data survei diubah sebelum/sesudah verifikasi
      const drift = status
        ? { isDrift: false, driftFlag: before.driftFlag, reasons: [] as string[] }
        : deteksiSurveyDrift(
            {
              penghasilanBulanan: before.penghasilanBulanan,
              skorHunian: before.skorHunian,
              skorSanitasi: before.skorSanitasi,
            },
            {
              penghasilanBulanan: input.penghasilanBulanan,
              skorHunian: input.skorHunian,
              skorSanitasi: input.skorSanitasi,
            },
          );

      const isAnomali = status
        ? kontradiksi(status, skor, before.driftFlag)
        : drift.isDrift;

      if (status && isAnomali && !alasan) {
        throw new ApiError(
          400,
          before.driftFlag === 'SURVEY_DRIFT'
            ? 'Keluarga ini memiliki peringatan perubahan data drastis (Survey Drift). Wajib isi alasan konfirmasi 2 lapis.'
            : 'Alasan wajib untuk keputusan yang bertentangan dengan skor SAW.',
        );
      }

      // Verifikasi ulang tidak boleh mengisi ulang saldo atau mencabut pembekuan.
      const kartu =
        !status || before.statusKartu === 'DIBEKUKAN'
          ? {}
          : status !== 'TERVERIFIKASI'
            ? { statusKartu: 'BELUM_AKTIF' }
            : before.nomorKartuPKH
              ? { statusKartu: 'AKTIF' }
              : terbitkan(id);

      const driftUpdate = status
        ? status === 'TERVERIFIKASI' && alasan
          ? { driftFlag: null }
          : {}
        : {
            previousC1:
              input.penghasilanBulanan !== undefined && input.penghasilanBulanan !== before.penghasilanBulanan
                ? before.penghasilanBulanan
                : before.previousC1,
            driftFlag: drift.isDrift ? 'SURVEY_DRIFT' : before.driftFlag,
            ...(drift.isDrift ? { statusVerifikasi: 'MENUNGGU' as const } : {}),
          };

      const after = await tx.keluargaKPM.update({
        where,
        data: {
          ...input,
          ...kartu,
          ...driftUpdate,
          desil: desilBaru,
          ...(isAnomali ? { indikasiIntervensi: true } : {}),
        },
      });

      const keys = (Object.keys(input) as (keyof typeof input)[]).filter((key) => before[key] !== after[key]);
      function snapshot(row: typeof before) {
        if (status) return `${row.statusVerifikasi} · Desil ${row.desil} · SAW ${skor} · Kartu ${row.statusKartu}`;
        return (
          keys
            .map((key) => {
              const value = row[key];
              if (key === 'fotoRumahUrl') return value ? 'Foto tersedia' : 'Tanpa foto';
              if (key === 'nik') return `NIK …${row.nik.slice(-4)}`;
              return `${key}: ${value ?? '—'}`;
            })
            .join(' · ') || 'Tidak berubah'
        );
      }

      const aksi = status
        ? isAnomali
          ? 'ANOMALY_OVERRIDE'
          : status === 'TERVERIFIKASI'
            ? 'KPM_VERIFY'
            : status === 'MENUNGGU'
              ? 'KPM_RESET_PENDING'
              : 'KPM_REJECT'
        : 'SURVEY_UPDATE';

      const alasanAudit =
        alasan ||
        (drift.isDrift
          ? `Peringatan Survey Drift: ${drift.reasons.join('; ')}`
          : input.catatanVerifikator || (status ? 'Keputusan admin' : 'Pembaruan survei lapangan'));

      await appendAuditBlock(tx, {
        kpmId: id,
        actorName: user.name,
        actorRole: user.role,
        aksi,
        nilaiSebelum: snapshot(before),
        nilaiSesudah: snapshot(after),
        alasan: alasanAudit,
        isAnomali,
      });

      return { after, drift };
    },
    { isolationLevel: 'Serializable' },
  );

  return Response.json({ data: result.after, driftWarning: result.drift.isDrift ? result.drift.reasons : null });
});

export const DELETE = route(async (_req: Request, ctx: IdContext) => {
  const { wilayah } = await petugas();
  const id = idParam.parse((await ctx.params).id);
  await prisma.$transaction(
    async (tx) => {
      const target = await tx.keluargaKPM.findUniqueOrThrow({ where: { id, kecamatanId: wilayah } });
      const auditCount = await tx.auditLog.count({ where: { kpmId: target.id } });
      if (auditCount > 0 || target.statusVerifikasi !== 'MENUNGGU') {
        throw new ApiError(
          409,
          'Data keluarga yang sudah memiliki riwayat audit tidak dapat dihapus permanen demi menjaga keutuhan rantai hash SHA-256. Ubah status menjadi Ditolak atau bekukan kartu.',
        );
      }
      await tx.keluargaKPM.delete({ where: { id: target.id, kecamatanId: wilayah } });
    },
    { isolationLevel: 'Serializable' },
  );
  return new Response(null, { status: 204 });
});
