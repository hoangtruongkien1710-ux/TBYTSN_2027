'use client';

import { useState } from 'react';
import { PasswordForm } from '@/components/forms/password-form';

export function ChangePasswordNotice() {
  const [open, setOpen] = useState(false);
  return (
    <div className="notice no-print">
      <span>Bạn đang dùng mật khẩu do quản trị cấp. Vui lòng đổi mật khẩu để bảo mật tài khoản.</span>
      <button className="btn primary sm" onClick={() => setOpen(true)}>Đổi mật khẩu ngay</button>
      {open && <PasswordForm onClose={() => setOpen(false)} />}
    </div>
  );
}
