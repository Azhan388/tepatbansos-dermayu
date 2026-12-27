import { connection } from 'next/server';
import Login from './login';

function sanitizeNextPath(raw: string | string[] | undefined): string | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  // Hanya izinkan path internal yang diawali "/" (tolak "//", "http:", "/api")
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/api')) {
    return null;
  }
  return trimmed;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const safeNext = sanitizeNextPath(params.next);
  const demo = process.env.NODE_ENV === 'development' || process.env.DEMO_MODE === 'true';

  return (
    <Login
      nextPath={safeNext}
      accounts={
        demo
          ? [
              { role: 'Admin', email: 'admin@tepatbansos.indramayu.id', password: 'admin123' },
              { role: 'Verifikator', email: 'verifikator@sindang.indramayu.id', password: 'verif123' },
              { role: 'Merchant e-Warong', email: 'kasir.ewarong@bangodua.indramayu.id', password: 'kasir123' },
              { role: 'Merchant Indomaret', email: 'kasir.indomaret@indramayu.id', password: 'kasir123' },
              { role: 'Merchant Apotek', email: 'kasir.apotek@sindang.indramayu.id', password: 'kasir123' },
            ]
          : []
      }
    />
  );
}
