import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/badge';
import { DetailGrid, DeviceSummary } from '@/components/detail';
import { RepairProcessForm } from '@/components/forms/repair-form';
import { getRepair } from '@/lib/queries';
import { parseId } from '@/lib/form';
import { requireUser } from '@/lib/session';
import { fmtCustom, listCustomFields } from '@/lib/settings';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/utils';

export default async function RepairDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const r = await getRepair(user, parseId(id) ?? -1);
  if (!r) notFound();
  const fields = await listCustomFields(true, 'sua_chua');
  const cfItems = (stage: 'bao_hong' | 'xu_ly') =>
    fields.filter((f) => (f.giai_doan === 'bao_hong') === (stage === 'bao_hong')).map((f): [string, string] => [f.nhan, fmtCustom(f, r.thong_tin_them?.[f.ma])]);

  return (
    <>
      <div className="toolbar no-print">
        <div>
          <Link href="/sua-chua">← Danh sách phiếu</Link>
          <h2 style={{ marginTop: 6 }}>Phiếu {r.so_phieu ?? `#${r.id}`} <Badge value={r.tien_do} /></h2>
        </div>
        <div className="toolbar-actions">
          <Link className="btn secondary" href={`/sua-chua/${r.id}/in`} target="_blank">In phiếu</Link>
          <Link className="btn secondary" href={`/thiet-bi/${r.thiet_bi_id}`}>Xem thiết bị</Link>
        </div>
      </div>

      <DeviceSummary d={r.device} />

      <section className="workflow-zone request-zone">
        <div className="workflow-zone-head">
          <span className="zone-number">1</span>
          <div><h3>Phiếu đề nghị của khoa</h3><p>Thông tin gốc do khoa gửi, chỉ để xem.</p></div>
        </div>
        <DetailGrid
          items={[
            ['Khoa đề nghị', r.ten_khoa], ['Ngày đề nghị', fmtDate(r.ngay_de_nghi)], ['Mức độ ưu tiên', <Badge key="u" value={r.muc_do_uu_tien} />],
            ['Người yêu cầu', r.nguoi_yeu_cau], ['Số điện thoại', r.sdt_nguoi_yeu_cau], ['Người tạo phiếu', r.nguoi_tao],
            ...cfItems('bao_hong'),
            ['Tình trạng hỏng', r.tinh_trang_hong, true], ['Ghi chú', r.ghi_chu, true],
          ]}
        />
      </section>

      <section className="workflow-zone material-zone">
        <div className="workflow-zone-head">
          <span className="zone-number">2</span>
          <div>
            <h3>Phòng Vật tư khảo sát và xử lý</h3>
            <p>{user.isAdmin ? 'Cập nhật phần xử lý tại đây.' : `Cập nhật lần cuối: ${fmtDateTime(r.updated_at)}`}</p>
          </div>
        </div>
        {user.isAdmin ? (
          <RepairProcessForm r={r} />
        ) : (
          <DetailGrid
            items={[
              ['Tiến độ', <Badge key="t" value={r.tien_do} />], ['Phương án', r.phuong_an], ['Đơn vị sửa chữa', r.don_vi_sua_chua],
              ['Ngày bắt đầu', fmtDate(r.ngay_bat_dau_sua)], ['Ngày hoàn thành', fmtDate(r.ngay_hoan_thanh)], ['Kết quả cuối', r.tinh_trang_cuoi],
              ['Bảo hành sau sửa', r.bao_hanh_sau_sua], ['Hết BH sau sửa', fmtDate(r.ngay_het_bh_sau_sua)], ['Chi phí', fmtMoney(r.chi_phi)],
              ...cfItems('xu_ly'),
              ['Nội dung khảo sát', r.tinh_trang_khao_sat, true], ['Nội dung sửa chữa', r.noi_dung_sua, true],
            ]}
          />
        )}
      </section>
    </>
  );
}
