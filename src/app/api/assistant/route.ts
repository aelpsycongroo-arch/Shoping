import { z } from "zod";
import { runAssistant } from "@/lib/ai/assistant";
import { aiSettings } from "@/lib/ai/provider";
import { actionUser } from "@/lib/auth";
import { getPricing } from "@/lib/catalogue";
import { AppError, errorCode, logError } from "@/lib/errors";
import { getLocale } from "@/lib/i18n/server";
import { MARKETPLACES } from "@/lib/marketplace/types";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 300;
const body = z.object({ query: z.string().trim().min(2).max(1000), marketplaces: z.array(z.enum(MARKETPLACES)).max(4).default([]) });

/** Streams newline-delimited JSON: {stage}… then {id} or {error}. */
export async function POST(req: Request) {
  // Anything read from cookies must happen before the stream starts.
  let start: () => Promise<string>;
  let send: (o: object) => void = () => {};
  try {
    const user = await actionUser();
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError("invalid_input");
    const [locale, pricing, settings] = await Promise.all([getLocale(), getPricing(), aiSettings()]);
    await rateLimit("assistant", user.id, settings.daily_limit, 86_400);
    start = () => runAssistant({ userId: user.id, query: parsed.data.query, locale, pricing, marketplaces: parsed.data.marketplaces, onStage: (stage) => send({ stage }) });
  } catch (e) {
    const code = errorCode(e);
    if (code === "unexpected") logError("api.assistant", e);
    return new Response(JSON.stringify({ error: code }) + "\n", { status: code === "sign_in_required" ? 401 : code === "rate_limited" ? 429 : code === "invalid_input" ? 400 : 500 });
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      // If the browser leaves, the work still finishes and is saved to the person's history.
      send = (o) => { try { ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* reader is gone */ } };
      try { send({ id: await start() }); } catch (e) {
        const code = errorCode(e);
        if (code === "unexpected") logError("api.assistant", e);
        send({ error: code });
      }
      try { ctrl.close(); } catch { /* reader is gone */ }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
