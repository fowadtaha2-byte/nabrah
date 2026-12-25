"use client";

let ringAudio: HTMLAudioElement | null = null;
let unlocked = false;

export function unlockCallAudio() {
  if (typeof window === "undefined" || unlocked) return;
  const unlock = () => {
    unlocked = true;
    try {
      const a = getRingAudio();
      a.muted = true;
      void a.play().then(() => {
        a.pause();
        a.currentTime = 0;
        a.muted = false;
      }).catch(() => {
        a.muted = false;
      });
    } catch {}
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

function getRingAudio(): HTMLAudioElement {
  if (!ringAudio) {
    ringAudio = new Audio("/sounds/ringtone.wav");
    ringAudio.loop = true;
    ringAudio.preload = "auto";
  }
  return ringAudio;
}

export function playCallRingtone() {
  if (typeof window === "undefined") return;
  try {
    const a = getRingAudio();
    a.currentTime = 0;
    a.loop = true;
    void a.play().catch(() => {});
  } catch {}
}

export function stopCallRingtone() {
  if (!ringAudio) return;
  try {
    ringAudio.pause();
    ringAudio.currentTime = 0;
  } catch {}
}
