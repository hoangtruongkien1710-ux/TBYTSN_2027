'use client';

import Link from 'next/link';
import { useState } from 'react';
import { deleteDeviceAction, saveDeviceAction } from '@/actions/devices';
import { KET_QUA_KD_BAN_DAU, LOAI_KD } from '@/lib/constants';
import type { ThietBi, TruongTuyChinh } from '@/db/schema';
import { DeviceSummary } from '../detail';
import { CustomInput } from './custom-input';
import { NewRepairButton } from './repair-form';
import { useFormConfig } from '../form-config';
import { ActionButton, ActionForm, Field, Modal, Note, Section, Select, SubmitButton } from '../ui';

type KhoaOpt = { id: number; ten_khoa: string };
type Device = Partial<ThietBi> & { inspectionCount?: number };
export type DeviceConfig = {
  options: { tinh_trang: string[]; nguon_goc_tb: string[]; tinh_trang_bh: string[] };
  fields: TruongTuyChinh[];
};

export function DeviceForm({ device, khoaList, config, onClose }: { device?: Device; khoaList: KhoaOpt[]; config: DeviceConfig; onClose: () => void }) {
  const d: Device = device ?? {};
  const [loaiKd, setLoaiKd] = useState(d.loai_kd ?? '');
  const [khoaId, setKhoaId] = useState(String(d.khoa_id ?? ''));
  const moved = Boolean(d.id) && khoaId !== '' && khoaId !== String(d.khoa_id);
  const tanSuat = useFormConfig().options.tan_suat;
  const hasHistory = (d.inspectionCount ?? 0) > 0;
  const T = (name: keyof ThietBi, label: string, opts: { type?: string; required?: boolean } = {}) => (
    <Field label={label} required={opts.required}>
      <input name={name} type={opts.type ?? 'text'} defaultValue={(d[name] as string | number | null) ?? ''} required={opts.required} />
    </Field>
  );

  return (
    <Modal title={d.id ? 'Cập nhật thiết bị' : 'Thêm thiết bị'} onClose={onClose}>
      <DeviceSummary d={d} />
      <ActionForm action={saveDeviceAction} onDone={onClose} className="form-grid">
        <input type="hidden" name="id" value={d.id ?? ''} />
        <Section title="Thông tin thiết bị" />
        {T('ma_tb', 'Mã thiết bị', { required: true })}
        {T('ten_tb', 'Tên thiết bị', { required: true })}
        <Field label="Khoa quản lý" required>
          <Select name="khoa_id" value={d.khoa_id} required options={khoaList.map((k) => ({ value: k.id, label: k.ten_khoa }))} onChange={setKhoaId} />
        </Field>
        {moved && (
          <>
            <Field label="Ngày điều chuyển"><input type="date" name="ngay_dieu_chuyen" /></Field>
            <Field label="Lý do điều chuyển"><input name="ly_do_dieu_chuyen" /></Field>
            <Note>Đổi khoa quản lý sẽ được ghi vào Lịch sử thiết bị. Bỏ trống ngày để lấy hôm nay.</Note>
          </>
        )}
        {T('nhom', 'Nhóm thiết bị')}
        {T('model', 'Model')}
        {T('serial', 'Số serial')}
        {T('hang_sx', 'Hãng sản xuất')}
        {T('nuoc_sx', 'Nước sản xuất')}
        {T('nam_sx', 'Năm sản xuất', { type: 'number' })}
        {T('ngay_su_dung', 'Ngày đưa vào sử dụng', { type: 'date' })}
        <Field label="Nguồn gốc" required><Select name="nguon_goc_tb" value={d.nguon_goc_tb} required options={config.options.nguon_goc_tb} /></Field>
        <Field label="Tình trạng"><Select name="tinh_trang" value={d.tinh_trang ?? 'Hoạt động bình thường'} options={config.options.tinh_trang} /></Field>
        <Field label="Nguyên giá (đồng)"><input name="gia_tri" inputMode="numeric" defaultValue={d.gia_tri ?? ''} /></Field>
        {T('nguon_von', 'Nguồn vốn')}

        <Section title="Thông tin bảo hành" />
        <Field label="Tình trạng bảo hành"><Select name="tinh_trang_bh" value={d.tinh_trang_bh} options={config.options.tinh_trang_bh} /></Field>
        {T('ngay_bh', 'Ngày bắt đầu bảo hành', { type: 'date' })}
        {T('ngay_het_bh', 'Ngày hết bảo hành', { type: 'date' })}
        {T('don_vi_bh', 'Đơn vị bảo hành')}

        <Section title="Kiểm định" />
        <Field label="Cần kiểm định?" required>
          <Select name="loai_kd" value={d.loai_kd} required options={LOAI_KD} onChange={setLoaiKd} />
        </Field>
        {loaiKd === 'Cần kiểm định' && hasHistory && (
          <>
            <Field label="Ngày KĐ gần nhất"><input readOnly value={d.ngay_kd_cuoi ?? ''} /></Field>
            <Field label="Kết quả kiểm định"><input readOnly value={d.ket_qua_kd ?? ''} /></Field>
            <Field label="Ngày KĐ tiếp theo"><input readOnly value={d.ngay_kd_tiep ?? ''} /></Field>
            <Note>Thiết bị đã có lịch sử kiểm định. Cập nhật tại mục Kiểm định.</Note>
          </>
        )}
        {loaiKd === 'Cần kiểm định' && !hasHistory && (
          <>
            <Field label="Tần suất"><Select name="tan_suat_kd_ban_dau" value="Tần suất 12 tháng" options={tanSuat} /></Field>
            <Field label="Ngày kiểm định gần nhất"><input type="date" name="ngay_kd_cuoi" /></Field>
            <Field label="Kết quả"><Select name="ket_qua_kd" value="Chưa kiểm định" options={KET_QUA_KD_BAN_DAU} /></Field>
            <Field label="Ngày KĐ tiếp theo (bỏ trống để tự tính)"><input type="date" name="ngay_kd_tiep" /></Field>
            <Field label="Đơn vị kiểm định"><input name="don_vi_kd_ban_dau" /></Field>
            <Note>Để trống nếu thiết bị chưa kiểm định. Khi nhập ngày và kết quả, hệ thống tự tạo hồ sơ kiểm định lần 1.</Note>
          </>
        )}
        {config.fields.length > 0 && (
          <>
            <Section title="Thông tin bổ sung" />
            {config.fields.map((f) => <CustomInput key={f.ma} f={f} value={d.thong_tin_them?.[f.ma]} />)}
          </>
        )}
        <Field label="Ghi chú" wide><textarea name="ghi_chu" defaultValue={d.ghi_chu ?? ''} /></Field>
        <div className="form-actions span-3">
          <button type="button" className="btn secondary" onClick={onClose}>Huỷ</button>
          <SubmitButton />
        </div>
      </ActionForm>
    </Modal>
  );
}

export function DeviceRowActions({ device, khoaList, config, isAdmin }: { device: Device; khoaList: KhoaOpt[]; config: DeviceConfig; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  if (!isAdmin) return null;
  return (
    <>
      <button className="icon-btn" type="button" onClick={() => setOpen(true)}>Sửa</button>
      <ActionButton className="icon-btn danger-icon" confirm={`Xoá thiết bị ${device.ma_tb}?`} run={() => deleteDeviceAction(device.id!)}>Xoá</ActionButton>
      {open && <DeviceForm device={device} khoaList={khoaList} config={config} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AddDeviceButton({ khoaList, config }: { khoaList: KhoaOpt[]; config: DeviceConfig }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn primary" type="button" onClick={() => setOpen(true)}>+ Thêm thiết bị</button>
      {open && <DeviceForm khoaList={khoaList} config={config} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Các mục trong menu thao tác ở đầu dòng thiết bị */
export function DeviceMenuItems({ device, khoaList, config, isAdmin }: { device: Device & { ten_khoa?: string }; khoaList: KhoaOpt[]; config: DeviceConfig; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Link className="menu-item" href={`/thiet-bi/${device.id}`}>Xem chi tiết</Link>
      <Link className="menu-item" href={`/thiet-bi/nhan?ids=${device.id}`} target="_blank">In nhãn QR</Link>
      {isAdmin && <button type="button" className="menu-item" onClick={() => setOpen(true)}>Sửa thiết bị</button>}
      <NewRepairButton
        className="menu-item"
        label="Báo hỏng"
        devices={[{ id: device.id!, ma_tb: device.ma_tb!, ten_tb: device.ten_tb!, model: device.model ?? null, serial: device.serial ?? null, ten_khoa: device.ten_khoa ?? '' }]}
      />
      {isAdmin && (
        <ActionButton className="menu-item danger" confirm={`Xoá thiết bị ${device.ma_tb}?`} run={() => deleteDeviceAction(device.id!)}>Xoá</ActionButton>
      )}
      {open && <DeviceForm device={device} khoaList={khoaList} config={config} onClose={() => setOpen(false)} />}
    </>
  );
}
