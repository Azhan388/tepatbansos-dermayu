'use client';

interface DesilBucket {
  desil: number;
  count: number;
}

export function DesilChart({ data, title = 'Distribusi Keluarga per Desil DTSEN 2026' }: { data: DesilBucket[]; title?: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="civic-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-bata">Analitik DTSEN 2026</p>
          <h3 className="text-base font-bold text-ink mt-0.5">{title}</h3>
        </div>
        <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-full bg-bg-subtle text-secondary whitespace-nowrap">
          Total {total} KK
        </span>
      </div>

      <div className="grid grid-cols-10 gap-1.5 sm:gap-2.5 items-end h-36 pt-4">
        {data.map((item) => {
          const pct = Math.max(6, Math.round((item.count / max) * 100));
          const isPriority = item.desil <= 2;
          const isEligible = item.desil >= 3 && item.desil <= 4;
          const barColor = isPriority
            ? 'bg-accent-bata'
            : isEligible
              ? 'bg-lumbung'
              : 'bg-border-strong/75';
          return (
            <div key={item.desil} className="flex flex-col items-center gap-1.5 h-full justify-end group">
              <span className="font-mono text-[11px] font-bold text-ink">{item.count}</span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-md transition-all duration-500 ease-out group-hover:opacity-85 ${barColor}`}
                  style={{ height: `${pct}%` }}
                  title={`Desil ${item.desil}: ${item.count} KK`}
                />
              </div>
              <span className="font-mono text-[10px] font-semibold text-secondary">D{item.desil}</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-hairline text-xs text-secondary">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-accent-bata shrink-0" />
          Desil 1–2 (Prioritas Utama)
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-lumbung shrink-0" />
          Desil 3–4 (Rentan Layak)
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-border-strong/75 shrink-0" />
          Desil 5–10 (Non-Prioritas)
        </span>
      </div>
    </div>
  );
}
