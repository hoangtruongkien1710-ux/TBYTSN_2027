import { getToneMap } from '@/lib/settings';
import { badgeTone } from '@/lib/utils';

export async function Badge({ value }: { value?: string | null }) {
  if (!value) return <span className="badge muted">—</span>;
  const tone = (await getToneMap()).get(value) ?? badgeTone(value);
  return <span className={'badge' + (tone === 'ok' ? '' : ' ' + tone)}>{value}</span>;
}
