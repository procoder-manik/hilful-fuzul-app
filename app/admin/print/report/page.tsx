import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DocHead } from '../DocHead';
import { PrintBar } from '../../_components/PrintButton';
import { requirePage, STAFF } from '@/lib/guard';
import { DATASETS } from '@/lib/datasets';
import { bn, fd, tk } from '@/lib/format';
import { parseRange } from '@/lib/range';
import { getSettings } from '@/lib/settings';
import type { Role } from '@/lib/types';

export const metadata: Metadata = { title: 'রিপোর্ট প্রিন্ট' };

/** কাগজে যে কলামগুলো যাবে (ব্যক্তিগত ও চওড়া ঘর বাদ; সব ঘর Excel এ আছে) */
const PRINT: Record<string, string[]> = {
  members: ['member_no', 'name', 'phone', 'address', 'join_date', 'monthly_amount', 'total_paid', 'overdue_months', 'status_bn'],
  payments: ['receipt_no', 'paid_on', 'member_no', 'name', 'type_bn', 'for_month', 'amount', 'method'],
  loans: ['slip_no', 'issued_on', 'due_on', 'name', 'amount', 'repaid', 'left', 'status_bn', 'guarantor_name'],
  repayments: ['receipt_no', 'paid_on', 'slip_no', 'name', 'amount'],
  donations: ['receipt_no', 'donated_on', 'donor_name', 'purpose', 'method', 'amount'],
  books: ['title', 'author', 'category', 'copies', 'shelf', 'added_on'],
  lendings: ['title', 'borrower_name', 'borrower_phone', 'out_on', 'expected_on', 'returned_on'],
  services: ['served_on', 'service', 'person_name', 'phone', 'quantity', 'note'],
};
const MONEY = ['amount', 'monthly_amount', 'total_paid', 'repaid', 'left'];
const ALL = ['members', 'payments', 'loans', 'repayments', 'donations'];

const show = (k: string, v: unknown) => {
  if (v === null || v === undefined || v === '') return '';
  if (MONEY.includes(k)) return tk(Number(v));
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return fd(s);
  return k === 'name' || k === 'address' || k === 'title' || k === 'note' ? s : bn(s);
};

export default async function PrintReport({ searchParams: sp }: { searchParams: Record<string, string | undefined> }) {
  const { supabase, profile } = await requirePage(STAFF);
  const kinds = (sp.kind === 'all' ? ALL : [sp.kind ?? '']).filter((k) => DATASETS[k]?.roles.includes(profile.role as Role));
  if (!kinds.length) redirect('/admin?denied=1');
  const range = parseRange(sp, 'all');
  const s = await getSettings();
  const parts = await Promise.all(kinds.map(async (k) => ({ k, ds: DATASETS[k], rows: await DATASETS[k].load(supabase, range, sp) })));
  return (
    <>
      <style>{'@media print{@page{size:A4 landscape;margin:9mm}}'}</style>
      <PrintBar back="/admin/reports" />
      <div className="doc rpt">
        <DocHead s={s} title={sp.kind === 'all' ? 'সম্পূর্ণ হিসাবের রিপোর্ট' : `${parts[0].ds.title}: তালিকা`} />
        <p>সময়: {range.label} · তৈরির তারিখ: {fd(new Date().toISOString().slice(0, 10))}</p>
        {parts.map(({ k, ds, rows }) => {
          const cols = PRINT[k].map((key) => ds.cols.find((c) => c.k === key)!);
          const total = (key: string) => rows.reduce((a, r) => a + Number(r[key] ?? 0), 0);
          return (
            <section key={k}>
              <h3>{ds.title} ({bn(rows.length)}টি)</h3>
              <div className="scroll"><table>
                <thead><tr><th>ক্রম</th>{cols.map((c) => <th key={c.k}>{c.h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r, i) => <tr key={i}><td>{bn(i + 1)}</td>{cols.map((c) => <td key={c.k} className={MONEY.includes(c.k) ? 'num' : ''}>{show(c.k, r[c.k])}</td>)}</tr>)}
                  {rows.length === 0 && <tr><td colSpan={cols.length + 1}>এই সময়ে কোনো তথ্য নেই</td></tr>}
                  {rows.length > 0 && cols.some((c) => MONEY.includes(c.k)) && (
                    <tr className="sum"><td /> {cols.map((c, i) => <td key={c.k} className={MONEY.includes(c.k) ? 'num' : ''}>{MONEY.includes(c.k) && c.k !== 'monthly_amount' ? tk(total(c.k)) : i === 0 ? 'মোট' : ''}</td>)}</tr>
                  )}
                </tbody>
              </table></div>
            </section>
          );
        })}
      </div>
    </>
  );
}
