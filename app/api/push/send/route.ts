import { NextResponse } from 'next/server';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
  sendNotification: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string
  ) => Promise<unknown>;
};

export async function POST(req: Request) {
  try {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!publicKey || !privateKey || !supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Missing env vars' }, { status: 500 });
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);

    const body = await req.json();
    const table: string = body?.table ?? '';
    const record = body?.record ?? {};

    let targetUserId: string | null = null;
    let payload: Record<string, string> = {};

    if (table === 'messages') {
      targetUserId = record.receiver_id ?? null;
      payload = {
        kind: 'message',
        title: 'رسالة جديدة في نبرة',
        body: String(record.content ?? 'لديك رسالة جديدة'),
        url: record.sender_id ? `/chat/${record.sender_id}` : '/chat',
        tag: `msg-${record.sender_id ?? 'chat'}`,
      };
    } else if (table === 'call_signals' && record.status === 'ringing') {
      targetUserId = record.callee_id ?? null;
      payload = {
        kind: 'call',
        title: 'مكالمة واردة في نبرة',
        body: record.call_type === 'video' ? 'مكالمة فيديو واردة' : 'مكالمة صوتية واردة',
        url: record.caller_id ? `/chat/${record.caller_id}` : '/',
        tag: `call-${record.id ?? 'incoming'}`,
      };
    } else {
      return NextResponse.json({ ok: true, skipped: true });
    }

    if (!targetUserId) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: subs, error } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', targetUserId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await admin.from('push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }

    return NextResponse.json({ ok: true, sent: (subs ?? []).length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Push error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
