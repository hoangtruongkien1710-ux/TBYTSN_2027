export function DeviceSummary({ d }: { d: { ma_tb?: string | null; ten_tb?: string | null; model?: string | null; serial?: string | null } }) {
  if (!d.ma_tb && !d.ten_tb) return null;
  return (
    <div className="device-summary">
      <div><span>Mã thiết bị</span><b>{d.ma_tb || '—'}</b></div>
      <div><span>Tên thiết bị</span><b>{d.ten_tb || '—'}</b></div>
      <div><span>Model</span><b>{d.model || '—'}</b></div>
      <div><span>Số serial</span><b>{d.serial || '—'}</b></div>
    </div>
  );
}

export function DetailGrid({ items }: { items: [string, React.ReactNode, boolean?][] }) {
  return (
    <div className="detail-grid">
      {items.map(([k, v, wide]) => (
        <div key={k} className={'detail-item' + (wide ? ' detail-wide' : '')}>
          <span>{k}</span>
          <b>{v === null || v === undefined || v === '' ? '—' : v}</b>
        </div>
      ))}
    </div>
  );
}
