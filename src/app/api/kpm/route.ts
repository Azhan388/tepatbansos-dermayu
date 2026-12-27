import { ApiError, json, query, route } from '@/lib/api';
import { petugas } from '@/lib/auth';
import { hitungDesilDTSEN } from '@/lib/dtsen';
import { cekAkses, filter, ranking, survei } from '@/lib/kpm';
import { appendAuditBlock } from '@/lib/ledger';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = route(async (req: Request) => {
  const { wilayah } = await petugas();
  const f = filter.parse(query(req));
  cekAkses(wilayah, { kecamatanId: f.kecamatanId });
  const kecamatanId = wilayah ?? f.kecamatanId;
  const q = f.q?.toLowerCase();
  const all = (await ranking()).filter(
    (k) =>
      (!kecamatanId || k.kecamatanId === kecamatanId) &&
      (!f.kategori || k.kategori === f.kategori) &&
      (!f.statusVerifikasi || k.statusVerifikasi === f.statusVerifikasi) &&
      (!q || k.nik.includes(q) || k.namaKepalaKeluarga.toLowerCase().includes(q)),
  );
  const total = all.length;
  const page = f.page ?? 1;
  const limit = f.limit;
  const sliced = limit ? all.slice((page - 1) * limit, page * limit) : all;
  const data = sliced.map((k) => ({
    ...k,
    nik: k.nik && k.nik.length >= 10 ? `${k.nik.slice(0, 6)}******${k.nik.slice(-4)}` : '****************',
  }));
  return Response.json({ data, total, page, limit: limit ?? total });
});

export const POST = route(async (req: Request) => {
  const { user, wilayah } = await petugas();
  const input = survei.parse(await json(req, 3 * 1024 * 1024));
  cekAkses(wilayah, input);
  if (input.statusVerifikasi && input.statusVerifikasi !== 'MENUNGGU') {
    throw new ApiError(400, 'Simpan survei dahulu, lalu verifikasi melalui peringkat SAW.');
  }
  const initialDesil = hitungDesilDTSEN(50, input.penghasilanBulanan, input.jumlahTanggungan).desil;
  const data = await prisma.$transaction(async (tx) => {
    const created = await tx.keluargaKPM.create({
      data: { ...input, desil: initialDesil, createdById: user.id },
    });
    await appendAuditBlock(tx, {
      kpmId: created.id,
      actorName: user.name,
      actorRole: user.role,
      aksi: 'SURVEY_CREATE',
      nilaiSebelum: 'Belum terdata',
      nilaiSesudah: `Penghasilan Rp${created.penghasilanBulanan.toLocaleString('id-ID')} · Tanggungan ${created.jumlahTanggungan} · Desil ${initialDesil}`,
      alasan: input.catatanVerifikator || 'Pendataan survei lapangan awal',
      isAnomali: false,
    });
    return created;
  });
  return Response.json({ data }, { status: 201 });
});
