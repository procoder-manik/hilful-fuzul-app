import type { Metadata } from 'next';
import { DashboardView, type Txn } from '../_components/DashboardView';
import { requirePage, ROLE_BN, STAFF } from '@/lib/guard';
import { ROLE_EN } from '@/lib/adminlabels';
import { getAlerts } from '@/lib/alerts';
import { MONTHS_SHORT } from '@/lib/format';
import { todayBD } from '@/lib/dates';
import { loanStatus } from '@/lib/ui';
import type { PublicStats, Role } from '@/lib/types';

export const metadata: Metadata = { title: 'ড্যাশবোর্ড' };

const nameOf = (m: unknown) => (m as { name: string } | null)?.name ?? 'সদস্য';

export default async function Dashboard({ searchParams }: { searchParams: { denied?: string } }) {
  const { supabase, profile } = await requirePage(STAFF);
  const role = profile.role as Role;
  const money = role === 'admin' || role === 'treasurer';
  const today = todayBD();
  const head = (table: string) => supabase.from(table).select('id', { count: 'exact', head: true });
  const [stats, monthly, dues, loans, logs, newMembers, { alerts }, payments, donations, repayments, rAdmin, rTreasurer, rLibrarian, rEditor, rMember, rApplicant] = await Promise.all([
    supabase.from('v_public_stats').select('*').single(),
    supabase.from('v_monthly_summary').select('*').order('month'),
    supabase.from('v_member_dues').select('id, name, phone, status, overdue_months, monthly_amount').gt('overdue_months', 0).order('overdue_months', { ascending: false }).limit(6),
    supabase.from('loans').select('id, amount, due_on, issued_on, members(name), loan_repayments(amount)'),
    supabase.from('activity_log').select('action, created_at').order('created_at', { ascending: false }).limit(7),
    supabase.from('members').select('id', { count: 'exact', head: true }).gte('join_date', today.slice(0, 8) + '01'),
    getAlerts(supabase, role),
    supabase.from('payments').select('id, amount, paid_on, member_id, members(name)').order('paid_on', { ascending: false }).limit(7),
    supabase.from('donations').select('id, amount, donated_on, donor_name, anonymous').order('donated_on', { ascending: false }).limit(7),
    supabase.from('loan_repayments').select('id, amount, paid_on, loan_id, loans(members(name))').order('paid_on', { ascending: false }).limit(7),
    head('profiles').eq('role', 'admin'),
    head('profiles').eq('role', 'treasurer'),
    head('profiles').eq('role', 'librarian'),
    head('profiles').eq('role', 'editor'),
    head('profiles').eq('role', 'member').not('member_id', 'is', null),
    head('profiles').eq('role', 'member').is('member_id', null),
  ]);
  const s = stats.data as PublicStats;
  const m = (monthly.data ?? []) as { month: string; collected: number; loaned: number; repaid: number; members: number }[];
  const loanRows = (loans.data ?? []).map((l) => {
    const rep = (l.loan_repayments as { amount: number }[]).reduce((a, r) => a + Number(r.amount), 0);
    return { id: l.id as string, name: nameOf(l.members), amount: Number(l.amount), issued_on: l.issued_on as string, due_on: l.due_on as string, bal: Number(l.amount) - rep, st: loanStatus(Number(l.amount), rep, l.due_on, today) };
  });
  const loanCounts = { running: 0, paid: 0, overdue: 0 };
  loanRows.forEach((l) => loanCounts[l.st as keyof typeof loanCounts]++);

  const txns: Txn[] = money ? [
    ...(payments.data ?? []).map((p) => ({ id: p.id, href: `/admin/members/${p.member_id}`, name: nameOf(p.members), kind: 'payment' as const, amount: Number(p.amount), date: p.paid_on })),
    ...(donations.data ?? []).map((x) => ({ id: x.id, href: '/admin/donations', name: x.anonymous ? 'নাম প্রকাশে অনিচ্ছুক' : x.donor_name, kind: 'donation' as const, amount: Number(x.amount), date: x.donated_on })),
    ...(repayments.data ?? []).map((r) => ({ id: r.id, href: `/admin/loans/${r.loan_id}`, name: nameOf((r.loans as unknown as { members: unknown } | null)?.members), kind: 'repay' as const, amount: Number(r.amount), date: r.paid_on })),
    ...loanRows.map((l) => ({ id: l.id, href: `/admin/loans/${l.id}`, name: l.name, kind: 'loan' as const, amount: l.amount, date: l.issued_on })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7) : [];

  const staff: [Role, number | null][] = [['admin', rAdmin.count], ['treasurer', rTreasurer.count], ['librarian', rLibrarian.count], ['editor', rEditor.count]];

  return (
    <DashboardView d={{
      denied: !!searchParams.denied, today, money,
      fund: s.total_fund, cash: s.total_fund - s.total_loaned + s.total_repaid, outstanding: s.total_loaned - s.total_repaid,
      donations: Number(s.total_donations), contributions: Number(s.total_contributions),
      monthCollected: Number(s.month_collected), prevCollected: Number(m[m.length - 2]?.collected ?? 0), monthLoaned: Number(s.month_loaned),
      members: s.members, activeMembers: s.active_members, newMembers: newMembers.count ?? 0,
      labels: m.map((x) => MONTHS_SHORT[Number(x.month.slice(5, 7)) - 1]),
      collected: m.map((x) => Number(x.collected)), loaned: m.map((x) => Number(x.loaned)), repaid: m.map((x) => Number(x.repaid)), growth: m.map((x) => x.members),
      loanCounts, alerts, txns,
      dues: dues.data ?? [],
      overdueLoans: loanRows.filter((l) => l.st === 'overdue').slice(0, 4),
      logs: logs.data ?? [],
      roles: role === 'admin' ? [
        ...staff.map(([r, c]) => ({ key: r as string, label: ROLE_BN[r] as string, en: ROLE_EN[r] as string, n: c ?? 0 })),
        { key: 'member', label: 'সদস্য (লগইনসহ)', en: 'Members with login', n: rMember.count ?? 0 },
        { key: 'applicant', label: 'আবেদনকারী', en: 'Applicants', n: rApplicant.count ?? 0 },
      ] : null,
    }} />
  );
}
