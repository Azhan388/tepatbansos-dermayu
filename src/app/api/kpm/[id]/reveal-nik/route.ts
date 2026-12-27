import { ApiError, idParam, route } from '@/lib/api';
import { petugas } from '@/lib/auth';
import { appendAuditBlock } from '@/lib/ledger';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { user, wilayah } = await petugas();
  const id = idParam.parse((await params).id);

  const kpm = await prisma.keluargaKPM.findUnique({
    where: { id },
    select: { id: true, nik: true, namaKepalaKeluarga: true, kecamatanId: true },
  });

  if (!kpm) throw new ApiError(404, 'Data KPM tidak ditemukan.');
  if (wilayah && kpm.kecamatanId !== wilayah) {
    throw new ApiError(403, 'Anda tidak berwenang membuka NIK di luar kecamatan tugas.');
  }

  await prisma.$transaction(async (tx) => {
    await appendAuditBlock(tx, {
      kpmId: kpm.id,
      actorName: user.name,
      actorRole: user.role,
      aksi: 'NIK_REVEAL',
      nilaiSebelum: 'NIK Tersamar (UU PDP)',
      nilaiSesudah: `Akses NIK penuh oleh ${user.role}`,
      alasan: `Petugas ${user.name} membuka NIK penuh untuk verifikasi lapangan atas nama ${kpm.namaKepalaKeluarga}.`,
      isAnomali: false,
    });
  });

  return Response.json({ id: kpm.id, nik: kpm.nik, audited: true });
});
