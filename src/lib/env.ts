import "server-only";
import { z } from "zod";

const opt = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const optUrl = z.preprocess((v) => (v === "" ? undefined : v), z.url({ protocol: /^https?$/ }).optional());

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  AI_PROVIDER: z.preprocess((v) => v || "anthropic", z.enum(["anthropic"])),
  ANTHROPIC_API_KEY: opt,
  AI_MODEL: z.preprocess((v) => v || "claude-opus-5-6", z.string()),
  ALI1688_APP_KEY: opt, ALI1688_APP_SECRET: opt, ALI1688_ACCESS_TOKEN: opt,
  PDD_CLIENT_ID: opt, PDD_CLIENT_SECRET: opt, PDD_PID: opt,
  GATEWAY_TAOBAO_URL: optUrl, GATEWAY_TAOBAO_KEY: opt,
  GATEWAY_PINDUODUO_URL: optUrl, GATEWAY_PINDUODUO_KEY: opt,
  GATEWAY_1688_URL: optUrl, GATEWAY_1688_KEY: opt,
  GATEWAY_ALIBABA_URL: optUrl, GATEWAY_ALIBABA_KEY: opt,
  GATEWAY_PURCHASING: z.preprocess((v) => v ?? "", z.string().transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean))),
  QPAY_BASE_URL: optUrl, QPAY_USERNAME: opt, QPAY_PASSWORD: opt, QPAY_INVOICE_CODE: opt,
  PAYMENT_CALLBACK_SECRET: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(32).optional()),
  CRON_SECRET: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(16).optional()),
});

let cached: z.infer<typeof schema> | undefined;

/** Validated on first use, so a missing variable fails with its name instead of a vague runtime error. */
export function env() {
  if (cached) return cached;
  const r = schema.safeParse(process.env);
  if (!r.success) throw new Error(`Invalid environment: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  return (cached = r.data);
}
