import { z } from "zod";

export const CATEGORY_IDS = ["electronics", "computers", "fashion", "shoes_bags", "home", "kids", "beauty", "auto", "outdoor", "tools"] as const;

export const intentSchema = z.object({
  kind: z.enum(["shopping", "not_shopping"]),
  clarification: z.string().nullable().describe("One short question in the user's language, only if searching would be pointless without the answer. Otherwise null."),
  summary: z.string().describe("The need restated in one sentence, in the user's language."),
  budget_mnt: z.number().nullable().describe("Total budget in MNT if the user stated one, else null."),
  requirements: z.array(z.string()).describe("Concrete requirements, in the user's language."),
  components: z.array(z.object({
    key: z.string().describe("Short latin id such as cpu or motherboard."),
    label: z.string().describe("Name in the user's language."),
    query_zh: z.string().describe("Search phrase in simplified Chinese as a Chinese shopper would type it."),
    query_en: z.string(),
    category_id: z.enum(CATEGORY_IDS).nullable(),
  })).describe("One entry per separate product to buy, at most 4."),
});
export type Intent = z.infer<typeof intentSchema>;

const localized = z.object({ mn: z.string(), en: z.string(), zh: z.string() });
export type Localized = z.infer<typeof localized>;

export const COMPLAINT_TYPES = ["looks_different", "poor_material", "wrong_size", "short_lifespan", "missing_parts", "fake_specs", "poor_packaging", "not_authentic", "slow_shipping", "bad_service", "other"] as const;
export const reviewModelSchema = z.object({
  summary: localized.describe("Two or three sentences on what buyers say overall."),
  positives: z.array(z.object({ text: localized, review_numbers: z.array(z.number().int()) })),
  complaints: z.array(z.object({ type: z.enum(COMPLAINT_TYPES), text: localized, review_numbers: z.array(z.number().int()) })),
});

/** What we store: the model's findings after code has checked and counted the citations. */
export type ReviewAnalysis = {
  summary: Localized;
  positives: { text: Localized; mentions: number }[];
  complaints: { type: (typeof COMPLAINT_TYPES)[number]; text: Localized; mentions: number; recurring: boolean }[];
};

export const PICKS = ["best_overall", "best_budget", "best_quality"] as const;
export type PickKind = (typeof PICKS)[number];

export const rankingSchema = z.object({
  picks: z.array(z.object({
    kind: z.enum(PICKS),
    product_refs: z.array(z.string()).describe("Refs from the candidate list: exactly one per component."),
    why: z.string().describe("Why this suits the request, using only the candidate data."),
    facts: z.array(z.string()).describe("Requirements the listing data shows are met."),
    assumptions: z.array(z.string()).describe("Things that matter but the data does not confirm."),
    problems: z.array(z.string()).describe("Risks, including complaints found in reviews."),
    compatibility: z.object({
      status: z.enum(["compatible", "incompatible", "unknown", "not_applicable"]),
      note: z.string().nullable(),
    }),
  })),
  note: z.string().nullable().describe("Anything the user should know about the whole result, such as nothing fitting the budget. Null if nothing."),
});

export type Pick = Omit<z.infer<typeof rankingSchema>["picks"][number], "product_refs"> & { product_ids: string[]; over_budget: boolean };
export type SourceNote = { marketplace: string; state: "ok" | "not_connected" | "failed" };
export type AssistantResult = {
  summary: string;
  clarification: string | null;
  requirements: string[];
  budget_mnt: number | null;
  components: { key: string; label: string }[];
  picks: Pick[];
  note: string | null;
  sources: SourceNote[];
  considered: number;
};

export const translationSchema = z.object({ items: z.array(z.object({ ref: z.string(), text: z.string() })) });
