'use client';

import { createContext, useContext } from 'react';
import type { TruongTuyChinh } from '@/db/schema';

/** Cấu hình form lấy từ mục Cài đặt (nạp một lần ở layout, dùng trong mọi form client) */
export type ClientFormConfig = {
  options: { tinh_trang: string[]; nguon_goc_tb: string[]; tinh_trang_bh: string[]; muc_do_uu_tien: string[]; phuong_an: string[]; tan_suat: string[] };
  fields: { sua_chua: TruongTuyChinh[]; kiem_dinh: TruongTuyChinh[] };
};

const Ctx = createContext<ClientFormConfig | null>(null);

export function FormConfigProvider({ value, children }: { value: ClientFormConfig; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFormConfig(): ClientFormConfig {
  const c = useContext(Ctx);
  if (!c) throw new Error('Thiếu FormConfigProvider');
  return c;
}
