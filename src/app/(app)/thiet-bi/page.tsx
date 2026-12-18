import type { Metadata } from 'next';
import { bulkUpdateDevicesAction, deleteDevicesAction } from '@/actions/devices';
import { Badge } from '@/components/badge';
import { FilterBar } from '@/components/filter-bar';
import { AddDeviceButton, DeviceMenuItems } from '@/components/forms/device-form';
import { BulkEditButton, type BulkField } from '@/components/forms/bulk-edit';
import { BulkBar, ColumnToggle, Selection } from '@/components/grid';
import { CellMain, colMeta, DataTable, Pagination, Tech, type Column } from '@/components/table';
import { LOAI_KD } from '@/lib/constants';
import { listDevices, listKhoa, type SP } from '@/lib/queries';
import { toQuery } from '@/lib/qs';
import { requireUser } from '@/lib/session';
import { fmtCustom, getAllOptions, listCustomFields } from '@/lib/settings';
import { fmtDate, fmtMoney } from '@/lib/utils';

export const metadata: Metadata = { title: 'Thiết bị' };

// Cột ẩn mặc định, bật lại bằng nút "Cột"
const BASE_HIDDEN = ['nguon_goc', 'nhom', 'hang_sx', 'nam_sx', 'het_bh', 'kd_tiep', 'gia_tri', 'ghi_chu'];

export default async function DevicesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  const user = await requireUser();
  const [data, khoaList, options, fields] = await Promise.all([listDevices(user, p), listKhoa(), getAllOptions(), listCustomFields()]);
  const config = { options, fields };
  const ov = (a: string[]) => a.map((v) => ({ value: v, label: v }));
  const bulkFields: BulkField[] = [
    { key: 'tinh_trang', label: 'Tình trạng', kind: 'select', options: ov(options.tinh_trang) },
    { key: 'tinh_trang_bh', label: 'Bảo hành', kind: 'select', options: ov(options.tinh_trang_bh), clearable: true },
    { key: 'loai_kd', label: 'Kiểm định (cần / không cần)', kind: 'select', options: ov(LOAI_KD) },
    { key: 'nguon_goc_tb', label: 'Nguồn gốc', kind: 'select', options: ov(options.nguon_goc_tb) },
    { key: 'khoa_id', label: 'Khoa', kind: 'select', options: khoaList.map((k) => ({ value: String(k.id), label: k.ten_khoa })) },
    { key: 'nhom', label: 'Nhóm thiết bị', kind: 'text', clearable: true },
    { key: 'hang_sx', label: 'Hãng sản xuất', kind: 'text', clearable: true },
    { key: 'nuoc_sx', label: 'Nước sản xuất', kind: 'text', clearable: true },
    { key: 'don_vi_bh', label: 'Đơn vị bảo hành', kind: 'text', clearable: true },
    { key: 'ngay_het_bh', label: 'Ngày hết bảo hành', kind: 'date', clearable: true },
    { key: 'nguon_von', label: 'Nguồn vốn', kind: 'text', clearable: true },
    { key: 'ghi_chu', label: 'Ghi chú', kind: 'textarea', clearable: true },
    ...fields.map((f): BulkField => ({
      key: f.ma, label: f.nhan, kind: f.kieu as BulkField['kind'], clearable: !f.bat_buoc,
      options: f.kieu === 'select' ? ov(f.lua_chon) : undefined,
    })),
  ];
  const defaultHidden = [...BASE_HIDDEN, ...fields.filter((f) => !f.hien_mac_dinh).map((f) => f.ma)];
  type Row = (typeof data.rows)[number];
  const khoaOpts = khoaList.map((k) => ({ value: k.id, label: k.ten_khoa }));

  const columns: Column<Row>[] = [
    { key: 'ma_tb', label: 'Mã thiết bị', filter: { type: 'text', key: 'ma_tb' }, render: (r) => <CellMain title={r.ma_tb} sub={r.nhom} href={`/thiet-bi/${r.id}`} /> },
    { key: 'ten_tb', label: 'Tên thiết bị', filter: { type: 'text', key: 'ten_tb' }, render: (r) => <CellMain title={r.ten_tb} sub={r.hang_sx} /> },
    ...(user.isAdmin ? [{ key: 'khoa', label: 'Khoa', filter: { type: 'select' as const, key: 'khoa', options: khoaOpts }, render: (r: Row) => r.ten_khoa }] : []),
    { key: 'model', label: 'Model', filter: { type: 'text', key: 'model' }, render: (r) => <Tech v={r.model} /> },
    { key: 'serial', label: 'Serial', filter: { type: 'text', key: 'serial' }, render: (r) => <Tech v={r.serial} /> },
    { key: 'nguon_goc', label: 'Nguồn gốc', filter: { type: 'select', key: 'nguon_goc_tb', options: options.nguon_goc_tb }, render: (r) => <Badge value={r.nguon_goc_tb} /> },
    { key: 'tinh_trang', label: 'Tình trạng', filter: { type: 'select', key: 'tinh_trang', options: options.tinh_trang }, render: (r) => <Badge value={r.tinh_trang} /> },
    { key: 'bh', label: 'Bảo hành', filter: { type: 'select', key: 'tinh_trang_bh', options: options.tinh_trang_bh }, render: (r) => <Badge value={r.tinh_trang_bh} /> },
    { key: 'loai_kd', label: 'Kiểm định', filter: { type: 'select', key: 'loai_kd', options: LOAI_KD }, render: (r) => <Badge value={r.loai_kd} /> },
    { key: 'kq', label: 'Kết quả KĐ', filter: { type: 'select', key: 'ket_qua_kd', options: ['Đạt', 'Không đạt', 'Chưa kiểm định', 'Không áp dụng'] }, render: (r) => <Badge value={r.ket_qua_kd} /> },
    // Các cột phụ (ẩn mặc định)
    { key: 'nhom', label: 'Nhóm', filter: { type: 'text', key: 'nhom' }, render: (r) => r.nhom || '—' },
    { key: 'hang_sx', label: 'Hãng SX', filter: { type: 'text', key: 'hang_sx' }, render: (r) => r.hang_sx || '—' },
    { key: 'nam_sx', label: 'Năm SX', render: (r) => r.nam_sx ?? '—' },
    { key: 'het_bh', label: 'Hết bảo hành', render: (r) => fmtDate(r.ngay_het_bh) || '—' },
    { key: 'kd_tiep', label: 'KĐ tiếp theo', render: (r) => fmtDate(r.ngay_kd_tiep) || '—' },
    { key: 'gia_tri', label: 'Nguyên giá', render: (r) => fmtMoney(r.gia_tri) || '—' },
    { key: 'ghi_chu', label: 'Ghi chú', render: (r) => r.ghi_chu || '—' },
    // Trường tuỳ chỉnh do admin tạo ở Cài đặt
    ...fields.map((f): Column<Row> => ({
      key: f.ma,
      label: f.nhan,
      filter:
        f.kieu === 'select'
          ? { type: 'select', key: f.ma, options: f.lua_chon }
          : f.kieu === 'checkbox'
            ? { type: 'select', key: f.ma, options: [{ value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }] }
            : { type: 'text', key: f.ma },
      render: (r) => fmtCustom(f, r.thong_tin_them?.[f.ma]) || '—',
    })),
  ];
  const exportQs = toQuery(p);

  return (
    <Selection>
      <FilterBar total={data.total} filters={[{ key: 'q', type: 'search', label: 'Tìm nhanh', placeholder: 'Mã, tên, model, serial... (không cần dấu)' }]}>
        <ColumnToggle tableId="devices" columns={colMeta(columns)} defaultHidden={defaultHidden} />
        <a className="btn secondary sm hide-mobile" href={`/api/export/thiet-bi?${exportQs}`}>Xuất Excel</a>
        <a className="btn secondary sm hide-mobile" href={`/thiet-bi/nhan?${exportQs}`} target="_blank" rel="noreferrer" title="In nhãn QR cho các thiết bị đang lọc">In nhãn QR</a>
        {user.isAdmin && <AddDeviceButton khoaList={khoaList} config={config} />}
      </FilterBar>
      {user.isAdmin && (
        <BulkBar run={deleteDevicesAction} confirmText="Xoá các thiết bị đã chọn" labelHref="/thiet-bi/nhan?ids=">
          <BulkEditButton fields={bulkFields} run={bulkUpdateDevicesAction} />
        </BulkBar>
      )}
      <DataTable
        module="thiet-bi"
        tableId="devices"
        defaultHidden={defaultHidden}
        columns={columns}
        rows={data.rows}
        selectable={user.isAdmin}
        rowMenu={(r) => <DeviceMenuItems device={r} khoaList={khoaList} config={config} isAdmin={user.isAdmin} />}
      />
      <Pagination total={data.total} page={data.page} size={data.size} path="/thiet-bi" params={p} />
    </Selection>
  );
}
