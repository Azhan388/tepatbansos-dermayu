import { prisma } from '@/lib/prisma';
import { access } from '../../_staff/access';
import Frame from '../../_staff/frame';
import Report from './report';

export const dynamic = 'force-dynamic';

export default async function Reports() {
  const user = await access('ADMIN');
  const rows = await prisma.laporanSanggah.findMany({include:{kecamatan:true},orderBy:{id:'desc'}});
  return <Frame user={user} title="Usul & Sanggah">
    {!rows.length && <p>Belum ada laporan warga.</p>}
    {rows.map(row=><Report key={row.id} row={row}/>)}
  </Frame>;
}
