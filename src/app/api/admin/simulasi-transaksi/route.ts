import { ApiError, route } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const POST = route(async (_req: Request) => {
  throw new ApiError(
    410,
    'Endpoint simulasi transaksi V1 telah dinonaktifkan demi pemisahan wewenang. Gunakan Terminal Kasir Mitra (/kasir) untuk transaksi nyata atau Tab Uji Switch untuk sandbox evaluasi.',
  );
});
