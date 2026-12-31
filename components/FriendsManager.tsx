'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type FriendProfile = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type Props = {
  supabase?: SupabaseClient;
  currentUserId: string;
  refreshKey?: number;
  onSelectProfile?: (profile: FriendProfile) => void;
  onOpenChat?: (friendId: string) => void;
};

export default function FriendsManager({
  supabase,
  currentUserId,
  refreshKey = 0,
  onSelectProfile,
  onOpenChat,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFriends = useCallback(async () => {
    if (!supabase || !currentUserId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data: links } = await supabase
      .from('friendships')
      .select('user_id, friend_id')
      .or(`user_id.eq.${currentUserId},friend_id.eq.${currentUserId}`);

    const ids = Array.from(
      new Set(
        (links ?? [])
          .map((r) => (r.user_id === currentUserId ? r.friend_id : r.user_id))
          .filter(Boolean)
      )
    );

    if (!ids.length) {
      setFriends([]);
      setLoading(false);
      return;
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, full_name, avatar_url')
      .in('id', ids);

    setFriends(profiles ?? []);
    setLoading(false);
  }, [supabase, currentUserId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
    });
    return () => {
      active = false;
    };
  }, [loadFriends, refreshKey]);

  function handleChat(friendId: string) {
    if (onOpenChat) {
      onOpenChat(friendId);
      return;
    }
    router.push(`/chat/${friendId}`);
  }

  return (
    <div dir="rtl" className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-purple-500/40 bg-zinc-900 px-4 py-3 text-white"
      >
        <span className="font-semibold">الأصدقاء</span>
        <span className="rounded-full bg-purple-600 px-2.5 py-0.5 text-xs font-bold">
          {loading ? '...' : friends.length}
        </span>
      </button>

      {open && (
        <div className="space-y-2">
          {friends.length === 0 ? (
            <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-sm text-zinc-400">
              لا يوجد أصدقاء مضافون بعد.
            </p>
          ) : (
            friends.map((friend) => (
              <div
                key={friend.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectProfile?.(friend)}
                  className="text-right"
                >
                  <p className="font-medium text-white">
                    {friend.full_name || friend.username || 'صديق'}
                  </p>
                  <p className="text-xs text-zinc-400">@{friend.username || 'user'}</p>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectProfile?.(friend)}
                    className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200"
                  >
                    الملف
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChat(friend.id)}
                    className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs text-white"
                  >
                    مراسلة
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
