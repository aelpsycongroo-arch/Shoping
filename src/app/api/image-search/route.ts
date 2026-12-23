import { z } from "zod";
import { aiConfigured } from "@/lib/ai/provider";
import { describeImage } from "@/lib/ai/query";
import { actionUser } from "@/lib/auth";
import { AppError, errorCode, logError } from "@/lib/errors";
import { enabledMarketplaces, searchMarketplacesByImage } from "@/lib/marketplace/service";
import { MARKETPLACES } from "@/lib/marketplace/types";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;
const body = z.object({ image: z.string().min(100).max(3_000_000).regex(/^\/9j\/[A-Za-z0-9+/]+=*$/), marketplaces: z.array(z.enum(MARKETPLACES)).max(4).default([]) });

/** Visual search where a provider offers it, plus a described search phrase from the model. The photo is not stored. */
export async function POST(req: Request) {
  try {
    const user = await actionUser();
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError("image_unreadable");
    await rateLimit("image", user.id, 30, 86_400);
    const enabled = await enabledMarketplaces();
    const markets = parsed.data.marketplaces.length ? enabled.filter((m) => parsed.data.marketplaces.includes(m)) : enabled;
    const image = { base64: parsed.data.image, mediaType: "image/jpeg" as const };
    const [visual, terms] = await Promise.all([
      searchMarketplacesByImage(markets, image),
      aiConfigured() ? describeImage(image).catch((e) => { logError("api.image.describe", e); return null; }) : null,
    ]);
    if (!visual.productIds.length && !terms) throw new AppError("image_search_unavailable");
    return Response.json({ query: terms?.zh ?? "", ids: visual.productIds.slice(0, 40) });
  } catch (e) {
    const code = errorCode(e);
    if (code === "unexpected") logError("api.image", e);
    return Response.json({ error: code }, { status: code === "sign_in_required" ? 401 : code === "rate_limited" ? 429 : code === "unexpected" ? 500 : 400 });
  }
}
