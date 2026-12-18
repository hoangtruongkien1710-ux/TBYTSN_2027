/** Chuyển searchParams (có thể nhiều giá trị mỗi khoá) thành chuỗi query, bỏ qua một số khoá */
export function toQuery(p: Record<string, string | string[] | undefined>, skip: string[] = []): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (skip.includes(k) || v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) if (x) q.append(k, x);
  }
  return q.toString();
}
