'use client';
import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { chime } from '@/lib/chime';
import { useT } from './LangProvider';

type State = 'loading' | 'off' | 'on' | 'blocked' | 'ios' | 'none';
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** এই ডিভাইসে নোটিফিকেশন চালু করার বাটন। চালু থাকলে প্রতিবার সাবস্ক্রিপশনটি বর্তমান অ্যাকাউন্টে মিলিয়ে নেয়। */
export function PushSetup() {
  const { t } = useT();
  const [state, setState] = useState<State>('loading');
  const [busy, setBusy] = useState(false);

  const save = (sub: PushSubscription, test: boolean) => fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...sub.toJSON(), test }) });

  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return setState(/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'none');
      }
      if (Notification.permission === 'denied') return setState('blocked');
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') { await save(sub, false); return setState('on'); }
      setState('off');
    })().catch(() => setState('off'));
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setState('blocked');
      await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      const reg = await navigator.serviceWorker.ready;
      const { key } = await (await fetch('/api/push')).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      if (!(await save(sub, true)).ok) throw new Error('save');
      chime();
      setState('on');
    } catch {
      alert(t('নোটিফিকেশন চালু করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not turn on notifications. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (state === 'loading' || state === 'none') return null;
  return (
    <div className="push">
      {state === 'off' && <button type="button" className="btn pri sm" onClick={enable} disabled={busy}><Icon name="bell" /> {t('এই ফোনে নোটিফিকেশন চালু করুন', 'Turn on notifications on this device')}</button>}
      {state === 'on' && <><span className="small">✓ {t('এই ডিভাইসে নোটিফিকেশন চালু আছে', 'Notifications are on for this device')}</span><button type="button" className="btn sm" onClick={chime}>{t('শব্দ শুনুন', 'Test sound')}</button></>}
      {state === 'blocked' && <span className="small muted">{t('নোটিফিকেশন বন্ধ করা আছে। ব্রাউজার বা ফোনের সেটিংস থেকে অনুমতি দিন।', 'Notifications are blocked. Allow them in your browser or phone settings.')}</span>}
      {state === 'ios' && <span className="small muted">{t('আইফোনে আগে অ্যাপটি "Add to Home Screen" করে সেখান থেকে খুলুন।', 'On iPhone, first "Add to Home Screen" and open the app from there.')}</span>}
    </div>
  );
}
