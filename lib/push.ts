import 'server-only';
import { createECDH, createHash } from 'crypto';
import webpush from 'web-push';
import { createAdminClient } from './supabase/admin';
import type { Role } from './types';

/**
 * পুশের চাবি (VAPID) সার্ভারের গোপন কী থেকেই বানানো হয়, তাই হোস্টিংয়ে আলাদা কিছু বসাতে হয় না।
 * (গোপন কী বদলালে সদস্যদের নোটিফিকেশন আবার একবার চালু করতে হবে।)
 */
function keys() {
  const priv = createHash('sha256').update(`vapid:${process.env.SUPABASE_SERVICE_ROLE_KEY}`).digest();
  const ec = createECDH('prime256v1');
  ec.setPrivateKey(priv);
  return { publicKey: ec.getPublicKey().toString('base64url'), privateKey: priv.toString('base64url') };
}
export const pushPublicKey = () => keys().publicKey;

export type PushMessage = { title: string; body: string; url: string; tag?: string };

/** দেওয়া অ্যাকাউন্টগুলোর সব ডিভাইসে পাঠায়। কখনো error ছুড়ে না, যাতে মূল কাজ না আটকায়। */
export async function pushToUsers(userIds: string[], m: PushMessage) {
  if (!userIds.length) return;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', userIds);
    if (!data?.length) return;
    const site = process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://') ? process.env.NEXT_PUBLIC_SITE_URL : 'https://hilfulfuzul.org';
    const vapidDetails = { subject: site, ...keys() };
    await Promise.all(data.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...m, body: m.body.slice(0, 240) }), { vapidDetails, TTL: 86400, urgency: 'high', timeout: 8000 });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);   // ডিভাইসটি আর নেই
        else console.error('[push]', code ?? (e instanceof Error ? e.message : e));
      }
    }));
  } catch (e) {
    console.error('[push]', e instanceof Error ? e.message : e);
  }
}

/** কমিটির নির্দিষ্ট পদের সবাইকে */
export async function pushToStaff(roles: Role[], m: PushMessage) {
  try {
    const { data } = await createAdminClient().from('profiles').select('id').in('role', roles);
    await pushToUsers((data ?? []).map((p) => p.id as string), m);
  } catch (e) {
    console.error('[push]', e instanceof Error ? e.message : e);
  }
}
