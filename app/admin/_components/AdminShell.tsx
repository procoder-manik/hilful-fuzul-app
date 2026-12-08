'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AdminSearch } from './AdminSearch';
import { NotifyBell } from './NotifyBell';
import { activeHref, BOTTOM, GROUPS, Sidebar, TOP } from './Sidebar';
import type { Alert } from '@/lib/alerts';
import type { Role } from '@/lib/types';

type Props = {
  role: Role; roleLabel: string; name: string; org: string; alerts: Alert[];
  pending: number; claimed: number; unread: number; unanswered: number; children: React.ReactNode;
};

/** ফোনের নিচের ট্যাব: পদ অনুযায়ী যেগুলো দেখা যায় তার প্রথম চারটি */
const TABS = ['/admin', '/admin/payments', '/admin/members', '/admin/loans', '/admin/library', '/admin/events', '/admin/messages'];

/** অ্যাডমিনের কাঠামো: গাঢ় সাইডবার, ওপরের বার, ফোনে ড্রয়ার ও নিচের ট্যাব */
export function AdminShell({ role, roleLabel, name, org, alerts, pending, claimed, unread, unanswered, children }: Props) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [mini, setMini] = useState(false);
  useEffect(() => { setMini(localStorage.getItem('hf-side') === 'mini'); }, []);
  useEffect(() => setDrawer(false), [path]);
  // ফোনে টেবিল কার্ড হয়ে দেখাতে প্রতিটি ঘরে তার কলামের নাম বসানো
  useEffect(() => {
    const main = document.querySelector('.shell main');
    if (!main) return;
    const label = () => main.querySelectorAll('table.tbl').forEach((table) => {
      const heads = [...table.querySelectorAll('thead th')].map((th) => th.childNodes[0]?.textContent?.trim() ?? '');
      if (!heads.length) return;
      table.classList.add('rc');
      table.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => td.setAttribute('data-l', (td as HTMLTableCellElement).colSpan > 1 ? '' : heads[i] ?? '')));
    });
    label();
    const watch = new MutationObserver(label);
    watch.observe(main, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [path]);
  const toggleMini = () => setMini((m) => { localStorage.setItem('hf-side', m ? 'full' : 'mini'); return !m; });

  const best = activeHref(path);
  const all = [TOP, BOTTOM, ...GROUPS.flatMap((g) => g.items)];
  const page = all.find((i) => i.href === best) ?? TOP;
  const group = GROUPS.find((g) => g.items.some((i) => i.href === best))?.title;
  const tabs = TABS.map((h) => all.find((i) => i.href === h)!).filter((i) => i.roles.includes(role)).slice(0, 4);
  const initial = name.slice(0, 1).toUpperCase();

  return (
    <div className={`shell${mini ? ' mini' : ''}${drawer ? ' drawer' : ''}`}>
      <button type="button" className="sh-back no-print" aria-label="মেনু বন্ধ করুন" tabIndex={drawer ? 0 : -1} onClick={() => setDrawer(false)} />
      <aside className="sh-side no-print">
        <Link href="/admin" className="sh-brand"><span className="logo"><Logo /></span><span className="sh-brand-t"><b>{org}</b><small>ব্যবস্থাপনা</small></span></Link>
        <div className="sh-scroll"><Sidebar role={role} pending={pending} claimed={claimed} unread={unread} unanswered={unanswered} /></div>
        <div className="sh-foot">
          <div className="sh-user"><span className="av">{initial}</span><span><b>{name}</b><small>{roleLabel}</small></span></div>
          <button type="button" className="sh-mini" onClick={toggleMini} aria-pressed={mini}><Icon name="menu" /><span>মেনু ছোট করুন</span></button>
        </div>
      </aside>
      <div className="sh-main">
        <header className="sh-top no-print">
          <button type="button" className="sh-ib sh-burger" aria-label="মেনু খুলুন" aria-expanded={drawer} onClick={() => setDrawer(true)}><Icon name="menu" /></button>
          <button type="button" className="sh-ib sh-collapse" aria-label="সাইডবার ছোট বা বড় করুন" onClick={toggleMini}><Icon name="menu" /></button>
          <nav className="sh-crumb" aria-label="অবস্থান">{group && <><span>{group}</span><i aria-hidden="true">›</i></>}<b>{page.label}</b></nav>
          <div className="sh-act">
            <AdminSearch role={role} />
            <ThemeToggle />
            <Link className="sh-ib sh-site" href="/" target="_blank" title="ওয়েবসাইট দেখুন" aria-label="ওয়েবসাইট দেখুন"><Icon name="globe" /></Link>
            <NotifyBell alerts={alerts} />
            <Link className="sh-me" href="/admin/account" title={`${name} (${roleLabel})`}><span className="av">{initial}</span></Link>
          </div>
        </header>
        <main className="admin">{children}</main>
      </div>
      <nav className="sh-tabs no-print" aria-label="দ্রুত মেনু">
        {tabs.map((i) => <Link key={i.href} href={i.href} className={best === i.href ? 'on' : ''}><Icon name={i.icon} /><span>{i.label}</span></Link>)}
        <button type="button" onClick={() => setDrawer(true)}><Icon name="menu" /><span>আরও</span></button>
      </nav>
    </div>
  );
}
