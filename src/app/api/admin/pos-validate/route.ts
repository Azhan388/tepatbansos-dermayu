import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { evaluatePos4Gate, VELOCITY_WINDOW_MINUTES } from '@/lib/kartu';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const posPayload = z.strictObject({
  kpmId: z.int32().positive(),
  mccCode: z.string().trim().regex(/^\d{4}$/, 'Kode MCC harus 4 digit ISO 18245.'),
  merchantName: z.string().trim().min(2).max(120),
  nominal: z.int32().min(1000).max(5_000_000),
  merchantLat: z.number().min(-90).max(90).nullish(),
  merchantLng: z.number().min(-180).max(180).nullish(),
});

/**
 * Sandbox dry-run Uji Switch 4-Gate POS khusus evaluasi juri/Admin.
 * Tidak memotong saldo warga, tidak membekukan kartu produksi, dan tidak
 * menambah blok audit sehingga segel Base Sepolia produksi tetap utuh.
 */
export const POST = route(async (req: Request) => {
  await requireRole('ADMIN');
  const input = posPayload.parse(await json(req));

  const kpm = await prisma.keluargaKPM.findUnique({
    where: { id: input.kpmId },
    include: { kecamatan: { select: { nama: true, latitude: true, longitude: true } } },
  });
  if (!kpm) throw new ApiError(404, 'Data keluarga KPM tidak ditemukan.');

  const now = new Date();
  const windowStart = new Date(now.getTime() - VELOCITY_WINDOW_MINUTES * 60_000);
  const recentBlockedCount = await prisma.transaksiBansos.count({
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

  return Response.json({
    sandbox: true,
    data: {
      status: evaluation.approved ? 'DISETUJUI' : 'DIBLOKIR',
      alasanBlokir: evaluation.alasanBlokir,
      distanceKm: evaluation.distanceKm,
      kategori: evaluation.kategori,
    },
    evaluation,
  });
});
