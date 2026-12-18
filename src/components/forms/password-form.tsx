'use client';

import { changePasswordAction } from '@/actions/auth';
import { ActionForm, Field, Modal, PasswordInput, SubmitButton } from '../ui';

export function PasswordForm({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Đổi mật khẩu" onClose={onClose} small>
      <ActionForm action={changePasswordAction} onDone={onClose}>
        <div style={{ display: 'grid', gap: 12 }}>
          <Field label="Mật khẩu hiện tại" required><PasswordInput name="old" autoComplete="current-password" required /></Field>
          <Field label="Mật khẩu mới (tối thiểu 6 ký tự)" required><PasswordInput name="new" autoComplete="new-password" required /></Field>
          <Field label="Nhập lại mật khẩu mới" required><PasswordInput name="confirm" autoComplete="new-password" required /></Field>
        </div>
        <div className="form-actions">
          <button type="button" className="btn secondary" onClick={onClose}>Huỷ</button>
          <SubmitButton>Lưu</SubmitButton>
        </div>
      </ActionForm>
    </Modal>
  );
}
