'use client';

import { useActionState, useState } from 'react';
import { loginAction } from '@/actions/auth';
import { PasswordInput, SubmitButton } from '@/components/ui';

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(loginAction, null);
  const [username, setUsername] = useState('');
  return (
    <form action={action} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14, margin: '22px 0 14px' }}>
      <input type="hidden" name="next" value={next} />
      {state && !state.ok && <div className="form-error" role="alert">{state.error}</div>}
      <label className="label">
        Tên đăng nhập
        <input name="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
      </label>
      <label className="label">
        Mật khẩu
        <PasswordInput name="password" autoComplete="current-password" required />
      </label>
      <SubmitButton className="btn primary full" pending="Đang đăng nhập...">Đăng nhập</SubmitButton>
    </form>
  );
}
