'use client';

import { useEffect, useRef, useState } from 'react';
import { formatCallDuration, startRingLoop, stopMediaStream } from '@/lib/mediaSound';

export type ActiveCallRecord = {
  id: string;
  caller_id: string;
  callee_id: string;
  call_type: 'audio' | 'video';
  status: 'ringing' | 'accepted' | 'rejected' | 'ended';
  accepted_at?: string | null;
};

type Props = {
  call: ActiveCallRecord;
  currentUserId: string;
  peerName: string;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onAccept: () => Promise<void>;
  onReject: () => Promise<void>;
  onHangup: () => Promise<void>;
  onSwitchCamera?: () => Promise<void>;
};

export default function CallScreen({
  call,
  currentUserId,
  peerName,
  localStream,
  remoteStream,
  onAccept,
  onReject,
  onHangup,
  onSwitchCamera,
}: Props) {
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [infoToast, setInfoToast] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const isCaller = call.caller_id === currentUserId;
  const isAccepted = call.status === 'accepted';
  const isVideo = call.call_type === 'video';

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, minimized, isVideo]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, minimized]);

  useEffect(() => {
    if (call.status !== 'ringing') return;
    const stopRing = startRingLoop(isCaller ? 'outgoing' : 'incoming');
    return () => stopRing();
  }, [call.status, isCaller]);

  useEffect(() => {
    if (!isAccepted || !call.accepted_at) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isAccepted, call.accepted_at]);

  useEffect(() => {
    return () => {
      stopMediaStream(localStream);
    };
  }, [localStream]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  }

  function toggleCamera() {
    const next = !cameraOff;
    setCameraOff(next);
    localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  }

  function toggleSpeaker() {
    const next = !speakerOn;
    setSpeakerOn(next);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.volume = next ? 1 : 0.35;
    }
    setInfoToast(next ? 'تم تفعيل مكبر الصوت' : 'تم خفض الصوت');
    setTimeout(() => setInfoToast(null), 1500);
  }

  const statusLabel =
    call.status === 'ringing'
      ? isCaller
        ? 'جاري الاتصال...'
        : 'مكالمة واردة...'
      : isAccepted
        ? 'مكالمة هاتفية جارية...'
        : 'انتهت المكالمة';

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full bg-[#361b66] px-4 py-2.5 text-white shadow-2xl border border-purple-400/30"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-xs font-semibold">{peerName}</span>
        <span className="text-xs tabular-nums text-purple-200">
          {isAccepted ? formatCallDuration(call.accepted_at, nowMs) : 'رنين'}
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-[#2b124c] via-[#1c0b36] to-[#110722] text-white select-none">
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {isVideo && (
        <>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75" />
          <div className="absolute top-14 right-4 z-20 h-40 w-28 overflow-hidden rounded-2xl border-2 border-purple-400/70 bg-black/70 shadow-xl">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          </div>
        </>
      )}

      <div className="relative z-10 flex items-center justify-between px-4 pt-5">
        <button
          type="button"
          onClick={() => setMinimized(true)}
          className="rounded-full bg-white/15 px-4 py-1.5 text-xs backdrop-blur"
        >
          تصغير
        </button>

        {isVideo && isAccepted ? (
          <div className="flex items-center gap-2 rounded-full bg-black/60 px-3.5 py-1.5 text-xs tabular-nums">
            <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
            <span>{formatCallDuration(call.accepted_at, nowMs)}</span>
          </div>
        ) : (
          <span className="rounded-full bg-white/15 px-4 py-1.5 text-xs backdrop-blur">
            {isVideo ? 'مكالمة مرئية' : 'مكالمة صوتية'}
          </span>
        )}
      </div>

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {!isVideo && (
          <div className="relative mb-6 flex h-36 w-36 items-center justify-center rounded-full border-2 border-purple-400/60 bg-[#4b2582]/70 shadow-[0_0_45px_rgba(139,92,246,0.35)]">
            <span className="text-5xl">👤</span>
            <span className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full bg-purple-600 text-lg">
              📞
            </span>
          </div>
        )}

        <h2 className="text-2xl font-bold">{peerName}</h2>
        <p className="mt-1.5 text-sm text-purple-200/90">{statusLabel}</p>

        {!isVideo && (
          <div className="mt-3 text-xl font-semibold tabular-nums tracking-wider">
            {isAccepted ? formatCallDuration(call.accepted_at, nowMs) : '00:00'}
          </div>
        )}

        {infoToast && (
          <span className="mt-3 rounded-full bg-black/50 px-3 py-1 text-xs text-purple-100">
            {infoToast}
          </span>
        )}
      </div>

      <div className="relative z-10 pb-10 px-5">
        {call.status === 'ringing' && !isCaller ? (
          <div className="flex items-center justify-center gap-12">
            <button
              type="button"
              onClick={() => void onReject()}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-2xl shadow-lg"
              aria-label="رفض"
            >
              ✕
            </button>
            <button
              type="button"
              onClick={() => void onAccept()}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-2xl shadow-lg"
              aria-label="رد"
            >
              📞
            </button>
          </div>
        ) : (
          <div className="flex items-end justify-around gap-2">
            <button
              type="button"
              onClick={toggleSpeaker}
              className="flex flex-col items-center gap-1.5 text-xs"
            >
              <span className={`flex h-13 w-13 items-center justify-center rounded-full ${speakerOn ? 'bg-white/25' : 'bg-white/10'}`}>
                🔊
              </span>
              <span>مكبر الصوت</span>
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={() => void onSwitchCamera?.()}
                className="flex flex-col items-center gap-1.5 text-xs"
              >
                <span className="flex h-13 w-13 items-center justify-center rounded-full bg-white/15">
                  🔄
                </span>
                <span>تبديل الكاميرا</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void onHangup()}
              className="flex flex-col items-center gap-1.5 text-xs"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-2xl shadow-lg">
                ☎️
              </span>
              <span>إنهاء</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="flex flex-col items-center gap-1.5 text-xs"
            >
              <span className={`flex h-13 w-13 items-center justify-center rounded-full ${muted ? 'bg-amber-500/80' : 'bg-white/15'}`}>
                {muted ? '🔇' : '🎙️'}
              </span>
              <span>كتم الصوت</span>
            </button>

            {isVideo ? (
              <button
                type="button"
                onClick={toggleCamera}
                className="flex flex-col items-center gap-1.5 text-xs"
              >
                <span className={`flex h-13 w-13 items-center justify-center rounded-full ${cameraOff ? 'bg-amber-500/80' : 'bg-white/15'}`}>
                  📷
                </span>
                <span>إيقاف الكاميرا</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setInfoToast('إضافة مشارك قيد التفعيل');
                  setTimeout(() => setInfoToast(null), 1500);
                }}
                className="flex flex-col items-center gap-1.5 text-xs"
              >
                <span className="flex h-13 w-13 items-center justify-center rounded-full bg-white/15">
                  ➕
                </span>
                <span>إضافة مكالمة</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
