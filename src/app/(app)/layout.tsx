import { Shell } from '@/components/shell';
import { ROLE_LABEL } from '@/lib/constants';
import { FormConfigProvider } from '@/components/form-config';
import { requireUser } from '@/lib/session';
import { getFormConfig } from '@/lib/settings';
import { ChangePasswordNotice } from './password-notice';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const config = await getFormConfig();
  return (
    <FormConfigProvider value={config}>
    <Shell isAdmin={user.isAdmin} userName={user.ho_ten || user.ten_khoa || user.username} roleLabel={ROLE_LABEL[user.vai_tro] ?? user.vai_tro}>
      {user.phai_doi_mk && <ChangePasswordNotice />}
      {children}
    </Shell>
    </FormConfigProvider>
  );
}
