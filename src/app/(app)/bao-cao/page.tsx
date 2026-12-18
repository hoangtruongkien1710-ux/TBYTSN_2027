import type { Metadata } from 'next';
import { Columns, COLOR, Donut, fmtMoneyShort, fmtN, HBars, Legend, StackedColumns, StackedHBars, statusColor } from '@/components/charts';
import { listKhoa, sp, type SP } from '@/lib/queries';
import { buildReport } from '@/lib/report';
import { requireUser } from '@/lib/session';
import { getAllOptions } from '@/lib/settings';
import { fmtDate, today } from '@/lib/utils';
import { PrintReportButton, ReportFilters } from './report-filters';

export const metadata: Metadata = { title: 'Báo cáo' };

const MONTHS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
const KD_COLOR: Record<string, string> = {
  'Quá hạn': COLOR.danger, 'Sắp đến hạn (90 ngày)': COLOR.warn, 'Còn hạn': COLOR.ok, 'Chưa kiểm định': COLOR.gray, 'Không đạt': COLOR.violet,
};

export default async function ReportPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  const user = await requireUser();
  const namIn = Math.trunc(Number(sp(p, 'nam')));
  const nam = namIn >= 2000 && namIn <= 2100 ? namIn : new Date().getFullYear();
  const khoaIn = Math.trunc(Number(sp(p, 'khoa')));
  const khoaParam = user.isAdmin && khoaIn >= 1 && khoaIn <= 2147483647 ? khoaIn : null;
  const [r, khoaList, options] = await Promise.all([buildReport(user, nam, khoaParam), listKhoa(), getAllOptions()]);
  const scope = user.isAdmin ? (khoaParam ? khoaList.find((k) => k.id === khoaParam)?.ten_khoa ?? '' : 'Toàn viện') : user.ten_khoa;
  const k = r.kpi;

  const tiles: [string, string, string, string][] = [
    ['Tổng thiết bị', fmtN(k.total), '', `${k.normalPct}% hoạt động bình thường`],
    [`Phiếu sửa chữa ${nam}`, fmtN(k.repairs), '', `${fmtN(k.open)} phiếu đang xử lý`],
    ['Chi phí sửa chữa', fmtMoneyShort(k.cost), '', `${fmtN(k.cost)} đồng`],
    ['Thời gian sửa trung bình', k.avgDays === null ? '—' : `${String(k.avgDays).replace('.', ',')} ngày`, '', 'Từ ngày đề nghị đến hoàn thành'],
    ['Cần kiểm định', fmtN(k.needKd), k.kdOverdue ? 'tone-danger' : '', k.kdOverdue ? `${fmtN(k.kdOverdue)} thiết bị quá hạn` : 'Không có thiết bị quá hạn'],
  ];
  const statusOrder = [...options.tinh_trang];
  const monthTable = r.month.map((m) => `${MONTHS[m.m - 1]}: ${m.n} phiếu, ${fmtN(m.cost)} đ`);

  return (
    <div className="report">
      <div className="toolbar no-print">
        <div className="filter-panel single" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
          <ReportFilters years={r.years} nam={nam} khoaList={user.isAdmin ? khoaList : undefined} khoa={khoaParam} />
        </div>
        <div className="toolbar-actions"><PrintReportButton /></div>
      </div>

      <div className="report-head">
        <h2>Báo cáo thống kê thiết bị y tế</h2>
        <p>{scope} · Năm {nam} · Xuất ngày {fmtDate(today())}</p>
      </div>

      <div className="grid cards">
        {tiles.map(([label, value, tone, note]) => (
          <div key={label} className={'card metric ' + tone}>
            <span>{label}</span>
            <b>{value}</b>
            <small className="metric-note">{note}</small>
          </div>
        ))}
      </div>

      <div className="grid report-grid mt">
        <div className="panel">
          <h3>Thiết bị theo tình trạng</h3>
          <Donut centerLabel="thiết bị" data={r.byStatus.map((s) => ({ label: s.k, value: s.n, color: statusColor(s.k) }))} />
        </div>
        <div className="panel">
          <h3>Kiểm định thiết bị cần kiểm định</h3>
          {k.needKd ? <Donut centerLabel="thiết bị" data={r.kdCounts.map((s) => ({ label: s.k, value: s.n, color: KD_COLOR[s.k] }))} /> : <div className="empty">Chưa có thiết bị cần kiểm định</div>}
        </div>
      </div>

      <div className="panel mt">
        <h3>Phiếu sửa chữa theo tháng, năm {nam}</h3>
        <Columns values={r.month.map((m) => m.n)} labels={MONTHS} unit="phiếu" />
        <details className="table-view">
          <summary>Xem dạng bảng</summary>
          <p>{monthTable.join(' · ')}</p>
        </details>
      </div>

      <div className="grid report-grid mt">
        <div className="panel">
          <h3>Chi phí sửa chữa theo tháng (triệu đồng)</h3>
          {k.cost > 0 ? (
            <Columns values={r.month.map((m) => Math.round(m.cost / 1e5) / 10)} labels={MONTHS} color={COLOR.aqua} unit="triệu đồng" format={(n) => String(n).replace('.', ',')} />
          ) : <div className="empty">Chưa có phiếu nào nhập chi phí trong năm {nam}</div>}
        </div>
        {user.isAdmin ? (
          <div className="panel">
            <h3>Kiểm định đã thực hiện theo tháng</h3>
            {r.kpi.inspections ? (
              <StackedColumns a={r.inspMonth.map((m) => m.dat)} b={r.inspMonth.map((m) => m.khong)} labels={MONTHS} aLabel="Đạt" bLabel="Không đạt" aColor={COLOR.ok} bColor={COLOR.danger} />
            ) : <div className="empty">Chưa có hồ sơ kiểm định trong năm {nam}</div>}
          </div>
        ) : (
          <div className="panel">
            <h3>Tình trạng bảo hành</h3>
            <Donut centerLabel="thiết bị" data={r.byWarranty.map((s) => ({ label: s.k, value: s.n, color: statusColor(s.k) }))} />
          </div>
        )}
      </div>

      {user.isAdmin && !khoaParam && (
        <div className="panel mt">
          <h3>Thiết bị theo khoa và tình trạng</h3>
          <StackedHBars rows={r.khoaRows} order={statusOrder} />
          <Legend items={statusOrder.map((s) => ({ label: s, value: r.byStatus.find((x) => x.k === s)?.n ?? 0, color: statusColor(s) })).filter((x) => x.value > 0)} total={k.total} />
        </div>
      )}

      <div className="grid report-grid mt">
        <div className="panel">
          <h3>Thiết bị hỏng nhiều nhất trong năm</h3>
          <HBars color={COLOR.danger} rows={r.top.map((t) => ({ label: t.ma, sub: `${t.ten} · ${t.khoa}`, value: t.n }))} format={(n) => `${n} lần`} />
        </div>
        <div className="panel">
          <h3>Phiếu sửa chữa theo tiến độ</h3>
          <Donut centerLabel="phiếu" data={r.byProgress.map((s) => ({ label: s.k, value: s.n, color: statusColor(s.k) }))} />
        </div>
      </div>

      <div className="grid report-grid mt">
        {user.isAdmin && !khoaParam && (
          <div className="panel">
            <h3>Chi phí sửa chữa theo khoa</h3>
            <HBars color={COLOR.aqua} rows={r.costByKhoa.map((x) => ({ label: x.k, value: x.n }))} format={fmtMoneyShort} />
          </div>
        )}
        <div className="panel">
          <h3>Mức độ ưu tiên và phương án sửa</h3>
          <Legend items={r.byPriority.map((s) => ({ label: `Ưu tiên: ${s.k}`, value: s.n, color: statusColor(s.k) }))} />
          <div style={{ height: 8 }} />
          <Legend items={r.byMethod.map((s) => ({ label: `Phương án: ${s.k}`, value: s.n, color: COLOR.blue }))} />
        </div>
      </div>
    </div>
  );
}
