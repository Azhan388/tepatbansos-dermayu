import { route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = route(async (_req: Request) => {
  await requireRole('ADMIN');
  const data = await prisma.laporanSanggah.findMany({ orderBy: { id: 'desc' }, include: { kecamatan: true } });
  return Response.json({ data });
});
