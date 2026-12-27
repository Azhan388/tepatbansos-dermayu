import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const revokeSchema = z.strictObject({
  sessionId: z.string().min(8).max(80),
});

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireRole('ADMIN');
  const [sessions, attempts] = await Promise.all([
    prisma.userSession.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
      include: { user: { select: { name: true, email: true, role: true } } },
    }),
    prisma.loginAttempt.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
  ]);
  return Response.json({ sessions, attempts });
});

export const POST = route(async (req: Request) => {
  await requireRole('ADMIN');
  const { sessionId } = revokeSchema.parse(await json(req));
  const updated = await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count === 0) {
    throw new ApiError(404, 'Sesi tidak ditemukan atau sudah dicabut.');
  }
  return Response.json({ revoked: true, sessionId });
});
