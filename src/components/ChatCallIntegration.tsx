'use client';

import { useMemo } from 'react';

import { CallOverlay } from './CallOverlay';
import { MissedCallBubble } from './MissedCallBubble';
import { useCallController, type CallKind } from '../hooks/useCallController';
import { useIncomingCalls } from '../hooks/useIncomingCalls';
import { useWebRtcCall } from '../hooks/useWebRtcCall';
import { createClient } from '@/utils/supabase/client';

export interface ChatMessageItem {
  id: string;
  sender_id: string;
  content: string;
  type?: string | null;
  created_at?: string;
}

interface Props {
  conversationId: string;
  currentUserId: string;
  peerId: string;
  peerName: string;
  peerAvatar?: string | null;
  messages: ChatMessageItem[];
  remoteStream?: MediaStream | null;
}

export function ChatCallHeaderActions({
  onStartCall,
}: {
  onStartCall: (kind: CallKind) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onStartCall('audio')}
        className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white"
      >
        اتصال صوتي
      </button>
      <button
        type="button"
        onClick={() => onStartCall('video')}
        className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white"
      >
        فيديو
      </button>
    </div>
  );
}

export function renderChatMessage(msg: ChatMessageItem, currentUserId: string) {
  if (msg.type === 'missed_call') {
    return (
      <MissedCallBubble
        key={msg.id}
        content={msg.content}
        createdAt={msg.created_at}
        isMine={msg.sender_id === currentUserId}
      />
    );
  }
  return null;
}

export function ChatCallLayer({
  conversationId,
  currentUserId,
  peerId,
  peerName,
  peerAvatar,
  remoteStream,
}: Omit<Props, 'messages'>) {
  const {
    session,
    setSession,
    isMinimized,
    setIsMinimized,
    startOutgoingCall,
    acceptCall,
    endCall,
  } = useCallController(currentUserId);

  const playRing = () => {
    const audio = new Audio('/sounds/ringtone.wav');
    audio.loop = true;
    audio.play().catch(() => {});
  };

  const stopRing = () => {
    document.querySelectorAll('audio').forEach((el) => {
      el.pause();
      el.currentTime = 0;
    });
  };

  useIncomingCalls({
    conversationId,
    currentUserId,
    session,
    setSession,
    onIncomingRing: playRing,
    onStopRing: stopRing,
  });

  const supabase = useMemo(() => createClient(), []);
  const {
    localStream: rtcLocalStream,
    remoteStream: rtcRemoteStream,
    mediaError,
  } = useWebRtcCall({
    supabase,
    call: session
      ? {
          id: session.id,
          caller_id: session.callerId,
          status: session.status,
          kind: session.kind,
        }
      : null,
    currentUserId,
    onRemoteHangup: () => {
      stopRing();
      endCall();
    },
  });

  const handleStart = (kind: CallKind) => {
    startOutgoingCall({
      conversationId,
      callerId: peerId,
      callerName: peerName,
      callerAvatar: peerAvatar,
      kind,
    });
  };

  return (
    <>
      <div className="mb-2 flex justify-end">
        <ChatCallHeaderActions onStartCall={handleStart} />
      </div>

      {session && (
        <CallOverlay
          session={session}
          currentUserId={currentUserId}
          isMinimized={isMinimized}
          onToggleMinimize={() => setIsMinimized((v: boolean) => !v)}
          onAccept={acceptCall}
          onRejectOrEnd={endCall}
          remoteStream={remoteStream}
        />
      )}
    </>
  );
}
