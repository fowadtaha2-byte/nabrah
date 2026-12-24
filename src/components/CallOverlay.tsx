'use client';

import { useRef } from 'react';
import type { CallSession } from '../hooks/useCallController';

interface Props {
  session: CallSession;
  currentUserId: string;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onAccept: () => void;
  onRejectOrEnd: () => void;
  remoteStream?: MediaStream | null;
}

export function CallOverlay({
  session,
  currentUserId,
  isMinimized,
  onToggleMinimize,
  onAccept,
  onRejectOrEnd,
  remoteStream,
}: Props) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  if (remoteVideoRef.current && remoteStream) {
    remoteVideoRef.current.srcObject = remoteStream;
  }

  const isIncoming = session.callerId !== currentUserId && session.status === 'ringing';

  if (isMinimized && session.kind === 'video') {
    return (
      <button
        type="button"
        onClick={onToggleMinimize}
        className="fixed bottom-20 left-4 z-50 h-40 w-28 overflow-hidden rounded-2xl border border-white/20 bg-black shadow-2xl"
      >
        <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
        <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
          تكبير
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-neutral-950 p-6 text-white">
      {session.kind === 'video' && session.status === 'active' ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      <div className="relative z-10 flex items-center justify-between">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
          {session.status === 'ringing' ? 'جاري الرنين (40 ث)...' : 'متصل'}
        </span>
        {session.kind === 'video' && session.status === 'active' && (
          <button
            type="button"
            onClick={onToggleMinimize}
            className="rounded-full bg-white/15 px-3 py-1.5 text-xs"
          >
            تصغير
          </button>
        )}
      </div>

      <div className="relative z-10 flex flex-col items-center gap-3 text-center">
        <img
          src={session.callerAvatar || '/default-avatar.png'}
          alt={session.callerName}
          className="h-28 w-28 rounded-full border-2 border-white/30 object-cover"
        />
        <h2 className="text-2xl font-bold">{session.callerName}</h2>
        <p className="text-sm text-white/70">
          {session.kind === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'}
        </p>
      </div>

      <div className="relative z-10 flex items-center justify-center gap-6 pb-6">
        {isIncoming && (
          <button
            type="button"
            onClick={onAccept}
            className="rounded-full bg-emerald-600 px-8 py-4 font-semibold"
          >
            رد
          </button>
        )}
        <button
          type="button"
          onClick={onRejectOrEnd}
          className="rounded-full bg-rose-600 px-8 py-4 font-semibold"
        >
          {isIncoming ? 'رفض' : 'إنهاء'}
        </button>
      </div>
    </div>
  );
}
