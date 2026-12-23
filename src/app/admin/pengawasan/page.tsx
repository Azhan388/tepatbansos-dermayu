import { access } from '../../_staff/access';
import Frame from '../../_staff/frame';
import { pengawasan } from '@/lib/pengawasan';
import Monitor from './monitor';

export const dynamic = "force-dynamic";

export default async function Pengawasan() {
  const user = await access('ADMIN');
  return <Frame user={user} title="Pengawasan & Anti-Judol"><Monitor {...await pengawasan()}/></Frame>;
}
