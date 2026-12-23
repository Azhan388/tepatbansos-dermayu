import { StatusLaporan } from '@prisma/client';
import { z } from 'zod';
import { idParam, json, route, type IdContext } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const schema = z.strictObject({
  status: z.enum(StatusLaporan).optional(), tanggapanAdmin: z.string().trim().min(1).max(3000).nullish(),
}).refine(v => Object.keys(v).length > 0, 'Tidak ada perubahan.');

export const dynamic = 'force-dynamic';

export const PATCH = route(async (req: Request, ctx: IdContext) => {
  await requireRole('ADMIN');
  const id = idParam.parse((await ctx.params).id);
  const input = schema.parse(await json(req));
  const data = await prisma.laporanSanggah.update({ where: { id }, data: input });
  return Response.json({ data });
});
