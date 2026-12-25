'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';

type FriendRequestRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
};

type Props = {
  supabase: SupabaseClient;
  currentUserId: string;
};

export default function FriendsManager({ supabase, currentUserId }: Props) {
  const [targetUserId, setTargetUserId] = useState('');
  const [incoming, setIncoming] = useState<FriendRequestRow[]>([]);
  const [friends, setFriends] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadData() {
    const [{ data: reqs }, { data: links }] = await Promise.all([
      supabase
        .from('friend_requests')
        .select('*')
        .eq('receiver_id', currentUserId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      supabase
        .from('friendships')
        .select('friend_id')
        .eq('user_id', currentUserId),
    ]);

    setIncoming((reqs as FriendRequestRow[]) ?? []);
    setFriends((links ?? []).map((r) => r.friend_id as string));
  }

  useEffect(() => {
    void loadData();

    const channel = supabase
      .channel(`friends-${currentUserId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests' },
        () => {
          void loadData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    const cleanId = targetUserId.trim();
    if (!cleanId || cleanId === currentUserId) return;

    setLoading(true);
    setStatusMsg(null);
    const { error } = await supabase.from('friend_requests').insert({
      sender_id: currentUserId,
      receiver_id: cleanId,
    });
    setLoading(false);

    if (error) {
      setStatusMsg(error.message);
      return;
    }

    setTargetUserId('');
    setStatusMsg('تم إرسال طلب الصداقة.');
  }

  async function acceptRequest(reqRow: FriendRequestRow) {
    setLoading(true);
    setStatusMsg(null);

    const { error: updErr } = await supabase
      .from('friend_requests')
      .update({ status: 'accepted' })
      .eq('id', reqRow.id);

    if (updErr) {
      setLoading(false);
      setStatusMsg(updErr.message);
      return;
    }

    const { error: linkErr } = await supabase.from('friendships').upsert([
      { user_id: currentUserId, friend_id: reqRow.sender_id },
      { user_id: reqRow.sender_id, friend_id: currentUserId },
    ]);

    setLoading(false);
    if (linkErr) {
      setStatusMsg(linkErr.message);
      return;
    }

    setStatusMsg('تم قبول طلب الصداقة.');
    await loadData();
  }

  return (
    <div className="space-y-6 rounded-xl border p-4">
      <form onSubmit={sendRequest} className="flex gap-2">
        <input
          value={targetUserId}
          onChange={(e) => setTargetUserId(e.target.value)}
          placeholder="أدخل معرّف المستخدم (UUID) لإضافته"
          className="flex-1 rounded-lg border px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          إضافة صديق
        </button>
      </form>

      {statusMsg && <p className="text-sm text-emerald-700">{statusMsg}</p>}

      <div className="space-y-2">
        <h3 className="font-semibold">طلبات الصداقة الواردة ({incoming.length})</h3>
        {incoming.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-lg border p-2">
            <span className="text-xs break-all">{r.sender_id}</span>
            <button
              type="button"
              onClick={() => void acceptRequest(r)}
              disabled={loading}
              className="rounded bg-emerald-600 px-3 py-1 text-xs text-white"
            >
              قبول
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">الأصدقاء ({friends.length})</h3>
        {friends.map((fid) => (
          <div key={fid} className="flex items-center justify-between rounded-lg border p-2">
            <span className="text-xs break-all">{fid}</span>
            <Link href={`/chat/${fid}`} className="rounded bg-blue-600 px-3 py-1 text-xs text-white">
              مراسلة
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
