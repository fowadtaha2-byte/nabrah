"use client";

import React, { useEffect, useState } from "react";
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

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const hash = window.location.hash || "";
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");

    if (accessToken && refreshToken) {
      supabase.auth
        .setSession({ access_token: accessToken, refresh_token: refreshToken })
        .finally(() => setReady(true));
    } else {
      queueMicrotask(() => setReady(true));
    }
  }, []);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (password.length < 6) {
      setError("يجب أن تكون كلمة المرور 6 أحرف على الأقل.");
      return;
    }

    if (password !== confirmPassword) {
      setError("كلمة المرور وتأكيد كلمة المرور غير متطابقين.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message || "تعذر تحديث كلمة المرور.");
        return;
      }

      setInfo("تم تحديث كلمة المرور بنجاح. جاري تحويلك لتسجيل الدخول...");
      setTimeout(() => {
        router.push("/login");
        router.refresh();
      }, 1200);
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
          <Link href="/login" className="hover:text-white transition">
            ← تسجيل الدخول
          </Link>
        </div>

        <h1 className="text-xl font-bold text-center mb-2">تعيين كلمة مرور جديدة</h1>
        <p className="text-xs text-white/65 text-center mb-6">
          {ready ? "أدخل كلمة المرور الجديدة لحسابك" : "جاري التحقق من الرابط..."}
        </p>

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور الجديدة"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 pl-16 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-purple-200 hover:text-white"
            >
              {showPassword ? "إخفاء" : "معاينة"}
            </button>
          </div>

          <input
            type={showPassword ? "text" : "password"}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="تأكيد كلمة المرور الجديدة"
            className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
          />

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
            className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 disabled:opacity-60 py-3.5 text-sm font-bold text-white transition"
          >
            {loading ? "جاري الحفظ..." : "حفظ كلمة المرور"}
          </button>
        </form>
      </div>
    </div>
  );
}
