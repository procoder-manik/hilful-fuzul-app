'use client';
import { useEffect, useState } from 'react';
import { Icon } from './Icon';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = 'hf-install-dismissed';

/** সার্ভিস ওয়ার্কার চালু করে ও "অ্যাপ ইনস্টল করুন" কার্ড দেখায় (আইফোনে হাতে যোগ করার নিয়ম) */
export function PwaSetup({ lang }: { lang: string }) {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const t = (bn: string, en: string) => (lang === 'en' ? en : bn);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    }
    const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = Number(localStorage.getItem(KEY) ?? 0) > Date.now() - 7 * 86_400_000; } catch { /* প্রাইভেট মোড */ }
    if (installed || dismissed) return;

    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const onInstalled = () => { setPrompt(null); setIos(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    // আইফোন ও আইপ্যাডে ব্রাউজার নিজে ইনস্টলের প্রস্তাব দেয় না
    const timer = /iphone|ipad|ipod/i.test(navigator.userAgent) ? setTimeout(() => setIos(true), 4000) : undefined;
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      clearTimeout(timer);
    };
  }, []);

  if (!prompt && !ios) return null;
  const close = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* প্রাইভেট মোড */ }
    setPrompt(null);
    setIos(false);
  };
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') setPrompt(null);
    else close();
  };

  return (
    <div className="pwa no-print" role="dialog" aria-label={t('অ্যাপ ইনস্টল', 'Install app')}>
      <img src="/icons/icon-192.png" alt="" />
      <div className="pwa-t">
        <b>{t('অ্যাপ হিসেবে ইনস্টল করুন', 'Install as an app')}</b>
        <span>{ios && !prompt
          ? t('শেয়ার বাটন চেপে "Add to Home Screen" বাছুন।', 'Tap Share, then "Add to Home Screen".')
          : t('হোম স্ক্রিন থেকে এক চাপে খুলুন।', 'Open it in one tap from your home screen.')}</span>
        {prompt && <button type="button" className="btn pri sm" onClick={install}>{t('ইনস্টল করুন', 'Install')}</button>}
      </div>
      <button type="button" className="pwa-x" onClick={close} aria-label={t('বন্ধ করুন', 'Close')}><Icon name="x" /></button>
    </div>
  );
}
