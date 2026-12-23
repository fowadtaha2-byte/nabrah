"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(raw?: string | null): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function resolveLoginEmail(value: string): Promise<string> {
    const clean = value.trim();
    if (clean.includes("@")) return clean;

    const normalizedPhone = clean.replace(/\s+/g, "");
    const { data } = await supabase
      .from("profiles")
      .select("email, username, phone")
      .or(`username.eq.${clean},phone.eq.${normalizedPhone}`)
      .limit(1)
      .maybeSingle();

    if (data?.email) return data.email;
    return clean;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!identifier.trim() || !password) {
      setError("يرجى إدخال اسم المستخدم أو البريد الإلكتروني أو رقم الجوال وكلمة المرور.");
      return;
    }

    setLoading(true);
    try {
      const targetEmail = await resolveLoginEmail(identifier);

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message || "تعذر تسجيل الدخول، تحقق من البيانات.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword() {
    setError("");
    setInfo("");
    const targetEmail = await resolveLoginEmail(identifier);
    if (!targetEmail.includes("@")) {
      setError("اكتب البريد الإلكتروني أولاً لإرسال رابط استعادة كلمة المرور.");
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message);
      } else {
        setInfo("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-b from-[#2b1055] via-[#120b1f] to-[#09060f] text-white"
    >
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#140e1f]/95 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6 text-sm text-white/70">
          <span className="font-bold tracking-wider text-purple-300">NABRA</span>
          <Link href="/" className="hover:text-white transition">
            العودة ←
          </Link>
        </div>

        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-fuchsia-600 flex items-center justify-center text-2xl font-extrabold shadow-lg mb-3">
            N
          </div>
          <h1 className="text-2xl font-bold tracking-wide">NABRA</h1>
          <p className="text-sm text-white/65 mt-1">تسجيل الدخول</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="اسم المستخدم أو البريد الإلكتروني أو رقم الجوال"
              autoComplete="username"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3.5 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />
          </div>

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور"
              autoComplete="current-password"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3.5 pl-12 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/60 hover:text-white"
              aria-label="إظهار أو إخفاء كلمة المرور"
            >
              {showPassword ? "إخفاء" : "إظهار"}
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {info && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-200">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 disabled:opacity-60 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-900/40 transition"
          >
            {loading ? "جاري الدخول..." : "تسجيل الدخول"}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={handleResetPassword}
            disabled={loading}
            className="text-xs text-white/70 hover:text-purple-300 transition"
          >
            هل نسيت كلمة المرور؟
          </button>
        </div>

        <div className="mt-8 pt-5 border-t border-white/10 text-center">
          <Link
            href="/signup"
            className="inline-block w-full rounded-2xl border border-purple-400/40 py-3 text-sm font-semibold text-purple-200 hover:bg-purple-500/10 transition"
          >
            إنشاء حساب جديد
          </Link>
        </div>
      </div>
    </div>
  );
}
