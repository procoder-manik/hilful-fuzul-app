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
  const top = d.alerts.find((a) => a.n > 0);
  const growth = (
    <section className="card">
      <CardHead title="সদস্য বৃদ্ধি" />
      <MembersChart labels={d.labels} members={d.growth} />
    </section>
  );

  return (
    <>
      {d.denied && <div className="notice">ওই পেজটি দেখার অনুমতি আপনার ভূমিকায় নেই।</div>}
      <PageHead title="ড্যাশবোর্ড" sub={`${fd(d.today)} · সংগঠনের হিসাব ও কাজ এক নজরে`}>
        <Link className="btn pri" href="/admin/payments/new">চাঁদা জমা নিন</Link>
        <Link className="btn ghost" href="/admin/loans/new">নতুন ঋণ</Link>
      </PageHead>

      <div className="dstat-row">
        <div className="dstat tex">
          <div className="dstat-top"><span className="ico"><Icon name="coins" /></span><span>মোট তহবিল</span></div>
          <div className="dstat-val"><b>{tk(d.fund)}</b></div>
          <p>হাতে আছে {tk(d.cash)}</p>
        </div>
        <Stat icon="up" label="এই মাসে সংগ্রহ" value={tk(d.monthCollected)} chip={change === null ? null : { good: change >= 0, text: `${change >= 0 ? '↑' : '↓'} ${bn(Math.abs(change))}%` }} note={`গত মাসে ছিল ${tk(d.prevCollected)}`} />
        <Stat icon="handshake" label="বকেয়া ঋণ" value={tk(d.outstanding)} chip={d.loanCounts.overdue ? { good: false, text: `${bn(d.loanCounts.overdue)}টি মেয়াদোত্তীর্ণ` } : null} note={`এই মাসে বিতরণ ${tk(d.monthLoaned)}`} />
        <Stat icon="users" label="সক্রিয় সদস্য" value={bn(d.activeMembers)} chip={d.newMembers ? { good: true, text: `+${bn(d.newMembers)} নতুন` } : null} note={`মোট সদস্য ${bn(d.members)}`} />
      </div>

      <div className="dash-grid">
        <section className="card">
          <CardHead title="মাসিক নগদ প্রবাহ" sub="গত ১২ মাস: সংগ্রহ, ঋণ বিতরণ ও ফেরত" />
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

      <div className="dash-grid">
        {d.money ? (
          <section className="card">
            <CardHead title="সাম্প্রতিক লেনদেন" link={['/admin/reports', 'রিপোর্ট দেখুন']} />
            <div className="scroll"><table className="tbl"><thead><tr><th>নাম</th><th>ধরন</th><th>তারিখ</th><th className="num">পরিমাণ</th></tr></thead><tbody>
              {d.txns.length === 0 && <Empty cols={4} text="এখনো কোনো লেনদেন নেই" />}
              {d.txns.map((t) => (
                <tr key={`${t.kind}-${t.id}`}>
                  <td><Link href={t.href} className="who"><span className={`ico k-${t.kind}`}><Icon name={KIND[t.kind].icon} /></span><b>{t.name}</b></Link></td>
                  <td><span className="badge b-mute">{KIND[t.kind].label}</span></td>
                  <td className="nowrap muted">{fd(t.date)}</td>
                  <td className={`num ${t.kind === 'loan' ? 'amt-out' : 'amt-in'}`}>{KIND[t.kind].sign}{tk(t.amount)}</td>
                </tr>
              ))}
            </tbody></table></div>
          </section>
        ) : growth}
        <div className="stack-col">
          <section className="insight tex">
            <div className="dstat-top"><span className="ico"><Icon name="bell" /></span><span>আজকের করণীয়</span></div>
            <p>{top ? `${top.bn}: ${bn(top.n)}টি। ${top.sub}।` : 'সব কাজ শেষ। এই মুহূর্তে কিছু বাকি নেই।'}</p>
            {top && <Link className="btn" href={top.href}>এখনই দেখুন →</Link>}
          </section>
          {d.alerts.length > 0 && (
            <section className="card">
              <CardHead title="মনোযোগ দরকার" />
              {d.alerts.map((a) => (
                <Link key={a.key} href={a.href} className={`todo t-${a.n > 0 ? a.tone : 'zero'}`}>
                  <span className="ico"><Icon name={a.icon} /></span>
                  <span className="todo-t">{a.bn}</span>
                  <span className="todo-n">{a.n > 99 ? '৯৯+' : bn(a.n)}</span>
                </Link>
              ))}
            </section>
          )}
        </div>
      </div>

      <div className="dash-half">
        <section className="card">
          <CardHead title="চাঁদা বকেয়া" link={['/admin/members?due=1', 'সব দেখুন']} />
          <div className="scroll"><table className="tbl"><thead><tr><th>সদস্য</th><th>বকেয়া</th><th>অবস্থা</th></tr></thead><tbody>
            {d.dues.length === 0 && <Empty cols={3} text="কারো চাঁদা বকেয়া নেই" />}
            {d.dues.map((x) => (
              <tr key={x.id}><td><Link href={`/admin/members/${x.id}`}><b>{x.name}</b></Link><div className="muted small">{bn(x.phone)}</div></td>
                <td><span className={`badge ${x.overdue_months >= 2 ? 'b-bad' : 'b-warn'}`}>{bn(x.overdue_months)} মাস</span> {tk(x.overdue_months * x.monthly_amount)}</td>
                <td><Badge map={STATUS} k={x.status} /></td></tr>
            ))}
          </tbody></table></div>
        </section>
        <section className="card">
          <CardHead title="ঋণের অবস্থা" link={['/admin/loans', 'সব ঋণ']} />
          <DonutChart labels={['চলমান', 'পরিশোধিত', 'মেয়াদোত্তীর্ণ']} values={[d.loanCounts.running, d.loanCounts.paid, d.loanCounts.overdue]} colors={['#1673e6', '#1f9d55', '#e0352b']} />
          {d.overdueLoans.map((l) => (
            <Link key={l.id} href={`/admin/loans/${l.id}`} className="todo t-bad">
              <span className="ico"><Icon name="alert" /></span>
              <span className="todo-t">{l.name}<small className="muted"> · শেষ তারিখ {fd(l.due_on)}</small></span>
              <span className="amt-out">{tk(l.bal)}</span>
            </Link>
          ))}
        </section>
      </div>

      <div className="dash-half">
        {d.money && growth}
        <section className="card">
          <CardHead title="সাম্প্রতিক কার্যক্রম" />
          {d.logs.length === 0 && <p className="muted small">এখনো কিছু নেই।</p>}
          <ul className="timeline">
            {d.logs.map((x, i) => <li key={i}><span>{x.action}</span><small className="muted">{fd(x.created_at)}</small></li>)}
          </ul>
        </section>
      </div>

      {d.roles && (
        <section className="card" style={{ marginTop: 16 }}>
          <CardHead title="লগইন অ্যাকাউন্ট ও ভূমিকা" link={['/admin/users', 'কমিটির অ্যাক্সেস']} />
          <div className="roles">
            {d.roles.map((r) => <div key={r.key} className={`role-c r-${r.key}`}><b>{bn(r.n)}</b><span>{r.label}</span><small>({r.en})</small></div>)}
          </div>
        </section>
      )}
    </>
  );
}

function Stat({ icon, label, value, chip, note }: { icon: string; label: string; value: string; chip: { good: boolean; text: string } | null; note: string }) {
  return (
    <div className="dstat">
      <div className="dstat-top"><span className="ico"><Icon name={icon} /></span><span>{label}</span></div>
      <div className="dstat-val"><b>{value}</b>{chip && <span className={`badge ${chip.good ? 'b-ok' : 'b-bad'}`}>{chip.text}</span>}</div>
      <p>{note}</p>
    </div>
  );
}

function CardHead({ title, sub, link }: { title: string; sub?: string; link?: [string, string] }) {
  return (
    <div className="chead">
      <div><h2>{title}</h2>{sub && <span className="muted small">{sub}</span>}</div>
      {link && <Link className="chip" href={link[0]}>{link[1]}</Link>}
    </div>
  );
}
