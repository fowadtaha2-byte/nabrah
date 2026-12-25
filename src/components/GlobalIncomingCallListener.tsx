"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    let userChannel: ReturnType<typeof supabase.channel> | null = null;
    let dbChannel: ReturnType<typeof supabase.channel> | null = null;

    void (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data?.user?.id;
      if (!uid || !active) return;

      const handleIncoming = (senderId: string, senderName: string, callType: unknown) => {
        if (!senderId || senderId === uid) return;
        setAlert({
          senderId,
          senderName: senderName || "مكالمة واردة",
          callType: callType === "video" ? "video" : "audio",
        });
      };

      userChannel = supabase
        .channel(`call-user-${uid}`)
        .on("broadcast", { event: "*" }, ({ payload }) => {
          const p = (payload ?? {}) as Record<string, unknown>;
          if (p.action === "incoming") {
            handleIncoming(
              String(p.senderId ?? p.callerId ?? ""),
              String(p.senderName ?? p.callerName ?? ""),
              p.callType ?? p.type
            );
          } else if (p.action === "ended" || p.action === "rejected") {
            setAlert(null);
          }
        })
        .subscribe();

      dbChannel = supabase
        .channel(`calls-inbox-${uid}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "calls" },
          (payload) => {
            const row = (payload.new ?? {}) as Record<string, unknown>;
            const calleeId = String(row.callee_id ?? row.receiver_id ?? row.target_user_id ?? "");
            const callerId = String(row.caller_id ?? row.sender_id ?? "");
            const status = String(row.status ?? "");
            if (calleeId === uid && (!status || status === "ringing")) {
              handleIncoming(callerId, String(row.caller_name ?? ""), row.call_type ?? row.type);
            }
          }
        )
        .subscribe();
    })();

    return () => {
      active = false;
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
          {alert.callType === "video" ? "مكالمة فيديو واردة..." : "مكالمة صوتية واردة..."}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const target = alert.senderId;
            const kind = alert.callType;
            setAlert(null);
            router.push(`/chat/${target}?incomingCall=${kind}`);
          }}
          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold"
        >
          رد
        </button>
        <button
          type="button"
          onClick={() => setAlert(null)}
          className="rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold"
        >
          تجاهل
        </button>
      </div>
    </div>
  );
}
