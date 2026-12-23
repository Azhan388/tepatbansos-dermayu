import { route } from '@/lib/api';
import { session } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const POST = route(async (_req: Request) => {
  await session(null);
  return Response.json({ success: true });
});
