import type { Metadata } from 'next';
import { Badge } from '@/components/badge';
import { FilterBar } from '@/components/filter-bar';
import { deleteInspectionsAction } from '@/actions/inspections';
import { AddInspectionButton, BulkPasteButton, InspectionMenuItems } from '@/components/forms/inspection-form';
import { BulkBar, ColumnToggle, Selection } from '@/components/grid';
import { CellMain, colMeta, DataTable, Pagination, Tech, type Column } from '@/components/table';
import { deviceOptions, listInspections, listKhoa, type SP } from '@/lib/queries';
import { toQuery } from '@/lib/qs';
import { requireAdminPage } from '@/lib/session';
import { fmtCustom, listCustomFields } from '@/lib/settings';
import { daysFromToday, fmtDate } from '@/lib/utils';

export const metadata: Metadata = { title: 'Kiểm định' };

const BASE_HIDDEN = ['ts', 'lan', 'dv', 'giay'];

export default async function InspectionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  const user = await requireAdminPage();
  const [data, khoaList, devices, fields] = await Promise.all([listInspections(p), listKhoa(), deviceOptions(user, true), listCustomFields(true, 'kiem_dinh')]);
  const DEFAULT_HIDDEN = [...BASE_HIDDEN, ...fields.filter((f) => !f.hien_mac_dinh).map((f) => f.ma)];
  type Row = (typeof data.rows)[number];

  const columns: Column<Row>[] = [
    { key: 'tb', label: 'Thiết bị', filter: { type: 'text', key: 'ten_tb' }, render: (r) => <CellMain title={r.ma_tb} sub={r.ten_tb} href={`/thiet-bi/${r.thiet_bi_id}`} /> },
    { key: 'model', label: 'Model / Serial', filter: { type: 'text', key: 'model' }, render: (r) => <CellMain title={<Tech v={r.model} />} sub={r.serial} /> },
    { key: 'khoa', label: 'Khoa', filter: { type: 'select', key: 'khoa', options: khoaList.map((k) => ({ value: k.id, label: k.ten_khoa })) }, render: (r) => r.ten_khoa },
    { key: 'ngay', label: 'Ngày KĐ', filter: { type: 'daterange', fromKey: 'tu', toKey: 'den' }, render: (r) => fmtDate(r.ngay_kd) },
    { key: 'kq', label: 'Kết quả', filter: { type: 'select', key: 'ket_qua', options: ['Đạt', 'Không đạt'] }, render: (r) => <Badge value={r.ket_qua} /> },
    {
      key: 'tiep', label: 'KĐ tiếp theo', render: (r) => {
        const n = daysFromToday(r.ngay_kd_tiep);
        return <span style={{ color: n !== null && n < 0 ? 'var(--danger)' : n !== null && n <= 90 ? 'var(--warn)' : undefined }}>{fmtDate(r.ngay_kd_tiep)}</span>;
      },
    },
    { key: 'nam', label: 'Năm KĐ', filter: { type: 'select', key: 'nam', options: data.years.map(String) }, render: (r) => r.nam_kd ?? '—' },
    { key: 'ts', label: 'Tần suất', render: (r) => r.tan_suat },
    { key: 'lan', label: 'Lần KĐ', render: (r) => r.lan_kd },
    { key: 'dv', label: 'Đơn vị KĐ', filter: { type: 'text', key: 'don_vi_kd' }, render: (r) => r.don_vi_kd || '—' },
    { key: 'giay', label: 'Giấy KĐ', render: (r) => (r.link_giay_kd ? <a href={r.link_giay_kd} target="_blank" rel="noreferrer">Mở</a> : '—') },
    ...fields.map((f): Column<Row> => ({
      key: f.ma, label: f.nhan,
      filter: f.kieu === 'select' ? { type: 'select', key: f.ma, options: f.lua_chon } : { type: 'text', key: f.ma },
      render: (r) => fmtCustom(f, r.thong_tin_them?.[f.ma]) || '—',
    })),
  ];
  const exportQs = toQuery(p);

  return (
    <Selection>
      <FilterBar
        total={data.total}
        filters={[
          { key: 'q', type: 'search', label: 'Tìm nhanh', placeholder: 'Mã, tên, model, serial, đơn vị KĐ...' },
          { key: 'nam', type: 'select', label: 'Năm kiểm định', placeholder: 'Tất cả các năm', options: data.years.map(String) },
        ]}
      >
        <ColumnToggle tableId="inspections" columns={colMeta(columns)} defaultHidden={DEFAULT_HIDDEN} />
        <a className="btn secondary sm hide-mobile" href={`/api/export/kiem-dinh?${exportQs}`}>Xuất Excel</a>
        <AddInspectionButton devices={devices} />
      </FilterBar>
      <BulkBar run={deleteInspectionsAction} confirmText="Xoá các hồ sơ kiểm định đã chọn">
        <BulkPasteButton />
      </BulkBar>
      <DataTable
        module="kiem-dinh"
        selectable
        tableId="inspections"
        defaultHidden={DEFAULT_HIDDEN}
        columns={columns}
        rows={data.rows}
        rowMenu={(r) => <InspectionMenuItems rec={r} devices={devices} />}
      />
      <Pagination total={data.total} page={data.page} size={data.size} path="/kiem-dinh" params={p} />
    </Selection>
  );
}
