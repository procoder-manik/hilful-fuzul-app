import type { SupabaseClient } from '@supabase/supabase-js';
import { todayBD } from './dates';
import type { Role } from './types';

export type Alert = { key: string; href: string; n: number; tone: 'bad' | 'warn' | 'info'; icon: string; bn: string; sub: string };

/** ভূমিকা অনুযায়ী যেসব কাজ বাকি: ওপরের বেল আর ড্যাশবোর্ড দুটোই এখান থেকে নেয় */
export async function getAlerts(supabase: SupabaseClient, role: Role) {
  const head = (table: string) => supabase.from(table).select('id', { count: 'exact', head: true });
  const [apps, claims, dues, loans, msgs, chats] = await Promise.all([
    head('applications').eq('status', 'pending'),
    head('applications').eq('status', 'pending').not('pay_claimed_at', 'is', null),   // SQL 004 এর আগে ত্রুটি দিলেও ঠিক আছে
    supabase.from('v_member_dues').select('id', { count: 'exact', head: true }).gt('overdue_months', 0),
    supabase.from('loans').select('amount, loan_repayments(amount)').lt('due_on', todayBD()),
    head('contact_messages').eq('is_read', false),
    head('chat_logs').eq('unanswered', true),
  ]);
  const pending = apps.count ?? 0;
  const claimed = claims.error ? 0 : claims.count ?? 0;
  const unread = msgs.count ?? 0;
  const unanswered = chats.count ?? 0;
  const overdueLoans = (loans.data ?? []).filter((l) => (l.loan_repayments as { amount: number }[]).reduce((a, r) => a + Number(r.amount), 0) < Number(l.amount)).length;
  const money: Role[] = ['admin', 'treasurer'];
  const all: (Alert & { roles: Role[] })[] = [
    { key: 'apps', roles: money, href: '/admin/applications', n: pending, tone: 'warn', icon: 'file', bn: 'নতুন সদস্যপদের আবেদন', sub: claimed ? `${claimed.toLocaleString('bn-BD')} জন ফি পাঠিয়েছেন, মিলিয়ে দেখুন` : 'অনুমোদনের অপেক্ষায়' },
    { key: 'dues', roles: money, href: '/admin/members/contact', n: dues.count ?? 0, tone: 'bad', icon: 'users', bn: 'চাঁদা বকেয়া সদস্য', sub: 'স্মরণ করিয়ে দিন' },
    { key: 'loans', roles: money, href: '/admin/loans', n: overdueLoans, tone: 'bad', icon: 'handshake', bn: 'মেয়াদোত্তীর্ণ ঋণ', sub: 'ফেরতের তারিখ পেরিয়ে গেছে' },
    { key: 'msgs', roles: ['admin', 'treasurer', 'editor'], href: '/admin/messages', n: unread, tone: 'info', icon: 'inbox', bn: 'না-পড়া বার্তা', sub: 'যোগাযোগ ফর্ম থেকে' },
    { key: 'chats', roles: ['admin', 'editor'], href: '/admin/chats', n: unanswered, tone: 'info', icon: 'chat', bn: 'বট উত্তর দিতে পারেনি', sub: 'উত্তর শিখিয়ে দিন' },
  ];
  return { alerts: all.filter((a) => a.roles.includes(role)) as Alert[], pending, claimed, unread, unanswered };
}
