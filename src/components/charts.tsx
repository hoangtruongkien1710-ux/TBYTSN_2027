/**
 * Biểu đồ SVG/HTML thuần (render phía server), không cần thư viện.
 * Quy tắc: cột mảnh (<=24px), đầu cột bo 4px, lưới mờ, có chú thích + số liệu, tooltip bằng <title>.
 */
export type Seg = { label: string; value: number; color: string };

const nf = new Intl.NumberFormat('vi-VN');
export const fmtN = (n: number) => nf.format(n);
export const fmtMoneyShort = (n: number) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace('.', ',')} tỷ`;
  if (n >= 1e6) return `${Math.round(n / 1e5) / 10} tr`.replace('.', ',');
  if (n >= 1e3) return `${Math.round(n / 1e3)} nghìn`;
  return String(n);
};

/** Màu theo ý nghĩa, dùng chung cho tình trạng thiết bị / kiểm định */
export const COLOR = {
  ok: 'var(--c-ok)', warn: 'var(--c-warn)', danger: 'var(--c-danger)', blue: 'var(--c-blue)', violet: 'var(--c-violet)', gray: 'var(--c-gray)', aqua: 'var(--c-aqua)',
};
export const statusColor = (s: string): string =>
  /hoạt động bình thường|còn hạn|đạt$|hoàn thành|còn bảo hành/i.test(s) && !/không/i.test(s) ? COLOR.ok
    : /hỏng một phần|sắp|đang|trung bình/i.test(s) ? COLOR.warn
      : /báo hỏng|quá hạn|không đạt|hết bảo hành|khẩn/i.test(s) ? COLOR.danger
        : /ngừng|không|chưa|đã đóng/i.test(s) ? COLOR.gray : COLOR.blue;

export function Legend({ items, total }: { items: Seg[]; total?: number }) {
  const sum = total ?? items.reduce((a, b) => a + b.value, 0);
  return (
    <ul className="legend">
      {items.map((s) => (
        <li key={s.label}>
          <i style={{ background: s.color }} />
          <span>{s.label}</span>
          <b>{fmtN(s.value)}</b>
          <small>{sum ? Math.round((s.value / sum) * 100) : 0}%</small>
        </li>
      ))}
    </ul>
  );
}

export function Donut({ data, centerLabel }: { data: Seg[]; centerLabel: string }) {
  const items = data.filter((d) => d.value > 0);
  const total = items.reduce((a, b) => a + b.value, 0);
  if (!total) return <div className="empty">Chưa có dữ liệu</div>;
  const R = 52, C = 2 * Math.PI * R, GAP = items.length > 1 ? 3 : 0;
  const starts = items.map((_, i) => items.slice(0, i).reduce((a, b) => a + (b.value / total) * C, 0));
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`${centerLabel}: ${items.map((i) => `${i.label} ${i.value}`).join(', ')}`}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="var(--bg-muted)" strokeWidth="18" />
        {items.map((s, i) => {
          const len = (s.value / total) * C;
          return (
            <circle key={s.label} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="18"
              strokeDasharray={`${Math.max(0, len - GAP)} ${C}`} strokeDashoffset={-starts[i]} transform="rotate(-90 70 70)">
              <title>{`${s.label}: ${fmtN(s.value)} (${Math.round((s.value / total) * 100)}%)`}</title>
            </circle>
          );
        })}
        <text x="70" y="68" textAnchor="middle" className="donut-n">{fmtN(total)}</text>
        <text x="70" y="86" textAnchor="middle" className="donut-l">{centerLabel}</text>
      </svg>
      <Legend items={items} total={total} />
    </div>
  );
}

/** Cột theo tháng (1 chuỗi) */
export function Columns({ values, labels, color = COLOR.blue, unit = '', format = fmtN }: { values: number[]; labels: string[]; color?: string; unit?: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...values);
  const nice = niceMax(max);
  const W = 640, H = 220, L = 44, B = 26, T = 14, R = 8;
  const iw = W - L - R, ih = H - B - T;
  const band = iw / values.length, bw = Math.min(24, band * 0.6);
  const ticks = [0, nice / 2, nice];
  const maxI = values.indexOf(Math.max(...values));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={`Biểu đồ cột ${unit}`}>
      {ticks.map((t) => {
        const y = T + ih - (t / nice) * ih;
        return (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y} y2={y} className="grid-line" />
            <text x={L - 8} y={y + 4} textAnchor="end" className="axis-t">{format(t)}</text>
          </g>
        );
      })}
      {values.map((v, i) => {
        const h = (v / nice) * ih, x = L + band * i + (band - bw) / 2, y = T + ih - h;
        return (
          <g key={i}>
            <rect x={L + band * i} y={T} width={band} height={ih} fill="transparent"><title>{`${labels[i]}: ${format(v)} ${unit}`.trim()}</title></rect>
            {v > 0 && <path d={`M${x},${T + ih} V${y + 4} a4,4 0 0 1 4,-4 H${x + bw - 4} a4,4 0 0 1 4,4 V${T + ih} Z`} fill={color} pointerEvents="none" />}
            {i === maxI && v > 0 && <text x={x + bw / 2} y={y - 5} textAnchor="middle" className="val-t">{format(v)}</text>}
            <text x={L + band * i + band / 2} y={H - 8} textAnchor="middle" className="axis-t">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Cột chồng theo tháng (2 chuỗi: đạt / không đạt) */
export function StackedColumns({ a, b, labels, aLabel, bLabel, aColor, bColor }: { a: number[]; b: number[]; labels: string[]; aLabel: string; bLabel: string; aColor: string; bColor: string }) {
  const tot = a.map((x, i) => x + b[i]);
  const nice = niceMax(Math.max(1, ...tot));
  const W = 640, H = 220, L = 44, B = 26, T = 14, R = 8;
  const iw = W - L - R, ih = H - B - T;
  const band = iw / a.length, bw = Math.min(24, band * 0.6);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label="Biểu đồ cột chồng kiểm định theo tháng">
        {[0, nice / 2, nice].map((t) => {
          const y = T + ih - (t / nice) * ih;
          return (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y} y2={y} className="grid-line" />
              <text x={L - 8} y={y + 4} textAnchor="end" className="axis-t">{fmtN(t)}</text>
            </g>
          );
        })}
        {a.map((_, i) => {
          const x = L + band * i + (band - bw) / 2;
          const ha = (a[i] / nice) * ih, hb = (b[i] / nice) * ih;
          const ya = T + ih - ha, yb = ya - hb - (ha && hb ? 2 : 0);
          return (
            <g key={i}>
              <rect x={L + band * i} y={T} width={band} height={ih} fill="transparent"><title>{`${labels[i]}: ${aLabel} ${a[i]}, ${bLabel} ${b[i]}`}</title></rect>
              {a[i] > 0 && <rect x={x} y={ya} width={bw} height={ha} fill={aColor} rx={hb ? 0 : 4} pointerEvents="none" />}
              {b[i] > 0 && <rect x={x} y={yb} width={bw} height={hb} fill={bColor} rx={4} pointerEvents="none" />}
              <text x={L + band * i + band / 2} y={H - 8} textAnchor="middle" className="axis-t">{labels[i]}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[{ label: aLabel, value: a.reduce((x, y) => x + y, 0), color: aColor }, { label: bLabel, value: b.reduce((x, y) => x + y, 0), color: bColor }]} />
    </>
  );
}

/** Thanh ngang, giá trị ở đầu thanh */
export function HBars({ rows, color = COLOR.blue, format = fmtN }: { rows: { label: string; sub?: string; value: number }[]; color?: string; format?: (n: number) => string }) {
  if (!rows.length) return <div className="empty">Chưa có dữ liệu</div>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar" key={r.label} title={`${r.label}: ${format(r.value)}`}>
          <span className="hb-l">{r.label}{r.sub && <small>{r.sub}</small>}</span>
          <div className="hb-track"><i style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} /></div>
          <b>{format(r.value)}</b>
        </div>
      ))}
    </div>
  );
}

/** Thanh ngang chồng theo tình trạng (mỗi khoa một thanh) */
export function StackedHBars({ rows, order }: { rows: { ten: string; total: number; parts: Record<string, number> }[]; order: string[] }) {
  if (!rows.length) return <div className="empty">Chưa có dữ liệu</div>;
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar" key={r.ten}>
          <span className="hb-l">{r.ten}</span>
          <div className="hb-track stacked" style={{ width: '100%' }}>
            <div className="stack" style={{ width: `${(r.total / max) * 100}%` }}>
              {order.filter((k) => r.parts[k]).map((k) => (
                <i key={k} style={{ flex: r.parts[k], background: statusColor(k) }} title={`${r.ten} · ${k}: ${r.parts[k]}`} />
              ))}
            </div>
          </div>
          <b>{r.total}</b>
        </div>
      ))}
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = [1, 2, 4, 6, 8, 10].find((x) => x >= n) ?? 10;
  return (p === 1 && step < 6 ? 6 : step) * p;
}
