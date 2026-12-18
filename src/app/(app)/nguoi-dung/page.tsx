import type { Metadata } from 'next';
import { Badge } from '@/components/badge';
import { FilterBar } from '@/components/filter-bar';
import { AddUserButton, KhoaManager, UserRowActions } from '@/components/forms/user-form';
import { CellMain, DataTable, type Column } from '@/components/table';
import { ROLE_LABEL, TRANG_THAI_USER } from '@/lib/constants';
import { listKhoa, listUsers, type SP } from '@/lib/queries';
import { requireAdminPage } from '@/lib/session';
import { fmtDateTime } from '@/lib/utils';

export const metadata: Metadata = { title: 'Người dùng' };

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  await requireAdminPage();
  const [rows, khoaList] = await Promise.all([listUsers(p), listKhoa()]);
  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    { key: 'u', label: 'Tài khoản', render: (r) => <CellMain title={r.username} sub={r.ho_ten} /> },
    { key: 'k', label: 'Khoa / Đơn vị', render: (r) => <CellMain title={r.ten_khoa} sub={r.ma_khoa} /> },
    { key: 'r', label: 'Vai trò', render: (r) => ROLE_LABEL[r.vai_tro] ?? r.vai_tro },
    { key: 's', label: 'Trạng thái', render: (r) => <><Badge value={r.trang_thai} /> {r.phai_doi_mk && <Badge value="Chưa đổi MK" />}</> },
    { key: 'mk', label: 'Mật khẩu', render: (r) => (r.mat_khau_cap ? <code className="technical-value">{r.mat_khau_cap}</code> : <span style={{ color: 'var(--text-2)' }}>Đã tự đổi</span>) },
    { key: 'l', label: 'Đăng nhập gần nhất', render: (r) => fmtDateTime(r.last_login) || '—' },
  ];
  return (
    <>
      <FilterBar
        total={rows.length}
        filters={[
          { key: 'q', type: 'search', label: 'Tìm nhanh', placeholder: 'Tài khoản, họ tên, khoa...' },
          { key: 'vai_tro', type: 'select', label: 'Vai trò', placeholder: 'Tất cả', options: Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })) },
          { key: 'trang_thai', type: 'select', label: 'Trạng thái', placeholder: 'Tất cả', options: TRANG_THAI_USER },
        ]}
      >
        <KhoaManager khoaList={khoaList} />
        <AddUserButton khoaList={khoaList} />
      </FilterBar>
      <DataTable columns={columns} rows={rows} actions={(r) => <UserRowActions u={r} khoaList={khoaList} />} />
    </>
  );
}
