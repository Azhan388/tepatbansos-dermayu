import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { appendAuditBlock } from '@/lib/ledger';
import { pengawasan } from '@/lib/pengawasan';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = route(async (_req: Request) => {
  await requireRole('ADMIN');
  return Response.json({ data: await pengawasan() });
});

const form = z.strictObject({
  kpmId: z.int32().positive(),
  statusKartu: z.enum(['AKTIF', 'DIBEKUKAN']),
  alasan: z.string().trim().min(5).max(500).optional(),
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole('ADMIN');
  const { kpmId, statusKartu, alasan } = form.parse(await json(req));
  const beku = statusKartu === 'DIBEKUKAN';
  const sebelum = beku ? 'AKTIF' : 'DIBEKUKAN';
  const data = await prisma.$transaction(async (tx) => {
    const result = await tx.keluargaKPM.updateMany({
      where: {
        id: kpmId,
        statusVerifikasi: 'TERVERIFIKASI',
        nomorKartuPKH: { not: null },
        statusKartu: sebelum,
      },
      data: { statusKartu },
    });
    if (!result.count) throw new ApiError(409, 'Status kartu tidak sesuai. Muat ulang data.');
    return appendAuditBlock(tx, {
      kpmId,
      actorName: user.name,
      actorRole: user.role,
      aksi: beku ? 'CARD_FREEZE' : 'CARD_UNFREEZE',
      nilaiSebelum: sebelum,
      nilaiSesudah: statusKartu,
      alasan: alasan || 'Tindakan manual melalui monitor kartu KKS Digital',
      isAnomali: beku,
    });
  });
  return Response.json({ data });
});
