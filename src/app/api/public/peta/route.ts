import { route } from '@/lib/api';
import { ranking } from '@/lib/kpm';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = route(async (_req: Request) => {
  const kecamatan = await prisma.kecamatan.findMany({ orderBy: { nama: 'asc' } });
  const rows = await ranking();
  const groups = new Map(kecamatan.map(k => [k.id, { totalKK: 0, prioritasUtama: 0, jumlahSkor: 0 }]));
  const sanggahAktif = await prisma.laporanSanggah.count({
    where: { jenis: 'SANGGAH', status: { in: ['BARU', 'DIPROSES'] } },
  });
  const anomali = await prisma.auditLog.count({where:{isAnomali:true}});
  const diblokir = await prisma.transaksiBansos.count({where:{kategori:'TERLARANG_JUDOL',status:'DIBLOKIR'}});
  const kartuAktif = await prisma.keluargaKPM.count({where:{statusKartu:'AKTIF'}});
  const kpi = { anomali, diblokir, kartuAktif, totalKK: rows.length, prioritasUtama: 0, terverifikasi: 0, totalKecamatan: kecamatan.length, sanggahAktif };
  for (const row of rows) {
    const group = groups.get(row.kecamatanId)!;
    group.totalKK++;
    group.jumlahSkor += row.skorAkhir;
    if (row.kategori === 'PRIORITAS_UTAMA') { group.prioritasUtama++; kpi.prioritasUtama++; }
    if (row.statusVerifikasi === 'TERVERIFIKASI') kpi.terverifikasi++;
  }
  const data = kecamatan.map(k => {
    const { totalKK, prioritasUtama, jumlahSkor } = groups.get(k.id)!;
    return { ...k, totalKK, prioritasUtama, rataRataSkor: totalKK ? Number((jumlahSkor / totalKK).toFixed(2)) : 0 };
  });
  return Response.json({ data, kpi, daftarKecamatan: kecamatan.map(({ id, nama }) => ({ id, nama })) });
});
