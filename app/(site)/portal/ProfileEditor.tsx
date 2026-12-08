'use client';
import { useState } from 'react';
import { ActionForm, Submit } from '@/app/admin/_components/ActionForm';
import { useT } from '@/components/LangProvider';
import { PhotoInput } from '@/components/PhotoInput';
import { updateMyProfile } from './actions';

export type ProfileData = {
  name: string; father_name: string | null; mother_name: string | null; nid: string | null; dob: string | null;
  address: string | null; occupation: string | null; nominee: string | null; email: string | null; phone: string; photo_url: string | null;
};

/** সদস্য বা আবেদনকারীর নিজের তথ্য সম্পাদনার ফর্ম */
export function ProfileEditor({ p }: { p: ProfileData }) {
  const { t } = useT();
  const [phone, setPhone] = useState(p.phone);
  return (
    <ActionForm action={updateMyProfile} className="card">
      <b>{t('আমার তথ্য সম্পাদনা', 'Edit my details')}</b>
      <div className="grid g2" style={{ gap: '0 12px', marginTop: 10 }}>
        <label className="f"><span>{t('পূর্ণ নাম *', 'Full name *')}</span><input name="name" defaultValue={p.name} required /></label>
        <label className="f"><span>{t('মোবাইল নম্বর', 'Mobile number')}</span><input name="phone" type="tel" inputMode="numeric" required value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="f"><span>{t('পিতার নাম', 'Father’s name')}</span><input name="father_name" defaultValue={p.father_name ?? ''} /></label>
        <label className="f"><span>{t('মাতার নাম', 'Mother’s name')}</span><input name="mother_name" defaultValue={p.mother_name ?? ''} /></label>
        <label className="f"><span>{t('এনআইডি / জন্মনিবন্ধন', 'NID / birth certificate no.')}</span><input name="nid" inputMode="numeric" defaultValue={p.nid ?? ''} /></label>
        <label className="f"><span>{t('জন্ম তারিখ', 'Date of birth')}</span><input name="dob" type="date" defaultValue={p.dob ?? ''} /></label>
        <label className="f"><span>{t('ইমেইল', 'Email')}</span><input name="email" type="email" autoCapitalize="none" defaultValue={p.email ?? ''} /></label>
        <label className="f"><span>{t('পেশা', 'Occupation')}</span><input name="occupation" defaultValue={p.occupation ?? ''} /></label>
      </div>
      {phone.trim() !== p.phone && (
        <label className="f"><span>{t('নম্বর বদলাতে আপনার পাসওয়ার্ড দিন *', 'Enter your password to change the number *')}</span>
          <input name="current_password" type="password" autoComplete="current-password" required />
          <small className="muted">{t('এরপর থেকে নতুন নম্বর দিয়ে লগইন করবেন।', 'You will log in with the new number from now on.')}</small></label>
      )}
      <label className="f"><span>{t('ঠিকানা', 'Address')}</span><input name="address" defaultValue={p.address ?? ''} /></label>
      <label className="f"><span>{t('নমিনির নাম ও সম্পর্ক', 'Nominee name and relation')}</span><input name="nominee" defaultValue={p.nominee ?? ''} /></label>
      <div className="f"><span className="lbl">{t('ছবি', 'Photo')}</span><PhotoInput current={p.photo_url} /></div>
      <Submit pendingText={t('সংরক্ষণ হচ্ছে...', 'Saving...')}>{t('তথ্য সংরক্ষণ করুন', 'Save details')}</Submit>
    </ActionForm>
  );
}
