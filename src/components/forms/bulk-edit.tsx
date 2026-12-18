'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useSelection } from '../grid';
import { useToast } from '../toast';
import { Modal } from '../ui';
import type { ActionResult } from '@/lib/types';

export type BulkField = {
  key: string;
  label: string;
  kind: 'select' | 'text' | 'date' | 'number' | 'checkbox' | 'textarea';
  options?: { value: string; label: string }[];
  /** cho phép để trống (xoá giá trị) */
  clearable?: boolean;
};

/** Sửa một trường cho nhiều dòng đã chọn: chọn trường → nhập/chọn giá trị → xác nhận */
export function BulkEditButton({ fields, run }: { fields: BulkField[]; run: (ids: number[], field: string, value: string) => Promise<ActionResult> }) {
  const sel = useSelection();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(fields[0]?.key ?? '');
  const [value, setValue] = useState('');
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (!sel) return null;
  const f = fields.find((x) => x.key === key) ?? fields[0];
  const n = sel.sel.size;

  const pick = (k: string) => {
    setKey(k);
    const nf = fields.find((x) => x.key === k);
    setValue(nf?.kind === 'checkbox' ? 'true' : '');
  };
  const label = (v: string) => f.options?.find((o) => o.value === v)?.label ?? v;
  const canSubmit = f && (value !== '' || f.clearable || f.kind === 'checkbox');

  return (
    <>
      <button type="button" className="btn secondary sm" onClick={() => { pick(fields[0].key); setOpen(true); }}>Sửa hàng loạt</button>
      {open && f && (
        <Modal title={`Sửa hàng loạt (${n} thiết bị)`} onClose={() => setOpen(false)} small>
          <form
            style={{ display: 'grid', gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              const shown = value === '' ? '(để trống)' : label(value);
              if (!window.confirm(`Đặt "${f.label}" = ${shown} cho ${n} thiết bị đã chọn?`)) return;
              start(async () => {
                const r = await run([...sel.sel], f.key, value);
                toast(r.ok ? r.message ?? 'Đã cập nhật' : r.error ?? 'Lỗi', !r.ok);
                if (r.ok) { setOpen(false); sel.clear(); router.refresh(); }
              });
            }}
          >
            <label className="label">Trường thông tin
              <select value={key} onChange={(e) => pick(e.target.value)}>
                {fields.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
              </select>
            </label>
            <label className="label">Giá trị mới
              {f.kind === 'select' ? (
                <select value={value} onChange={(e) => setValue(e.target.value)}>
                  <option value="">{f.clearable ? '(Để trống)' : '— Chọn —'}</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.kind === 'checkbox' ? (
                <select value={value} onChange={(e) => setValue(e.target.value)}>
                  <option value="true">Có</option>
                  <option value="false">Không</option>
                </select>
              ) : f.kind === 'textarea' ? (
                <textarea value={value} onChange={(e) => setValue(e.target.value)} rows={3} />
              ) : (
                <input type={f.kind === 'date' ? 'date' : f.kind === 'number' ? 'number' : 'text'} value={value} onChange={(e) => setValue(e.target.value)} />
              )}
            </label>
            <p className="hint" style={{ margin: 0 }}>Giá trị này sẽ áp cho cả {n} dòng đã chọn. Muốn sửa trường khác, làm thêm một lượt.</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setOpen(false)}>Huỷ</button>
              <button type="submit" className="btn primary" disabled={pending || !canSubmit}>{pending ? 'Đang lưu...' : `Xác nhận (${n})`}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
