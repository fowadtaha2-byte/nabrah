"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "otp">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendOtpCode() {
    setErr(""); setInfo("");
    if (!email.trim()) return setErr("أدخل بريدك الإلكتروني أولاً.");
    setBusy(true);
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, data: fullName.trim() ? { full_name: fullName.trim() } : undefined },
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setOtpSent(true);
    setInfo("تم إرسال رمز التأكيد إلى بريدك الإلكتروني. أدخل الرمز أدناه.");
  }

  async function verifyOtpCode(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setInfo("");
    if (!email.trim() || !otpCode.trim()) return setErr("أدخل البريد الإلكتروني ورمز التأكيد.");
    setBusy(true);
    const { data, error } = await sb.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.trim(),
      type: "email",
    });
    setBusy(false);
    if (error) return setErr(error.message);
    if (data.user) {
      await sb.from("profiles").upsert({
        id: data.user.id,
        email: email.trim(),
        full_name: fullName.trim() || email.trim().split("@")[0],
        username: `u_${data.user.id.slice(0, 5)}`,
        bio: "أهلاً بكم في نبرة",
      });
    }
    if (sb) {
      await new Promise((res) => setTimeout(res, 350));
      const { data: sessData } = await sb.auth.getSession().catch(() => ({ data: { session: null } }));
      if (!sessData?.session) {
        await new Promise((res) => setTimeout(res, 350));
        await sb.auth.getSession().catch(() => ({ data: { session: null } }));
      }
    }
    window.location.assign("/");
    
  }

  async function handleReset() {
    setErr(""); setInfo("");
    if (!email.trim()) return setErr("أدخل بريدك الإلكتروني لاستعادة كلمة المرور.");
    setBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) setErr(error.message);
    else setInfo("تم إرسال رابط استعادة كلمة المرور إلى بريدك.");
  }
  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setInfo("");
    if (mode === "otp") return verifyOtpCode(e);

    if (mode === "signup") {
      if (!fullName.trim()) return setErr("يرجى إدخال الاسم الكامل.");
      if (password !== confirmPass) return setErr("كلمة المرور وتأكيدها غير متطابقين.");
      if (!agreed) return setErr("يرجى الموافقة على شروط الاستخدام والخصوصية.");
      setBusy(true);
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      setBusy(false);
      if (error) return setErr(error.message);
      if (data.user) {
        await sb.from("profiles").upsert({
          id: data.user.id,
          email: email.trim(),
          full_name: fullName.trim(),
          username: `u_${data.user.id.slice(0, 5)}`,
          bio: "أهلاً بكم في نبرة",
        });
      }
      if (!data.session) {
        setMode("otp");
        setInfo("تم إنشاء الحساب. أدخل رمز التأكيد المرسل إلى بريدك الإلكتروني.");
        return;
      }
      window.location.assign("/");
      return;
    }

    setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return setErr(error.message);
    window.location.assign("/");
    
  }

  return (
    <main style={{ minHeight: "100vh", background: "radial-gradient(circle at 50% 8%, #2e1557 0%, #0d0b14 68%)", color: "#fff", direction: "rtl", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 400, background: "rgba(22,18,36,0.95)", border: "1px solid #352854", borderRadius: 26, padding: 22 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 16, background: "linear-gradient(135deg,#a855f7,#6d28d9)", display: "grid", placeItems: "center", margin: "0 auto 8px", fontSize: 26, fontWeight: 900 }}>ن</div>
          <div style={{ fontSize: 22, fontWeight: 900 }}>نبرة</div>
          <h1 style={{ margin: "8px 0 2px", fontSize: 20 }}>
            {mode === "login" ? "مرحباً بك مجدداً" : mode === "signup" ? "إنشاء حساب جديد" : "تأكيد الدخول بالرمز"}
          </h1>
          <p style={{ margin: 0, fontSize: 12, color: "#aba3c4" }}>
            {mode === "login" ? "سجل الدخول للمتابعة" : mode === "signup" ? "انضم إلى مجتمع نبرة" : "أدخل رمز التحقق المرسل إلى بريدك"}
          </p>
        </div>

        <form onSubmit={handleAuth} style={{ display: "grid", gap: 10 }}>
          {mode === "signup" && (
            <input type="text" required placeholder="الاسم الكامل" value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ padding: 12, borderRadius: 14, background: "#1a1529", color: "#fff", border: "1px solid #322652" }} />
          )}

          <input type="email" required placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: 12, borderRadius: 14, background: "#1a1529", color: "#fff", border: "1px solid #322652" }} />

          {mode !== "otp" && (
            <div style={{ display: "flex", gap: 6 }}>
              <input type={showPass ? "text" : "password"} required placeholder="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} style={{ flex: 1, padding: 12, borderRadius: 14, background: "#1a1529", color: "#fff", border: "1px solid #322652" }} />
              <button type="button" onClick={() => setShowPass(!showPass)} style={{ padding: "0 12px", borderRadius: 14, background: "#231c36", color: "#d8b4fe", border: "1px solid #322652" }}>{showPass ? "إخفاء" : "إظهار"}</button>
            </div>
          )}

          {mode === "signup" && (
            <>
              <input type={showPass ? "text" : "password"} required placeholder="تأكيد كلمة المرور" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} style={{ padding: 12, borderRadius: 14, background: "#1a1529", color: "#fff", border: "1px solid #322652" }} />
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#c4bdd9" }}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span>أوافق على شروط الاستخدام والخصوصية</span>
              </label>
            </>
          )}

          {mode === "otp" && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="text" required placeholder="رمز التأكيد (OTP)" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} style={{ flex: 1, padding: 12, borderRadius: 14, background: "#1a1529", color: "#fff", border: "1px solid #322652" }} />
                <button type="button" disabled={busy} onClick={sendOtpCode} style={{ padding: "0 12px", borderRadius: 14, background: "#281f40", color: "#e9d5ff", border: "1px solid #4c357a", fontSize: 12 }}>{otpSent ? "إعادة إرسال" : "إرسال الرمز"}</button>
              </div>
            </div>
          )}

          <button type="submit" disabled={busy} style={{ padding: 13, borderRadius: 14, border: "none", background: "linear-gradient(90deg,#9333ea,#6d28d9)", color: "#fff", fontWeight: 800, marginTop: 4 }}>
            {busy ? "جاري التحقق..." : mode === "login" ? "تسجيل الدخول" : mode === "signup" ? "إنشاء الحساب" : "تأكيد الرمز والدخول"}
          </button>
        </form>

        {err && <p style={{ color: "#fda4af", background: "#3b1522", padding: 10, borderRadius: 12, fontSize: 12, marginTop: 10 }}>{err}</p>}
        {info && <p style={{ color: "#e9d5ff", background: "#271542", padding: 10, borderRadius: 12, fontSize: 12, marginTop: 10 }}>{info}</p>}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 12 }}>
          {mode === "login" && <button type="button" onClick={handleReset} style={{ background: "none", border: "none", color: "#c084fc" }}>نسيت كلمة المرور؟</button>}
          <button type="button" onClick={() => { setErr(""); setInfo(""); setMode(mode === "otp" ? "login" : "otp"); if (mode !== "otp") sendOtpCode(); }} style={{ background: "none", border: "none", color: "#a855f7", fontWeight: 700 }}>
            {mode === "otp" ? "الدخول بكلمة المرور" : "تأكيد برمز OTP"}
          </button>
        </div>

        <button type="button" onClick={() => { setErr(""); setInfo(""); setMode(mode === "signup" ? "login" : "signup"); }} style={{ marginTop: 14, width: "100%", padding: 12, borderRadius: 14, border: "1px solid #352854", background: "#1c172e", color: "#fff", fontWeight: 700 }}>
          {mode === "signup" ? "لديك حساب بالفعل؟ تسجيل الدخول" : "إنشاء حساب جديد"}
        </button>
      </div>
    </main>
  );
}
