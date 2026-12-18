import Link from 'next/link';
import { toQuery } from '@/lib/qs';
import { ColumnStyle, HeadFilter, RowCheck, RowMenu, SelectAll, type ColFilter, type ColMeta } from './grid';

export type Column<T> = { key: string; label: string; render: (row: T) => React.ReactNode; filter?: ColFilter };

export const colMeta = <T,>(columns: Column<T>[]): ColMeta[] => columns.map((c) => ({ key: c.key, label: c.label }));

/**
 * Bảng dữ liệu dàn ngang (cuộn ngang khi hẹp, cả trên điện thoại).
 * - filter: biểu tượng phễu ở tiêu đề cột
 * - rowMenu: nút thao tác ở đầu dòng (đặt các mục menu làm con)
 * - selectable: ô chọn ở đầu dòng (cần bọc trong <Selection>)
 * - tableId: để nút "Cột" ẩn/hiện cột
 */
export function DataTable<T extends { id: number }>({
  columns, rows, actions, rowMenu, selectable, tableId, module, defaultHidden, empty = 'Không tìm thấy dữ liệu phù hợp',
}: {
  columns: Column<T>[];
  rows: T[];
  actions?: (row: T) => React.ReactNode;
  rowMenu?: (row: T) => React.ReactNode;
  selectable?: boolean;
  tableId?: string;
  module?: 'thiet-bi' | 'sua-chua' | 'kiem-dinh';
  defaultHidden?: string[];
  empty?: string;
}) {
  const lead = Boolean(rowMenu || selectable);
  const span = columns.length + (lead ? 1 : 0) + (actions ? 1 : 0);
  return (
    <div className="table-scroll" data-table={tableId}>
      {tableId && <ColumnStyle tableId={tableId} defaultHidden={defaultHidden} />}
      <table className="data-table">
        <thead>
          <tr>
            {lead && <th className="col-lead">{selectable && <SelectAll ids={rows.map((r) => r.id)} />}</th>}
            {columns.map((c) => (
              <th key={c.key} className={'col-' + c.key}>
                {c.filter ? <HeadFilter label={c.label} filter={c.filter} module={module} /> : c.label}
              </th>
            ))}
            {actions && <th>Thao tác</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={span} className="empty">{empty}</td></tr>
          )}
          {rows.map((r) => (
            <tr key={r.id}>
              {lead && (
                <td className="col-lead">
                  <div className="lead">
                    {selectable && <RowCheck id={r.id} />}
                    {rowMenu && <RowMenu>{rowMenu(r)}</RowMenu>}
                  </div>
                </td>
              )}
              {columns.map((c) => <td key={c.key} className={'col-' + c.key}>{c.render(r)}</td>)}
              {actions && <td><div className="actions">{actions(r)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ total, page, size, path, params }: { total: number; page: number; size: number; path: string; params: Record<string, string | string[] | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const href = (p: number) => {
    return `${path}?${toQuery(params, ['page'])}${toQuery(params, ['page']) ? '&' : ''}page=${p}`;
  };
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages])).filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav className="pager no-print" aria-label="Phân trang">
      <span>Trang {page}/{pages}</span>
      {page > 1 && <Link href={href(page - 1)}>‹</Link>}
      {nums.map((n, i) => (
        <span key={n} style={{ display: 'contents' }}>
          {i > 0 && n - nums[i - 1] > 1 && <span>…</span>}
          {n === page ? <span className="cur">{n}</span> : <Link href={href(n)}>{n}</Link>}
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)}>›</Link>}
    </nav>
  );
}

export function CellMain({ title, sub, href }: { title: React.ReactNode; sub?: React.ReactNode; href?: string }) {
  return (
    <div className="cell-main">
      {href ? <Link href={href}><b>{title || '—'}</b></Link> : <b>{title || '—'}</b>}
      {sub ? <small>{sub}</small> : null}
    </div>
  );
}

export const Tech = ({ v }: { v?: string | null }) => <span className="technical-value">{v || '—'}</span>;
