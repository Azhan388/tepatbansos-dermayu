import { route } from '@/lib/api';
import { requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = route(async (_req: Request) =>
  Response.json({ user: await requireRole('ADMIN', 'VERIFIKATOR') }));
