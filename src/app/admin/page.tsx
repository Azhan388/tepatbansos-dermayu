import { AlertTriangle, Clock3, ShieldCheck, Users } from 'lucide-react';
import { ranking } from '@/lib/kpm';
import { pengawasan } from '@/lib/pengawasan';
import { prisma } from '@/lib/prisma';
import { DesilChart } from '@/components/DesilChart';
import { OdometerNumber } from '../_portal/motion';
import { access } from '../_staff/access';
import Frame from '../_staff/frame';
import CommandCenter from './command-center';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await access('ADMIN');
  const [rows, areas, reports, monitorData] = await Promise.all([
    ranking(),
    prisma.kecamatan.findMany({ select: { id: true, nama: true }, orderBy: { nama: 'asc' } }),
    prisma.laporanSanggah.count({ where: { jenis: 'SANGGAH', status: 'BARU' } }),
    pengawasan(),
  ]);

  const prioritasCount = rows.filter((r) => r.desil <= 2).length;
  const menungguCount = rows.filter((r) => r.statusVerifikasi === 'MENUNGGU').length;

  const desilDist = Array.from({ length: 10 }, (_, idx) => {
    const desil = idx + 1;
    return { desil, count: rows.filter((r) => r.desil === desil).length };
  });

  const metrics = [
    {
      label: 'Total KK Terdata',
      sub: '31 Kec. Indramayu',
      n: rows.length,
      color: 'text-lumbung',
      iconBg: 'bg-paper border border-hairline text-lumbung',
      Icon: Users,
    },
    {
      label: 'Prioritas Utama',
      sub: 'Desil 1–2 DTSEN 2026',
      n: prioritasCount,
      color: 'text-accent-bata',
      iconBg: 'bg-paper border border-hairline text-accent-bata',
      Icon: ShieldCheck,
    },
    {
      label: 'Menunggu Verifikasi',
      sub: 'Antrean petugas dinas',
      n: menungguCount,
      color: 'text-[var(--civic-wait)]',
      iconBg: 'bg-paper border border-hairline text-[var(--civic-wait)]',
      Icon: Clock3,
    },
    {
      label: 'Sanggah Baru',
      sub: 'Perlu tindak lanjut',
      n: reports,
      color: 'text-ink',
      iconBg: 'bg-paper border border-hairline text-ink',
      Icon: AlertTriangle,
    },
  ] as const;

  return (
    <Frame user={user} title="Command Center Dinas Sosial">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, sub, n, color, iconBg, Icon }) => (
          <div key={label} className="civic-card civic-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <dt className="text-xs font-bold text-secondary leading-snug">{label}</dt>
              <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                <Icon className="w-4 h-4" />
              </span>
            </div>
            <div>
              <dd className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${color}`}>
                <OdometerNumber value={n} />
              </dd>
              <p className="text-[11px] text-ink-muted mt-1 truncate">{sub}</p>
            </div>
          </div>
        ))}
      </dl>

      <DesilChart data={desilDist} />

      <CommandCenter rows={rows} areas={areas} monitorData={monitorData} />
    </Frame>
  );
}
