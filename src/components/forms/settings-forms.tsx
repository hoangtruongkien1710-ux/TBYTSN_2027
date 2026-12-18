'use client';

import { useState } from 'react';
import { addOptionAction, deleteFieldAction, deleteOptionAction, moveFieldAction, saveFieldAction } from '@/actions/settings';
import type { TruongTuyChinh } from '@/db/schema';
import { ActionButton, ActionForm, Field, Modal, Select, SubmitButton } from '../ui';

const KIEU = [
  { value: 'text', label: 'Văn bản ngắn' },
  { value: 'textarea', label: 'Văn bản dài' },
  { value: 'number', label: 'Số' },
  { value: 'date', label: 'Ngày' },
  { value: 'select', label: 'Danh sách lựa chọn' },
  { value: 'checkbox', label: 'Có / Không' },
];
const TONES = [
  { value: 'ok', label: 'Xanh (bình thường)' },
  { value: 'warn', label: 'Vàng (cần chú ý)' },
  { value: 'danger', label: 'Đỏ (nghiêm trọng)' },
  { value: 'muted', label: 'Xám (trung tính)' },
];

const NOUN: Record<string, string> = { thiet_bi: 'thiết bị', sua_chua: 'phiếu sửa chữa', kiem_dinh: 'hồ sơ kiểm định' };

function FieldForm({ f, doiTuong, onClose }: { f?: TruongTuyChinh; doiTuong: string; onClose: () => void }) {
  const [kieu, setKieu] = useState(f?.kieu ?? '');
  const dt = f?.doi_tuong ?? doiTuong;
  return (
    <Modal title={f ? 'Sửa trường thông tin' : `Thêm trường thông tin ${NOUN[dt] ?? ''}`} onClose={onClose} small>
      <ActionForm action={saveFieldAction} onDone={onClose} className="form-grid">
        <input type="hidden" name="id" value={f?.id ?? ''} />
        <input type="hidden" name="doi_tuong" value={dt} />
        <Field label="Tên trường" required wide><input name="nhan" required defaultValue={f?.nhan ?? ''} placeholder="VD: Công suất, Vị trí đặt máy, Hạn hiệu chuẩn..." /></Field>
        <Field label="Kiểu dữ liệu" required wide>
          {f ? (
            <input readOnly value={KIEU.find((k) => k.value === f.kieu)?.label ?? f.kieu} />
          ) : (
            <Select name="kieu" value={kieu} required options={KIEU} onChange={setKieu} />
          )}
        </Field>
        {kieu === 'select' && (
          <Field label="Các lựa chọn (mỗi dòng một giá trị)" required wide>
            <textarea name="lua_chon" rows={5} required defaultValue={(f?.lua_chon ?? []).join('\n')} placeholder={'Loại A\nLoại B\nLoại C'} />
          </Field>
        )}
        {dt === 'sua_chua' && (
          <Field label="Ai nhập trường này" required wide>
            <Select
              name="giai_doan"
              value={f?.giai_doan ?? 'xu_ly'}
              required
              options={[{ value: 'bao_hong', label: 'Khoa nhập khi báo hỏng' }, { value: 'xu_ly', label: 'Phòng vật tư nhập khi xử lý phiếu' }]}
            />
          </Field>
        )}
        <label className="check-row span-3"><input type="checkbox" name="bat_buoc" defaultChecked={f?.bat_buoc ?? false} /> Bắt buộc nhập khi lưu {NOUN[dt] ?? ''}</label>
        <label className="check-row span-3"><input type="checkbox" name="hien_mac_dinh" defaultChecked={f?.hien_mac_dinh ?? true} /> Hiện sẵn trong bảng danh sách (có thể bật tắt ở nút &quot;Cột&quot;)</label>
        <label className="check-row span-3"><input type="checkbox" name="hoat_dong" defaultChecked={f?.hoat_dong ?? true} /> Đang sử dụng (bỏ chọn để ẩn trường, dữ liệu vẫn được giữ)</label>
        <div className="form-actions span-3">
          <button type="button" className="btn secondary" onClick={onClose}>Huỷ</button>
          <SubmitButton>Lưu trường</SubmitButton>
        </div>
      </ActionForm>
    </Modal>
  );
}

export function AddFieldButton({ doiTuong }: { doiTuong: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn primary" type="button" onClick={() => setOpen(true)}>+ Thêm trường</button>
      {open && <FieldForm doiTuong={doiTuong} onClose={() => setOpen(false)} />}
    </>
  );
}

export function FieldRowActions({ f }: { f: TruongTuyChinh }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton className="icon-btn" title="Lên" run={() => moveFieldAction(f.id, -1)}>↑</ActionButton>
      <ActionButton className="icon-btn" title="Xuống" run={() => moveFieldAction(f.id, 1)}>↓</ActionButton>
      <button className="icon-btn" type="button" onClick={() => setOpen(true)}>Sửa</button>
      <ActionButton
        className="icon-btn danger-icon"
        confirm={`Xoá trường "${f.nhan}"? Dữ liệu của trường này trên tất cả ${NOUN[f.doi_tuong] ?? 'bản ghi'} cũng bị xoá và không khôi phục được. (Nếu chỉ muốn ẩn, hãy bấm Sửa và bỏ chọn "Đang sử dụng".)`}
        run={() => deleteFieldAction(f.id)}
      >
        Xoá
      </ActionButton>
      {open && <FieldForm f={f} doiTuong={f.doi_tuong} onClose={() => setOpen(false)} />}
    </>
  );
}

type Extra = { id: number; gia_tri: string; mau: string | null };

export function OptionManager({ danhMuc, label, base, extras, toneOf }: { danhMuc: string; label: string; base: string[]; extras: Extra[]; toneOf: Record<string, string> }) {
  const [n, setN] = useState(0);
  const cls = (t?: string | null) => 'badge' + (t && t !== 'ok' ? ' ' + t : '');
  return (
    <div className="panel">
      <h3>{label}</h3>
      <div className="chips">
        {base.map((v) => (
          <span key={v} className={cls(toneOf[v])} title="Giá trị có sẵn của hệ thống, không xoá được">{v}</span>
        ))}
        {extras.map((e) => (
          <span key={e.id} className={cls(e.mau) + ' chip'}>
            {e.gia_tri}
            <ActionButton className="chip-x" confirm={`Xoá giá trị "${e.gia_tri}"?`} run={() => deleteOptionAction(e.id)} title="Xoá">×</ActionButton>
          </span>
        ))}
      </div>
      <ActionForm key={n} action={addOptionAction} onDone={() => setN(n + 1)} className="option-add">
        <input type="hidden" name="danh_muc" value={danhMuc} />
        <input name="gia_tri" required placeholder="Thêm giá trị mới..." aria-label={`Giá trị mới cho ${label}`} />
        <Select name="mau" value="ok" options={TONES} placeholder="Màu" />
        <SubmitButton pending="Đang thêm...">Thêm</SubmitButton>
      </ActionForm>
    </div>
  );
}
