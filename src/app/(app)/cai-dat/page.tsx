import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/badge';
import { AddFieldButton, FieldRowActions, OptionManager } from '@/components/forms/settings-forms';
import { DataTable, type Column } from '@/components/table';
import { requireAdminPage } from '@/lib/session';
import { DANH_MUC, DOI_TUONG, isDoiTuong, KIEU_TRUONG, listCustomFields, listExtraValues, type DanhMucKey, type DoiTuong } from '@/lib/settings';
import { badgeTone } from '@/lib/utils';

export const metadata: Metadata = { title: 'Cài đặt' };

const INTRO: Record<DoiTuong, { fields: string; options: string }> = {
  thiet_bi: {
    fields: 'Tự thêm các trường mới cho thiết bị (ví dụ công suất, vị trí đặt máy, mã tài sản). Trường mới tự xuất hiện trong form thêm/sửa, bảng danh sách, bộ lọc ở tiêu đề cột, nút "Cột", trang chi tiết, sửa hàng loạt và file Excel.',
    options: 'Thêm giá trị mới cho các ô chọn của thiết bị và chọn màu huy hiệu.',
  },
  sua_chua: {
    fields: 'Thêm trường cho phiếu sửa chữa (ví dụ vị trí hỏng, mã linh kiện thay, người nghiệm thu). Chọn trường do khoa nhập khi báo hỏng hay do phòng vật tư nhập khi xử lý. Trường tự hiện trong form, bảng phiếu, bộ lọc, nút "Cột", trang chi tiết phiếu và file Excel.',
    options: 'Thêm giá trị mới cho mức độ ưu tiên và phương án sửa chữa.',
  },
  kiem_dinh: {
    fields: 'Thêm trường cho hồ sơ kiểm định (ví dụ số giấy chứng nhận, số tem, chi phí kiểm định). Trường tự hiện trong form, bảng hồ sơ, bộ lọc, nút "Cột", copy/dán thông tin KĐ và file Excel.',
    options: 'Thêm tần suất kiểm định mới (cần có số tháng, ví dụ "Tần suất 36 tháng"; ngày KĐ tiếp theo tự tính theo số tháng này).',
  },
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPage();
  const { tab: rawTab } = await searchParams;
  const tab: DoiTuong = rawTab && isDoiTuong(rawTab) ? rawTab : 'thiet_bi';
  const [fields, extras] = await Promise.all([listCustomFields(false, tab), listExtraValues()]);
  const kieuLabel = (k: string) => KIEU_TRUONG.find((x) => x.value === k)?.label ?? k;

  const columns: Column<(typeof fields)[number]>[] = [
    { key: 'nhan', label: 'Tên trường', render: (f) => <b>{f.nhan}</b> },
    { key: 'kieu', label: 'Kiểu dữ liệu', render: (f) => kieuLabel(f.kieu) },
    ...(tab === 'sua_chua'
      ? [{ key: 'gd', label: 'Ai nhập', render: (f: (typeof fields)[number]) => (f.giai_doan === 'bao_hong' ? 'Khoa (khi báo hỏng)' : 'Phòng vật tư (khi xử lý)') }]
      : []),
    { key: 'lc', label: 'Lựa chọn', render: (f) => (f.kieu === 'select' ? f.lua_chon.join(' · ') : '—') },
    { key: 'bb', label: 'Bắt buộc', render: (f) => (f.bat_buoc ? 'Có' : 'Không') },
    { key: 'md', label: 'Hiện sẵn ở bảng', render: (f) => (f.hien_mac_dinh ? 'Có' : 'Không') },
    { key: 'tt', label: 'Trạng thái', render: (f) => <Badge value={f.hoat_dong ? 'Đang dùng' : 'Đã ẩn'} /> },
  ];

  const toneOf = (key: DanhMucKey) => Object.fromEntries(DANH_MUC[key].base.map((v) => [v, badgeTone(v)]));
  const lists = (Object.keys(DANH_MUC) as DanhMucKey[]).filter((k) => DANH_MUC[k].nhom === tab);

  return (
    <>
      <nav className="tabs" aria-label="Cài đặt theo đối tượng">
        {(Object.keys(DOI_TUONG) as DoiTuong[]).map((k) => (
          <Link key={k} href={`/cai-dat?tab=${k}`} className={'tab' + (k === tab ? ' active' : '')} aria-current={k === tab ? 'page' : undefined}>
            {DOI_TUONG[k]}
          </Link>
        ))}
      </nav>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>Trường thông tin: {DOI_TUONG[tab].toLowerCase()}</h3>
            <p className="hint">{INTRO[tab].fields}</p>
          </div>
          <div className="toolbar-actions"><AddFieldButton doiTuong={tab} /></div>
        </div>
        <DataTable columns={columns} rows={fields} actions={(f) => <FieldRowActions f={f} />} empty="Chưa có trường tuỳ chỉnh. Bấm + Thêm trường để tạo." />
      </div>

      <h3 style={{ margin: '8px 0' }}>Danh sách lựa chọn</h3>
      <p className="hint">{INTRO[tab].options} Giá trị có sẵn của hệ thống (không có dấu ×) được code sử dụng nên không xoá được.</p>
      <div className="grid cols-3">
        {lists.map((k) => (
          <OptionManager
            key={k}
            danhMuc={k}
            label={DANH_MUC[k].label}
            base={[...DANH_MUC[k].base]}
            toneOf={toneOf(k)}
            extras={extras.filter((e) => e.danh_muc === k).map((e) => ({ id: e.id, gia_tri: e.gia_tri, mau: e.mau }))}
          />
        ))}
      </div>
    </>
  );
}
