'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

export type FilterDef =
  | { key: string; label: string; type: 'search'; placeholder?: string }
  | { key: string; label: string; type: 'select'; placeholder: string; options: (string | { value: string | number; label: string })[] }
  | { key: string; label: string; type: 'date' };

/** Bộ lọc đồng bộ với URL (?q=&khoa=...), lọc trên server */
export function FilterBar({ filters, total, children }: { filters: FilterDef[]; total: number; children?: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(params.get('q') ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apply = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    start(() => router.replace(`${path}?${next.toString()}`, { scroll: false }));
  };

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const activeCount = filters.filter((f) => f.type !== 'search' && params.get(f.key)).length;
  const onlySearch = filters.every((f) => f.type === 'search');
  const headerActive = Array.from(new Set(params.keys())).filter((k) => !['q', 'page', 'size'].includes(k)).length;

  return (
    <div className="toolbar no-print">
      {pending && <div className="loading-bar" />}
      <div className={'filter-panel' + (open ? ' open' : '') + (onlySearch ? ' single' : '')}>
        {filters.map((f) => {
          if (f.type === 'search') {
            return (
              <label key={f.key} className="filter-control filter-search">
                <span>{f.label}</span>
                <input
                  type="search"
                  value={q}
                  placeholder={f.placeholder}
                  onChange={(e) => {
                    const v = e.target.value;
                    setQ(v);
                    if (timer.current) clearTimeout(timer.current);
                    timer.current = setTimeout(() => apply('q', v.trim()), 350);
                  }}
                />
              </label>
            );
          }
          if (f.type === 'date') {
            return (
              <label key={f.key} className="filter-control">
                <span>{f.label}</span>
                <input type="date" defaultValue={params.get(f.key) ?? ''} onChange={(e) => apply(f.key, e.target.value)} />
              </label>
            );
          }
          return (
            <label key={f.key} className="filter-control">
              <span>{f.label}</span>
              <select value={params.get(f.key) ?? ''} onChange={(e) => apply(f.key, e.target.value)}>
                <option value="">{f.placeholder}</option>
                {f.options.map((o) => {
                  const v = typeof o === 'string' ? o : String(o.value);
                  return <option key={v} value={v}>{typeof o === 'string' ? o : o.label}</option>;
                })}
              </select>
            </label>
          );
        })}
      </div>
      <div className="toolbar-actions">
        {!onlySearch && (
          <button className="btn secondary sm filter-more-toggle" type="button" onClick={() => setOpen(!open)}>
            Bộ lọc{activeCount ? ` (${activeCount})` : ''} {open ? '▴' : '▾'}
          </button>
        )}
        <button
          className="btn secondary sm"
          type="button"
          onClick={() => { setQ(''); start(() => router.replace(path, { scroll: false })); }}
        >
          {headerActive || q ? `Xoá lọc${headerActive ? ` (${headerActive})` : ''}` : 'Đặt lại'}
        </button>
        <span className="result-count hide-mobile">{total} kết quả</span>
        {children}
      </div>
    </div>
  );
}
