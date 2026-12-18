'use client';

export function PrintButton({ label = 'In phiếu' }: { label?: string }) {
  return <button className="btn primary" type="button" onClick={() => window.print()}>{label}</button>;
}
