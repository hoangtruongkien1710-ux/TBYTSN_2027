import type { Metadata } from 'next';
import { Scanner } from './scanner';

export const metadata: Metadata = { title: 'Quét QR' };

export default function ScanPage() {
  return <Scanner />;
}
