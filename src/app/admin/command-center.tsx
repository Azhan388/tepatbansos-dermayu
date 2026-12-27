'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { pengawasan } from '@/lib/pengawasan';
import { SlidingTabs } from '../_portal/motion';
import type { Family } from '../_staff/frame';
import Monitor from './pengawasan/monitor';
import PolicyLab from './policy-lab';
import Ranking from './ranking';

type PengawasanData = Awaited<ReturnType<typeof pengawasan>>;
type AdminTab = 'verifikasi' | 'pos' | 'audit' | 'policy';

export default function CommandCenter({
  rows,
  areas,
  monitorData,
}: {
  rows: Family[];
  areas: { id: number; nama: string }[];
  monitorData: PengawasanData;
}) {
  const [tab, setTab] = useState<AdminTab>('verifikasi');
  const reduced = useReducedMotion();

  return (
    <div className="space-y-5">
      <SlidingTabs<AdminTab>
        layoutId="admin-command-center-pill"
        ariaLabel="Menu utama admin dinas"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'verifikasi', label: 'Data Warga', count: rows.length },
          { id: 'pos', label: 'Kartu KKS', count: monitorData.kartu.filter((k) => k.statusKartu === 'AKTIF').length },
          { id: 'audit', label: 'Keamanan', count: monitorData.audit.length },
          { id: 'policy', label: 'Simulasi' },
        ]}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === 'verifikasi' && <Ranking rows={rows} areas={areas} />}
          {tab === 'pos' && <Monitor {...monitorData} initialSection="pos" hideSectionSwitcher />}
          {tab === 'audit' && <Monitor {...monitorData} initialSection="audit" hideSectionSwitcher />}
          {tab === 'policy' && <PolicyLab rows={rows} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
