'use client';

export function stopMediaStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

export function formatCallDuration(acceptedAt: string | null | undefined, nowMs: number): string {
  if (!acceptedAt) return '00:00';
  const startMs = Date.parse(acceptedAt);
  if (Number.isNaN(startMs)) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function playMessageTone() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => void ctx.close(), 400);
  } catch {
    // تجاهل إذا منع المتصفح الصوت قبل التفاعل
  }
}

export function startRingLoop(mode: 'incoming' | 'outgoing'): () => void {
  if (typeof window === 'undefined') return () => {};
  let stopped = false;
  let timerId: number | null = null;

  const ringOnce = () => {
    if (stopped) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mode === 'incoming' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(mode === 'incoming' ? 520 : 440, ctx.currentTime);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.58);
      setTimeout(() => void ctx.close(), 700);
    } catch {
      // تجاهل قيود التشغيل التلقائي
    }
  };

  ringOnce();
  timerId = window.setInterval(ringOnce, mode === 'incoming' ? 1800 : 2800);

  return () => {
    stopped = true;
    if (timerId !== null) window.clearInterval(timerId);
  };
}
