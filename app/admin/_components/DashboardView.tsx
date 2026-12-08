import Link from 'next/link';
import { DonutChart, FlowChart, MembersChart } from '@/components/Charts';
import { Icon } from '@/components/Icon';
import { bn, fd, tk } from '@/lib/format';
import { Badge, Empty, PageHead, STATUS } from '@/lib/ui';
import type { Alert } from '@/lib/alerts';

export type Txn = { id: string; href: string; name: string; kind: 'payment' | 'donation' | 'loan' | 'repay'; amount: number; date: string };
export type DashData = {
  denied: boolean; today: string; money: boolean;
  fund: number; cash: number; outstanding: number; donations: number; contributions: number;
  monthCollected: number; prevCollected: number; monthLoaned: number;
  members: number; activeMembers: number; newMembers: number;
  labels: string[]; collected: number[]; loaned: number[]; repaid: number[]; growth: number[];
  loanCounts: { running: number; paid: number; overdue: number };
  alerts: Alert[]; txns: Txn[];
  dues: { id: string; name: string; phone: string; status: string; overdue_months: number; monthly_amount: number }[];
  overdueLoans: { id: string; name: string; bal: number; due_on: string }[];
  logs: { action: string; created_at: string }[];
  roles: { key: string; label: string; en: string; n: number }[] | null;
};

const KIND: Record<Txn['kind'], { label: string; icon: string; sign: string }> = {
  payment: { label: 'চাঁদা', icon: 'coins', sign: '+' },
  donation: { label: 'দান', icon: 'gift', sign: '+' },
  repay: { label: 'ঋণ ফেরত', icon: 'handshake', sign: '+' },
  loan: { label: 'ঋণ বিতরণ', icon: 'handshake', sign: '−' },
};

export function DashboardView({ d }: { d: DashData }) {
  const change = d.prevCollected > 0 ? Math.round(((d.monthCollected - d.prevCollected) / d.prevCollected) * 100) : null;
  const todo = d.alerts.filter((a) => a.n > 0);
  const growth = (
    <section className="card">
      <CardHead title="সদস্য বৃদ্ধি" />
      <MembersChart labels={d.labels} members={d.growth} />
    </section>
  );

  return (
    <div className="dash">
      {d.denied && <div className="notice">ওই পেজটি দেখার অনুমতি আপনার ভূমিকায় নেই।</div>}
      <PageHead title="ড্যাশবোর্ড" sub={fd(d.today)}>
        <Link className="btn pri" href="/admin/payments/new">চাঁদা জমা নিন</Link>
        <Link className="btn ghost" href="/admin/loans/new">নতুন ঋণ</Link>
      </PageHead>

      <div className="dstat-row">
        <div className="dstat tex">
          <div className="dstat-top"><span>মোট তহবিল</span><span className="ico"><Icon name="coins" /></span></div>
          <div className="dstat-val"><b>{tk(d.fund)}</b></div>
          <p>হাতে আছে <strong>{tk(d.cash)}</strong></p>
        </div>
        <Stat icon="up" label="এই মাসে সংগ্রহ" value={tk(d.monthCollected)} chip={change === null ? null : { good: change >= 0, text: `${change >= 0 ? '↑' : '↓'} ${bn(Math.abs(change))}%` }} note="গত মাসে" strong={tk(d.prevCollected)} />
        <Stat icon="handshake" label="বকেয়া ঋণ" value={tk(d.outstanding)} chip={d.loanCounts.overdue ? { good: false, text: `${bn(d.loanCounts.overdue)}টি মেয়াদ পার` } : null} note="এই মাসে বিতরণ" strong={tk(d.monthLoaned)} />
        <Stat icon="users" label="সক্রিয় সদস্য" value={bn(d.activeMembers)} chip={d.newMembers ? { good: true, text: `+${bn(d.newMembers)} নতুন` } : null} note="মোট সদস্য" strong={bn(d.members)} />
      </div>

      {d.alerts.length > 0 && (
        <section className="dash-todo" aria-label="আজকের করণীয়">
          <h2>আজকের করণীয়</h2>
          {todo.length === 0 && <p className="muted">সব কাজ শেষ। এই মুহূর্তে কিছু বাকি নেই।</p>}
          <div className="todo-row">
            {todo.map((a) => (
              <Link key={a.key} href={a.href} className={`todo-tile t-${a.tone}`}>
                <b>{a.n > 99 ? '৯৯+' : bn(a.n)}</b>
                <span>{a.bn}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="dash-grid">
        <section className="card">
          <CardHead title="গত ১২ মাসের লেনদেন" />
          <FlowChart labels={d.labels} collected={d.collected} loaned={d.loaned} repaid={d.repaid} />
        </section>
        <section className="card">
          <CardHead title="তহবিলের উৎস" />
          <div className="donut-wrap">
            <DonutChart isMoney legend={false} labels={['সদস্য চাঁদা', 'দান']} values={[d.contributions, d.donations]} colors={['#0e5a43', '#e8b44a']} />
            <div className="donut-mid"><b>{tk(d.contributions + d.donations)}</b><span>মোট আয়</span></div>
          </div>
          <ul className="legend">
            <li><i style={{ background: '#0e5a43' }} />সদস্য চাঁদা<b>{tk(d.contributions)}</b></li>
            <li><i style={{ background: '#e8b44a' }} />দান<b>{tk(d.donations)}</b></li>
          </ul>
        </section>
      </div>

      <div className="dash-half">
        {d.money ? (
          <section className="card">
            <CardHead title="সাম্প্রতিক লেনদেন" link={['/admin/reports', 'রিপোর্ট']} />
            {d.txns.length === 0 && <p className="muted">এখনো কোনো লেনদেন নেই।</p>}
            <ul className="dlist">
              {d.txns.slice(0, 6).map((t) => (
                <li key={`${t.kind}-${t.id}`}>
                  <Link href={t.href}>
                    <span className={`ico k-${t.kind}`}><Icon name={KIND[t.kind].icon} /></span>
                    <span className="dl-t"><b>{t.name}</b><small>{KIND[t.kind].label} · {fd(t.date)}</small></span>
                    <span className={t.kind === 'loan' ? 'amt-out' : 'amt-in'}>{KIND[t.kind].sign}{tk(t.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : growth}
        <section className="card">
          <CardHead title="চাঁদা বকেয়া" link={['/admin/members?due=1', 'সব দেখুন']} />
          {d.dues.length === 0 && <p className="muted">কারো চাঁদা বকেয়া নেই।</p>}
          <ul className="dlist">
            {d.dues.map((x) => (
              <li key={x.id}>
                <Link href={`/admin/members/${x.id}`}>
                  <span className="ico av-i">{x.name.replace(/^(মোঃ|মোছাঃ)\s*/, '').slice(0, 1)}</span>
                  <span className="dl-t"><b>{x.name}</b><small>{bn(x.phone)}{x.status !== 'active' && <> · <Badge map={STATUS} k={x.status} /></>}</small></span>
                  <span className="dl-r"><span className="amt-out">{tk(x.overdue_months * x.monthly_amount)}</span><small>{bn(x.overdue_months)} মাস</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="dash-half dash-third">
        <section className="card">
          <CardHead title="ঋণের অবস্থা" link={['/admin/loans', 'সব ঋণ']} />
          <DonutChart labels={['চলমান', 'পরিশোধিত', 'মেয়াদোত্তীর্ণ']} values={[d.loanCounts.running, d.loanCounts.paid, d.loanCounts.overdue]} colors={['#1673e6', '#1f9d55', '#e0352b']} />
          {d.overdueLoans.length > 0 && (
            <ul className="dlist">
              {d.overdueLoans.map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/loans/${l.id}`}>
                    <span className="dl-t"><b>{l.name}</b><small>শেষ তারিখ {fd(l.due_on)}</small></span>
                    <span className="amt-out">{tk(l.bal)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {d.money && growth}
        <section className="card">
          <CardHead title="সাম্প্রতিক কার্যক্রম" />
          {d.logs.length === 0 && <p className="muted">এখনো কিছু নেই।</p>}
          <ul className="timeline">
            {d.logs.slice(0, 5).map((x, i) => <li key={i}><span>{x.action}</span><small className="muted">{fd(x.created_at)}</small></li>)}
          </ul>
        </section>
      </div>

      {d.roles && (
        <section className="card dash-roles">
          <CardHead title="লগইন অ্যাকাউন্ট" link={['/admin/users', 'কমিটির অ্যাক্সেস']} />
          <div className="role-row">
            {d.roles.map((r) => <div key={r.key}><b>{bn(r.n)}</b><span>{r.label}</span></div>)}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ icon, label, value, chip, note, strong }: { icon: string; label: string; value: string; chip: { good: boolean; text: string } | null; note: string; strong: string }) {
  return (
    <div className="dstat">
      <div className="dstat-top"><span>{label}</span><span className="ico"><Icon name={icon} /></span></div>
      <div className="dstat-val"><b>{value}</b>{chip && <span className={`badge ${chip.good ? 'b-ok' : 'b-bad'}`}>{chip.text}</span>}</div>
      <p>{note} <strong>{strong}</strong></p>
    </div>
  );
}

function CardHead({ title, link }: { title: string; link?: [string, string] }) {
  return (
    <div className="chead">
      <h2>{title}</h2>
      {link && <Link className="chip" href={link[0]}>{link[1]}</Link>}
    </div>
  );
}
