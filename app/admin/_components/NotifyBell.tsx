'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { Alert } from '@/lib/alerts';
import { PushSetup } from '@/components/PushSetup';
import { chime } from '@/lib/chime';

const num = (n: number) => (n > 99 ? '৯৯+' : n.toLocaleString('bn-BD'));

export function NotifyBell({ alerts }: { alerts: Alert[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const due = alerts.filter((a) => a.n > 0);
  const total = due.reduce((s, a) => s + a.n, 0);

  useEffect(() => setOpen(false), [path]);
  // কাজের সংখ্যা বাড়লে শব্দ
  const seen = useRef(total);
  useEffect(() => { if (total > seen.current) chime(); seen.current = total; }, [total]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className="nb" ref={box}>
      <button type="button" className="nb-btn" aria-expanded={open} aria-label={`বিজ্ঞপ্তি: ${num(total)}টি কাজ বাকি`} onClick={() => setOpen((v) => !v)}>
        <Icon name="bell" />
        {total > 0 && <span className="nb-cnt">{num(total)}</span>}
      </button>
      <div className="nb-pop" hidden={!open}>
          <div className="nb-head"><b>বিজ্ঞপ্তি</b><span className="muted small">{total > 0 ? `${num(total)}টি কাজ বাকি` : 'সব ঠিক আছে'}</span></div>
          {due.length === 0 && <p className="nb-empty muted">এখন কোনো কাজ বাকি নেই।</p>}
          {due.map((a) => (
            <Link key={a.key} href={a.href} className={`nb-item t-${a.tone}`}>
              <span className="ico"><Icon name={a.icon} /></span>
              <span className="nb-t"><b>{a.bn}</b><span className="muted small">{a.sub}</span></span>
              <span className="nb-n">{num(a.n)}</span>
            </Link>
          ))}
          <PushSetup />
        </div>
    </div>
  );
}
