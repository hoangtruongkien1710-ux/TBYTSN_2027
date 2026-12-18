'use client';

import { useState } from 'react';
import { resetPasswordAction, saveKhoaAction, saveUserAction, toggleUserAction } from '@/actions/users';
import { ROLE_LABEL, TRANG_THAI_USER } from '@/lib/constants';
import type { Khoa } from '@/db/schema';
import { ActionButton, ActionForm, Field, Modal, Note, PasswordInput, Select, SubmitButton } from '../ui';

type U = { id: number; username: string; ho_ten: string | null; khoa_id: number | null; vai_tro: string; trang_thai: string; ten_khoa: string };

function UserForm({ u, khoaList, onClose }: { u?: U; khoaList: Khoa[]; onClose: () => void }) {
  const [role, setRole] = useState(u?.vai_tro ?? 'don_vi_su_dung');
  return (
    <Modal title={u ? `Tài khoản ${u.username}` : 'Thêm tài khoản'} onClose={onClose}>
      <ActionForm action={saveUserAction} onDone={onClose} className="form-grid">
        <input type="hidden" name="id" value={u?.id ?? ''} />
        <Field label="Tên đăng nhập" required><input name="username" required defaultValue={u?.username ?? ''} autoCapitalize="none" /></Field>
        <Field label="Họ tên / Tên hiển thị"><input name="ho_ten" defaultValue={u?.ho_ten ?? ''} /></Field>
        <Field label="Vai trò" required>
          <Select name="vai_tro" required value={role} onChange={setRole} options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))} />
        </Field>
        {role === 'don_vi_su_dung' ? (
          <Field label="Khoa" required>
            <Select name="khoa_id" required value={u?.khoa_id} options={khoaList.map((k) => ({ value: k.id, label: `${k.ma_khoa} · ${k.ten_khoa}` }))} />
          </Field>
        ) : (
          <Field label="Đơn vị"><input name="ten_khoa" defaultValue={u?.ten_khoa ?? 'Phòng vật tư'} /></Field>
        )}
        <Field label="Trạng thái"><Select name="trang_thai" value={u?.trang_thai ?? 'Hoạt động'} options={TRANG_THAI_USER} /></Field>
        <Field label={u ? 'Mật khẩu mới (bỏ trống nếu giữ nguyên)' : 'Mật khẩu (bỏ trống để tự sinh)'}><PasswordInput name="password" autoComplete="new-password" /></Field>
        <Note>Người dùng sẽ được nhắc đổi mật khẩu ở lần đăng nhập tiếp theo khi quản trị đặt mật khẩu.</Note>
        <div className="form-actions span-3">
          <button type="button" className="btn secondary" onClick={onClose}>Huỷ</button>
          <SubmitButton />
        </div>
      </ActionForm>
    </Modal>
  );
}

export function AddUserButton({ khoaList }: { khoaList: Khoa[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn primary" type="button" onClick={() => setOpen(true)}>+ Thêm tài khoản</button>
      {open && <UserForm khoaList={khoaList} onClose={() => setOpen(false)} />}
    </>
  );
}

export function UserRowActions({ u, khoaList }: { u: U; khoaList: Khoa[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="icon-btn" type="button" onClick={() => setOpen(true)}>Sửa</button>
      <ActionButton confirm={`Đặt lại mật khẩu cho ${u.username}? Mật khẩu mới sẽ hiện ra một lần.`} run={() => resetPasswordAction(u.id)}>Đặt MK</ActionButton>
      <ActionButton className={'icon-btn' + (u.trang_thai === 'Khoá' ? '' : ' danger-icon')} run={() => toggleUserAction(u.id)}>
        {u.trang_thai === 'Khoá' ? 'Mở khoá' : 'Khoá'}
      </ActionButton>
      {open && <UserForm u={u} khoaList={khoaList} onClose={() => setOpen(false)} />}
    </>
  );
}

export function KhoaManager({ khoaList }: { khoaList: Khoa[] }) {
  const [edit, setEdit] = useState<Khoa | null | undefined>(undefined);
  return (
    <>
      <button className="btn secondary" type="button" onClick={() => setEdit(null)}>Danh mục khoa</button>
      {edit !== undefined && (
        <Modal title="Danh mục khoa" onClose={() => setEdit(undefined)}>
          <ActionForm key={edit?.id ?? 'new'} action={saveKhoaAction} onDone={() => setEdit(null)} className="form-grid">
            <input type="hidden" name="id" value={edit?.id ?? ''} />
            <Field label="Mã khoa" required><input name="ma_khoa" required defaultValue={edit?.ma_khoa ?? ''} /></Field>
            <Field label="Tên khoa" required><input name="ten_khoa" required defaultValue={edit?.ten_khoa ?? ''} /></Field>
            <Field label="Trạng thái"><Select name="trang_thai" value={edit?.trang_thai ?? 'Hoạt động'} options={['Hoạt động', 'Ngừng']} /></Field>
            <div className="form-actions span-3">
              {edit && <button type="button" className="btn secondary" onClick={() => setEdit(null)}>Thêm khoa mới</button>}
              <SubmitButton>{edit ? 'Cập nhật khoa' : 'Thêm khoa'}</SubmitButton>
            </div>
          </ActionForm>
          <div className="table-scroll" style={{ marginTop: 16 }}>
            <table className="data-table">
              <thead><tr><th>Mã</th><th>Tên khoa</th><th>Trạng thái</th><th></th></tr></thead>
              <tbody>
                {khoaList.map((k) => (
                  <tr key={k.id}>
                    <td data-label="Mã">{k.ma_khoa}</td><td data-label="Tên">{k.ten_khoa}</td><td data-label="Trạng thái">{k.trang_thai}</td>
                    <td className="td-actions"><button className="icon-btn" type="button" onClick={() => setEdit(k)}>Sửa</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </>
  );
}
