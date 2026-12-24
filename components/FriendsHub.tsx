'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { createClient } from '@/utils/supabase/client';

interface ProfileRow {
  id: string;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
}

interface FriendRequestRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at?: string;
}

export default function FriendsHub({ currentUserId, onOpenChat }: { currentUserId: string; onOpenChat?: (friendId: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [query, setQuery] = useState('');
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [requests, setRequests] = useState<FriendRequestRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);
    setMessage(null);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setMessage("انتهت جلسة الدخول، يرجى تسجيل الخروج ثم الدخول مجدداً.");
      setLoading(false);
      return;
    }

    const [profilesRes, requestsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, full_name, avatar_url')
        .neq('id', currentUserId)
        .limit(50),
      supabase.rpc('get_my_friend_requests'),
    ]);

    if (profilesRes.error) {
      setMessage(`خطأ في جلب الحسابات: ${profilesRes.error.message}`);
    } else {
      setProfiles(profilesRes.data ?? []);
    }

    if (requestsRes.error) {
      setMessage(`خطأ في جلب الطلبات: ${requestsRes.error.message}`);
    } else {
      setRequests((requestsRes.data ?? []) as FriendRequestRow[]);
    }

    setLoading(false);
  }, [currentUserId, supabase]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      if (active) void loadData();
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [loadData]);

  const sendRequest = async (receiverId: string) => {
    setMessage(null);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setMessage("انتهت جلسة الدخول، يرجى تسجيل الخروج ثم الدخول مجدداً.");
      return;
    }
    const { error } = await supabase.rpc('send_friend_request', { target_user_id: receiverId });
    if (error) {
      console.error("send_friend_request error:", error);
        setMessage(`تعذر إرسال الطلب: ${error.message} (${error.code ?? "no-code"} | ${error.details ?? ""})`);
      return;
    }
    await loadData();
  };

  const respondRequest = async (requestId: string, status: 'accepted' | 'rejected') => {
    setMessage(null);
    const { error } = await supabase
      .from('friend_requests')
      .update({ status })
      .eq('id', requestId);
    if (error) {
      setMessage(`تعذر تحديث الطلب: ${error.message}`);
      return;
    }
    await loadData();
  };

  const filtered = profiles.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.username ?? '').toLowerCase().includes(q) ||
      (p.full_name ?? '').toLowerCase().includes(q)
    );
  });

  const getRelation = (otherId: string) =>
    requests.find(
      (r) =>
        (r.sender_id === currentUserId && r.receiver_id === otherId) ||
        (r.sender_id === otherId && r.receiver_id === currentUserId)
    );

  const incomingPending = requests.filter(
    (r) => r.receiver_id === currentUserId && r.status === 'pending'
  );

  return (
    <div dir="rtl" className="space-y-6 p-4 text-white">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">الأصدقاء والبحث</h2>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بالاسم أو اسم المستخدم..."
          className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none"
        />
      </div>

      {message && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {message}
        </div>
      )}

      {incomingPending.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-amber-300">
            طلبات واردة ({incomingPending.length})
          </h3>
          {incomingPending.map((req) => {
            const sender = profiles.find((p) => p.id === req.sender_id);
            return (
              <div
                key={req.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2"
              >
                <span className="text-sm">
                  {sender?.full_name || sender?.username || req.sender_id}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => respondRequest(req.id, 'accepted')}
                    className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium"
                  >
                    قبول
                  </button>
                  <button
                    onClick={() => respondRequest(req.id, 'rejected')}
                    className="rounded bg-zinc-700 px-3 py-1 text-xs font-medium"
                  >
                    رفض
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-zinc-400">جاري التحميل...</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((user) => {
            const rel = getRelation(user.id);
            return (
              <div
                key={user.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2"
              >
                <div>
                  <div className="text-sm font-medium">
                    {user.full_name || user.username || 'مستخدم'}
                  </div>
                  {user.username && (
                    <div className="text-xs text-zinc-400">@{user.username}</div>
                  )}
                </div>

                {rel?.status === 'accepted' ? (
                  <button
          type="button"
          onClick={() => onOpenChat?.(user.id)}
          className="rounded bg-purple-600 px-3 py-1 text-xs font-medium text-white hover:bg-purple-500"
        >
          مراسلة
        </button>
                ) : rel?.status === 'pending' ? (
                  <span className="text-xs text-amber-300">قيد الانتظار</span>
                ) : (
                  <button
                    onClick={() => sendRequest(user.id)}
                    className="rounded bg-violet-600 px-3 py-1 text-xs font-medium"
                  >
                    إضافة صديق
                  </button>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-sm text-zinc-400">لا توجد حسابات مطابقة.</p>
          )}
        </div>
      )}
    </div>
  );
}
