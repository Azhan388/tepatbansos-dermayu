import { Prisma } from '@prisma/client';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export type IdContext = { params: Promise<{ id: string }> };
export const idParam = z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).pipe(z.int32().positive());
export const query = (req: Request) => Object.fromEntries(new URL(req.url).searchParams);

export async function body(req: Request, limit: number) {
  const tooLarge = new ApiError(413, 'Ukuran data melebihi batas.');
  if (Number(req.headers.get('content-length')) > limit) throw tooLarge;
  const reader = req.body?.getReader();
  if (!reader) throw new ApiError(400, 'Isi permintaan kosong.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw tooLarge; }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), { headers: req.headers });
}

export async function json(req: Request, limit = 32768): Promise<unknown> {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') ?? ''))
    throw new ApiError(415, 'Gunakan application/json.');
  const data = await body(req, limit);
  try { return await data.json(); }
  catch { throw new ApiError(400, 'JSON tidak valid.'); }
}

function failure(err: unknown) {
  if (err instanceof z.ZodError) return Response.json({ error: 'Periksa kembali isian formulir Anda.',
    issues: err.issues.map(({ path, message }) => ({ path, message })) }, { status: 400 });
  if (err instanceof ApiError) return Response.json({ error: err.message }, { status: err.status });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2034') return Response.json({error:'Data berubah. Muat ulang lalu coba lagi.'},{status:409});
    if (err.code === 'P2002') return Response.json({ error: 'Data unik sudah terdaftar.' }, { status: 409 });
    if (err.code === 'P2003') return Response.json({ error: 'Referensi tidak valid.' }, { status: 400 });
    if (err.code === 'P2025') return Response.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
  }
  console.error('Kesalahan API:', err instanceof Error ? err.name : 'Unknown');
  return Response.json({ error: 'Layanan sedang terganggu. Coba lagi nanti.' }, { status: 500 });
}

export function route<T extends [Request, ...unknown[]]>(handler: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    const req = args[0];
    let response: Response;
    try {
      const origin = req.headers.get('origin');
      if (req.method !== 'GET' && origin && origin !== new URL(req.url).origin)
        throw new ApiError(403, 'Origin tidak diizinkan.');
      response = await handler(...args);
    } catch (err) { response = failure(err); }
    if (!response.headers.has('Cache-Control')) {
      response.headers.set('Cache-Control', 'private, no-store');
    }
    return response;
  };
}
