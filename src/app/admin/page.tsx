import { ranking } from '@/lib/kpm';
import { prisma } from '@/lib/prisma';
import { access } from '../_staff/access';
import Frame from '../_staff/frame';
import Ranking from './ranking';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await access('ADMIN');
  const rows = await ranking();
  const areas = await prisma.kecamatan.findMany({select:{id:true,nama:true},orderBy:{nama:'asc'}});
  const reports = await prisma.laporanSanggah.count({where:{jenis:'SANGGAH',status:'BARU'}});
  const metrics = [
    ['Total KK Terdata',rows.length],['Prioritas Utama',rows.filter(r=>r.kategori==='PRIORITAS_UTAMA').length],
    ['Menunggu Verifikasi',rows.filter(r=>r.statusVerifikasi==='MENUNGGU').length],['Laporan Sanggah Baru',reports],
  ] as const;
  return <Frame user={user} title="Peringkat SAW">
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {metrics.map(([label,n])=><div key={label} className="sheet flex flex-col justify-between gap-3 p-4">
        <dt className="text-sm text-secondary">{label}</dt><dd className="font-mono text-3xl font-semibold tabular-nums text-lumbung">{n.toLocaleString('id-ID')}</dd>
      </div>)}
    </dl>
    <Ranking rows={rows} areas={areas}/>
  </Frame>;
}
