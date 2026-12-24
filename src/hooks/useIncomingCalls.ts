'use client';

import { useEffect } from 'react';
import { createClient } from '@/utils/supabase/client';
import type { CallKind, CallSession } from './useCallController';

interface UseIncomingCallsParams {
  conversationId: string;
  currentUserId: string;
  session: CallSession | null;
  setSession: (session: CallSession | null) => void;
  onIncomingRing: () => void;
  onStopRing: () => void;
}

export function useIncomingCalls({
  conversationId,
  currentUserId,
  session,
  setSession,
  onIncomingRing,
  onStopRing,
}: UseIncomingCallsParams) {
  useEffect(() => {
    if (!conversationId || !currentUserId) return;

    const supabase = createClient();

    const channel = supabase
      .channel(`calls:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'calls',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const row = payload.new as {
            id: string;
            conversation_id: string;
            caller_id: string;
            kind: CallKind;
            status: 'ringing' | 'active' | 'missed' | 'ended';
          };

          if (row.caller_id === currentUserId || row.status !== 'ringing') return;

          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, avatar_url')
            .eq('id', row.caller_id)
            .maybeSingle();

          setSession({
            id: row.id,
            conversationId: row.conversation_id,
            callerId: row.caller_id,
            callerName: profile?.full_name || 'متصل',
            callerAvatar: profile?.avatar_url || null,
            kind: row.kind,
            status: 'ringing',
          });

          onIncomingRing();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'calls',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { id: string; status: string };
          if (session && row.id === session.id && (row.status === 'ended' || row.status === 'missed')) {
            onStopRing();
            setSession(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, session, setSession, onIncomingRing, onStopRing]);
}
