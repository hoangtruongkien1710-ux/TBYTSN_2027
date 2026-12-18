'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

type Pos = { top: number; left?: number; right?: number };

/**
 * Hộp nổi gắn vào nút bấm. Dùng position: fixed nên không bị bảng cuộn ngang cắt mất.
 * keepMounted: giữ nội dung trong DOM khi đóng (để form/modal con không bị huỷ).
 */
export function Popover({ trigger, children, align = 'left', keepMounted, className = '' }: {
  trigger: (p: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: 'left' | 'right';
  keepMounted?: boolean;
  className?: string;
}) {
  const [el, setEl] = useState<HTMLSpanElement | null>(null);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [popEl, setPopEl] = useState<HTMLDivElement | null>(null);
  const inside = (t: EventTarget | null) => Boolean(el?.contains(t as Node) || popEl?.contains(t as Node));
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos>({ top: 0 });
  const close = () => setOpen(false);

  const toggle = () => {
    if (!open && el) {
      const r = el.getBoundingClientRect();
      const w = window.innerWidth;
      setPos(
        align === 'right'
          ? { top: r.bottom + 6, right: Math.max(8, w - r.right) }
          : { top: r.bottom + 6, left: Math.max(8, Math.min(r.left, w - 300)) },
      );
    }
    setOpen(!open);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { if (!inside(e.target)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const scroll = (e: Event) => { if (!inside(e.target)) setOpen(false); };
    const resize = () => setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, el, popEl]);

  const body = typeof children === 'function' ? children(close) : children;
  return (
    <span ref={setEl} style={{ display: 'inline-flex' }}>
      {trigger({ open, toggle })}
      {mounted && (open || keepMounted) && createPortal(
        <div ref={setPopEl} className={'pop ' + className} style={{ ...pos }} hidden={!open} role="dialog">
          {body}
        </div>,
        document.body,
      )}
    </span>
  );
}
