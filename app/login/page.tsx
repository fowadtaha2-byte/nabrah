"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const res = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (res.error) {
      setMessage(res.error.message);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main style={{ maxWidth: 420, margin: "40px auto", padding: 20, direction: "rtl" }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>
        {isSignUp ? "إنشاء حساب في نبرة" : "تسجيل الدخول إلى نبرة"}
      </h1>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <input
          type="email"
          required
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ padding: 10, border: "1px solid #ccc", borderRadius: 6 }}
        />
        <input
          type="password"
          required
          placeholder="كلمة المرور"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ padding: 10, border: "1px solid #ccc", borderRadius: 6 }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{ padding: 12, background: "#000", color: "#fff", borderRadius: 6 }}
        >
          {loading ? "جاري التنفيذ..." : isSignUp ? "إنشاء الحساب" : "دخول"}
        </button>
      </form>

      {message && <p style={{ color: "crimson", marginTop: 12 }}>{message}</p>}

      <button
        type="button"
        onClick={() => setIsSignUp(!isSignUp)}
        style={{ marginTop: 16, background: "none", border: "none", textDecoration: "underline" }}
      >
        {isSignUp ? "لدي حساب بالفعل؟ سجل الدخول" : "ليس لديك حساب؟ أنشئ حساباً جديداً"}
      </button>
    </main>
  );
}
