'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/utils/supabase/client';

type CallSignal = {
  id: string;
  caller_id: string;
  callee_id: string;
  call_type?: string | null;
  status: string;
};

export default function GlobalCallListener() {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<CallSignal | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const unlockedRef = useRef(false);

  useEffect(() => {
    const audio = new Audio('/sounds/ringtone.wav');
    audio.loop = true;
    audio.preload = 'auto';
    audioRef.current = audio;

    const unlock = () => {
      if (unlockedRef.current || !audioRef.current) return;
      unlockedRef.current = true;
      audioRef.current
        .play()
        .then(() => {
          audioRef.current?.pause();
          if (audioRef.current) audioRef.current.currentTime = 0;
        })
        .catch(() => {});
    };

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const stopRing = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  };

  const playRing = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([700, 300, 700, 300]);
      }
    });
  };

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`global-call-signals-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'call_signals',
          filter: `callee_id=eq.${userId}`,
        },
        (payload) => {
          const row = (payload.new || payload.old) as CallSignal | null;
          if (!row) return;

          if (payload.eventType === 'INSERT' && row.status === 'ringing') {
            setIncoming(row);
            playRing();
          } else if (payload.eventType === 'UPDATE') {
            if (row.status === 'ringing') {
              setIncoming(row);
              playRing();
            } else {
              stopRing();
              setIncoming((prev) => (prev?.id === row.id ? null : prev));
            }
          } else if (payload.eventType === 'DELETE') {
            stopRing();
            setIncoming((prev) => (prev?.id === row.id ? null : prev));
          }
        }
      )
      .subscribe();

    return () => {
      stopRing();
      supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  const updateStatus = async (status: 'accepted' | 'rejected' | 'ended') => {
    stopRing();
    if (!incoming) return;
    await supabase
      .from('call_signals')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', incoming.id);
    setIncoming(null);
  };

  if (!incoming) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" dir="rtl">
      <div className="w-full max-w-sm rounded-2xl border border-purple-500/40 bg-zinc-950 p-6 text-center text-white shadow-2xl">
        <p className="text-sm text-purple-300">مكالمة واردة ({incoming.call_type || 'audio'})</p>
        <p className="mt-2 break-all text-xs text-zinc-400">من: {incoming.caller_id}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void updateStatus('accepted')}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            رد
          </button>
          <button
            type="button"
            onClick={() => void updateStatus('rejected')}
            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            رفض
          </button>
        </div>
      </div>
    </div>
  );
}
