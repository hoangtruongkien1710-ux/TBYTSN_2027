export const TZ = 'Asia/Ho_Chi_Minh';

/** Ngày hôm nay dạng YYYY-MM-DD theo giờ Việt Nam */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

export function daysFromToday(d?: string | null): number | null {
  if (!d) return null;
  const a = Date.parse(d.slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(today() + 'T00:00:00Z');
  if (Number.isNaN(a)) return null;
  return Math.round((a - b) / 86400000);
}

export function addMonths(d: string, months: number): string {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, day));
  return dt.toISOString().slice(0, 10);
}

export function monthsFromTanSuat(t?: string | null): number {
  const m = String(t ?? '').match(/\d+/);
  return m ? Number(m[0]) : 12;
}

/** dd/mm/yyyy */
export function fmtDate(d?: string | Date | null): string {
  if (!d) return '';
  if (d instanceof Date) return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
  const [y, m, day] = d.slice(0, 10).split('-');
  return day && m && y ? `${day}/${m}/${y}` : d;
}

export function fmtDateTime(d?: Date | string | null): string {
  if (!d) return '';
  const v = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(v);
}

export function fmtMoney(n?: string | number | null): string {
  if (n === null || n === undefined || n === '') return '';
  return new Intl.NumberFormat('vi-VN').format(Number(n)) + ' đ';
}

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

/** Bỏ dấu tiếng Việt, chữ thường */
export function norm(s: unknown): string {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

/** Màu huy hiệu theo giá trị trạng thái (giữ logic bản cũ) */
export function badgeTone(v?: string | null): 'ok' | 'danger' | 'warn' | 'muted' {
  const s = String(v ?? '');
  if (!s) return 'muted';
  if (/hỏng một phần/i.test(s)) return 'warn';
  if (/hỏng|khẩn|không đạt|khóa|khoá|hết bảo hành|ngừng/i.test(s)) return 'danger';
  if (/không áp dụng|không cần kiểm định|chưa xác định|không bảo hành|đã đóng/i.test(s)) return 'muted';
  if (/đang|trung bình|mới tạo|chưa kiểm định|đã qua sử dụng|cần kiểm định|đã có phương án/i.test(s)) return 'warn';
  return 'ok';
}

export function randomPassword(len = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (x) => chars[x % chars.length]).join('');
}
