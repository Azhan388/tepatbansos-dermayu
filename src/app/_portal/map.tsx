'use client';

import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { type Area, mono, score } from './common';

const levels = [
  { label:'Tinggi', range:'≥ 65', color:'var(--accent-bata)' },
  { label:'Sedang', range:'45–64,99', color:'var(--map-ochre)' },
  { label:'Rendah', range:'< 45', color:'var(--map-green)' },
];
function level(a: Area) {
  return levels[a.rataRataSkor >= 65 ? 0 : a.rataRataSkor >= 45 ? 1 : 2];
}
const point = (a: Area): [number,number] => [a.latitude,a.longitude];
function Focus({areas, selected}: {areas: Area[]; selected?: Area}) {
  const map = useMap();
  useEffect(() => {
    map.stop();
    if (selected) map.flyTo(point(selected), 12, {duration:0.65, animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
    else map.fitBounds(areas.map(point), {padding:[25,25], maxZoom:12});
  }, [areas, selected, map]);
  return null;
}

export default function PublicMap({areas}: {areas: Area[]}) {
  const [query,setQuery] = useState('');
  const [all,setAll] = useState(false);
  const q = query.trim().toLowerCase();
  const matches = areas.filter(a => a.nama.toLowerCase().includes(q));
  const selected = matches.find(a => a.nama.toLowerCase() === q) ?? (q && matches.length === 1 ? matches[0] : undefined);
  const ranked = areas.filter(a=>a.totalKK).sort((a,b)=>b.rataRataSkor-a.rataRataSkor || a.nama.localeCompare(b.nama,'id'));
  const max = Math.max(1,...ranked.map(a=>a.totalKK));
  return <div className="sheet p-4 sm:p-6">
    <div className="flex items-end gap-2">
      <label className="min-w-0 flex-1">Cari atau pilih kecamatan
        <input type="search" list="kecamatan" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Contoh: Sindang"/>
      </label>
      <datalist id="kecamatan">{areas.map(a=><option key={a.id} value={a.nama}/>)}</datalist>
      <button className="outline-btn" onClick={()=>setQuery('')}>Semua</button>
    </div>
    {q && !matches.length && <p role="status">Kecamatan tidak ditemukan. Periksa ejaannya.</p>}
    <div className="my-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <strong>Kerentanan</strong>{levels.map(l=><span key={l.label} className="inline-flex items-center gap-2"><i className="size-3" style={{background:l.color}}/>{l.label} <span className={mono}>{l.range}</span></span>)}
    </div>
    <MapContainer className="district-map" bounds={areas.map(point)} zoomSnap={0.25} scrollWheelZoom={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <Focus areas={areas} selected={selected}/>
      {[...ranked].sort((a,b)=>b.totalKK-a.totalKK).map(a=><CircleMarker key={a.id} center={point(a)}
        radius={selected===a ? 13 : 9*Math.sqrt(a.totalKK/max)+2}
        pathOptions={{color:selected===a?'var(--ink-primary)':'var(--bg-surface)', weight:selected===a?3:1.5, fillColor:level(a).color, fillOpacity:0.94}}
        eventHandlers={{click:()=>setQuery(a.nama)}}/>)}
    </MapContainer>
    <section aria-live="polite" className="border-b border-hairline py-4">
      {selected ? <><h3 className="text-lg font-bold">Kecamatan {selected.nama}</h3>
        {selected.totalKK ? <><p className="my-1 font-semibold">Kerentanan {level(selected).label.toLowerCase()}</p>
          <p className="text-sm"><b className={mono}>{selected.totalKK}</b> keluarga terdata · <b className={mono}>{selected.prioritasUtama}</b> prioritas utama · Rata-rata skor <b className={mono}>{score(selected.rataRataSkor)}</b></p></> : <p>Belum ada data keluarga.</p>}</> : <p>Pilih lingkaran atau nama kecamatan untuk melihat rincian.</p>}
      <p className="mt-1 text-sm text-secondary">Warna menunjukkan rata-rata skor kebutuhan. Lingkaran lebih besar berarti lebih banyak keluarga terdata.</p>
    </section>
    <h3 className="mt-5 text-lg font-bold">Kecamatan prioritas teratas</h3>
    <p className="text-sm text-secondary">Dari rata-rata skor tertinggi. Jika sama, nama diurutkan A–Z.</p>
    <ol className="my-3 divide-y divide-hairline">{ranked.slice(0,all?ranked.length:5).map((a,i)=><li key={a.id}>
      <button className="flex w-full flex-wrap items-center gap-2 text-left text-sm hover:bg-bg-subtle" onClick={()=>{setQuery(a.nama); document.getElementById('peta')?.scrollIntoView();}}>
        <span className={mono}>{String(i+1).padStart(2,'0')}</span><strong className="flex-1">{a.nama}</strong>
        <span className="inline-flex items-center gap-1"><i className="size-2" style={{background:level(a).color}}/>{level(a).label}</span><b className={mono}>{score(a.rataRataSkor)}</b>
      </button></li>)}</ol>
    {ranked.length>5 && <button className="outline-btn" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Tampilkan 5 teratas':`Lihat semua ${ranked.length} kecamatan`}</button>}
  </div>;
}
