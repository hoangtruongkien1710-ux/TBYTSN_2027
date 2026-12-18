'use client';

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ActionResult } from '@/lib/types';
import { Popover } from './popover';
import { useToast } from './toast';

/* ───────────── Bộ lọc ở tiêu đề cột ───────────── */
export type FilterOption = string | { value: string | number; label: string };
export type ColFilter =
  | { type: 'select'; key: string; options: FilterOption[] }
  | { type: 'text'; key: string }
  | { type: 'daterange'; fromKey: string; toKey: string };

const FunnelIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4h18l-7 8.5V20l-4-2v-5.5z" /></svg>
);

type ListItem = { v: string; l: string; n: number };

/** Hộp lọc kiểu Excel: ô tìm (lọc dần khi gõ) + danh sách tích chọn nhiều giá trị */
function ExcelList({ label, filterKey, module, close }: { label: string; filterKey: string; module: string; close: () => void }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [sel, setSel] = useState<Set<string>>(() => new Set(params.getAll(filterKey)));
  const [q, setQ] = useState('');
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [error, setError] = useState('');
  const [truncated, setTruncated] = useState(false);
  const [, start] = useTransition();
  const paramsKey = params.toString();

  // Tải danh sách giá trị, gõ đến đâu lọc đến đó (chờ 200ms sau lần gõ cuối)
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const u = new URLSearchParams(paramsKey);
      u.delete(filterKey);
      u.delete('page');
      u.set('m', module);
      u.set('col', filterKey);
      if (q) u.set('q', q);
      try {
        const res = await fetch(`/api/filter-values?${u.toString()}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error('Không tải được danh sách');
        const data = (await res.json()) as { values: ListItem[]; truncated: boolean };
        setItems(data.values);
        setTruncated(data.truncated);
        setError('');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message);
      }
    }, q ? 200 : 0);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, filterKey, module, paramsKey]);

  const visible = items ?? [];
  const allOn = visible.length > 0 && visible.every((i) => sel.has(i.v));
  const toggle = (v: string) => setSel((s) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; });
  const toggleAll = () => setSel((s) => { const n = new Set(s); visible.forEach((i) => (allOn ? n.delete(i.v) : n.add(i.v))); return n; });

  const apply = (values: string[]) => {
    const next = new URLSearchParams(params.toString());
    next.delete(filterKey);
    next.delete('page');
    values.forEach((v) => next.append(filterKey, v));
    start(() => router.replace(`${path}?${next.toString()}`, { scroll: false }));
    close();
  };

  return (
    <div className="pop-body xl">
      <input autoFocus type="search" className="xl-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong danh sách..." aria-label={`Tìm trong ${label}`} />
      <div className="xl-list" role="listbox" aria-label={`Giá trị của ${label}`}>
        {items === null && !error && <div className="xl-empty">Đang tải...</div>}
        {error && <div className="xl-empty">{error}</div>}
        {items && items.length === 0 && <div className="xl-empty">Không tìm thấy</div>}
        {visible.length > 0 && (
          <label className="xl-row xl-all">
            <input type="checkbox" checked={allOn} onChange={toggleAll} />
            <span>{q ? '(Chọn tất cả kết quả)' : '(Chọn tất cả)'}</span>
          </label>
        )}
        {visible.map((i) => (
          <label key={i.v} className="xl-row">
            <input type="checkbox" checked={sel.has(i.v)} onChange={() => toggle(i.v)} />
            <span>{i.l}</span>
            <small>{i.n}</small>
          </label>
        ))}
        {truncated && <div className="xl-empty">Chỉ hiện 300 giá trị đầu, gõ để tìm thêm</div>}
      </div>
      <div className="xl-actions">
        <button type="button" className="clear-filter" onClick={() => apply([])}>✕ Bỏ lọc</button>
        <button type="button" className="btn primary sm" onClick={() => apply([...sel])} disabled={sel.size === 0}>
          Áp dụng{sel.size ? ` (${sel.size})` : ''}
        </button>
      </div>
    </div>
  );
}

export function HeadFilter({ label, filter, module }: { label: string; filter: ColFilter; module?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const keys = filter.type === 'daterange' ? [filter.fromKey, filter.toKey] : [filter.key];
  const active = keys.some((k) => params.getAll(k).length > 0);
  const useList = filter.type !== 'daterange' && Boolean(module);

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete('page');
    start(() => router.replace(`${path}?${next.toString()}`, { scroll: false }));
  };

  return (
    <span className="th-filter">
      <span>{label}</span>
      <Popover
        trigger={({ toggle }) => (
          <button type="button" className={'fbtn' + (active ? ' on' : '')} onClick={toggle} aria-label={`Lọc ${label}`} title={`Lọc ${label}`}>
            <FunnelIcon />
          </button>
        )}
      >
        {(close) =>
          useList ? (
            <ExcelList label={label} filterKey={filter.key} module={module!} close={close} />
          ) : (
            <div className="pop-body">
              {pending && <div className="loading-bar" />}
              <div className="pop-title">Lọc: {label}</div>
              {'fromKey' in filter && (
                <form
                  style={{ display: 'grid', gap: 8 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    go({ [filter.fromKey]: String(f.get('a') ?? ''), [filter.toKey]: String(f.get('b') ?? '') });
                    close();
                  }}
                >
                  <label className="label">Từ ngày<input type="date" name="a" defaultValue={params.get(filter.fromKey) ?? ''} /></label>
                  <label className="label">Đến ngày<input type="date" name="b" defaultValue={params.get(filter.toKey) ?? ''} /></label>
                  <button className="btn primary sm" type="submit">Áp dụng</button>
                </form>
              )}
              {active && (
                <button type="button" className="clear-filter" onClick={() => { go(Object.fromEntries(keys.map((k) => [k, '']))); close(); }}>
                  ✕ Bỏ lọc cột này
                </button>
              )}
            </div>
          )
        }
      </Popover>
    </span>
  );
}

/* ───────────── Chọn cột hiển thị (nhớ trong trình duyệt) ───────────── */
export type ColMeta = { key: string; label: string };
const listeners = new Set<() => void>();
const storeKey = (id: string) => 'tbyt_cols_' + id;
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => { listeners.delete(cb); window.removeEventListener('storage', cb); };
};
function useHidden(id: string, defaultHidden: string[]): string[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(storeKey(id)) ?? ''; } catch { return ''; } },
    () => '',
  );
  return useMemo(() => {
    if (!raw) return defaultHidden;
    try { return JSON.parse(raw) as string[]; } catch { return defaultHidden; }
  }, [raw, defaultHidden]);
}
function saveHidden(id: string, hidden: string[] | null) {
  try {
    if (hidden === null) localStorage.removeItem(storeKey(id));
    else localStorage.setItem(storeKey(id), JSON.stringify(hidden));
  } catch {}
  listeners.forEach((l) => l());
}

export function ColumnStyle({ tableId, defaultHidden = [] }: { tableId: string; defaultHidden?: string[] }) {
  const hidden = useHidden(tableId, defaultHidden);
  if (!hidden.length) return null;
  const css = hidden.map((k) => `[data-table="${tableId}"] .col-${k}`).join(',') + '{display:none}';
  return <style>{css}</style>;
}

export function ColumnToggle({ tableId, columns, defaultHidden = [] }: { tableId: string; columns: ColMeta[]; defaultHidden?: string[] }) {
  const hidden = useHidden(tableId, defaultHidden);
  const toggle = (key: string) => saveHidden(tableId, hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]);
  return (
    <Popover
      align="right"
      trigger={({ toggle: t }) => (
        <button type="button" className="btn secondary sm" onClick={t} aria-label="Chọn cột hiển thị" title="Chọn cột hiển thị">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 17v2h6v-2zM3 5v2h10V5zm10 16v-2h8v-2h-8v-2h-2v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z" /></svg>
          Cột
        </button>
      )}
    >
      <div className="pop-body col-list">
        <div className="pop-title">Cột hiển thị</div>
        {columns.map((c) => (
          <label key={c.key}>
            <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => toggle(c.key)} />
            {c.label}
          </label>
        ))}
        <button type="button" className="btn secondary sm" style={{ marginTop: 8, width: '100%' }} onClick={() => saveHidden(tableId, null)}>
          Về mặc định
        </button>
      </div>
    </Popover>
  );
}

/* ───────────── Nút thao tác + ô chọn ở đầu dòng ───────────── */
export function RowMenu({ children }: { children: React.ReactNode }) {
  return (
    <Popover
      keepMounted
      trigger={({ toggle }) => (
        <button type="button" className="edit-btn" onClick={toggle} aria-label="Thao tác" title="Thao tác">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z" /></svg>
        </button>
      )}
    >
      {(close) => <div className="menu" onClick={close}>{children}</div>}
    </Popover>
  );
}

type SelCtx = { sel: Set<number>; toggle: (id: number) => void; setMany: (ids: number[], on: boolean) => void; clear: () => void };
const Ctx = createContext<SelCtx | null>(null);

export function Selection({ children }: { children: React.ReactNode }) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const value: SelCtx = {
    sel,
    toggle: (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    setMany: (ids, on) => setSel((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; }),
    clear: () => setSel(new Set()),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSelection = () => useContext(Ctx);

export function RowCheck({ id }: { id: number }) {
  const c = useContext(Ctx);
  if (!c) return null;
  return <input type="checkbox" className="chk" checked={c.sel.has(id)} onChange={() => c.toggle(id)} aria-label="Chọn dòng" />;
}

export function SelectAll({ ids }: { ids: number[] }) {
  const c = useContext(Ctx);
  if (!c) return null;
  const all = ids.length > 0 && ids.every((i) => c.sel.has(i));
  return <input type="checkbox" className="chk" checked={all} onChange={() => c.setMany(ids, !all)} aria-label="Chọn tất cả dòng đang hiện" />;
}

export function BulkBar({ run, confirmText, label = 'Xoá đã chọn', labelHref, children }: { run: (ids: number[]) => Promise<ActionResult>; confirmText: string; label?: string; labelHref?: string; children?: React.ReactNode }) {
  const c = useContext(Ctx);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (!c || c.sel.size === 0) return null;
  return (
    <div className="bulkbar no-print">
      <b>Đã chọn {c.sel.size} dòng</b>
      <button type="button" className="btn secondary sm" onClick={c.clear}>Bỏ chọn</button>
      {labelHref && (
        <a className="btn secondary sm" href={`${labelHref}${[...c.sel].join(',')}`} target="_blank" rel="noreferrer">In nhãn QR ({c.sel.size})</a>
      )}
      {children}
      <button
        type="button"
        className="btn danger sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`${confirmText} (${c.sel.size} dòng)?`)) return;
          start(async () => {
            const r = await run([...c.sel]);
            toast(r.ok ? r.message ?? 'Đã thực hiện' : r.error ?? 'Lỗi', !r.ok);
            if (r.ok) { c.clear(); router.refresh(); }
          });
        }}
      >
        {pending ? 'Đang xử lý...' : label}
      </button>
    </div>
  );
}
