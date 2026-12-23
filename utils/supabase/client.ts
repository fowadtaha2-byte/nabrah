import { createBrowserClient } from "@supabase/ssr";

function normalizeSupabaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .replace(/\/+$/, "");

  if (!cleaned) return "";

  const withProtocol = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : `https://${cleaned.replace(/^\.+/, "")}`;

  return withProtocol.replace(/^(https?:\/\/)\.+/, "$1");
}

export function createClient() {
  const supabaseUrl = normalizeSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "");

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
