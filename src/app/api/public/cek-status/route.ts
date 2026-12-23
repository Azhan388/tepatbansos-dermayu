import { z } from 'zod';
import { route, query } from '@/lib/api';
import { nik, ranking } from '@/lib/kpm';

const schema = z.strictObject({ q: z.union([nik, z.string().trim().min(3).max(120).regex(/\p{L}/u)]) });
export const dynamic = 'force-dynamic';

export const GET = route(async (req: Request) => {
  const { q } = schema.parse(query(req));
  const keluarga = await ranking();
  const kondisi = (nilai: number) => nilai >= 4 ? 'Sangat perlu perbaikan' : nilai === 3 ? 'Perlu perhatian' : 'Relatif baik';
  const data = keluarga.filter(k => k.nik === q || k.namaKepalaKeluarga.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 20).map(k => ({
      nik: `${k.nik.slice(0, 6)}******${k.nik.slice(-4)}`, namaKepalaKeluarga: k.namaKepalaKeluarga,
      kecamatan: k.kecamatan.nama, desa: k.desa, statusVerifikasi: k.statusVerifikasi, statusKartu:k.statusKartu,
      skorAkhir: k.skorAkhir, peringkat: k.peringkat, kategori: k.kategori, total: keluarga.length,
      // Jangan publikasikan nominal pendapatan atau jumlah tanggungan persis lewat pencarian nama.
      penghasilan: k.penghasilanBulanan < 1000000 ? 'Di bawah Rp1 juta per bulan' : k.penghasilanBulanan < 3000000 ? 'Rp1 juta hingga kurang dari Rp3 juta per bulan' : 'Rp3 juta atau lebih per bulan',
      tanggungan: k.jumlahTanggungan >= 5 ? '5 orang atau lebih' : k.jumlahTanggungan >= 3 ? '3–4 orang' : 'Kurang dari 3 orang',
      hunian: kondisi(k.skorHunian), sanitasi: kondisi(k.skorSanitasi),
    }));
  return Response.json({ data });
});
