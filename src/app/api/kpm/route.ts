import { ApiError, json, query, route } from '@/lib/api';
import { petugas } from '@/lib/auth';
import { cekAkses, filter, ranking, survei } from '@/lib/kpm';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = route(async (req: Request) => {
  const { wilayah } = await petugas();
  const f = filter.parse(query(req));
  cekAkses(wilayah, { kecamatanId: f.kecamatanId });
  const kecamatanId = wilayah ?? f.kecamatanId;
  const q = f.q?.toLowerCase();
  const data = (await ranking()).filter(k =>
    (!kecamatanId || k.kecamatanId === kecamatanId) &&
    (!f.kategori || k.kategori === f.kategori) &&
    (!f.statusVerifikasi || k.statusVerifikasi === f.statusVerifikasi) &&
    (!q || k.nik.includes(q) || k.namaKepalaKeluarga.toLowerCase().includes(q)));
  return Response.json({ data, total: data.length });
});

export const POST = route(async (req: Request) => {
  const { user, wilayah } = await petugas();
  const input = survei.parse(await json(req, 3 * 1024 * 1024));
  cekAkses(wilayah, input);
  if (input.statusVerifikasi && input.statusVerifikasi !== 'MENUNGGU')
    throw new ApiError(400,'Simpan survei dahulu, lalu verifikasi melalui peringkat SAW.');
  const data = await prisma.keluargaKPM.create({ data: { ...input, createdById: user.id } });
  return Response.json({ data }, { status: 201 });
});
