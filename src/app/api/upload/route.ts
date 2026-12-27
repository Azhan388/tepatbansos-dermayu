import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { ApiError, body, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { enforcePersistentRateLimit } from '@/lib/ratelimit';

const limit = 2 * 1024 * 1024;
const gambar = z.file().min(1).max(limit).mime(['image/jpeg', 'image/png', 'image/webp']);

export const dynamic = 'force-dynamic';

export const POST = route(async (req: Request) => {
  // Rate limit ketat untuk mencegah CPU DoS pada sharp: maks 5 unggahan / 10 menit per IP.
  await enforcePersistentRateLimit(
    req,
    'upload_image',
    5,
    10 * 60_000,
    'Batas unggah foto tercapai (maksimal 5 foto per 10 menit).',
  );

  // Wajib sesi petugas ATAU header konteks formulir Usul & Sanggah publik yang valid.
  const uploadIntent = req.headers.get('x-upload-context');
  if (uploadIntent !== 'public-sanggah') {
    await requireRole('ADMIN', 'VERIFIKATOR');
  }

  if (!/^multipart\/form-data;/i.test(req.headers.get('content-type') ?? '')) {
    throw new ApiError(415, 'Gunakan multipart/form-data.');
  }
  const input = await body(req, limit + 16384);
  const form = await input.formData().catch(() => {
    throw new ApiError(400, 'Form tidak valid.');
  });
  const file = form.get('file');
  if (file instanceof File && file.size > limit) throw new ApiError(413, 'Ukuran maksimum 2 MB.');
  const image = gambar.parse(file);
  let output: Buffer;
  try {
    const source = sharp(Buffer.from(await image.arrayBuffer()), { limitInputPixels: 25000000 });
    const meta = await source.metadata();
    if (`image/${meta.format}` !== image.type || (meta.pages ?? 1) > 1) throw new Error();
    output = await source
      .rotate()
      .resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();
  } catch {
    throw new ApiError(400, 'Gambar rusak atau format tidak sesuai.');
  }
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
    if (output.length > limit) throw new ApiError(413, 'Foto hasil kompresi melebihi 2 MB.');
    return Response.json({ url: `data:image/webp;base64,${output.toString('base64')}` }, { status: 201 });
  }
  const dir = join(process.cwd(), 'public', 'uploads');
  const name = `${randomUUID()}.webp`;
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), output, { flag: 'wx' });
  return Response.json({ url: `/uploads/${name}` }, { status: 201 });
});
