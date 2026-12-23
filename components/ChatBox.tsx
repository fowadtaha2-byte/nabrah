"use client";



function normalizeSupabaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? "").trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, "");
  if (!cleaned) return "";
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned.replace(/^\.+/, "")}`;
  return withProtocol.replace(/^(https?:\/\/)\.+/, "$1");
}

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type Message = {
  id: string;
  sender_id: string;
  sender_name: string | null;
  content: string;
  created_at: string;
};

export default function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  const supabase = useMemo(() => {
    if (!supabaseUrl || !supabaseAnonKey) return null;
    try {
      return createClient(supabaseUrl, supabaseAnonKey);
    } catch {
      return null;
    }
  }, [supabaseUrl, supabaseAnonKey]);

  useEffect(() => {
    if (!supabase) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    const initChat = async () => {
      const { data: initialMessages, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });

      if (!error && initialMessages) {
        setMessages(initialMessages);
      }

      channel = supabase
        .channel("nabrah-messages-room")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          (payload) => {
            const newMsg = payload.new as Message;
            setMessages((prev) =>
              prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
            );
          }
        )
        .subscribe();
    };

    initChat();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [supabase]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!supabase) return;

    const cleanText = text.trim();
    if (!cleanText) return;

    setSending(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setErrorMsg("يجب تسجيل الدخول أولاً لإرسال رسالة.");
      setSending(false);
      return;
    }

    const displayName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      "مستخدم";

    const { error } = await supabase.from("messages").insert({
      sender_id: user.id,
      sender_name: displayName,
      content: cleanText,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setText("");
    }

    setSending(false);
  };

  return (
    <div dir="rtl" className="max-w-xl mx-auto p-4 border rounded-xl bg-white space-y-4">
      <h2 className="text-lg font-bold">المحادثة المباشرة</h2>

      <div className="h-72 overflow-y-auto border rounded-lg p-3 space-y-2 bg-gray-50">
        {messages.length === 0 ? (
          <p className="text-sm text-gray-500">لا توجد رسائل بعد. ابدأ المحادثة الآن.</p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="p-2 rounded-lg bg-white border text-sm">
              <div className="font-semibold text-gray-800">
                {msg.sender_name || "مستخدم"}
              </div>
              <div className="text-gray-700 mt-1 break-words">{msg.content}</div>
            </div>
          ))
        )}
      </div>

      {errorMsg && (
        <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{errorMsg}</div>
      )}

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="اكتب رسالتك هنا..."
          className="flex-1 border rounded-lg px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={sending}
          className="px-4 py-2 rounded-lg bg-black text-white text-sm disabled:opacity-50"
        >
          {sending ? "جارٍ الإرسال..." : "إرسال"}
        </button>
      </form>
    </div>
  );
}
