import { NextResponse } from 'next/server';
import { pushPublicKey, pushToUsers } from '@/lib/push';
import { getSessionProfile } from '@/lib/settings';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/** ব্রাউজার যে ঠিকানা দেয় তা শুধু চেনা পুশ সার্ভিসের হলেই রাখি */
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|mozilla\.com|mozaws\.net|windows\.com|apple\.com)\//i;

export async function GET() {
  return NextResponse.json({ key: pushPublicKey() });
}

export async function POST(req: Request) {
  const { user } = await getSessionProfile();
  if (!user) return new NextResponse(null, { status: 401 });
  const body = await req.json().catch(() => null);
  const endpoint = String(body?.endpoint ?? ''), p256dh = String(body?.keys?.p256dh ?? ''), auth = String(body?.keys?.auth ?? '');
  if (!HOSTS.test(endpoint) || endpoint.length > 600 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) return new NextResponse(null, { status: 400 });
  const { error } = await createAdminClient().from('push_subscriptions').upsert({ endpoint, user_id: user.id, p256dh, auth }, { onConflict: 'endpoint' });
  if (error) { console.error('[push]', error.message); return new NextResponse(null, { status: 500 }); }
  if (body.test) await pushToUsers([user.id], { title: 'নোটিফিকেশন চালু হয়েছে', body: 'এখন থেকে নতুন খবর আপনার ফোনে আসবে।', url: '/portal', tag: 'push-on' });
  return NextResponse.json({ ok: true });
}
