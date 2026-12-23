import "server-only";
import { headers } from "next/headers";
import { AppError } from "@/lib/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function rateLimit(scope: string, subject: string, limit: number, windowSeconds: number) {
  const { data, error } = await supabaseAdmin().rpc("consume_rate_limit", {
    p_key: `${scope}:${subject}`, p_limit: limit, p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  if (!data) throw new AppError("rate_limited");
}

/** Vercel sets x-forwarded-for itself, so clients cannot spoof the first entry there. */
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
