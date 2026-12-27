import { randomInt } from 'node:crypto';
import { JenisLaporan, Prisma } from '@prisma/client';
import { z } from 'zod';
import { ApiError, json, query, route } from '@/lib/api';
import { foto, nama, nik } from '@/lib/kpm';
import { prisma } from '@/lib/prisma';
import { enforcePersistentRateLimit } from '@/lib/ratelimit';

const laporan = z.strictObject({
  jenis: z.enum(JenisLaporan), nikTarget: nik, namaTarget: nama, kecamatanId: z.int32().positive(),
  namaPelapor: nama, noHpPelapor: z.string().trim().regex(/^(?:0|\+?62)8\d{8,11}$/),
  alasan: z.string().trim().min(10).max(3000), buktiFotoUrl: foto,
});
const pelacakan = z.strictObject({ tiket: z.string().trim().toUpperCase().regex(/^SGH-\d{4}-[A-Z0-9]{4}$/) });
const select = { kodeTiket: true, jenis: true, status: true, tanggapanAdmin: true, createdAt: true, updatedAt: true } as const;

export const dynamic = 'force-dynamic';

export const POST = route(async (req: Request) => {
  await enforcePersistentRateLimit(req, 'public_sanggah', 5, 10 * 60_000, 'Batas pengiriman laporan tercapai. Coba lagi 10 menit lagi.');
  const input = laporan.parse(await json(req, 3 * 1024 * 1024));
  for (let i = 0; i < 6; i++) {
    const suffix = randomInt(36 ** 4).toString(36).toUpperCase().padStart(4, '0');
    try {
      const data = await prisma.laporanSanggah.create({ data: { ...input, kodeTiket: `SGH-2026-${suffix}` }, select });
      return Response.json(data, { status: 201 });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
  }
  throw new ApiError(503, 'Tiket belum tersedia. Coba lagi.');
});

export const GET = route(async (req: Request) => {
  await enforcePersistentRateLimit(req, 'public_sanggah_track', 30, 60_000, 'Terlalu banyak permintaan pelacakan tiket. Tunggu 1 menit.');
  const { tiket } = pelacakan.parse(query(req));
  const data = await prisma.laporanSanggah.findUnique({ where: { kodeTiket: tiket }, select });
  if (!data) throw new ApiError(404, 'Tiket tidak ditemukan.');
  return Response.json(data);
});
