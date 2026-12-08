import type { MetadataRoute } from 'next';
import { getSiteSettings } from '@/lib/settings';

/** "অ্যাপ হিসেবে ইনস্টল" এর পরিচয়: নাম আসে সেটিংস থেকে */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSiteSettings();
  return {
    id: '/',
    name: s.org_name,
    short_name: s.short_name || s.org_name,
    description: s.tagline || undefined,
    lang: 'bn',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#eef2ee',
    theme_color: '#0e5a43',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'আমার অ্যাকাউন্ট', url: '/portal' },
      { name: 'ড্যাশবোর্ড', url: '/admin' },
    ],
  };
}
