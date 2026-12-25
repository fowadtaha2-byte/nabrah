"use client";

import { playCallRingtone, stopCallRingtone, unlockCallAudio } from "@/lib/callAudio";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type IncomingAlert = {
  senderId: string;
  senderName: string;
  callType: "audio" | "video";
};

export function GlobalIncomingCallListener() {
  const router = useRouter();
  const [alert, setAlert] = useState<IncomingAlert | null>(null);
  const ringRef = useRef<HTMLAudioElement | null>(null);

  const playTone = () => {
    try {
      if (!ringRef.current) {
        ringRef.current = ({ play: playCallRingtone, pause: stopCallRingtone } as unknown as HTMLAudioElement);
        ringRef.current.loop = true;
      }
      ringRef.current.currentTime = 0;
      void ringRef.current.play().catch((err) => {
        console.warn("[RINGTONE_BLOCKED]", err);
      });
    } catch (err) {
      console.warn("[RINGTONE_ERROR]", err);
    }
  };

  const stopTone = () => {
    if (!ringRef.current) return;
    ringRef.current.pause();
    ringRef.current.currentTime = 0;
  };

  useEffect(() => {
    unlockCallAudio();
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const onMsg = (ev: MessageEvent) => {
        if (ev.data?.type === "NABRAH_CALL_RING") playCallRingtone();
      };
      navigator.serviceWorker.addEventListener("message", onMsg);
      return () => navigator.serviceWorker.removeEventListener("message", onMsg);
    }
  }, []);
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    let currentUid: string | null = null;
    let userChannel: ReturnType<typeof supabase.channel> | null = null;
    let dbChannel: ReturnType<typeof supabase.channel> | null = null;

    const attach = (uid: string) => {
      if (!uid || currentUid === uid) return;
      currentUid = uid;

      if (userChannel) void supabase.removeChannel(userChannel);
      if (dbChannel) void supabase.removeChannel(dbChannel);

      const trigger = (senderId: string, senderName: string, callType: unknown) => {
        if (!senderId || senderId === uid) return;
        setAlert({
          senderId,
          senderName: senderName || "مكالمة واردة",
          callType: callType === "video" ? "video" : "audio",
        });
        playTone();
      };

      const clear = () => {
        stopTone();
        setAlert(null);
      };

      userChannel = supabase
        .channel(`call-user-${uid}`)
        .on("broadcast", { event: "*" }, (msg) => {
          console.log("[GLOBAL_CALL_BROADCAST]", msg);
          const payload =
            ((msg as { payload?: Record<string, unknown> })?.payload ?? {});
          const action = String(payload.action ?? payload.type ?? "");
          if (action === "incoming") {
            trigger(
              String(payload.senderId ?? payload.callerId ?? payload.from ?? ""),
              String(payload.senderName ?? payload.callerName ?? ""),
              payload.callType ?? payload.type
            );
          } else if (
            action === "ended" ||
            action === "rejected" ||
            action === "accepted"
          ) {
            clear();
          }
        })
        .subscribe((status) => {
          console.log("[CALL_USER_STATUS]", uid, status);
        });

      dbChannel = supabase
        .channel(`calls-inbox-${uid}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "calls" },
          (payload) => {
            const row =
              ((payload.new ?? {}) as Record<string, unknown>);
            const calleeId = String(
              row.callee_id ?? row.receiver_id ?? row.target_user_id ?? ""
            );
            const callerId = String(row.caller_id ?? row.sender_id ?? "");
            const status = String(row.status ?? "");

            if (calleeId === uid && status === "ringing") {
              trigger(
                callerId,
                String(row.caller_name ?? ""),
                row.call_type ?? row.type
              );
            } else if (
              calleeId === uid &&
              (status === "ended" || status === "rejected" || status === "missed")
            ) {
              clear();
            }
          }
        )
        .subscribe((status) => {
          console.log("[CALLS_DB_STATUS]", uid, status);
        });
    };

    void supabase.auth.getUser().then(({ data }) => {
      if (active && data?.user?.id) attach(data.user.id);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session?.user?.id) attach(session.user.id);
    });

    return () => {
      active = false;
      stopTone();
      authSub?.subscription?.unsubscribe();
      if (userChannel) void supabase.removeChannel(userChannel);
      if (dbChannel) void supabase.removeChannel(dbChannel);
    };
  }, []);

  if (!alert) return null;

  return (
    <div className="fixed inset-x-4 top-4 z-[9999] flex items-center justify-between rounded-2xl border border-purple-500/40 bg-zinc-950/95 px-4 py-3 text-white shadow-2xl">
      <div>
        <p className="text-sm font-bold">{alert.senderName}</p>
        <p className="text-xs text-zinc-300">
          {alert.callType === "video"
            ? "مكالمة فيديو واردة..."
            : "مكالمة صوتية واردة..."}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const target = alert.senderId;
            const kind = alert.callType;
            stopTone();
            setAlert(null);
            router.push(`/chat/${target}?incomingCall=${kind}`);
          }}
          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold"
        >
          رد
        </button>
        <button
          type="button"
          onClick={() => {
            stopTone();
            setAlert(null);
          }}
          className="rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold"
        >
          تجاهل
        </button>
      </div>
    </div>
  );
}
