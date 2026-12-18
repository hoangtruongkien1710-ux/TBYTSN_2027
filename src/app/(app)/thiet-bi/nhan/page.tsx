import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import QRCode from 'qrcode';
import { db } from '@/db/client';
import { khoa, thietBi } from '@/db/schema';
import { listDevices, sp, type SP } from '@/lib/queries';
import { toQuery } from '@/lib/qs';
import { requireUser } from '@/lib/session';
import { PrintButton } from '../../sua-chua/[id]/in/print-button';

export const metadata: Metadata = { title: 'In nhãn QR thiết bị' };

const SIZES = {
  s: { label: 'Nhỏ 50 × 30 mm', w: 50, h: 30, qr: 24 },
  m: { label: 'Vừa 70 × 40 mm', w: 70, h: 40, qr: 30 },
  l: { label: 'Lớn 100 × 60 mm', w: 100, h: 60, qr: 46 },
} as const;
type SizeKey = keyof typeof SIZES;
const MAX = 500;

/** Địa chỉ gốc của app để nhúng vào mã QR: ưu tiên APP_URL, nếu không thì lấy theo địa chỉ đang truy cập */
async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

type LabelRow = { id: number; ma_tb: string; ten_tb: string; ten_khoa: string | null; model: string | null; serial: string | null };

export default async function LabelsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  const user = await requireUser();
  const sizeKey: SizeKey = (['s', 'm', 'l'] as const).find((k) => k === sp(p, 'size')) ?? 'm';
  const size = SIZES[sizeKey];
  const ids = sp(p, 'ids');

  // Hai cách chọn thiết bị: theo danh sách id (tích chọn) hoặc theo bộ lọc đang dùng ở trang Thiết bị
  let rows: LabelRow[];
  let total: number;
  if (ids) {
    const idList = Array.from(new Set(ids.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 2147483647))).slice(0, MAX);
    rows = (
      await db
        .select({ d: thietBi, ten_khoa: khoa.ten_khoa })
        .from(thietBi)
        .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
        .where(and(inArray(thietBi.id, idList), user.isAdmin ? undefined : eq(thietBi.khoa_id, user.khoa_id ?? -1)))
        .orderBy(asc(thietBi.ma_tb))
    ).map(({ d, ten_khoa }) => ({ ...d, ten_khoa }));
    total = rows.length;
  } else {
    const filters: SP = { ...p, __all: '1' };
    delete filters.size;
    const data = await listDevices(user, filters);
    total = data.total;
    rows = (data.rows as LabelRow[]).slice(0, MAX);
  }

  const base = await baseUrl();
  const labels = await Promise.all(
    rows.map(async (d) => ({
      ...d,
      svg: await QRCode.toString(`${base}/thiet-bi/${d.id}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }),
    })),
  );
  const keep = toQuery(p, ['size']);
  const style = { '--lw': `${size.w}mm`, '--lh': `${size.h}mm`, '--qr': `${size.qr}mm` } as React.CSSProperties;

  return (
    <div className="labels-page" style={style}>
      <div className="no-print labels-bar">
        <div>
          <h2 style={{ margin: 0 }}>Nhãn QR thiết bị ({labels.length}{total > labels.length ? ` / ${total}, tối đa ${MAX} nhãn mỗi lần in` : ''})</h2>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            Quét mã bằng camera điện thoại hoặc mục &quot;Quét QR&quot; trong app để mở trang thiết bị (cần đăng nhập). Địa chỉ trong mã: {base}
          </p>
          <div className="seg" role="group" aria-label="Cỡ nhãn">
            {(Object.keys(SIZES) as SizeKey[]).map((k) => (
              <Link key={k} href={`/thiet-bi/nhan?${keep}${keep ? '&' : ''}size=${k}`} className={'seg-btn' + (k === sizeKey ? ' on' : '')} aria-current={k === sizeKey ? 'true' : undefined}>
                {SIZES[k].label}
              </Link>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link className="btn secondary" href="/thiet-bi">← Danh sách</Link>
          <PrintButton label="In nhãn" />
        </div>
      </div>
      {labels.length === 0 && <div className="empty">Không có thiết bị nào để in nhãn</div>}
      <div className={`labels-grid size-${sizeKey}`}>
        {labels.map((l) => (
          <div className="qr-label" key={l.id}>
            <div className="qr-code" dangerouslySetInnerHTML={{ __html: l.svg }} />
            <div className="qr-text">
              <small>BV SẢN NHI · TBYT</small>
              <b>{l.ma_tb}</b>
              <span>{l.ten_tb}</span>
              {sizeKey !== 's' && <em>{l.ten_khoa}</em>}
              {sizeKey !== 's' && (l.model || l.serial) && <i>{[l.model, l.serial && `SN ${l.serial}`].filter(Boolean).join(' · ')}</i>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
