'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { chime } from '@/lib/chime';
import { Icon } from './Icon';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = 'hf-install-dismissed';

/** সার্ভিস ওয়ার্কার চালু করে ও "অ্যাপ ইনস্টল করুন" কার্ড দেখায় (আইফোনে হাতে যোগ করার নিয়ম) */
export function PwaSetup({ lang }: { lang: string }) {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [mode, setMode] = useState<'' | 'auto' | 'ios' | 'manual' | 'installed'>('');
  const router = useRouter();
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const on = (e: MessageEvent) => { if (e.data?.type === 'hf-push') { chime(); router.refresh(); } };
    navigator.serviceWorker.addEventListener('message', on);
    return () => navigator.serviceWorker.removeEventListener('message', on);
  }, [router]);
  const t = (bn: string, en: string) => (lang === 'en' ? en : bn);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    }
    const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    let dismissed = false;
    try { dismissed = Number(localStorage.getItem(KEY) ?? 0) > Date.now() - 7 * 86_400_000; } catch { /* প্রাইভেট মোড */ }
    let saved: InstallEvent | null = null;

    const onPrompt = (e: Event) => { e.preventDefault(); saved = e as InstallEvent; setPrompt(saved); if (!dismissed && !installed) setMode('auto'); };
    const onInstalled = () => { saved = null; setPrompt(null); setMode(''); };
    // ফুটারের বাটন: সম্ভব হলে সরাসরি ইনস্টল, না হলে নিয়ম দেখায়
    const onAsk = () => {
      if (installed) setMode('installed');
      else if (saved) { saved.prompt().catch(() => setMode('manual')); saved = null; setPrompt(null); setMode(''); }
      else setMode(ios ? 'ios' : 'manual');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('hf-install', onAsk);
    // আইফোন ও আইপ্যাডে ব্রাউজার নিজে ইনস্টলের প্রস্তাব দেয় না
    const timer = ios && !installed && !dismissed ? setTimeout(() => setMode('ios'), 4000) : undefined;
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('hf-install', onAsk);
      clearTimeout(timer);
    };
  }, []);

  if (!mode) return null;
  const close = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* প্রাইভেট মোড */ }
    setMode('');
  };
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    setPrompt(null);
    if ((await prompt.userChoice).outcome === 'accepted') setMode('');
    else close();
  };
  const help = {
    auto: t('হোম স্ক্রিন থেকে এক চাপে খুলুন।', 'Open it in one tap from your home screen.'),
    ios: t('Safari তে শেয়ার বাটন চেপে "Add to Home Screen" বাছুন।', 'In Safari tap Share, then "Add to Home Screen".'),
    manual: t('ব্রাউজারের মেনু (⋮) থেকে "Install app" বা "Add to Home screen" বাছুন।', 'Open the browser menu (⋮) and choose "Install app" or "Add to Home screen".'),
    installed: t('অ্যাপটি আগেই ইনস্টল করা আছে।', 'The app is already installed.'),
  }[mode];

  return (
    <div className="pwa no-print" role="dialog" aria-label={t('অ্যাপ ইনস্টল', 'Install app')}>
      <img src="/icons/icon-192.png" alt="" />
      <div className="pwa-t">
        <b>{t('অ্যাপ হিসেবে ইনস্টল করুন', 'Install as an app')}</b>
        <span>{help}</span>
        {mode === 'auto' && prompt && <button type="button" className="btn pri sm" onClick={install}>{t('ইনস্টল করুন', 'Install')}</button>}
      </div>
      <button type="button" className="pwa-x" onClick={close} aria-label={t('বন্ধ করুন', 'Close')}><Icon name="x" /></button>
    </div>
  );
}
