"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export default function LoginPage() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    if (signup) {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password: pass, options: { data: { full_name: name.trim() } } });
      setBusy(false);
      if (error) return setErr(error.message);
      if (data.user) {
        await sb.from("profiles").upsert({ id: data.user.id, email: email.trim(), full_name: name.trim() || "مستخدم", username: `u_${data.user.id.slice(0, 5)}`, bio: "أهلاً بكم في نبرة" });
      }
      if (!data.session) return setErr("تم إنشاء الحساب، راجع بريدك للتأكيد ثم سجل الدخول.");
      router.push("/");
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pass });
    setBusy(false);
    if (error) return setErr(error.message);
    router.push("/");
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0d0b14", color: "#fff", direction: "rtl", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 380, background: "#171422", border: "1px solid #2e2547", borderRadius: 22, padding: 22 }}>
        <h1 style={{ margin: "0 0 6px", color: "#c084fc" }}>نبرة</h1>
        <p style={{ margin: "0 0 16px", color: "#a7a0bd", fontSize: 13 }}>{signup ? "إنشاء حساب جديد" : "تسجيل الدخول للمتابعة"}</p>
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 10 }}>
          {signup && <input type="text" required placeholder="الاسم الكامل" value={name} onChange={(e) => setName(e.target.value)} style={{ padding: 12, borderRadius: 12, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547" }} />}
          <input type="email" required placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: 12, borderRadius: 12, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547" }} />
          <input type="password" required placeholder="كلمة المرور" value={pass} onChange={(e) => setPass(e.target.value)} style={{ padding: 12, borderRadius: 12, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547" }} />
          <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 12, border: "none", background: "#8b3dff", color: "#fff", fontWeight: 700 }}>{busy ? "..." : signup ? "إنشاء الحساب" : "تسجيل الدخول"}</button>
        </form>
        {err && <p style={{ color: "#fda4af", fontSize: 13, marginTop: 10 }}>{err}</p>}
        <button type="button" onClick={() => setSignup(!signup)} style={{ marginTop: 14, width: "100%", padding: 10, borderRadius: 12, border: "1px solid #2e2547", background: "#1f1a30", color: "#fff" }}>{signup ? "لدي حساب بالفعل" : "إنشاء حساب جديد"}</button>
      </div>
    </main>
  );
}
