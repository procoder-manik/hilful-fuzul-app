'use client';
import { useState } from 'react';

/** ছবি বাছলে ফোনেই ছোট করে নেয় (বড় ক্যামেরার ছবিও আপলোড হয়) ও প্রিভিউ দেখায় */
export function PhotoInput({ current, name = 'photo' }: { current?: string | null; name?: string }) {
  const [preview, setPreview] = useState(current ?? '');
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, file = input.files?.[0];
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d')!;
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      if (blob) {
        const dt = new DataTransfer();
        dt.items.add(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
        input.files = dt.files;
      }
    } catch { /* ছোট করা না গেলে মূল ফাইলই যাবে */ }
    if (input.files?.[0]) setPreview(URL.createObjectURL(input.files[0]));
  };
  return (
    <span className="photo-in">
      <span className="photo-pv">{preview ? <img src={preview} alt="" /> : '📷'}</span>
      <input name={name} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
    </span>
  );
}
