import ExcelJS from 'exceljs';
import type { NextRequest } from 'next/server';
import { logAction } from '@/lib/audit';
import { listDevices, listInspections, listRepairs } from '@/lib/queries';
import { getSession } from '@/lib/session';
import { fmtCustom, listCustomFields } from '@/lib/settings';
import { fmtDate, today } from '@/lib/utils';

type Col = [header: string, get: (r: Record<string, unknown>) => unknown, width?: number];

export async function GET(req: NextRequest, ctx: { params: Promise<{ module: string }> }) {
  const user = await getSession();
  if (!user) return new Response('Chưa đăng nhập', { status: 401 });
  const { module } = await ctx.params;
  const p: Record<string, string | string[]> = {};
  for (const k of new Set(req.nextUrl.searchParams.keys())) p[k] = req.nextUrl.searchParams.getAll(k);
  p.__all = '1';

  let title = '';
  let cols: Col[] = [];
  let rows: Record<string, unknown>[] = [];
  const d = (k: string) => (r: Record<string, unknown>) => fmtDate(r[k] as string);
  const v = (k: string) => (r: Record<string, unknown>) => r[k] ?? '';
  const cf = async (doiTuong: 'thiet_bi' | 'sua_chua' | 'kiem_dinh') =>
    (await listCustomFields(true, doiTuong)).map((f): Col => [f.nhan, (r) => fmtCustom(f, (r.thong_tin_them as Record<string, unknown> | undefined)?.[f.ma]), 18]);

  if (module === 'thiet-bi') {
    title = 'Danh sách thiết bị';
    rows = (await listDevices(user, p)).rows as Record<string, unknown>[];
    cols = [
      ['Mã thiết bị', v('ma_tb'), 22], ['Tên thiết bị', v('ten_tb'), 28], ['Khoa', v('ten_khoa'), 26], ['Nhóm', v('nhom'), 18],
      ['Model', v('model'), 14], ['Serial', v('serial'), 14], ['Hãng SX', v('hang_sx'), 14], ['Nước SX', v('nuoc_sx'), 10], ['Năm SX', v('nam_sx'), 8],
      ['Ngày sử dụng', d('ngay_su_dung'), 12], ['Nguồn gốc', v('nguon_goc_tb'), 16], ['Tình trạng', v('tinh_trang'), 20],
      ['Bảo hành', v('tinh_trang_bh'), 14], ['Hết BH', d('ngay_het_bh'), 12], ['Đơn vị BH', v('don_vi_bh'), 16],
      ['Yêu cầu KĐ', v('loai_kd'), 18], ['KĐ gần nhất', d('ngay_kd_cuoi'), 12], ['Kết quả KĐ', v('ket_qua_kd'), 14], ['KĐ tiếp theo', d('ngay_kd_tiep'), 12],
      ['Nguyên giá', (r) => (r.gia_tri ? Number(r.gia_tri) : ''), 14], ['Ghi chú', v('ghi_chu'), 30],
      ...(await cf('thiet_bi')),
    ];
  } else if (module === 'sua-chua') {
    title = 'Danh sách phiếu đề nghị sửa chữa';
    rows = (await listRepairs(user, p)).rows as Record<string, unknown>[];
    cols = [
      ['Số phiếu', v('so_phieu'), 14], ['Ngày đề nghị', d('ngay_de_nghi'), 12], ['Mã thiết bị', v('ma_tb'), 22], ['Tên thiết bị', v('ten_tb'), 26],
      ['Model', v('model'), 14], ['Serial', v('serial'), 14], ['Khoa', v('ten_khoa'), 24], ['Tình trạng hỏng', v('tinh_trang_hong'), 34],
      ['Ưu tiên', v('muc_do_uu_tien'), 12], ['Người yêu cầu', v('nguoi_yeu_cau'), 18], ['SĐT', v('sdt_nguoi_yeu_cau'), 12],
      ['Tiến độ', v('tien_do'), 16], ['Phương án', v('phuong_an'), 12], ['Đơn vị sửa', v('don_vi_sua_chua'), 18],
      ['Bắt đầu', d('ngay_bat_dau_sua'), 12], ['Hoàn thành', d('ngay_hoan_thanh'), 12], ['Kết quả cuối', v('tinh_trang_cuoi'), 20],
      ['Chi phí', (r) => (r.chi_phi ? Number(r.chi_phi) : ''), 14], ['Nội dung sửa', v('noi_dung_sua'), 30],
      ...(await cf('sua_chua')),
    ];
  } else if (module === 'kiem-dinh') {
    if (!user.isAdmin) return new Response('Không có quyền', { status: 403 });
    title = 'Hồ sơ kiểm định';
    rows = (await listInspections(p)).rows as Record<string, unknown>[];
    cols = [
      ['Mã thiết bị', v('ma_tb'), 22], ['Tên thiết bị', v('ten_tb'), 26], ['Model', v('model'), 14], ['Serial', v('serial'), 14], ['Khoa', v('ten_khoa'), 24],
      ['Tần suất', v('tan_suat'), 16], ['Lần KĐ', v('lan_kd'), 8], ['Ngày KĐ', d('ngay_kd'), 12], ['Kết quả', v('ket_qua'), 12],
      ['KĐ tiếp theo', d('ngay_kd_tiep'), 12], ['Đơn vị KĐ', v('don_vi_kd'), 20], ['Link giấy KĐ', v('link_giay_kd'), 30], ['Ghi chú', v('ghi_chu'), 30],
      ...(await cf('kiem_dinh')),
    ];
  } else {
    return new Response('Không hỗ trợ', { status: 404 });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(title.slice(0, 31));
  ws.addRow([title.toUpperCase()]).font = { bold: true, size: 14 };
  ws.addRow([`Xuất ngày ${fmtDate(today())} · ${user.ten_khoa} · ${rows.length} dòng`]).font = { italic: true };
  ws.addRow([]);
  const head = ws.addRow(['STT', ...cols.map((c) => c[0])]);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163F50' } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  rows.forEach((r, i) => ws.addRow([i + 1, ...cols.map((c) => c[1](r))]));
  ws.columns.forEach((c, i) => { c.width = i === 0 ? 6 : cols[i - 1]?.[2] ?? 14; });
  ws.views = [{ state: 'frozen', ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: cols.length + 1 } };

  await logAction(user, 'Xuất Excel', module, null, `${title} (${rows.length} dòng)`);
  const buf = await wb.xlsx.writeBuffer();
  const name = `${module}_${today()}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
}
