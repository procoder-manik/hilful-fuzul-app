import { AdminShell } from '../_components/AdminShell';
import { requirePage, ROLE_BN, STAFF } from '@/lib/guard';
import { getAlerts } from '@/lib/alerts';
import { getSettings } from '@/lib/settings';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await requirePage(STAFF);
  const [{ alerts, pending, claimed, unread, unanswered }, s] = await Promise.all([getAlerts(supabase, profile.role as Role), getSettings()]);
  return (
    <AdminShell role={profile.role as Role} roleLabel={ROLE_BN[profile.role]} name={profile.full_name || user.email || ''} org={s.short_name || s.org_name}
      alerts={alerts} pending={pending} claimed={claimed} unread={unread} unanswered={unanswered}>
      {children}
    </AdminShell>
  );
}
