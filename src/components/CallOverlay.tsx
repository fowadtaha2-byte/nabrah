'use client';

import { useEffect, useRef, useState } from 'react';
import type { CallSession } from '../hooks/useCallController';

interface Props {
  session: CallSession;
  currentUserId: string;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onAccept: () => void;
  onRejectOrEnd: () => void;
  remoteStream?: MediaStream | null;
  localStream?: MediaStream | null;
  onToggleSpeaker?: (enabled: boolean) => void;
  onToggleMute?: (muted: boolean) => void;
  onToggleCamera?: (disabled: boolean) => void;
  onSwitchCamera?: () => void;
  onAddParticipant?: () => void;
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function CallOverlay({
  session,
  currentUserId,
  isMinimized,
  onToggleMinimize,
  onAccept,
  onRejectOrEnd,
  remoteStream,
  localStream,
  onToggleSpeaker,
  onToggleMute,
  onToggleCamera,
  onSwitchCamera,
  onAddParticipant,
}: Props) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const miniVideoRef = useRef<HTMLVideoElement | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const isIncoming = session.callerId !== currentUserId && session.status === 'ringing';
  const isVideoActive = session.kind === 'video' && session.status === 'active';
  const hasLocalVideo = Boolean(localStream && localStream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled));

  useEffect(() => {
    const bindVideo = (
      el: HTMLVideoElement | null,
      stream: MediaStream | null | undefined,
      muted: boolean
    ) => {
      if (!el) return;
      el.muted = muted;
      el.playsInline = true;
      if (stream) {
        if (el.srcObject !== stream) {
          el.srcObject = stream;
        }
        void el.play().catch(() => {});
      } else if (el.srcObject) {
        el.srcObject = null;
      }
    };

    bindVideo(remoteVideoRef.current, remoteStream, false);
    bindVideo(miniVideoRef.current, remoteStream, true);
    bindVideo(localVideoRef.current, localStream, true);
  }, [remoteStream, localStream, isMinimized, session.status]);

  useEffect(() => {
    const hasRemoteMedia = Boolean(
      remoteStream &&
      remoteStream.getTracks().some((t) => t.readyState === 'live')
    );
    const isAnswered =
      session.status === 'active' &&
      (hasRemoteMedia || (session as { answered?: boolean }).answered === true);

    if (!isAnswered) {
      const resetId = window.setTimeout(() => setElapsedSeconds(0), 0);
      return () => window.clearTimeout(resetId);
    }
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session.status, remoteStream]);

  const handleSpeakerClick = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    onToggleSpeaker?.(next);
  };

  const handleMuteClick = () => {
    const next = !muted;
    setMuted(next);
    onToggleMute?.(next);
  };

  const handleCameraClick = () => {
    const next = !cameraOff;
    setCameraOff(next);
    onToggleCamera?.(next);
  };

  if (isMinimized && session.kind === 'video') {
    return (
      <button
        type="button"
        onClick={onToggleMinimize}
        className="fixed bottom-20 left-4 z-50 h-40 w-28 overflow-hidden rounded-2xl border-2 border-purple-500/80 bg-black shadow-[0_0_24px_rgba(147,51,234,0.45)]"
      >
        {remoteStream ? (
          <video ref={miniVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
        ) : (
          <img
            src={session.callerAvatar || '/default-avatar.png'}
            alt={session.callerName}
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] text-white">
          تكبير
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#07030e] text-white select-none">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      {/* خلفية المكالمة الصوتية البنفسجية المتموجة */}
      {!isVideoActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, rgba(139, 92, 246, 0.36), rgba(15, 6, 30, 0.96) 58%, #05020a 100%)',
          }}
        >
          <div className="absolute -left-24 top-16 h-80 w-[140%] -rotate-6 rounded-[100%] border border-purple-400/20 bg-purple-600/10 blur-2xl" />
          <div className="absolute -right-24 bottom-20 h-96 w-[140%] rotate-6 rounded-[100%] border border-fuchsia-500/20 bg-violet-900/20 blur-3xl" />
        </div>
      )}

      {/* بث الفيديو الرئيسي للطرف الآخر */}
      {isVideoActive && (
        <>
          {remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              src={session.callerAvatar || '/default-avatar.png'}
              alt={session.callerName}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75" />
        </>
      )}

      {/* الشريط العلوي */}
      <div className="relative z-10 flex items-start justify-between px-4 pt-10">
        {isVideoActive ? (
          <div className="flex flex-col gap-2">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-black/55 px-3.5 py-1.5 text-sm font-medium backdrop-blur-md">
              <span className="h-2.5 w-2.5 rounded-sm bg-white" />
              <span dir="ltr">{formatDuration(elapsedSeconds)}</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="flex items-end gap-0.5">
                <span className="h-2 w-1 rounded-full bg-purple-400" />
                <span className="h-3.5 w-1 rounded-full bg-purple-400" />
                <span className="h-5 w-1 rounded-full bg-purple-300" />
              </div>
              <span className="text-lg font-bold drop-shadow">{session.callerName}</span>
            </div>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-purple-100 backdrop-blur-sm">
              {session.status === 'ringing' ? 'رنين... (40 ث)' : 'مكالمة صوتية'}
            </span>
            <button
              type="button"
              onClick={onToggleMinimize}
              className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/85 backdrop-blur-sm"
            >
              تصغير
            </button>
          </div>
        )}

        {/* بطاقة معاينة الكاميرا الذاتية (PiP) في مكالمة الفيديو */}
        {isVideoActive && (
          <div className="relative h-40 w-28 overflow-hidden rounded-2xl border-2 border-purple-500/85 bg-neutral-900 shadow-2xl">
            {localStream && !cameraOff ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-neutral-900 text-xs text-white/70">
                <span>الكاميرا متوقفة</span>
              </div>
            )}
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="تصغير الفيديو"
              className="absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white"
            >
              PiP
            </button>
          </div>
        )}
      </div>

      {/* منتصف الشاشة للمكالمة الصوتية */}
      {!isVideoActive && (
        <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
          <div className="relative">
            <div className="flex h-44 w-44 items-center justify-center rounded-full border-2 border-purple-400/80 bg-purple-950/60 shadow-[0_0_45px_rgba(168,85,247,0.45)]">
              {session.callerAvatar ? (
                <img
                  src={session.callerAvatar}
                  alt={session.callerName}
                  className="h-40 w-40 rounded-full object-cover"
                />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="h-24 w-24 fill-purple-300/80"
                  aria-hidden="true"
                >
                  <path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2.25c-4.14 0-7.5 2.01-7.5 4.5V20.5h15v-1.75c0-2.49-3.36-4.5-7.5-4.5Z" />
                </svg>
              )}
            </div>
            <span className="absolute bottom-1 right-1 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[#120724] bg-purple-600 shadow-lg">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" aria-hidden="true">
                <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.24 1.01l-2.2 2.2Z" />
              </svg>
            </span>
          </div>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
            {session.callerName}
          </h2>

          <div className="flex items-center gap-2 text-lg text-purple-200">
            <span className="text-purple-400">📞</span>
            <span>
              {session.status === 'ringing'
                ? isIncoming
                  ? 'مكالمة واردة...'
                  : 'جاري الاتصال...'
                : 'مكالمة هاتفية جارية...'}
            </span>
          </div>

          <div dir="ltr" className="text-2xl font-medium tracking-widest text-white/95">
            {formatDuration(elapsedSeconds)}
          </div>
        </div>
      )}

      {/* قائمة إضافية عند الضغط على المزيد */}
      {showMoreMenu && (
        <div className="relative z-20 mx-auto mb-3 flex gap-3 rounded-2xl border border-white/15 bg-neutral-900/95 px-4 py-2.5 text-xs backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              onToggleMinimize();
              setShowMoreMenu(false);
            }}
            className="rounded-lg bg-white/10 px-3 py-1.5"
          >
            تصغير النافذة
          </button>
          <button
            type="button"
            onClick={() => setShowMoreMenu(false)}
            className="rounded-lg bg-white/10 px-3 py-1.5"
          >
            إغلاق القائمة
          </button>
        </div>
      )}

      {/* الشريط السفلي للتحكم */}
      <div className="relative z-10 px-4 pb-10 pt-4">
        {isIncoming ? (
          <div className="flex items-center justify-center gap-12">
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onRejectOrEnd}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg active:scale-95"
              >
                ✕
              </button>
              <span className="text-xs text-white/85">رفض</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onAccept}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg active:scale-95"
              >
                ✓
              </button>
              <span className="text-xs text-white/85">رد</span>
            </div>
          </div>
        ) : isVideoActive ? (
          <div className="grid grid-cols-5 items-end justify-items-center gap-2">
            <button
              type="button"
              onClick={handleSpeakerClick}
              className="flex flex-col items-center gap-1.5"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full backdrop-blur-md ${
                  speakerOn ? 'bg-white/20' : 'bg-white/10 opacity-70'
                }`}
              >
                🔊
              </span>
              <span className="text-[11px] text-white/90">مكبر الصوت</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchCamera?.()}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 backdrop-blur-md">
                🔄
              </span>
              <span className="text-[11px] text-white/90">تبديل الكاميرا</span>
            </button>

            <button
              type="button"
              onClick={onRejectOrEnd}
              aria-label="إنهاء المكالمة"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-[0_0_24px_rgba(225,29,72,0.55)] active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 rotate-[135deg] fill-white" aria-hidden="true">
                <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.24 1.01l-2.2 2.2Z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={handleMuteClick}
              className="flex flex-col items-center gap-1.5"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full backdrop-blur-md ${
                  muted ? 'bg-white text-black' : 'bg-white/15'
                }`}
              >
                🎤
              </span>
              <span className="text-[11px] text-white/90">كتم الصوت</span>
            </button>

            <button
              type="button"
              onClick={handleCameraClick}
              className="flex flex-col items-center gap-1.5"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full backdrop-blur-md ${
                  cameraOff ? 'bg-white text-black' : 'bg-white/15'
                }`}
              >
                📷
              </span>
              <span className="text-[11px] text-white/90">إيقاف الكاميرا</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-5 items-end justify-items-center gap-2">
            <button
              type="button"
              onClick={handleSpeakerClick}
              className="flex flex-col items-center gap-1.5"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  speakerOn ? 'bg-white/20' : 'bg-white/10 opacity-70'
                }`}
              >
                🔊
              </span>
              <span className="text-[11px] text-white/90">مكبر الصوت</span>
            </button>

            <button
              type="button"
              onClick={handleMuteClick}
              className="flex flex-col items-center gap-1.5"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  muted ? 'bg-white text-black' : 'bg-white/15'
                }`}
              >
                🎤
              </span>
              <span className="text-[11px] text-white/90">كتم الصوت</span>
            </button>

            <button
              type="button"
              onClick={onRejectOrEnd}
              aria-label="إنهاء المكالمة"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-[0_0_24px_rgba(225,29,72,0.55)] active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 rotate-[135deg] fill-white" aria-hidden="true">
                <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.24 1.01l-2.2 2.2Z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onAddParticipant?.()}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                👤+
              </span>
              <span className="text-[11px] text-white/90">إضافة مكالمة</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMoreMenu((v) => !v)}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                ⋮
              </span>
              <span className="text-[11px] text-white/90">المزيد</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
