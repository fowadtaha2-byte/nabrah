"use client";



function normalizeSupabaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? "").trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, "");
  if (!cleaned) return "";
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned.replace(/^\.+/, "")}`;
  return withProtocol.replace(/^(https?:\/\/)\.+/, "$1");
}

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Lock, Mail, Eye, EyeOff, KeyRound, ArrowRight } from "lucide-react";

function getSupabase() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "otp">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = getSupabase();
    if (!supabase) {
      setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push("/");
        router.refresh();
      } else {
        const { error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;
        setMessage("تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيد التفعيل.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء المصادقة.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = getSupabase();
    if (!supabase) {
      setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة.");
      return;
    }

    setLoading(true);
    try {
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
      });
      if (otpErr) throw otpErr;
      setOtpSent(true);
      setMessage("تم إرسال رمز التحقق إلى بريدك الإلكتروني.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "تعذر إرسال الرمز.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = getSupabase();
    if (!supabase) {
      setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة.");
      return;
    }

    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "email",
      });
      if (verifyErr) throw verifyErr;
      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "رمز التحقق غير صحيح.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github" | "apple") {
    setError(null);
    const supabase = getSupabase();
    if (!supabase) {
      setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة.");
      return;
    }
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (oauthErr) setError(oauthErr.message);
  }

  return (
    <main className="min-h-dvh w-full overflow-y-auto bg-[radial-gradient(circle_at_top,#3b1675_0%,#09080f_58%)] px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#14121d]/90 p-6 shadow-2xl shadow-purple-950/40 backdrop-blur-md space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-1.5 text-xs text-[#9c96b3] hover:text-white transition"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة</span>
          </button>
          <span className="text-xs text-violet-300 font-medium">NABRA</span>
        </div>

        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 text-3xl font-black text-white shadow-lg shadow-purple-700/40">
            N
          </div>
          <h1 className="text-2xl font-bold tracking-wide text-white">NABRA</h1>
          <p className="text-sm text-[#9c96b3]">مرحباً بك في نبرة</p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#09080f] p-1 border border-white/10 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-xl py-2 font-medium transition ${
              mode === "login"
                ? "bg-violet-600 text-white"
                : "text-[#9c96b3] hover:text-white"
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-xl py-2 font-medium transition ${
              mode === "signup"
                ? "bg-violet-600 text-white"
                : "text-[#9c96b3] hover:text-white"
            }`}
          >
            حساب جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("otp");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-xl py-2 font-medium transition ${
              mode === "otp"
                ? "bg-violet-600 text-white"
                : "text-[#9c96b3] hover:text-white"
            }`}
          >
            رمز OTP
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {message}
          </div>
        )}

        {mode !== "otp" ? (
          <form onSubmit={handlePasswordAuth} className="space-y-3.5">
            <label className="block relative">
              <Mail className="h-4 w-4 text-[#9c96b3] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="البريد الإلكتروني"
                className="w-full rounded-2xl border border-white/10 bg-[#0d0b14] pr-10 pl-4 py-3 text-sm text-white placeholder:text-[#787290] focus:border-violet-500 focus:outline-none"
              />
            </label>

            <label className="block relative">
              <Lock className="h-4 w-4 text-[#9c96b3] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور"
                className="w-full rounded-2xl border border-white/10 bg-[#0d0b14] pr-10 pl-11 py-3 text-sm text-white placeholder:text-[#787290] focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="إظهار كلمة المرور"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9c96b3] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-700 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:opacity-95 disabled:opacity-50 transition"
            >
              {loading
                ? "جاري التنفيذ..."
                : mode === "login"
                ? "تسجيل الدخول"
                : "إنشاء حساب جديد"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
            className="space-y-3.5"
          >
            <label className="block relative">
              <Mail className="h-4 w-4 text-[#9c96b3] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="البريد الإلكتروني لاستلام الرمز"
                className="w-full rounded-2xl border border-white/10 bg-[#0d0b14] pr-10 pl-4 py-3 text-sm text-white placeholder:text-[#787290] focus:border-violet-500 focus:outline-none"
              />
            </label>

            {otpSent && (
              <label className="block relative">
                <KeyRound className="h-4 w-4 text-[#9c96b3] absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="أدخل رمز التحقق (OTP)"
                  className="w-full rounded-2xl border border-white/10 bg-[#0d0b14] pr-10 pl-4 py-3 text-sm text-white placeholder:text-[#787290] focus:border-violet-500 focus:outline-none"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-700 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:opacity-95 disabled:opacity-50 transition"
            >
              {loading
                ? "جاري الإرسال..."
                : otpSent
                ? "تأكيد الرمز والدخول"
                : "إرسال الرمز"}
            </button>
          </form>
        )}

        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-3 text-xs text-[#787290]">
            <span className="h-px flex-1 bg-white/10" />
            <span>أو المتابعة عبر</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {(["google", "github", "apple"] as const).map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() => handleOAuth(provider)}
                className="rounded-2xl border border-white/10 bg-[#0d0b14] py-2.5 text-xs font-medium text-white hover:border-violet-500/60 transition uppercase"
              >
                {provider}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
