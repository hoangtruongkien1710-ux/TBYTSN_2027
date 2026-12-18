'use client';

import type { TruongTuyChinh } from '@/db/schema';
import { Field, Select } from '../ui';

/** Ô nhập cho một trường tuỳ chỉnh (do admin tạo ở Cài đặt) */
export function CustomInput({ f, value }: { f: TruongTuyChinh; value: unknown }) {
  const v = value === null || value === undefined ? '' : String(value);
  if (f.kieu === 'checkbox') {
    return (
      <label className="label" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <input type="checkbox" name={f.ma} defaultChecked={value === true || value === 'true'} style={{ width: 18, height: 18 }} />
        <span>{f.nhan}</span>
      </label>
    );
  }
  return (
    <Field label={f.nhan} required={f.bat_buoc} wide={f.kieu === 'textarea'}>
      {f.kieu === 'select' ? (
        <Select name={f.ma} value={v} required={f.bat_buoc} options={v && !f.lua_chon.includes(v) ? [...f.lua_chon, v] : f.lua_chon} />
      ) : f.kieu === 'textarea' ? (
        <textarea name={f.ma} defaultValue={v} required={f.bat_buoc} />
      ) : (
        <input name={f.ma} type={f.kieu === 'number' ? 'number' : f.kieu === 'date' ? 'date' : 'text'} step={f.kieu === 'number' ? 'any' : undefined} defaultValue={v} required={f.bat_buoc} />
      )}
    </Field>
  );
}
