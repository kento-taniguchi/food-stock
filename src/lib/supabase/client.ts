import { createBrowserClient } from "@supabase/ssr";

// ブラウザ側（Client Component）から Supabase を使うための入口。
// 使えるのは公開用キーだけ。どのデータが見られるかはデータベース側の RLS で決まる。
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
