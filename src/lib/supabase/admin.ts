import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

let client: ReturnType<typeof createClient<Database>> | undefined;

/** Bypasses row level security. Only for work no user may trigger directly: ingestion, payment confirmation, rate limits. */
export function supabaseAdmin() {
  const e = env();
  return (client ??= createClient<Database>(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}
