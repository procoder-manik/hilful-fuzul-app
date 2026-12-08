'use client';
import { Icon } from './Icon';

/** ফুটারের "অ্যাপ ডাউনলোড" বাটন; বাকি কাজ PwaSetup করে */
export function InstallButton({ label }: { label: string }) {
  return <button type="button" className="btn pri sm app-btn" onClick={() => window.dispatchEvent(new Event('hf-install'))}><Icon name="download" /> {label}</button>;
}
