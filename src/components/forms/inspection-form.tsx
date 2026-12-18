'use client';

import { useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useSelection } from '../grid';
import { useToast } from '../toast';
import { deleteInspectionAction, pasteInspectionsAction, saveInspectionAction } from '@/actions/inspections';
import { KET_QUA_KD } from '@/lib/constants';
import { useFormConfig } from '../form-config';
import { CustomInput } from './custom-input';
import type { HoSoKiemDinh } from '@/db/schema';
import { ActionButton, ActionForm, Field, Modal, Select, SubmitButton } from '../ui';
import { DevicePicker, type DeviceOpt } from './device-picker';

/* ── Clipboard thông tin kiểm định (lưu trong trình duyệt, dán được nhiều lần) ── */
type Clip = { src: string; thong_tin_them?: Record<string, string | number | boolean | null>; tan_suat: string; ngay_kd: string; ket_qua: string; ngay_kd_tiep: string | null; don_vi_kd: string | null; link_giay_kd: string | null; ghi_chu: string | null };
const CLIP_KEY = 'tbyt_kd_clip';
const clipSub = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener('tbyt-kd-clip', cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener('tbyt-kd-clip', cb); };
};
function useClip() {
  const raw = useSyncExternalStore(clipSub, () => localStorage.getItem(CLIP_KEY), () => null);
  return useMemo<Clip | null>(() => { try { return raw ? (JSON.parse(raw) as Clip) : null; } catch { return null; } }, [raw]);
}
const setClip = (c: Clip | null) => {
  if (c) localStorage.setItem(CLIP_KEY, JSON.stringify(c)); else localStorage.removeItem(CLIP_KEY);
  window.dispatchEvent(new Event('tbyt-kd-clip'));
};
type RecWithDevice = Partial<HoSoKiemDinh> & { ma_tb?: string; ten_tb?: string };
const clipToRec = (c: Clip, thiet_bi_id?: number): Partial<HoSoKiemDinh> => ({
  thiet_bi_id, tan_suat: c.tan_suat, ngay_kd: c.ngay_kd, ket_qua: c.ket_qua, ngay_kd_tiep: c.ngay_kd_tiep, don_vi_kd: c.don_vi_kd, link_giay_kd: c.link_giay_kd, ghi_chu: c.ghi_chu, thong_tin_them: c.thong_tin_them ?? {},
});

function InspectionForm({ rec, devices, onClose, hint }: { rec?: Partial<HoSoKiemDinh>; devices: DeviceOpt[]; onClose: () => void; hint?: string }) {
  const r = rec ?? {};
  const cfg = useFormConfig();
  const tanSuat = r.tan_suat && !cfg.options.tan_suat.includes(r.tan_suat) ? [...cfg.options.tan_suat, r.tan_suat] : cfg.options.tan_suat;
  return (
    <Modal title={r.id ? 'Cập nhật hồ sơ kiểm định' : hint ? 'Dán hồ sơ kiểm định' : 'Thêm hồ sơ kiểm định'} onClose={onClose}>
      <ActionForm action={saveInspectionAction} onDone={onClose} className="form-grid">
        <input type="hidden" name="id" value={r.id ?? ''} />
        {hint && <p className="hint span-3" style={{ margin: 0 }}>{hint}</p>}
        <DevicePicker devices={devices} value={r.thiet_bi_id} />
        <Field label="Tần suất"><Select name="tan_suat" value={r.tan_suat ?? 'Tần suất 12 tháng'} options={tanSuat} /></Field>
        <Field label="Lần kiểm định (bỏ trống để tự tăng)"><input type="number" name="lan_kd" defaultValue={r.lan_kd ?? ''} /></Field>
        <Field label="Ngày kiểm định" required><input type="date" name="ngay_kd" required defaultValue={r.ngay_kd ?? ''} /></Field>
        <Field label="Kết quả" required><Select name="ket_qua" value={r.ket_qua} required options={KET_QUA_KD} /></Field>
        <Field label="Ngày KĐ tiếp theo (bỏ trống để tự tính)"><input type="date" name="ngay_kd_tiep" defaultValue={r.ngay_kd_tiep ?? ''} /></Field>
        <Field label="Đơn vị kiểm định"><input name="don_vi_kd" defaultValue={r.don_vi_kd ?? ''} /></Field>
        <Field label="Link giấy kiểm định" wide><input type="url" name="link_giay_kd" defaultValue={r.link_giay_kd ?? ''} placeholder="https://..." /></Field>
        {cfg.fields.kiem_dinh.map((f) => <CustomInput key={f.ma} f={f} value={r.thong_tin_them?.[f.ma]} />)}
        <Field label="Ghi chú" wide><textarea name="ghi_chu" defaultValue={r.ghi_chu ?? ''} /></Field>
        <div className="form-actions span-3">
          <button type="button" className="btn secondary" onClick={onClose}>Huỷ</button>
          <SubmitButton>Lưu hồ sơ</SubmitButton>
        </div>
      </ActionForm>
    </Modal>
  );
}

export function AddInspectionButton({ devices }: { devices: DeviceOpt[] }) {
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState(false);
  const clip = useClip();
  return (
    <>
      {clip && (
        <button className="btn secondary" type="button" onClick={() => setPaste(true)} title={`Đã copy từ ${clip.src}`}>Dán hồ sơ đã copy</button>
      )}
      <button className="btn primary" type="button" onClick={() => setOpen(true)}>+ Thêm hồ sơ</button>
      {open && <InspectionForm devices={devices} onClose={() => setOpen(false)} />}
      {paste && clip && <InspectionForm rec={clipToRec(clip)} devices={devices} onClose={() => setPaste(false)} hint={`Thông tin copy từ ${clip.src}. Chọn thiết bị cần dán rồi lưu.`} />}
    </>
  );
}

export function InspectionRowActions({ rec, devices }: { rec: Partial<HoSoKiemDinh>; devices: DeviceOpt[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="icon-btn" type="button" onClick={() => setOpen(true)}>Sửa</button>
      <ActionButton className="icon-btn danger-icon" confirm="Xoá hồ sơ kiểm định này?" run={() => deleteInspectionAction(rec.id!)}>Xoá</ActionButton>
      {open && <InspectionForm rec={rec} devices={devices} onClose={() => setOpen(false)} />}
    </>
  );
}

export function InspectionMenuItems({ rec, devices }: { rec: RecWithDevice; devices: DeviceOpt[] }) {
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState(false);
  const clip = useClip();
  const toast = useToast();
  const label = [rec.ma_tb, rec.ten_tb].filter(Boolean).join(' · ');
  return (
    <>
      <button type="button" className="menu-item" onClick={() => setOpen(true)}>Sửa hồ sơ</button>
      <button
        type="button"
        className="menu-item"
        onClick={() => {
          setClip({ src: label || 'thiết bị khác', tan_suat: rec.tan_suat ?? 'Tần suất 12 tháng', ngay_kd: rec.ngay_kd ?? '', ket_qua: rec.ket_qua ?? '', ngay_kd_tiep: rec.ngay_kd_tiep ?? null, don_vi_kd: rec.don_vi_kd ?? null, link_giay_kd: rec.link_giay_kd ?? null, ghi_chu: rec.ghi_chu ?? null, thong_tin_them: rec.thong_tin_them ?? {} });
          toast('Đã copy thông tin kiểm định. Mở menu Thao tác của máy khác để dán.');
        }}
      >
        Copy thông tin KĐ
      </button>
      {clip && (
        <button type="button" className="menu-item" onClick={() => setPaste(true)}>Dán thông tin KĐ <small style={{ color: 'var(--text-2)' }}>(từ {clip.src})</small></button>
      )}
      <ActionButton className="menu-item danger" confirm="Xoá hồ sơ kiểm định này?" run={() => deleteInspectionAction(rec.id!)}>Xoá</ActionButton>
      {open && <InspectionForm rec={rec} devices={devices} onClose={() => setOpen(false)} />}
      {paste && clip && <InspectionForm rec={clipToRec(clip, rec.thiet_bi_id)} devices={devices} onClose={() => setPaste(false)} hint={`Dán thông tin copy từ ${clip.src} cho thiết bị ${label}. Kiểm tra lại rồi lưu (sẽ thêm một lần kiểm định mới).`} />}
    </>
  );
}

/** Nút trong thanh chọn nhiều dòng: dán thông tin KĐ đã copy cho tất cả thiết bị của các dòng đang tích */
export function BulkPasteButton() {
  const sel = useSelection();
  const clip = useClip();
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (!sel) return null;
  if (!clip) return <span className="hint" style={{ margin: 0 }}>Muốn dán hàng loạt: mở menu Thao tác của một hồ sơ, chọn &quot;Copy thông tin KĐ&quot;.</span>;
  return (
    <button
      type="button"
      className="btn primary sm"
      disabled={pending}
      title={`Thông tin copy từ ${clip.src}`}
      onClick={() => {
        const n = sel.sel.size;
        if (!window.confirm(`Dán thông tin kiểm định (từ ${clip.src}: ngày ${clip.ngay_kd}, ${clip.ket_qua}) cho thiết bị của ${n} dòng đã chọn? Mỗi thiết bị sẽ được thêm một lần kiểm định mới.`)) return;
        start(async () => {
          const r = await pasteInspectionsAction([...sel.sel], clip);
          toast(r.ok ? r.message ?? 'Đã dán' : r.error ?? 'Lỗi', !r.ok);
          if (r.ok) { sel.clear(); router.refresh(); }
        });
      }}
    >
      {pending ? 'Đang dán...' : `Dán thông tin KĐ (${sel.sel.size})`}
    </button>
  );
}
