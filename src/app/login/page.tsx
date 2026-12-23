import { connection } from 'next/server';
import Login from './login';

export default async function Page() {
  await connection();
  const demo = process.env.NODE_ENV === 'development' || process.env.DEMO_MODE === 'true';
  return <Login accounts={demo ? [
    { role: 'Admin', email: 'admin@tepatbansos.indramayu.id', password: 'admin123' },
    { role: 'Verifikator', email: 'verifikator@sindang.indramayu.id', password: 'verif123' },
  ] : []}/>;
}
