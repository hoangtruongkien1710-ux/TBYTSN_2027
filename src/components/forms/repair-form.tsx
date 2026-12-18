'use client';

import { useState } from 'react';
import { createRepairAction, processRepairAction } from '@/actions/repairs';
import { TIEN_DO, TINH_TRANG_CUOI } from '@/lib/constants';
import { useFormConfig } from '../form-config';
import { CustomInput } from './custom-input';
import type { DeNghiSua } from '@/db/schema';
import { today } from '@/lib/utils';
import { ActionForm, Field, Modal, Select, SubmitButton } from '../ui';
import { DevicePicker, type DeviceOpt } from './device-picker';

export function NewRepairButton({ devices, label = '+ Tạo phiếu báo hỏng', className = 'btn primary' }: { devices: DeviceOpt[]; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const cfg = useFormConfig();
  const extra = cfg.fields.sua_chua.filter((f) => f.giai_doan === 'bao_hong');
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <Modal title="Tạo phiếu đề nghị sửa chữa" onClose={() => setOpen(false)}>
          <ActionForm action={createRepairAction} onDone={() => setOpen(false)} className="form-grid">
            <DevicePicker devices={devices} />
            <Field label="Tình trạng hỏng" required wide><textarea name="tinh_trang_hong" required placeholder="Mô tả hiện tượng hỏng..." /></Field>
            <Field label="Mức độ ưu tiên"><Select name="muc_do_uu_tien" value="Trung bình" options={cfg.options.muc_do_uu_tien} /></Field>
            <Field label="Người yêu cầu"><input name="nguoi_yeu_cau" /></Field>
            <Field label="Số điện thoại"><input name="sdt_nguoi_yeu_cau" type="tel" inputMode="tel" /></Field>
            <Field label="Ngày đề nghị"><input name="ngay_de_nghi" type="date" defaultValue={today()} /></Field>
            {extra.map((f) => <CustomInput key={f.ma} f={f} value={null} />)}
            <Field label="Ghi chú" wide><textarea name="ghi_chu" /></Field>
            <div className="form-actions span-3">
              <button type="button" className="btn secondary" onClick={() => setOpen(false)}>Huỷ</button>
              <SubmitButton>Gửi phiếu</SubmitButton>
            </div>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

/** Vùng 2: Phòng vật tư khảo sát và xử lý (hiện ngay trên trang chi tiết phiếu) */
export function RepairProcessForm({ r }: { r: DeNghiSua }) {
  const [tienDo, setTienDo] = useState(r.tien_do);
  const cfg = useFormConfig();
  const extra = cfg.fields.sua_chua.filter((f) => f.giai_doan !== 'bao_hong');
  const phuongAn = r.phuong_an && !cfg.options.phuong_an.includes(r.phuong_an) ? [...cfg.options.phuong_an, r.phuong_an] : cfg.options.phuong_an;
  return (
    <ActionForm action={processRepairAction} className="form-grid">
      <input type="hidden" name="id" value={r.id} />
      <Field label="Nội dung khảo sát" wide><textarea name="tinh_trang_khao_sat" defaultValue={r.tinh_trang_khao_sat ?? ''} /></Field>
      <Field label="Phương án"><Select name="phuong_an" value={r.phuong_an} options={phuongAn} /></Field>
      <Field label="Đơn vị sửa chữa"><input name="don_vi_sua_chua" defaultValue={r.don_vi_sua_chua ?? ''} /></Field>
      <Field label="Chi phí (đồng)"><input name="chi_phi" inputMode="numeric" defaultValue={r.chi_phi ?? ''} /></Field>
      <Field label="Ngày bắt đầu"><input type="date" name="ngay_bat_dau_sua" defaultValue={r.ngay_bat_dau_sua ?? ''} /></Field>
      <Field label="Ngày hoàn thành"><input type="date" name="ngay_hoan_thanh" defaultValue={r.ngay_hoan_thanh ?? ''} /></Field>
      <Field label="Tiến độ" required><Select name="tien_do" value={r.tien_do} required options={TIEN_DO} onChange={setTienDo} /></Field>
      <Field label="Kết quả cuối" required={tienDo === 'Hoàn thành'}>
        <Select name="tinh_trang_cuoi" value={r.tinh_trang_cuoi} options={TINH_TRANG_CUOI} required={tienDo === 'Hoàn thành'} />
      </Field>
      <Field label="Bảo hành sau sửa"><input name="bao_hanh_sau_sua" defaultValue={r.bao_hanh_sau_sua ?? ''} placeholder="VD: 3 tháng" /></Field>
      <Field label="Ngày BH sau sửa"><input type="date" name="ngay_bh_sau_sua" defaultValue={r.ngay_bh_sau_sua ?? ''} /></Field>
      <Field label="Hết BH sau sửa"><input type="date" name="ngay_het_bh_sau_sua" defaultValue={r.ngay_het_bh_sau_sua ?? ''} /></Field>
      <Field label="Nội dung sửa chữa" wide><textarea name="noi_dung_sua" defaultValue={r.noi_dung_sua ?? ''} /></Field>
      {extra.map((f) => <CustomInput key={f.ma} f={f} value={r.thong_tin_them?.[f.ma]} />)}
      {tienDo === 'Hoàn thành' && <div className="form-section-note">Khi lưu với tiến độ Hoàn thành, tình trạng thiết bị sẽ được cập nhật theo Kết quả cuối.</div>}
      <div className="form-actions span-3">
        <SubmitButton>Lưu xử lý</SubmitButton>
      </div>
    </ActionForm>
  );
}
