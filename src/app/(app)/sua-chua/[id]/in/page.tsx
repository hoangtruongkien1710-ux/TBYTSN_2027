import { notFound } from 'next/navigation';
import { getRepair } from '@/lib/queries';
import { parseId } from '@/lib/form';
import { requireUser } from '@/lib/session';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { PrintButton } from './print-button';

const box: React.CSSProperties = { border: '1px solid #999', padding: '6px 8px', verticalAlign: 'top' };

export default async function RepairPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const r = await getRepair(user, parseId(id) ?? -1);
  if (!r) notFound();
  const d = r.device;
  const row = (k: string, v: React.ReactNode) => (
    <tr><td style={{ ...box, width: '32%', fontWeight: 600 }}>{k}</td><td style={box}>{v || ''}</td></tr>
  );

  return (
    <div style={{ background: '#fff', color: '#000', maxWidth: 800, margin: '0 auto', padding: 32, fontSize: 14, fontFamily: 'Times New Roman, serif' }}>
      <div className="no-print" style={{ textAlign: 'right', marginBottom: 12 }}><PrintButton /></div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div style={{ textAlign: 'center' }}><b>BỆNH VIỆN SẢN NHI</b><br />{r.ten_khoa}</div>
        <div style={{ textAlign: 'center' }}><b>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br /><u>Độc lập - Tự do - Hạnh phúc</u></div>
      </div>
      <h2 style={{ textAlign: 'center', margin: '28px 0 4px', fontSize: 20 }}>PHIẾU ĐỀ NGHỊ SỬA CHỮA THIẾT BỊ</h2>
      <p style={{ textAlign: 'center', margin: 0 }}>Số: {r.so_phieu ?? r.id} · Ngày {fmtDate(r.ngay_de_nghi)}</p>

      <h3 style={{ margin: '20px 0 6px', fontSize: 15 }}>I. Thông tin thiết bị</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
        {row('Mã thiết bị', d.ma_tb)}{row('Tên thiết bị', d.ten_tb)}{row('Model / Serial', [d.model, d.serial].filter(Boolean).join(' / '))}
        {row('Hãng / Nước sản xuất', [d.hang_sx, d.nuoc_sx].filter(Boolean).join(' / '))}{row('Năm sản xuất', d.nam_sx)}
      </tbody></table>

      <h3 style={{ margin: '20px 0 6px', fontSize: 15 }}>II. Nội dung đề nghị</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
        {row('Tình trạng hỏng', r.tinh_trang_hong)}{row('Mức độ ưu tiên', r.muc_do_uu_tien)}
        {row('Người yêu cầu', [r.nguoi_yeu_cau, r.sdt_nguoi_yeu_cau].filter(Boolean).join(' · '))}{row('Ghi chú', r.ghi_chu)}
      </tbody></table>

      <h3 style={{ margin: '20px 0 6px', fontSize: 15 }}>III. Kết quả xử lý của Phòng Vật tư</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
        {row('Khảo sát', r.tinh_trang_khao_sat)}{row('Phương án / Đơn vị sửa', [r.phuong_an, r.don_vi_sua_chua].filter(Boolean).join(' · '))}
        {row('Thời gian', [fmtDate(r.ngay_bat_dau_sua), fmtDate(r.ngay_hoan_thanh)].filter(Boolean).join(' → '))}
        {row('Nội dung sửa chữa', r.noi_dung_sua)}{row('Chi phí', fmtMoney(r.chi_phi))}{row('Kết quả', [r.tien_do, r.tinh_trang_cuoi].filter(Boolean).join(' · '))}
      </tbody></table>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', textAlign: 'center', marginTop: 40 }}>
        <div><b>Khoa đề nghị</b><br /><i>(Ký, ghi rõ họ tên)</i></div>
        <div><b>Người sửa chữa</b><br /><i>(Ký, ghi rõ họ tên)</i></div>
        <div><b>Phòng Vật tư - TBYT</b><br /><i>(Ký, ghi rõ họ tên)</i></div>
      </div>
    </div>
  );
}
