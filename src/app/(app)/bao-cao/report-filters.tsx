'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function ReportFilters({ years, nam, khoaList, khoa }: { years: number[]; nam: number; khoaList?: { id: number; ten_khoa: string }[]; khoa?: number | null }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.replace(`${path}?${n.toString()}`, { scroll: false });
  };
  return (
    <>
      <label className="filter-control" style={{ minWidth: 120 }}>
        <span>Năm</span>
        <select value={nam} onChange={(e) => set('nam', e.target.value)}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
      {khoaList && (
        <label className="filter-control" style={{ minWidth: 220 }}>
          <span>Khoa</span>
          <select value={khoa ?? ''} onChange={(e) => set('khoa', e.target.value)}>
            <option value="">Toàn viện</option>
            {khoaList.map((k) => <option key={k.id} value={k.id}>{k.ten_khoa}</option>)}
          </select>
        </label>
      )}
    </>
  );
}

export function PrintReportButton() {
  return <button className="btn secondary sm no-print" type="button" onClick={() => window.print()}>In báo cáo</button>;
}
