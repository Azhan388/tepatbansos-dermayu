import { PrismaClient } from '@prisma/client';
import { hitungRankingSAW } from '../src/lib/saw';

const prisma = new PrismaClient();
async function tampilkanRanking() {
  const keluarga = await prisma.keluargaKPM.findMany({ orderBy: { nik: 'asc' } });
  const ranking = hitungRankingSAW(keluarga).map(({ peringkat, namaKepalaKeluarga, skorAkhir, kategori }) => ({ peringkat, namaKepalaKeluarga, skor: skorAkhir.toFixed(2), kategori }));
  console.log('5 keluarga teratas');
  console.table(ranking.slice(0, 5));
  console.log('3 keluarga terbawah');
  console.table(ranking.slice(-3));
}
tampilkanRanking().catch((galat) => {
  console.error('Gagal membaca peringkat:', galat);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
