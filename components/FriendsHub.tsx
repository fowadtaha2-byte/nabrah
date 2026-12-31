'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createBrowserClient } from '@/utils/supabase/client';

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at?: string;
};

type RequestRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
};

type Props = {
  supabase?: SupabaseClient;
  currentUserId: string;
  onFriendAdded?: () => void;
  onOpenChat?: (friendId: string) => void;
};

export default function FriendsHub({ supabase, currentUserId, onFriendAdded, onOpenChat }: Props) {
  const sb = supabase ?? createBrowserClient();
  const [search, setSearch] = useState('');
  const [candidates, setCandidates] = useState<ProfileRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const sb = supabase ?? createBrowserClient();
    setError(null);

    const [profilesRes, reqRes, linksRes] = await Promise.all([
      sb
        .from('profiles')
        .select('id, username, full_name, avatar_url, created_at')
        .neq('id', currentUserId)
        .order('created_at', { ascending: false }),
      sb
        .from('friend_requests')
        .select('id, sender_id, receiver_id, status')
        .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`),
      sb
        .from('friendships')
        .select('user_id, friend_id')
        .or(`user_id.eq.${currentUserId},friend_id.eq.${currentUserId}`),
    ]);
    if (profilesRes.error) {
      setError(profilesRes.error.message);
      return;
    }

    const acceptedSet = new Set<string>();
    for (const row of linksRes.data ?? []) {
      const otherId = row.user_id === currentUserId ? row.friend_id : row.user_id;
      if (otherId) acceptedSet.add(otherId);
    }

    setFriendIds(acceptedSet);
    setRequests(reqRes.data ?? []);
    setCandidates(profilesRes.data ?? []);
    setLoading(false);
  }, [supabase, currentUserId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  async function sendRequest(targetId: string) {
    const sb = supabase ?? createBrowserClient();
    if (!sb) return;
    setBusyId(targetId);
    const { error: insErr } = await sb.from('friend_requests').insert({
      sender_id: currentUserId,
      receiver_id: targetId,
      status: 'pending',
    });
    setBusyId(null);
    if (!insErr) void loadData();
  }

  async function acceptRequest(reqRow: RequestRow) {
    const sb = supabase ?? createBrowserClient();
    setBusyId(reqRow.id);
    setError(null);

    try {
      const { error: updErr } = await sb
        .from("friend_requests")
        .update({ status: "accepted" })
        .eq("id", reqRow.id);

      if (updErr) {
        setError(`تعذر قبول الطلب: ${updErr.message}`);
        return;
      }

      const { error: insErr } = await sb
        .from("friendships")
        .upsert(
          [
            { user_id: currentUserId, friend_id: reqRow.sender_id },
            { user_id: reqRow.sender_id, friend_id: currentUserId },
          ],
          { onConflict: "user_id,friend_id" }
        );

      if (insErr) {
        setError(`تم القبول لكن تعذر حفظ الصداقة: ${insErr.message}`);
        return;
      }

      await loadData();
      onFriendAdded?.();
    } finally {
      setBusyId(null);
    }
  }

  const q = search.trim().toLowerCase();
  const visible = candidates.filter((p) => {
    if (friendIds.has(p.id)) return false;
    if (!q) return true;
    return (
      (p.full_name ?? '').toLowerCase().includes(q) ||
      (p.username ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div dir="rtl" className="space-y-3">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="ابحث عن حساب جديد..."
        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
      />
      {loading && <p className="text-sm text-zinc-400">جاري تحميل الحسابات...</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {visible.map((profile) => {
        const incoming = requests.find(
          (r) => r.sender_id === profile.id && r.receiver_id === currentUserId && r.status === 'pending'
        );
        const outgoing = requests.find(
          (r) => r.sender_id === currentUserId && r.receiver_id === profile.id && r.status === 'pending'
        );

        return (
          <div
            key={profile.id}
            className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 p-3"
          >
            <div>
              <p className="font-medium text-white">{profile.full_name || profile.username || 'مستخدم'}</p>
              <p className="text-xs text-zinc-400">@{profile.username || 'user'}</p>
            </div>

            {incoming ? (
              <button
                disabled={busyId === incoming.id}
                onClick={() => void acceptRequest(incoming)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs text-white"
              >
                قبول الطلب
              </button>
            ) : outgoing ? (
              <span className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300">
                تم الإرسال
              </span>
            ) : (
              <button
                disabled={busyId === profile.id}
                onClick={() => void sendRequest(profile.id)}
                className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs text-white"
              >
                إرسال طلب
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
