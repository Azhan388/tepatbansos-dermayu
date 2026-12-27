'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeTone?: 'ok' | 'danger' | 'warn' | 'neutral';
}

interface SearchableSelectProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
}

const toneClass: Record<NonNullable<SelectOption['badgeTone']>, string> = {
  ok: 'bg-bg-surface text-lumbung border-hairline',
  danger: 'bg-bg-surface text-status-danger-text border-status-danger-border',
  warn: 'bg-bg-surface text-[var(--civic-wait)] border-hairline',
  neutral: 'bg-status-neutral-bg text-status-neutral-text border-status-neutral-border',
};

export function SearchableSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi...',
  searchPlaceholder = 'Cari nama atau desil...',
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-secondary mb-1.5">
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn-tactile w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-bg-surface border border-border-strong hover:border-lumbung text-left flex items-center justify-between gap-2 shadow-xs"
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span className="truncate font-semibold text-sm text-ink">
            {selected ? selected.label : placeholder}
          </span>
          {selected?.badge && (
            <span
              className={`shrink-0 whitespace-nowrap text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                toneClass[selected.badgeTone ?? 'neutral']
              }`}
            >
              {selected.badge}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-secondary transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-2 rounded-2xl bg-bg-surface border border-border-strong shadow-xl overflow-hidden"
        >
          <div className="p-2.5 border-b border-hairline bg-paper/70 flex items-center gap-2">
            <Search className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="p-1 rounded-md hover:bg-bg-subtle text-secondary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-hairline/60">
            {filtered.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-secondary">Tidak ada data yang cocok.</p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-3 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-status-ok-bg/70' : 'hover:bg-paper'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{opt.label}</p>
                      {opt.sublabel && <p className="text-xs text-secondary truncate mt-0.5">{opt.sublabel}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {opt.badge && (
                        <span
                          className={`whitespace-nowrap text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                            toneClass[opt.badgeTone ?? 'neutral']
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-4 h-4 text-lumbung shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
