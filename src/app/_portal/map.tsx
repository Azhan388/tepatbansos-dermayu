'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { type Area, mono, score } from './common';
import { OdometerNumber, SlidingTabs } from './motion';

const levels = [
  { label: 'Kritis', range: '≥ 65', color: '#B84A27' },
  { label: 'Sedang', range: '45–64,99', color: '#C88A1E' },
  { label: 'Rendah', range: '< 45', color: '#2D6A4F' },
  { label: 'Belum Ada Sampel', range: '0 KK', color: '#9C968D' },
] as const;

function level(a: Area) {
  if (!a.totalKK) return levels[3];
  return levels[a.rataRataSkor >= 65 ? 0 : a.rataRataSkor >= 45 ? 1 : 2];
}

const point = (a: Area): [number, number] => [a.latitude, a.longitude];

function Focus({ areas, selected }: { areas: Area[]; selected?: Area }) {
  const map = useMap();
  useEffect(() => {
    map.stop();
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (selected) {
      map.flyTo(point(selected), 11.75, { duration: 0.55, animate });
    } else if (areas.length) {
      map.fitBounds(areas.map(point), { padding: [24, 24], maxZoom: 11.5 });
    }
  }, [areas, selected, map]);
  return null;
}

type ViewMode = 'all' | 'top5' | 'top10';

export default function PublicMap({ areas }: { areas: Area[] }) {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mode, setMode] = useState<ViewMode>('all');

  const q = query.trim().toLowerCase();
  const matches = areas.filter((a) => a.nama.toLowerCase().includes(q));
  const selected =
    matches.find((a) => a.nama.toLowerCase() === q) ??
    (q && matches.length === 1 ? matches[0] : undefined);

  const rankedAll = [...areas].sort(
    (a, b) =>
      b.rataRataSkor - a.rataRataSkor ||
      b.totalKK - a.totalKK ||
      a.nama.localeCompare(b.nama, 'id'),
  );

  const visibleAreas =
    mode === 'top5'
      ? rankedAll.filter((a) => a.totalKK > 0).slice(0, 5)
      : mode === 'top10'
        ? rankedAll.filter((a) => a.totalKK > 0).slice(0, 10)
        : rankedAll;

  const maxKK = Math.max(1, ...areas.map((a) => a.totalKK));

  return (
    <div className="sheet p-4 sm:p-6">
      {/* Kontrol Pencarian & Mode Tampilan */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="relative flex min-w-0 flex-1 items-end gap-2">
          <label className="min-w-0 flex-1">
            Cari atau pilih kecamatan (31 Kecamatan Indramayu)
            <input
              type="text"
              role="combobox"
              aria-expanded={dropdownOpen}
              aria-autocomplete="list"
              aria-controls="kecamatan-listbox"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setDropdownOpen(false);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Ketik nama kecamatan, misal: Sindang, Krangkeng..."
            />
          </label>
          {dropdownOpen && matches.length > 0 && (
            <ul
              id="kecamatan-listbox"
              role="listbox"
              className="absolute left-0 right-0 top-full z-[500] mt-1 max-h-56 overflow-y-auto rounded-lg border border-hairline bg-bg-surface p-1 shadow-md"
            >
              {matches.slice(0, 12).map((a) => (
                <li key={a.id} role="option" aria-selected={selected?.id === a.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuery(a.nama);
                      setDropdownOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-medium text-ink hover:bg-bg-subtle"
                  >
                    <span>{a.nama}</span>
                    <span className="font-mono text-[11px] tabular-nums text-secondary">
                      {a.totalKK > 0 ? a.rataRataSkor.toFixed(2).replace('.', ',') : '0 KK'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query && (
            <button
              type="button"
              className="outline-btn"
              onClick={() => {
                setQuery('');
                setDropdownOpen(false);
              }}
            >
              Reset
            </button>
          )}
        </div>

        <div className="w-full lg:w-auto lg:shrink-0">
          <SlidingTabs<ViewMode>
            layoutId="map-mode-pill"
            ariaLabel="Filter tampilan peta kecamatan"
            active={mode}
            onChange={setMode}
            items={[
              { id: 'all', label: 'Semua 31', count: areas.length },
              { id: 'top5', label: 'Top 5 Kritis' },
              { id: 'top10', label: 'Top 10 Kritis' },
            ]}
          />
        </div>
      </div>

      {q && !matches.length && (
        <p role="status" className="mt-3 text-sm text-secondary">
          Kecamatan tidak ditemukan. Periksa ejaan nama kecamatan.
        </p>
      )}

      {/* Legenda Warna 3 Tingkat + Netral */}
      <div className="my-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm">
        <strong className="text-ink">Tingkat Kerentanan:</strong>
        {levels.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-2 text-secondary">
            <span className="inline-block size-3 rounded-full" style={{ background: l.color }} />
            <span className="font-semibold text-ink">{l.label}</span>
            <span className={mono}>{l.range}</span>
          </span>
        ))}
      </div>

      {/* Kanvas Peta + Panel Detail di Luar Kanvas (Anti-Popup Terpotong) */}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <MapContainer
            className="district-map"
            bounds={areas.map(point)}
            zoomSnap={0.25}
            scrollWheelZoom={false}
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />
            <Focus areas={visibleAreas} selected={selected} />
            {visibleAreas.map((a) => {
              const isSelected = selected?.id === a.id;
              // Efek Focus Pull: titik lain meredup lembut saat 1 kecamatan dipilih
              const dimmed = Boolean(selected) && !isSelected;
              const baseRadius = a.totalKK ? 8 * Math.sqrt(a.totalKK / maxKK) + 5 : 5;
              const radius = isSelected ? 15 : dimmed ? Math.max(4, baseRadius * 0.85) : baseRadius;
              return (
                <CircleMarker
                  key={a.id}
                  center={point(a)}
                  radius={radius}
                  pathOptions={{
                    color: isSelected ? '#1C1B18' : '#FFFFFF',
                    weight: isSelected ? 3 : 1.5,
                    fillColor: level(a).color,
                    fillOpacity: isSelected ? 0.98 : dimmed ? 0.32 : 0.9,
                  }}
                  eventHandlers={{
                    click: () => setQuery(isSelected ? '' : a.nama),
                  }}
                />
              );
            })}
          </MapContainer>
        </div>

        {/* Panel Detail Eksternal (Slide-in, tidak pernah terpotong batas peta) */}
        <aside
          aria-live="polite"
          className="flex flex-col justify-between rounded-lg border border-hairline bg-paper p-4 sm:p-5"
        >
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key={selected.id}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>
                  <p className="kicker">Rincian Kecamatan</p>
                  <h3 className="text-xl font-bold text-ink">Kec. {selected.nama}</h3>
                  <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-ink">
                    <span
                      className="inline-block size-2.5 rounded-full"
                      style={{ background: level(selected).color }}
                    />
                    Kerentanan {level(selected).label}
                  </p>
                </div>

                {selected.totalKK > 0 ? (
                  <dl className="grid grid-cols-2 gap-3 border-y border-hairline py-4">
                    <div>
                      <dt className="text-xs text-secondary">Total KK Terdata</dt>
                      <dd className="mt-1 text-2xl font-bold text-lumbung">
                        <OdometerNumber value={selected.totalKK} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-secondary">Prioritas Utama</dt>
                      <dd className="mt-1 text-2xl font-bold text-accent-bata">
                        <OdometerNumber value={selected.prioritasUtama} />
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-secondary">Rata-rata Indeks Kebutuhan (SAW)</dt>
                      <dd className="mt-1 text-2xl font-bold text-ink">
                        <OdometerNumber value={selected.rataRataSkor} decimals={2} suffix=" / 100" />
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="rounded-md border border-hairline bg-bg-surface p-3 text-sm text-secondary">
                    Belum ada sampel survei keluarga di kecamatan ini. Titik tetap ditampilkan agar
                    cakupan 31 kecamatan Kabupaten Indramayu transparan.
                  </p>
                )}

                <button type="button" className="outline-btn w-full" onClick={() => setQuery('')}>
                  Tampilkan Semua Wilayah
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <p className="kicker">Panduan Peta</p>
                <h3 className="text-lg font-bold text-ink">31 Kecamatan Indramayu</h3>
                <p className="text-sm leading-relaxed text-secondary">
                  Klik lingkaran di peta atau pilih dari daftar di bawah untuk memfokuskan satu
                  kecamatan dan melihat jumlah KK terdata serta tingkat kerentanannya.
                </p>
                <div className="border-t border-hairline pt-3 text-xs text-secondary">
                  Ukuran lingkaran mencerminkan jumlah keluarga terdata; warna menunjukkan tingkat
                  kerentanan rata-rata.
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      {/* Daftar Peringkat Kecamatan */}
      <div className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-ink">
            Daftar Kecamatan ({visibleAreas.length} ditampilkan)
          </h3>
          <p className="text-xs text-secondary">Diurutkan dari kerentanan tertinggi ke terendah.</p>
        </div>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAreas.map((a, i) => {
            const isSelected = selected?.id === a.id;
            const lv = level(a);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setQuery(isSelected ? '' : a.nama)}
                  className={`flex w-full items-center gap-2.5 rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${
                    isSelected
                      ? 'border-lumbung bg-lumbung text-bg-surface'
                      : 'border-hairline bg-paper text-ink hover:bg-bg-subtle'
                  }`}
                >
                  <span className={`${mono} text-xs opacity-70`}>{String(i + 1).padStart(2, '0')}</span>
                  <strong className="min-w-0 flex-1 truncate">{a.nama}</strong>
                  <span
                    className="inline-block size-2 shrink-0 rounded-full"
                    style={{ background: isSelected ? '#FFFFFF' : lv.color }}
                  />
                  <span className={`${mono} text-xs font-semibold`}>
                    {a.totalKK ? score(a.rataRataSkor) : '0 KK'}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
