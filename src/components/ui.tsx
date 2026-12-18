'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { createPortal, useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/lib/types';
import { useToast } from './toast';

export function SubmitButton({ children = 'Lưu dữ liệu', pending = 'Đang lưu...', className = 'btn primary' }: { children?: React.ReactNode; pending?: string; className?: string }) {
  const { pending: p } = useFormStatus();
  return (
    <button className={className} disabled={p} type="submit">
      {p ? pending : children}
    </button>
  );
}

export function Modal({ title, onClose, children, small }: { title: string; onClose: () => void; children: React.ReactNode; small?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal-card' + (small ? ' sm' : '')}>
        <button className="modal-close" type="button" onClick={onClose} aria-label="Đóng">×</button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

type FormAction = (state: ActionResult | null, form: FormData) => Promise<ActionResult>;

/** Form gọi Server Action, hiện lỗi, toast khi thành công và gọi onDone */
export function ActionForm({ action, onDone, children, className }: { action: FormAction; onDone?: (r: ActionResult) => void; children: React.ReactNode; className?: string }) {
  const [state, run] = useActionState(action, null);
  const toast = useToast();
  const router = useRouter();
  const last = useRef<ActionResult | null>(null);
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast(state.message ?? 'Đã lưu dữ liệu');
      onDone?.(state);
      router.refresh();
    }
  }, [state, toast, onDone, router]);
  return (
    <form action={run} className={className}>
      {state && !state.ok && <div className="form-error" role="alert">{state.error}</div>}
      {children}
    </form>
  );
}

/** Nút gọi action trực tiếp (xoá, khoá...) có xác nhận */
export function ActionButton({
  run, confirm: confirmText, children, className = 'icon-btn', title,
}: { run: () => Promise<ActionResult>; confirm?: string; children: React.ReactNode; className?: string; title?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      title={title}
      disabled={pending}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        start(async () => {
          const r = await run();
          toast(r.ok ? r.message ?? 'Đã thực hiện' : r.error ?? 'Lỗi', !r.ok);
          if (r.ok) router.refresh();
        });
      }}
    >
      {pending ? '...' : children}
    </button>
  );
}

export function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={'label' + (wide ? ' span-3' : '')}>
      <span>{label}{required && <span className="req"> *</span>}</span>
      {children}
    </label>
  );
}

export function Select({ name, options, value, required, disabled, placeholder = '-- Chọn --', onChange }: {
  name: string; options: readonly (string | { value: string | number; label: string })[]; value?: string | number | null; required?: boolean; disabled?: boolean; placeholder?: string; onChange?: (v: string) => void;
}) {
  return (
    <select name={name} defaultValue={value ?? ''} required={required} disabled={disabled} onChange={onChange ? (e) => onChange(e.target.value) : undefined}>
      <option value="">{placeholder}</option>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : String(o.value);
        const l = typeof o === 'string' ? o : o.label;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

export function PasswordInput({ name, autoComplete, required }: { name: string; autoComplete?: string; required?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-field">
      <input name={name} type={show ? 'text' : 'password'} autoComplete={autoComplete} required={required} />
      <button type="button" className="password-eye" onClick={() => setShow(!show)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        {show ? 'Ẩn' : 'Hiện'}
      </button>
    </div>
  );
}

export function Section({ title }: { title: string }) {
  return <div className="form-section-title"><h3>{title}</h3></div>;
}

export function Note({ children }: { children: React.ReactNode }) {
  return <div className="form-section-note">{children}</div>;
}
