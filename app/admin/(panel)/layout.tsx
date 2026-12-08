import { Sidebar } from '../_components/Sidebar';
import { AdminSearch } from '../_components/AdminSearch';
import { NotifyBell } from '../_components/NotifyBell';
import { requirePage, ROLE_BN, STAFF } from '@/lib/guard';
import { getAlerts } from '@/lib/alerts';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await requirePage(STAFF);
  const { alerts, pending, claimed, unread, unanswered } = await getAlerts(supabase, profile.role as Role);
  const name: string = profile.full_name || user.email || '';
  return (
    <div className="wrap admin">
      <aside>
        <Sidebar role={profile.role} pending={pending} claimed={claimed} unread={unread} unanswered={unanswered} />
      </aside>
      <div style={{ minWidth: 0 }}>
        <div className="abar no-print">
          <AdminSearch role={profile.role} />
          <NotifyBell alerts={alerts} />
          <div className="abar-user"><span className="av">{name.slice(0, 1).toUpperCase()}</span><span className="abar-t"><b>{name}</b><small>{ROLE_BN[profile.role]}</small></span></div>
        </div>
        {children}
      </div>
    </div>
  );
}
