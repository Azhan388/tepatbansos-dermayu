import { ranking } from '@/lib/kpm';
import { access } from '../_staff/access';
import Frame from '../_staff/frame';
import Survey from './survey';

export const dynamic = 'force-dynamic';

export default async function Verifikator() {
  const user = await access('VERIFIKATOR');
  return <Frame user={user} title="Survei Keluarga KPM">
    {user.kecamatanId && user.kecamatan ? <Survey area={user.kecamatan.nama} areaId={user.kecamatanId}
      rows={(await ranking()).filter(row=>row.kecamatanId===user.kecamatanId)}/> : <p role="alert">Hubungi admin untuk menetapkan kecamatan tugas.</p>}
  </Frame>;
}
