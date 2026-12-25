'use client';

import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export type DirectMessage = {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  created_at: string;
};

export function useDirectMessages(
  supabase: SupabaseClient,
  currentUserId: string | null,
  friendId: string
) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);

  useEffect(() => {
    if (!currentUserId || !friendId) return;

    let active = true;

    async function fetchInitial() {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(
          `and(sender_id.eq.${currentUserId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${currentUserId})`
        )
        .order('created_at', { ascending: true });

      if (active) setMessages((data as DirectMessage[]) ?? []);
    }

    void fetchInitial();

    const channel = supabase
      .channel(`dm-${[currentUserId, friendId].sort().join('-')}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as DirectMessage;
          const belongsHere =
            (row.sender_id === currentUserId && row.receiver_id === friendId) ||
            (row.sender_id === friendId && row.receiver_id === currentUserId);

          if (!belongsHere) return;

          setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, currentUserId, friendId]);

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || !currentUserId || !friendId) return;

    const { data, error } = await supabase
      .from('messages')
      .insert({ sender_id: currentUserId, receiver_id: friendId, body: clean })
      .select()
      .single();

    if (!error && data) {
      const row = data as DirectMessage;
      setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
    }
  }

  return { messages, sendMessage };
}
