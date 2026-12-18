import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/badge';
import { DetailGrid } from '@/components/detail';
import { DeviceRowActions } from '@/components/forms/device-form';
import { NewRepairButton } from '@/components/forms/repair-form';
import { getDevice, listKhoa } from '@/lib/queries';
import { parseId } from '@/lib/form';
import { requireUser } from '@/lib/session';
import { fmtCustom, getAllOptions, listCustomFields } from '@/lib/settings';
import { fmtDate, fmtMoney } from '@/lib/utils';

export default async function DeviceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [d, khoaList, options, fields] = await Promise.all([getDevice(user, parseId(id) ?? -1), listKhoa(), getAllOptions(), listCustomFields()]);
  if (!d) notFound();

  // Dòng thời gian: sửa chữa + kiểm định
  const events = [
    ...d.repairs.map((r) => ({ date: r.ngay_de_nghi, kind: 'repair' as const, r })),
    ...d.inspections.map((h) => ({ date: h.ngay_kd, kind: 'inspect' as const, h })),
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  return (
    <>
      <div className="toolbar no-print">
        <div>
          <Link href="/thiet-bi">← Danh sách thiết bị</Link>
          <h2 style={{ marginTop: 6 }}>{d.ma_tb} · {d.ten_tb}</h2>
          <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            <Badge value={d.tinh_trang} /> <Badge value={d.tinh_trang_bh} /> <Badge value={d.loai_kd} /> {d.loai_kd === 'Cần kiểm định' && <Badge value={d.ket_qua_kd} />}
          </div>
        </div>
        <div className="toolbar-actions">
          <Link className="btn secondary" href={`/thiet-bi/nhan?ids=${d.id}`} target="_blank">In nhãn QR</Link>
          <NewRepairButton devices={[{ id: d.id, ma_tb: d.ma_tb, ten_tb: d.ten_tb, model: d.model, serial: d.serial, ten_khoa: d.ten_khoa }]} label="Báo hỏng" />
          <DeviceRowActions device={d} khoaList={khoaList} config={{ options, fields }} isAdmin={user.isAdmin} />
        </div>
      </div>

      <div className="grid split">
        <div className="panel">
          <h3>Thông tin thiết bị</h3>
          <DetailGrid
            items={[
              ['Khoa quản lý', d.ten_khoa], ['Nhóm', d.nhom], ['Model', d.model], ['Số serial', d.serial],
              ['Hãng sản xuất', d.hang_sx], ['Nước sản xuất', d.nuoc_sx], ['Năm sản xuất', d.nam_sx],
              ['Ngày sử dụng', fmtDate(d.ngay_su_dung)], ['Nguồn gốc', d.nguon_goc_tb], ['Nguyên giá', fmtMoney(d.gia_tri)], ['Nguồn vốn', d.nguon_von],
              ['Bảo hành', d.tinh_trang_bh], ['Ngày bảo hành', fmtDate(d.ngay_bh)], ['Hết bảo hành', fmtDate(d.ngay_het_bh)], ['Đơn vị bảo hành', d.don_vi_bh],
              ['KĐ gần nhất', fmtDate(d.ngay_kd_cuoi)], ['KĐ tiếp theo', fmtDate(d.ngay_kd_tiep)], ['Số lần KĐ', d.inspectionCount],
              ...fields.map((f): [string, string] => [f.nhan, fmtCustom(f, d.thong_tin_them?.[f.ma])]),
              ['Ghi chú', d.ghi_chu, true],
            ]}
          />
        </div>
        <div style={{ display: 'grid', gap: 16, alignSelf: 'start' }}>
        <div className="panel">
          <h3>Lịch sử thiết bị ({d.history.length})</h3>
          {d.history.length === 0 && <div className="empty">Chưa có lịch sử</div>}
          <div className="timeline">
            {d.history.map((m) => (
              <div className="tl-item" key={m.id}>
                <div className="tl-date">{fmtDate(m.ngay)}</div>
                <div className="tl-dot" />
                <div className="tl-body">
                  <b>{m.loai === 'Điều chuyển' ? 'Điều chuyển khoa' : 'Tiếp nhận'}</b>
                  <div style={{ fontSize: 13 }}>{m.tu_khoa ? `${m.tu_khoa} → ${m.den_khoa}` : m.den_khoa}</div>
                  {(m.ly_do || m.nguoi) && <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{[m.ly_do, m.nguoi && `Người ghi: ${m.nguoi}`].filter(Boolean).join(' · ')}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Sửa chữa và kiểm định ({events.length})</h3>
          {events.length === 0 && <div className="empty">Chưa có lịch sử sửa chữa hoặc kiểm định</div>}
          <div className="timeline">
            {events.map((e) => (
              <div className="tl-item" key={e.kind + (e.kind === 'repair' ? e.r.id : e.h.id)}>
                <div className="tl-date">{fmtDate(e.date)}</div>
                <div className={'tl-dot' + (e.kind === 'repair' ? ' repair' : '')} />
                <div className="tl-body">
                  {e.kind === 'repair' ? (
                    <Link href={`/sua-chua/${e.r.id}`} style={{ color: 'inherit' }}>
                      <b>Sửa chữa {e.r.so_phieu}</b> <Badge value={e.r.tien_do} />
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{e.r.tinh_trang_hong}</div>
                    </Link>
                  ) : (
                    <>
                      <b>Kiểm định lần {e.h.lan_kd}</b> <Badge value={e.h.ket_qua} />
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                        {e.h.don_vi_kd} {e.h.ngay_kd_tiep && `· KĐ tiếp: ${fmtDate(e.h.ngay_kd_tiep)}`}
                        {e.h.link_giay_kd && <> · <a href={e.h.link_giay_kd} target="_blank" rel="noreferrer">Giấy KĐ</a></>}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      </div>
    </>
  );
}
