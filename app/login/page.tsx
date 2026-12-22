'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';


function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  async function handleOtpLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setMessage('إعدادات Supabase غير مكتملة.');
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({ email });
    setMessage(error ? error.message : 'تم إرسال رمز التحقق إلى بريدك.');
  }

  return (
    <main>
      <form onSubmit={handleOtpLogin}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit">إرسال الرمز</button>
      </form>
      {message && <p>{message}</p>}
      <button type="button" onClick={() => router.push('/')}>
        العودة
      </button>
    </main>
  );
}
