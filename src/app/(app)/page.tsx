import Link from 'next/link';
import { Badge } from '@/components/badge';
import { dashboard } from '@/lib/queries';
import { requireUser } from '@/lib/session';
import { badgeTone, fmtDate } from '@/lib/utils';

function Bars({ data, toneByKey }: { data: { k: string; n: number }[]; toneByKey?: boolean }) {
  if (!data.length) return <div className="empty">Chưa có dữ liệu</div>;
  const max = Math.max(1, ...data.map((x) => x.n));
  return (
    <>
      {data.map((x) => {
        const tone = toneByKey ? badgeTone(x.k) : 'ok';
        return (
          <div className="bar-row" key={x.k}>
            <span>{x.k || '(Trống)'}</span>
            <div className="bar"><i className={tone === 'ok' ? '' : tone} style={{ width: `${(x.n / max) * 100}%` }} /></div>
            <b>{x.n}</b>
          </div>
        );
      })}
    </>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const d = await dashboard(user);
  const c = d.cards;
  const metrics: [string, number, string, string][] = [
    ['Tổng thiết bị', c.total, '/thiet-bi', ''],
    ['Hoạt động tốt', c.normal, '/thiet-bi?tinh_trang=Hoạt động bình thường', 'tone-ok'],
    ['Hỏng / báo hỏng', c.broken, '/thiet-bi?tinh_trang=Báo hỏng', 'tone-danger'],
    ['Phiếu đang xử lý', c.repairing, '/sua-chua', 'tone-warn'],
    ['Còn bảo hành', c.warranty, '/thiet-bi?tinh_trang_bh=Còn bảo hành', ''],
  ];
  if (user.isAdmin) metrics.push(['Cần kiểm định', c.inspect, '/thiet-bi?loai_kd=Cần kiểm định', '']);
  const progressOrder = ['Mới tạo', 'Đang khảo sát', 'Đã có phương án', 'Đang sửa chữa', 'Hoàn thành', 'Đã đóng'];
  const progress = [...d.byProgress].sort((a, b) => progressOrder.indexOf(a.k) - progressOrder.indexOf(b.k));

  return (
    <>
      <p style={{ margin: '0 0 16px', color: 'var(--text-2)' }}>
        {user.isAdmin ? 'Theo dõi tình trạng thiết bị, sửa chữa và kiểm định toàn viện' : `Thiết bị và đề nghị sửa chữa của ${user.ten_khoa}`}
      </p>
      <div className={'grid cards' + (user.isAdmin ? '' : ' cards-five')}>
        {metrics.map(([label, n, href, tone]) => (
          <Link key={label} href={href} className={'card metric ' + tone}>
            <span>{label}</span>
            <b>{n}</b>
          </Link>
        ))}
      </div>

      <div className="grid split mt">
        <div className="grid" style={{ alignContent: 'start' }}>
          {user.isAdmin && <div className="panel"><h3>Thiết bị theo khoa</h3><Bars data={d.byKhoa} /></div>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <div className="panel"><h3>Theo tình trạng</h3><Bars data={d.byStatus} toneByKey /></div>
            <div className="panel"><h3>Phiếu sửa chữa theo tiến độ</h3><Bars data={progress} toneByKey /></div>
          </div>
          <div className="panel">
            <h3>Phiếu sửa chữa gần nhất</h3>
            {d.recent.length === 0 && <div className="empty">Chưa có phiếu</div>}
            {d.recent.map((r) => (
              <Link key={r.id} href={`/sua-chua/${r.id}`} className="list-row">
                <span>
                  <b>{r.so_phieu ?? `#${r.id}`}</b> · {r.ma_tb} · {r.ten_tb}
                  <br /><small style={{ color: 'var(--text-2)' }}>{r.ten_khoa} · {fmtDate(r.ngay_de_nghi)}</small>
                </span>
                <span className="list-badges">
                  <Badge value={r.tien_do} />
                  {r.muc_do_uu_tien === 'Khẩn cấp' && <Badge value="Khẩn cấp" />}
                </span>
              </Link>
            ))}
          </div>
        </div>
        <div className="panel" style={{ alignSelf: 'start' }}>
          <h3>Cảnh báo {d.alertTotal ? `(${d.alertTotal})` : ''}</h3>
          <div className="alerts">
            {d.alerts.length === 0 && <div className="empty">Không có cảnh báo</div>}
            {d.alerts.map((a, i) => (
              <Link key={i} href={a.href} className={'alert' + (a.type === 'danger' ? ' danger' : '')}>
                <b>{a.title}</b>
                <span>{a.text}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
