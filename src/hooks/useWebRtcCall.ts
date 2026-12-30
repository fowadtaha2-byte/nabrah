'use client';

import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export type SignalingCall = {
  id: string;
  caller_id: string;
  callee_id?: string;
  status: string;
  kind?: 'audio' | 'video';
  call_type?: 'audio' | 'video';
};

export function useWebRtcCall({
  supabase,
  call,
  currentUserId,
  onRemoteHangup,
}: {
  supabase: SupabaseClient;
  call: SignalingCall | null;
  currentUserId: string;
  onRemoteHangup?: () => void;
}) {
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const facingModeRef = useRef<'user' | 'environment'>('user');

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [iceState, setIceState] = useState<string>('new');

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setIceState('closed');
  };

  const ensurePeerAndMedia = async (isVideo: boolean, sendSignal: (payload: unknown) => void) => {
    if (pcRef.current) return pcRef.current;
    setMediaError(null);

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'ice', candidate: event.candidate.toJSON() });
      }
    };

    pc.oniceconnectionstatechange = () => {
      setIceState(pc.iceConnectionState);
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      setRemoteStream(stream);
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: isVideo ? { facingMode: facingModeRef.current } : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } catch (err) {
      const name = err instanceof Error ? err.name : 'MediaError';
      setMediaError(`تعذر تشغيل الصوت/الكاميرا: ${name}`);
    }

    pcRef.current = pc;
    return pc;
  };

  useEffect(() => {
    const isActive = call?.status === 'active' || call?.status === 'answered';
    if (!call?.id || !isActive) {
      return;
    }

    let cancelled = false;
    const isCaller = call.caller_id === currentUserId;
    const isVideo = (call.kind ?? call.call_type) === 'video';

    const channel = supabase.channel(`webrtc:${call.id}`, {
      config: { broadcast: { self: false } },
    });

    const sendSignal = (payload: unknown) => {
      channel.send({
        type: 'broadcast',
        event: 'signal',
        payload: { senderId: currentUserId, data: payload },
      });
    };

    channel.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (cancelled || payload?.senderId === currentUserId) return;
      const data = payload?.data;
      const pc = await ensurePeerAndMedia(isVideo, sendSignal);

      if (data?.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        for (const c of pendingCandidatesRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        }
        pendingCandidatesRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'answer', sdp: answer });
      } else if (data?.type === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        for (const c of pendingCandidatesRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        }
        pendingCandidatesRef.current = [];
      } else if (data?.type === 'ice' && data.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        } else {
          pendingCandidatesRef.current.push(data.candidate);
        }
      }
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && isCaller) {
        const pc = await ensurePeerAndMedia(isVideo, sendSignal);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ type: 'offer', sdp: offer });
      }
    });

    const dbSub = supabase
      .channel(`webrtc-end:${call.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${call.id}` },
        (payload) => {
          const nextStatus = (payload.new as { status?: string })?.status;
          if (nextStatus === 'ended' || nextStatus === 'missed' || nextStatus === 'rejected') {
            cleanup();
            onRemoteHangup?.();
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      supabase.removeChannel(dbSub);
    };
  }, [call?.id, call?.status, call?.caller_id, call?.kind, call?.call_type, currentUserId, supabase, onRemoteHangup]);

  useEffect(() => {
    if (!call?.id || call.status === 'ringing') return;
    if (call.status === 'ended' || call.status === 'missed' || call.status === 'rejected') {
      queueMicrotask(() => { cleanup(); });
    }
  }, [call?.id, call?.status]);

  const toggleMute = (muted: boolean) => {
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  };

  const toggleCamera = async (cameraOff: boolean) => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length > 0) {
      videoTracks.forEach((t) => {
        t.enabled = !cameraOff;
      });
      return;
    }
    if (!cameraOff && pcRef.current) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingModeRef.current },
        });
        const newTrack = camStream.getVideoTracks()[0];
        stream.addTrack(newTrack);
        pcRef.current.addTrack(newTrack, stream);
        setLocalStream(new MediaStream(stream.getTracks()));
      } catch (err) {
        const name = err instanceof Error ? err.name : 'MediaError';
        setMediaError(`تعذر تشغيل الكاميرا: ${name}`);
      }
    }
  };

  const switchCamera = async () => {
    facingModeRef.current = facingModeRef.current === 'user' ? 'environment' : 'user';
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    if (!stream || !pc) return;
    try {
      const nextCam = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingModeRef.current },
      });
      const nextTrack = nextCam.getVideoTracks()[0];
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && nextTrack) {
        await sender.replaceTrack(nextTrack);
      }
      stream.getVideoTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      if (nextTrack) stream.addTrack(nextTrack);
      setLocalStream(new MediaStream(stream.getTracks()));
    } catch (err) {
      const name = err instanceof Error ? err.name : 'MediaError';
      setMediaError(`تعذر تبديل الكاميرا: ${name}`);
    }
  };

  return {
    localStream,
    remoteStream,
    mediaError,
    iceState,
    toggleMute,
    toggleCamera,
    switchCamera,
    cleanup,
  };
}
