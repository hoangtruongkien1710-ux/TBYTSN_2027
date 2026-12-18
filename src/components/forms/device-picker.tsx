'use client';

import { useMemo, useState } from 'react';
import { norm } from '@/lib/utils';

export type DeviceOpt = { id: number; ma_tb: string; ten_tb: string; model: string | null; serial: string | null; ten_khoa: string };

/** Ô chọn thiết bị có lọc nhanh không dấu (giống smart-picker bản cũ) */
export function DevicePicker({ devices, value, onChange }: { devices: DeviceOpt[]; value?: number | null; onChange?: (d: DeviceOpt | undefined) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string>(value ? String(value) : devices.length === 1 ? String(devices[0].id) : '');
  const list = useMemo(() => {
    const k = norm(q);
    return devices.filter((d) => !k || norm([d.ma_tb, d.ten_tb, d.model, d.serial, d.ten_khoa].join(' ')).includes(k));
  }, [devices, q]);
  const current = devices.find((d) => String(d.id) === sel);

  return (
    <div className="smart-picker">
      <div className="smart-picker-title">Chọn thiết bị <span className="req">*</span></div>
      {devices.length > 1 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lọc theo mã, tên, model hoặc serial..." />}
      <select
        name="thiet_bi_id"
        required
        value={sel}
        onChange={(e) => {
          setSel(e.target.value);
          onChange?.(devices.find((d) => String(d.id) === e.target.value));
        }}
      >
        <option value="">-- Chọn thiết bị --</option>
        {current && !list.includes(current) && <option value={current.id}>{label(current)}</option>}
        {list.map((d) => <option key={d.id} value={d.id}>{label(d)}</option>)}
      </select>
      <small>{list.length} thiết bị phù hợp</small>
      {current && (
        <div className="device-summary" style={{ margin: 0 }}>
          <div><span>Model</span><b>{current.model || '—'}</b></div>
          <div><span>Serial</span><b>{current.serial || '—'}</b></div>
          <div><span>Khoa</span><b>{current.ten_khoa}</b></div>
          <div><span>Tên</span><b>{current.ten_tb}</b></div>
        </div>
      )}
    </div>
  );
}

const label = (d: DeviceOpt) => [d.ma_tb, d.ten_tb, d.model && `Model: ${d.model}`, d.serial && `Serial: ${d.serial}`, d.ten_khoa].filter(Boolean).join(' · ');
