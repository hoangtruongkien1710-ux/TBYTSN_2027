import type { Metadata } from 'next';
import { FilterBar } from '@/components/filter-bar';
import { CellMain, DataTable, Pagination, type Column } from '@/components/table';
import { listLogs, type SP } from '@/lib/queries';
import { requireAdminPage } from '@/lib/session';
import { fmtDateTime } from '@/lib/utils';

export const metadata: Metadata = { title: 'Nhật ký' };

const DOI_TUONG: Record<string, string> = { thiet_bi: 'Thiết bị', de_nghi_sua: 'Sửa chữa', ho_so_kiem_dinh: 'Kiểm định', users: 'Tài khoản', khoa: 'Khoa' };

function diff(before: unknown, after: unknown): string {
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return '';
  const b = before as Record<string, unknown>, a = after as Record<string, unknown>;
  return Object.keys(a)
    .filter((k) => !['updated_at', 'created_at'].includes(k) && String(b[k] ?? '') !== String(a[k] ?? ''))
    .map((k) => `${k}: ${String(b[k] ?? '∅')} → ${String(a[k] ?? '∅')}`)
    .join('; ');
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const p = await searchParams;
  await requireAdminPage();
  const data = await listLogs(p);
  type Row = (typeof data.rows)[number];
  const columns: Column<Row>[] = [
    { key: 't', label: 'Thời gian', render: (r) => fmtDateTime(r.thoi_gian) },
    { key: 'u', label: 'Người dùng', render: (r) => <CellMain title={r.username} sub={r.vai_tro} /> },
    { key: 'a', label: 'Hành động', render: (r) => <b>{r.hanh_dong}</b> },
    { key: 'o', label: 'Đối tượng', render: (r) => `${DOI_TUONG[r.doi_tuong ?? ''] ?? r.doi_tuong ?? ''}${r.doi_tuong_id ? ' #' + r.doi_tuong_id : ''}` },
    {
      key: 'n', label: 'Nội dung', render: (r) => {
        const d = diff(r.du_lieu_cu, r.du_lieu_moi);
        return <span style={{ display: 'block', maxWidth: 420 }}>{r.noi_dung}{d && <small style={{ display: 'block', color: 'var(--text-2)' }}>{d}</small>}</span>;
      },
    },
  ];
  return (
    <>
      <FilterBar
        total={data.total}
        filters={[
          { key: 'q', type: 'search', label: 'Tìm nhanh', placeholder: 'Người dùng hoặc nội dung...' },
          { key: 'hanh_dong', type: 'select', label: 'Hành động', placeholder: 'Tất cả', options: data.actions },
          { key: 'doi_tuong', type: 'select', label: 'Đối tượng', placeholder: 'Tất cả', options: Object.entries(DOI_TUONG).map(([value, label]) => ({ value, label })) },
          { key: 'tu', type: 'date', label: 'Từ ngày' },
          { key: 'den', type: 'date', label: 'Đến ngày' },
        ]}
      />
      <DataTable columns={columns} rows={data.rows} />
      <Pagination total={data.total} page={data.page} size={data.size} path="/nhat-ky" params={p} />
    </>
  );
}
