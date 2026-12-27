import { StatusVerifikasi } from '@prisma/client';
import { z } from 'zod';
import { ApiError, idParam } from './api';
import { prisma } from './prisma';
import { hitungRankingSAW } from './saw';

export const nik = z.string().trim().regex(/^\d{16}$/);
export const nama = z.string().trim().min(2).max(120).regex(/\p{L}/u);
const prefix = 'data:image/webp;base64,';
export const foto = z.string().refine(value => {
  if (/^\/uploads\/[a-f0-9-]{36}\.webp$/.test(value)) return true;
  if (!value.startsWith(prefix)) return false;
  const encoded = value.slice(prefix.length);
  const bytes = Buffer.from(encoded, 'base64');
  return bytes.length >= 20 && bytes.length <= 2 * 1024 * 1024 &&
    bytes.toString('base64') === encoded && bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) === bytes.length - 8;
}, 'Foto WebP tidak valid.').nullish();
const skor = z.int().min(1).max(5);
const status = z.enum(StatusVerifikasi);
export const survei = z.strictObject({
  nik, namaKepalaKeluarga: nama, kecamatanId: z.int32().positive(),
  desa: z.string().trim().min(2).max(100), alamat: z.string().trim().min(3).max(500),
  penghasilanBulanan: z.int32().nonnegative(), jumlahTanggungan: z.int32().positive(),
  skorHunian: skor, skorPekerjaan: skor, skorSanitasi: skor,
  fotoRumahUrl: foto, catatanVerifikator: z.string().trim().max(2000).nullish(),
  statusVerifikasi: status.optional(),
});
export const perubahan = survei.partial().extend({ alasan: z.string().trim().max(1000).optional() }).refine(v => Object.keys(v).length > 0, 'Tidak ada perubahan.');
export const filter = z.strictObject({
  kecamatanId: idParam.optional(),
  statusVerifikasi: status.optional(),
  q: z.string().trim().max(120).optional(),
  kategori: z.enum(['PRIORITAS_UTAMA', 'LAYAK', 'PERLU_VERIFIKASI', 'TIDAK_LAYAK']).optional(),
  page: z.string().regex(/^[1-9]\d{0,4}$/).transform(Number).optional(),
  limit: z.string().regex(/^[1-9]\d{0,2}$/).transform(Number).optional(),
});

export function cekAkses(wilayah: number | undefined, data: Partial<z.infer<typeof survei>>) {
  if (wilayah === undefined) return;
  if (data.statusVerifikasi !== undefined) throw new ApiError(403, 'Hanya admin dapat menentukan status.');
  if (data.kecamatanId !== undefined && data.kecamatanId !== wilayah)
    throw new ApiError(403, 'Di luar wilayah tugas.');
}

// Normalisasi kabupaten dan urutan seri harus sama di semua endpoint.
export async function ranking() {
  return hitungRankingSAW(await prisma.keluargaKPM.findMany({
    orderBy: { id: 'asc' },
    include: { kecamatan: { select: { nama: true, latitude: true, longitude: true } } },
  }));
}
