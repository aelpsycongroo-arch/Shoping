import "server-only";
import type { z } from "zod";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { AnthropicProvider } from "./anthropic";

export type Effort = "low" | "medium" | "high";
export type LlmImage = { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };
export type StructuredRequest<T> = { system: string; prompt: string; schema: z.ZodType<T>; images?: LlmImage[]; effort?: Effort; maxTokens?: number };
export type Usage = { input: number; output: number };
export type StructuredResult<T> = { data: T; usage: Usage };

/** Everything the app needs from a model: text and images in, schema-checked data out. Add a provider by implementing this. */
export interface LlmProvider {
  readonly model: string;
  structured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>>;
}

export type AiSettings = { enabled: boolean; model: string | null; effort: Effort; max_candidates: number; daily_limit: number };
const defaults: AiSettings = { enabled: true, model: null, effort: "medium", max_candidates: 8, daily_limit: 20 };

export async function aiSettings(): Promise<AiSettings> {
  const { data } = await supabaseAdmin().from("admin_settings").select("value").eq("key", "ai").maybeSingle();
  return { ...defaults, ...(data?.value as Partial<AiSettings> | undefined) };
}

export const aiConfigured = () => Boolean(env().ANTHROPIC_API_KEY);

export async function llm(settings?: AiSettings): Promise<LlmProvider> {
  const s = settings ?? (await aiSettings());
  const e = env();
  if (!s.enabled || !e.ANTHROPIC_API_KEY) throw new AppError("ai_unavailable");
  switch (e.AI_PROVIDER) {
    case "anthropic": return new AnthropicProvider(e.ANTHROPIC_API_KEY, s.model || e.AI_MODEL);
  }
}
