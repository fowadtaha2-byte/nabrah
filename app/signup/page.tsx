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

export default function SignupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [grandfatherName, setGrandfatherName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");

    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanUsername = username.trim().replace(/^@+/, "");
    const cleanFirstName = firstName.trim();
    const cleanGrandfatherName = grandfatherName.trim();

    if (!cleanEmail || !cleanPhone || !cleanUsername || !cleanFirstName || !cleanGrandfatherName) {
      setError("يرجى تعبئة جميع الحقول المطلوبة.");
      return;
    }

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
      const fullName = `${cleanFirstName} ${cleanGrandfatherName}`.trim();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            phone: cleanPhone,
            username: cleanUsername,
            first_name: cleanFirstName,
            grandfather_name: cleanGrandfatherName,
            full_name: fullName,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message || "تعذر إنشاء الحساب.");
        return;
      }

      const userId = data.user?.id;
      if (userId) {
        const { error: profileError } = await supabase.from("profiles").upsert(
          {
            id: userId,
            email: cleanEmail,
            phone: cleanPhone,
            username: cleanUsername,
            first_name: cleanFirstName,
            grandfather_name: cleanGrandfatherName,
            full_name: fullName,
          },
          { onConflict: "id" }
        );

        if (profileError) {
          console.warn("Profile upsert warning:", profileError.message);
        }
      }

      if (data.session) {
        router.push("/");
        router.refresh();
      } else {
        setInfo("تم إنشاء الحساب بنجاح. تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجل الدخول.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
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

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-fuchsia-600 flex items-center justify-center text-xl font-extrabold shadow-lg mb-3">
            N
          </div>
          <h1 className="text-2xl font-bold">إنشاء حساب جديد</h1>
          <p className="text-xs text-white/65 mt-1">أدخل بياناتك لإكمال التسجيل في نبرة</p>
        </div>

        <form onSubmit={handleSignup} className="space-y-3.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="البريد الإلكتروني"
            autoComplete="email"
            className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
          />

          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="رقم الهاتف (مثال: 05xxxxxxxx)"
            autoComplete="tel"
            className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
          />

          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="اسم المستخدم"
            autoComplete="username"
            className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="الاسم"
              autoComplete="given-name"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />

            <input
              type="text"
              required
              value={grandfatherName}
              onChange={(e) => setGrandfatherName(e.target.value)}
              placeholder="اسم الجد"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />
          </div>

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور"
              autoComplete="new-password"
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

          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="تأكيد كلمة المرور"
              autoComplete="new-password"
              className="w-full rounded-2xl border border-white/15 bg-[#1d152d] px-4 py-3 pl-16 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-purple-400 transition"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-purple-200 hover:text-white"
            >
              {showConfirmPassword ? "إخفاء" : "معاينة"}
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
            {loading ? "جاري إنشاء الحساب..." : "إنشاء حساب"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-center text-xs text-white/70">
          لديك حساب بالفعل؟{" "}
          <Link href="/login" className="text-purple-300 font-semibold hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}
