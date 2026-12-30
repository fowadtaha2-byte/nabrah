'use client';

import { playCallRingtone, stopCallRingtone, unlockCallAudio } from "@/lib/callAudio";
function normalizeSupabaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? "").trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, "");
  if (!cleaned) return "";
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned.replace(/^\.+/, "")}`;
  return withProtocol.replace(/^(https?:\/\/)\.+/, "$1");
}



import { useCallback, useMemo, Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { CallOverlay } from '@/src/components/CallOverlay';



type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string | null;
  audio_url: string | null;
  audio_duration: number | null;
  created_at: string;
};

type FriendProfile = {
  id: string;
  display_name: string | null;
  email: string | null;
};

function ChatContent() {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const params = useParams<{ friendId: string }>();
  const router = useRouter();
  const friendId = params?.friendId;
  const incomingCallHandledRef = useRef(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [friend, setFriend] = useState<FriendProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const audioToneRef = useRef<HTMLAudioElement | null>(null);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const [hasRemoteMedia, setHasRemoteMedia] = useState(false);
  const [isCallMinimized, setIsCallMinimized] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mediaTick, setMediaTick] = useState(0);

  async function switchCamera() {
    const pc = pcRef.current;
    const currentStream = localStreamRef.current;
    if (!pc || !currentStream) return;

    const nextFacing: 'user' | 'environment' =
      facingMode === 'user' ? 'environment' : 'user';

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing } },
        audio: false,
      });
      const nextVideoTrack = nextStream.getVideoTracks()[0];
      if (!nextVideoTrack) return;

      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(nextVideoTrack);
      }

      currentStream.getVideoTracks().forEach((t) => t.stop());
      const audioTracks = currentStream.getAudioTracks();
      localStreamRef.current = new MediaStream([...audioTracks, nextVideoTrack]);
      setFacingMode(nextFacing);
      setMediaTick((n) => n + 1);
    } catch (err) {
      console.error('switchCamera failed:', err);
    }
  }

  function setSpeakerEnabled(enabled: boolean) {
    const audioEl = remoteAudioRef.current as
      | (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> })
      | null;
    if (audioEl) {
      audioEl.muted = !enabled;
      if (typeof audioEl.setSinkId === 'function') {
        void audioEl.setSinkId('default').catch(() => {});
      }
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.muted = !enabled;
    }
  }
  const [incomingCall, setIncomingCall] = useState<{
    type: 'audio' | 'video';
    from: string;
  } | null>(null);
  const startRingtone = useCallback(() => {
    try {
      const audio = ringtoneRef.current ?? new Audio("/sounds/ringtone.wav");
      audio.loop = true;
      audio.currentTime = 0;
      ringtoneRef.current = audio;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  useEffect(() => {
    if (incomingCallHandledRef.current || !friendId || typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const kind = sp.get("incomingCall");
    if (kind === "audio" || kind === "video") {
      incomingCallHandledRef.current = true;
      queueMicrotask(() => { setIncomingCall({ type: kind, from: String(friendId) }); });
      startRingtone();
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [friendId, startRingtone]);


  const stopRingtone = useCallback(() => {
    try {
      const audio = ringtoneRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    } catch {}
  }, []);

  useEffect(() => {
    audioToneRef.current = new Audio('/sounds/message-tone.mp3');
    const unlock = () => {
      if (audioToneRef.current) {
        audioToneRef.current.play().then(() => {
          audioToneRef.current?.pause();
          if (audioToneRef.current) audioToneRef.current.currentTime = 0;
        }).catch(() => {});
      }
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);

  async function handleDeleteMessage(messageId: string) {
    const sb = supabase;
    if (!sb || !currentUserId) return;
    const { error } = await sb
      .from("messages")
      .delete()
      .eq("id", messageId)
      .eq("sender_id", currentUserId);
    if (error) return;
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }

    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  function playMessageTone() {
    if (!audioToneRef.current) return;
    audioToneRef.current.currentTime = 0;
    audioToneRef.current.play().catch(() => {});
  }

  useEffect(() => {
    if (!friendId) return;
    let active = true;
    let dbCh: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    let callCh: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

    async function init() {
      const sb = supabase;
    if (!sb) return;
    const { data: authData } = await sb.auth.getUser();
      const me = authData.user?.id ?? null;
      if (!active || !me) return;
      setCurrentUserId(me);

      const { data: friendData } = await supabase
        .from('profiles')
        .select('id, display_name, email')
        .eq('id', friendId)
        .single();
      if (active && friendData) setFriend(friendData as FriendProfile);

      const { data: msgs } = await supabase
        .from('messages')
        .select('id, sender_id, receiver_id, content, audio_url, audio_duration, created_at')
        .or(`and(sender_id.eq.${me},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${me})`)
        .order('created_at', { ascending: true });
      if (active) setMessages((msgs as Message[]) ?? []);

      dbCh = supabase
        .channel(`chat-${me}-${friendId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload: Record<string, unknown>) => {
          const m = payload.new as Message;
          const ok = (m.sender_id === me && m.receiver_id === friendId) || (m.sender_id === friendId && m.receiver_id === me);
          if (!ok) return;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          if (m.sender_id !== me) playMessageTone();
        })
        .subscribe();

      const room = [me, friendId].sort().join('-');
      callCh = supabase
        .channel(`call-${room}`)
        .on("broadcast", { event: "call-signal" }, ({ payload }) => {
    void handleRtcSignal((payload || {}) as Record<string, unknown>);
    if (payload?.targetUserId && currentUserId && payload.targetUserId !== currentUserId) return;
          if (payload?.targetUserId !== me) return;
          if (payload.action === 'incoming') {
          setIncomingCall({ type: payload.callType === 'video' ? 'video' : 'audio', from: payload.senderName || 'صديق' });
          startRingtone();
        } else if (payload.action === 'accepted') {
           setCallStatus(`تم قبول ${payload.callType === 'video' ? 'مكالمة الفيديو' : 'المكالمة الصوتية'}`);
        void (async () => { const pc = await ensurePeerConnection(payload.callType === "video" ? "video" : "audio"); if (!pc) return; const offer = await pc.createOffer(); await pc.setLocalDescription(offer); await sendRtcPayload({ action: "offer", callType: payload.callType === "video" ? "video" : "audio", targetUserId: friendId, senderId: currentUserId, sdp: offer }); })();
        }           if (payload.action === 'rejected' || payload.action === 'ended') {
            setCallStatus(payload.action === 'rejected' ? 'تم رفض المكالمة' : null);
            setIncomingCall(null);
          }
        })
        .subscribe();
    }

    init();
    return () => {
      active = false;
      if (dbCh) void supabase?.removeChannel(dbCh);
      if (callCh) void supabase?.removeChannel(callCh);
    };
  }, [friendId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, supabase]);

  async function sendTextMessage(e: React.FormEvent) {
    const sb = supabase;
    if (!sb) return;
    e.preventDefault();
    if (!currentUserId || !friendId || !text.trim() || sending) return;
    setSending(true);
    const body = text.trim();
    setText('');
    const { data, error } = await supabase
      .from('messages')
      .insert({ sender_id: currentUserId, receiver_id: friendId, content: body })
      .select()
      .single();
    if (!error && data) {
      setMessages((prev) => (prev.some((m) => m.id === (data as Message).id) ? prev : [...prev, data as Message]));
    }
    setSending(false);
  }

  async function startRecording() {
    const sb = supabase;
    if (!sb) return;
    if (!currentUserId || !friendId || isRecording) return;
    try {
      let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      setRecordSeconds(0);
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        const dur = Math.max(1, recordSeconds);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
        const path = `${currentUserId}/${Date.now()}.${ext}`;
        const { error: upErr } = await sb.storage.from('voice-messages').upload(path, blob, { contentType: blob.type });
        if (upErr) return;
        const { data: urlData } = sb.storage.from('voice-messages').getPublicUrl(path);
        const { data: ins } = await supabase
          .from('messages')
          .insert({ sender_id: currentUserId, receiver_id: friendId, content: 'رسالة صوتية', audio_url: urlData.publicUrl, audio_duration: dur })
          .select()
          .single();
        if (ins) setMessages((prev) => (prev.some((m) => m.id === (ins as Message).id) ? prev : [...prev, ins as Message]));
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      setCallStatus('تعذر الوصول إلى الميكروفون');
    }
  }

  function stopRecording() {
    if (!mediaRecorderRef.current || !isRecording) return;
    setIsRecording(false);
    mediaRecorderRef.current.stop();
  }

  async function sendSignal(action: 'incoming' | 'accepted' | 'rejected' | 'ended', callType: 'audio' | 'video' = 'audio') {
    const sb = supabase;
    if (!sb || !currentUserId || !friendId) return;
    const room = [currentUserId, friendId].sort().join('-');

    const sendOnChannel = (channelName: string, payload: Record<string, unknown>) =>
      new Promise<void>((resolve) => {
        const ch = sb.channel(channelName);
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          setTimeout(() => {
            void sb.removeChannel(ch);
            resolve();
          }, 350);
        };
        const timer = setTimeout(done, 4000);
        ch.subscribe(async (status: string) => {
          if (status === 'SUBSCRIBED') {
            try {
              await ch.send({
                type: 'broadcast',
                event: 'call-signal',
                payload,
              });
            } catch (err) {
              console.error('CALL_SIGNAL_SEND_ERROR', err);
            }
            done();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            done();
          }
        });
      });

    const basePayload = {
      action,
      callType,
      targetUserId: friendId,
      senderId: currentUserId,
      roomId: room,
    };

    await sendOnChannel(`call-${room}`, basePayload);
    if (action === 'incoming') {
      await sendOnChannel(`call-user-${friendId}`, basePayload);
    }
  }
  function cleanupMedia() {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    setHasRemoteMedia(false);
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
  }

  async function sendRtcPayload(payload: Record<string, unknown>) {
    const sb = (typeof supabase !== "undefined" && supabase) ? supabase : createClient();
    if (!sb || !currentUserId || !friendId) return;
    const room = [currentUserId, friendId].sort().join("-");
    const ch = sb.channel(`call-${room}`);
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        setTimeout(() => {
          void sb.removeChannel(ch);
          resolve();
        }, 250);
      };
      const timer = setTimeout(finish, 3500);
      ch.subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          try {
            await ch.send({ type: "broadcast", event: "call-signal", payload });
          } catch (err) {
            console.error("RTC_SIGNAL_SEND_ERROR", err);
          }
          finish();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          clearTimeout(timer);
          finish();
        }
      });
    });
  }

  async function ensurePeerConnection(callType: "audio" | "video"): Promise<RTCPeerConnection | null> {
    if (pcRef.current) return pcRef.current;
    if (!navigator?.mediaDevices?.getUserMedia) {
      setCallStatus("المتصفح لا يدعم الوصول للكاميرا أو الميكروفون");
      return null;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === "video" ? { facingMode: "user" } : false,
    });
    localStreamRef.current = stream;
        setMediaTick((n) => n + 1);
    if (typeof setMediaTick === "function") setMediaTick((n) => n + 1);
if (localVideoRef.current && callType === "video") {
      localVideoRef.current.srcObject = stream;
      void localVideoRef.current.play().catch(() => {});
    }

    const pc = new RTCPeerConnection({
      iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      ...(process.env.NEXT_PUBLIC_TURN_URLS
        ? [{
            urls: process.env.NEXT_PUBLIC_TURN_URLS.split(",").map((s) => s.trim()).filter(Boolean),
            username: process.env.NEXT_PUBLIC_TURN_USERNAME || "",
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || "",
          }]
        : []),
    ],
    });
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => remoteStream.addTrack(track));
      if (!event.streams[0] && event.track) remoteStream.addTrack(event.track);
      setHasRemoteMedia(true);
            setMediaTick((n) => n + 1);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
        void remoteVideoRef.current.play().catch(() => {});
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        void remoteAudioRef.current.play().catch(() => {});
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && currentUserId && friendId) {
        void sendRtcPayload({
          action: "ice",
          callType,
          targetUserId: friendId,
          senderId: currentUserId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pcRef.current = pc;
    return pc;
  }

  async function handleRtcSignal(payload: Record<string, unknown>) {
    if (!payload || payload.targetUserId !== currentUserId) return;
    const action = String(payload.action || "");
    const callType = payload.callType === "video" ? "video" : "audio";

    if (action === "offer" && payload.sdp) {
      const pc = await ensurePeerConnection(callType);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp as RTCSessionDescriptionInit));
      for (const c of pendingIceRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      }
      pendingIceRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendRtcPayload({
        action: "answer",
        callType,
        targetUserId: friendId,
        senderId: currentUserId,
        sdp: answer,
      });
    } else if (action === "answer" && payload.sdp && pcRef.current) {
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp as RTCSessionDescriptionInit));
      for (const c of pendingIceRef.current) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
      }
      pendingIceRef.current = [];
    } else if (action === "ice" && payload.candidate) {
      const cand = payload.candidate as RTCIceCandidateInit;
      if (pcRef.current && pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
      } else {
        pendingIceRef.current.push(cand);
      }
    } else if (action === "rejected" || action === "ended") {
      cleanupMedia();
    }
  }

  async function syncCallsTable(
    status: 'ringing' | 'active' | 'missed' | 'ended',
    callType: 'audio' | 'video'
  ) {
    const sb = (typeof supabase !== "undefined" && supabase) ? supabase : createClient();
    if (!sb || !currentUserId || !friendId) return;
    const conversationId = [currentUserId, String(friendId)].sort().join('-');
    try {
      if (status === 'ringing') {
        const { error: insertErr } = await sb.from('calls').insert({
            conversation_id: conversationId,
            caller_id: currentUserId,
            callee_id: String(friendId),
            kind: callType,
            call_type: callType,
            status: 'ringing',
          });
          if (insertErr) console.error('calls insert error:', insertErr);
      } else {
        await sb
          .from('calls')
          .update({ status })
          .eq('conversation_id', conversationId)
          .in('status', ['ringing', 'active']);
      }
    } catch (err) {
      console.error('syncCallsTable failed:', err);
    }
  }

  async function startCall(callType: 'audio' | 'video') {
    const sb = supabase;
    if (!sb) return;
    setCallStatus(callType === 'video' ? 'جاري الاتصال (فيديو)...' : 'جاري الاتصال (صوتي)...');
    await sendSignal('incoming', callType);
    await syncCallsTable('ringing', callType);
  }

  async function acceptCall() {
    const sb = supabase;
    if (!sb) return;
    stopRingtone();
    if (!incomingCall) return;
    const t = incomingCall.type;
    setIncomingCall(null);
    setCallStatus(t === 'video' ? 'مكالمة فيديو نشطة' : 'مكالمة صوتية نشطة');
    await sendSignal('accepted', t);
    await syncCallsTable('active', t);
  }

  async function endCall() {
    cleanupMedia();
    const sb = supabase;
    if (!sb) return;
    stopRingtone();
    const t = incomingCall?.type ?? 'audio';
    setIncomingCall(null);
    setCallStatus(null);
    await sendSignal(incomingCall ? 'rejected' : 'ended', t);
    await syncCallsTable(incomingCall ? 'missed' : 'ended', t);
  }

  return (
    <div dir="rtl" className="flex h-[100dvh] w-full flex flex-col overflow-hidden flex-col bg-zinc-950 text-white">
      <header className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm">رجوع</button>
          <div>
            <h1 className="font-bold">{friend?.display_name || 'المحادثة'}</h1>
            <p className="text-xs text-zinc-400">{friend?.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => startCall('audio')} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm">📞 اتصال</button>
          <button onClick={() => startCall('video')} className="rounded-lg bg-purple-600 px-3 py-1.5 text-sm">🎥 فيديو</button>
        </div>
      </header>

      {(incomingCall || (callStatus && callStatus !== 'ended' && callStatus !== 'rejected')) && (
        <CallOverlay
          key={`call-${mediaTick}`}
          session={{
            id: `rtc-${String(friendId)}`,
            conversationId: String(friendId),
            callerId: incomingCall ? String(friendId) : currentUserId || '',
            callerName: incomingCall?.from || friend?.display_name || friend?.email || 'متصل',
            callerAvatar: null,
            kind:
              incomingCall?.type === 'video' || String(callStatus).includes('فيديو')
                ? 'video'
                : 'audio',
            status: incomingCall ? 'ringing' : 'active',
          }}
          currentUserId={currentUserId || ''}
          isMinimized={isCallMinimized}
          onToggleMinimize={() => {
            setIsCallMinimized((v: boolean) => !v);
          }}
          onAccept={() => {
            setIsCallMinimized(false);
            void acceptCall();
          }}
          onRejectOrEnd={() => {
            setIsCallMinimized(false);
            void endCall();
          }}
          remoteStream={remoteStreamRef.current}
          localStream={localStreamRef.current}
          onToggleMute={(muted) => {
            localStreamRef.current?.getAudioTracks().forEach((t) => {
              t.enabled = !muted;
            });
          }}
          onToggleSpeaker={(enabled) => {
            setSpeakerEnabled(enabled);
          }}
          onToggleCamera={(disabled) => {
            localStreamRef.current?.getVideoTracks().forEach((t) => {
              t.enabled = !disabled;
                setMediaTick((n) => n + 1);
            });
          }}
          onSwitchCamera={() => {
            void switchCamera();
          }}
        />
      )}

      {callStatus && (
        <div className="flex items-center justify-between bg-zinc-900 px-4 py-2 text-xs text-purple-300 border-b border-zinc-800">
          <span>{callStatus}</span>
          <button onClick={endCall} className="rounded bg-rose-600 px-2.5 py-1 text-white">إنهاء</button>
        </div>
      )}

      <main className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg) => {
          const isMine = msg.sender_id === currentUserId;
      const deleteBtn = isMine ? (<button type="button" onClick={async () => { const client = supabase; if (!client || !currentUserId) return; const { error } = await client.from("messages").delete().eq("id", msg.id).eq("sender_id", currentUserId); if (!error) setMessages((prev) => prev.filter((m) => m.id !== msg.id)); }} className="text-[11px] text-red-400 hover:underline">حذف</button>) : null;
          return (
            <div key={msg.id} className={`flex flex-col max-w-[80%] rounded-2xl p-3 ${isMine ? 'mr-auto bg-purple-600 text-white' : 'ml-auto bg-zinc-800 text-zinc-100'}`}>
              {msg.content && <p className="text-sm">{msg.content} {deleteBtn}</p>}
              {msg.audio_url && (
                <div className="mt-2 space-y-1">
                  <audio controls src={msg.audio_url} className="h-9 w-56 max-w-full" />
                  {msg.audio_duration ? <span className="block text-[11px] opacity-80">{msg.audio_duration} ثانية</span> : null}
                </div>
              )}
              <span className="mt-1 text-[10px] opacity-70">
                {new Date(msg.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </main>

      <form onSubmit={sendTextMessage} className="flex items-center gap-2 border-t border-zinc-800 bg-zinc-900 p-3">
        {!isRecording ? (
          <button type="button" onClick={startRecording} className="rounded-xl bg-zinc-800 px-3 py-2.5 text-sm">🎤</button>
        ) : (
          <button type="button" onClick={stopRecording} className="rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold">⏹ إرسال الصوت ({recordSeconds}s)</button>
        )}
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="رسالتك..." className="flex-1 rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none" />
        <button type="submit" disabled={sending} className="rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold">إرسال</button>
      </form>
    </div>
  );
}

function getSupabaseClient() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient();
}

export default function ChatPage() {
return (
    <Suspense fallback={<div className="p-4 text-center text-white">جاري تحميل الدردشة...</div>}>
      <ChatContent />
    </Suspense>
  );
}
