/** Lấy chuỗi đã trim từ FormData; rỗng → null */
export function str(form: FormData, key: string): string | null {
  const v = form.get(key);
  if (v === null) return null;
  const s = String(v).replace(/\u0000/g, '').trim();
  return s === '' ? null : s;
}

export function int(form: FormData, key: string): number | null {
  const s = str(form, key);
  if (s === null) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= 2147483647 ? Math.trunc(n) : null;
}

/** Chỉ nhận ngày YYYY-MM-DD */
export function dateStr(form: FormData, key: string): string | null {
  const s = str(form, key);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

export function oneOf(form: FormData, key: string, list: readonly string[]): string | null {
  const s = str(form, key);
  return s && list.includes(s) ? s : null;
}

export function money(form: FormData, key: string): string | null {
  const s = str(form, key);
  if (!s) return null;
  const n = s.replace(/[^\d]/g, '');
  return n && n.length <= 15 ? n : null;
}

/** id trong đường dẫn (/thiet-bi/12): chỉ nhận số nguyên dương nằm trong kiểu int của DB */
export function parseId(raw: string): number | null {
  if (!/^\d{1,10}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= 2147483647 ? n : null;
}
