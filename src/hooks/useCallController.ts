'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/utils/supabase/client';

export type CallKind = 'audio' | 'video';

export interface CallSession {
  id: string;
  conversationId: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string | null;
  kind: CallKind;
  status: 'ringing' | 'active' | 'missed' | 'ended';
}

export function useCallController(currentUserId: string) {
  const supabase = createClient();
  const [session, setSession] = useState<CallSession | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const ringAudioRef = useRef<HTMLAudioElement | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopRingtone = () => {
    if (ringAudioRef.current) {
      ringAudioRef.current.pause();
      ringAudioRef.current.currentTime = 0;
    }
  };

  const playRingtone = () => {
    stopRingtone();
    const audio = new Audio('/sounds/ringtone.mp3');
    audio.loop = true;
    audio.play().catch(() => {});
    ringAudioRef.current = audio;
  };

  const recordMissedCall = async (call: CallSession) => {
    await supabase.from('messages').insert({
      conversation_id: call.conversationId,
      sender_id: call.callerId,
      type: 'missed_call',
      content: call.kind === 'video' ? 'مكالمة فيديو فائتة' : 'مكالمة صوتية فائتة',
    });

    await supabase.from('calls').update({ status: 'missed' }).eq('id', call.id);
  };

  const startOutgoingCall = async (target: Omit<CallSession, 'id' | 'status'>) => {
    const { data } = await supabase
      .from('calls')
      .insert({
        conversation_id: target.conversationId,
        caller_id: currentUserId,
        kind: target.kind,
        status: 'ringing',
      })
      .select()
      .single();

    if (!data) return;

    const activeCall: CallSession = { ...target, id: data.id, status: 'ringing' };
    setSession(activeCall);
    setIsMinimized(false);
    playRingtone();

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(async () => {
      stopRingtone();
      await recordMissedCall(activeCall);
      setSession(null);
    }, 40_000);
  };

  const acceptCall = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    stopRingtone();
    setSession((prev) => (prev ? { ...prev, status: 'active' } : null));
  };

  const endCall = async () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    stopRingtone();
    if (session) {
      await supabase.from('calls').update({ status: 'ended' }).eq('id', session.id);
    }
    setSession(null);
    setIsMinimized(false);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      stopRingtone();
    };
  }, []);

  return {
    session,
    setSession,
    isMinimized,
    setIsMinimized,
    startOutgoingCall,
    acceptCall,
    endCall,
  };
}
