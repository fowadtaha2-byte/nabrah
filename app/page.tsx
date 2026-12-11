"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Msg = { id: string; content: string; created_at?: string };

export default function HomePage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    supabase
      .from("messages")
      .select("id, content, created_at")
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data);
      });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!userEmail) {
      setError("يجب تسجيل الدخول أولاً لإرسال رسالة.");
      return;
    }

    const clean = text.trim();
    if (!clean) return;

    setSending(true);
    const { data, error: insertError } = await supabase
      .from("messages")
      .insert({ content: clean })
      .select("id, content, created_at")
      .single();
    setSending(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    if (data) setMessages((prev) => [...prev, data]);
    setText("");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  return (
    <main style={{ maxWidth: 520, margin: "24px auto", padding: 16, direction: "rtl", opacity: 1 }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          border: "1px solid #000",
          borderRadius: 12,
          padding: "12px 16px",
          marginBottom: 16,
          background: "#fff",
        }}
      >
        <strong>نبرة</strong>
        {userEmail ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12 }}>{userEmail}</span>
            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: "#111",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "6px 12px",
              }}
            >
              خروج
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            style={{
              background: "#111",
              color: "#fff",
              textDecoration: "none",
              borderRadius: 8,
              padding: "6px 12px",
            }}
          >
            تسجيل الدخول
          </Link>
        )}
      </header>

      <section
        style={{
          border: "1px solid #000",
          borderRadius: 12,
          padding: 16,
          background: "#fff",
        }}
      >
        <h2 style={{ marginTop: 0 }}>المحادثة المباشرة</h2>

        <div
          style={{
            minHeight: 240,
            border: "1px solid #ccc",
            borderRadius: 8,
            padding: 12,
            marginBottom: 12,
            background: "#fff",
          }}
        >
          {messages.length === 0 ? (
            <p style={{ color: "#444", margin: 0 }}>لا توجد رسائل بعد. ابدأ المحادثة الآن.</p>
          ) : (
            messages.map((m) => (
              <p key={m.id} style={{ margin: "0 0 8px", color: "#000" }}>
                {m.content}
              </p>
            ))
          )}
        </div>

        {error && (
          <p
            style={{
              background: "#fdecec",
              color: "#b42318",
              padding: 10,
              borderRadius: 8,
              marginBottom: 12,
            }}
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSend} style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={sending}
            style={{
              background: "#111",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "10px 18px",
            }}
          >
            إرسال
          </button>
          <input
            type="text"
            placeholder="اكتب رسالتك هنا..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{
              flex: 1,
              border: "1px solid #000",
              borderRadius: 8,
              padding: "10px 12px",
              color: "#000",
              background: "#fff",
            }}
          />
        </form>
      </section>
    </main>
  );
}
