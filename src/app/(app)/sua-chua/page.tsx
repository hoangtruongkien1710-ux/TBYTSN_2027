import Link from 'next/link';
import type { Metadata } from 'next';
import { deleteRepairAction } from '@/actions/repairs';
import { Badge } from '@/components/badge';
import { FilterBar } from '@/components/filter-bar';
import { NewRepairButton } from '@/components/forms/repair-form';
import { ColumnToggle } from '@/components/grid';
import { CellMain, colMeta, DataTable, Pagination, Tech, type Column } from '@/components/table';
import { ActionButton } from '@/components/ui';
import { TIEN_DO, TINH_TRANG_CUOI } from '@/lib/constants';
import { fmtCustom, getAllOptions, listCustomFields } from '@/lib/settings';
import { deviceOptions, listKhoa, listRepairs, type SP } from '@/lib/queries';
import { toQuery } from '@/lib/qs';
import { requireUser } from '@/lib/session';
import { fmtDate, fmtMoney } from '@/lib/utils';

export const metadata: Metadata = { title: 'Sửa chữa' };

const BASE_HIDDEN = ['chi_phi', 'don_vi', 'nguoi'];

export default async function RepairsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  const user = await requireUser();
  const [data, khoaList, devices, options, fields] = await Promise.all([listRepairs(user, p), listKhoa(), deviceOptions(user), getAllOptions(), listCustomFields(true, 'sua_chua')]);
  const DEFAULT_HIDDEN = [...BASE_HIDDEN, ...fields.filter((f) => !f.hien_mac_dinh).map((f) => f.ma)];
  type Row = (typeof data.rows)[number];

  const columns: Column<Row>[] = [
    { key: 'so', label: 'Số phiếu', filter: { type: 'text', key: 'so_phieu' }, render: (r) => <CellMain title={r.so_phieu ?? `#${r.id}`} href={`/sua-chua/${r.id}`} /> },
    { key: 'ngay', label: 'Ngày đề nghị', filter: { type: 'daterange', fromKey: 'tu', toKey: 'den' }, render: (r) => fmtDate(r.ngay_de_nghi) },
    { key: 'tb', label: 'Thiết bị', filter: { type: 'text', key: 'ten_tb' }, render: (r) => <CellMain title={r.ma_tb} sub={r.ten_tb} href={`/thiet-bi/${r.thiet_bi_id}`} /> },
    { key: 'model', label: 'Model / Serial', filter: { type: 'text', key: 'model' }, render: (r) => <CellMain title={<Tech v={r.model} />} sub={r.serial} /> },
    ...(user.isAdmin ? [{ key: 'khoa', label: 'Khoa', filter: { type: 'select' as const, key: 'khoa', options: khoaList.map((k) => ({ value: k.id, label: k.ten_khoa })) }, render: (r: Row) => r.ten_khoa }] : []),
    { key: 'hong', label: 'Tình trạng hỏng', render: (r) => <span style={{ display: 'block', minWidth: 200, maxWidth: 280 }}>{r.tinh_trang_hong}</span> },
    { key: 'ut', label: 'Ưu tiên', filter: { type: 'select', key: 'uu_tien', options: options.muc_do_uu_tien }, render: (r) => <Badge value={r.muc_do_uu_tien} /> },
    { key: 'td', label: 'Tiến độ', filter: { type: 'select', key: 'tien_do', options: TIEN_DO }, render: (r) => <Badge value={r.tien_do} /> },
    { key: 'kq', label: 'Kết quả cuối', filter: { type: 'select', key: 'tinh_trang_cuoi', options: TINH_TRANG_CUOI }, render: (r) => (r.tinh_trang_cuoi ? <Badge value={r.tinh_trang_cuoi} /> : '—') },
    { key: 'nguoi', label: 'Người yêu cầu', render: (r) => r.nguoi_yeu_cau || '—' },
    { key: 'don_vi', label: 'Đơn vị sửa', render: (r) => r.don_vi_sua_chua || '—' },
    { key: 'chi_phi', label: 'Chi phí', render: (r) => fmtMoney(r.chi_phi) || '—' },
    ...fields.map((f): Column<Row> => ({
      key: f.ma, label: f.nhan,
      filter: f.kieu === 'select' ? { type: 'select', key: f.ma, options: f.lua_chon } : { type: 'text', key: f.ma },
      render: (r) => fmtCustom(f, r.thong_tin_them?.[f.ma]) || '—',
    })),
  ];
  const exportQs = toQuery(p);

  return (
    <>
      <FilterBar total={data.total} filters={[{ key: 'q', type: 'search', label: 'Tìm nhanh', placeholder: 'Số phiếu, mã, tên, model, serial, người yêu cầu...' }]}>
        <ColumnToggle tableId="repairs" columns={colMeta(columns)} defaultHidden={DEFAULT_HIDDEN} />
        <a className="btn secondary sm hide-mobile" href={`/api/export/sua-chua?${exportQs}`}>Xuất Excel</a>
        <NewRepairButton devices={devices} />
      </FilterBar>
      <DataTable
        module="sua-chua"
        tableId="repairs"
        defaultHidden={DEFAULT_HIDDEN}
        columns={columns}
        rows={data.rows}
        rowMenu={(r) => (
          <>
            <Link className="menu-item" href={`/sua-chua/${r.id}`}>{user.isAdmin ? 'Xử lý phiếu' : 'Xem chi tiết'}</Link>
            <Link className="menu-item" href={`/sua-chua/${r.id}/in`} target="_blank">In phiếu</Link>
            {user.isAdmin && (
              <ActionButton className="menu-item danger" confirm={`Xoá phiếu ${r.so_phieu ?? r.id}?`} run={deleteRepairAction.bind(null, r.id)}>Xoá phiếu</ActionButton>
            )}
          </>
        )}
      />
      <Pagination total={data.total} page={data.page} size={data.size} path="/sua-chua" params={p} />
    </>
  );
}
