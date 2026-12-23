import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AppError, logError } from "@/lib/errors";
import type { LlmProvider, StructuredRequest, StructuredResult } from "./provider";

export class AnthropicProvider implements LlmProvider {
  private readonly client: Anthropic;
  constructor(apiKey: string, readonly model: string) {
    this.client = new Anthropic({ apiKey, timeout: 180_000 });
  }

  async structured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>> {
    const usage = { input: 0, output: 0 };
    // A schema failure can succeed when sent again, so allow one more try.
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await this.client.beta.messages.parse({
          model: this.model,
          max_tokens: req.maxTokens ?? 16_000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: req.system,
          output_config: { effort: req.effort ?? "medium", format: betaZodOutputFormat(req.schema) },
          messages: [{
            role: "user",
            content: [
              ...(req.images ?? []).map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.mediaType, data: i.base64 } })),
              { type: "text" as const, text: req.prompt },
            ],
          }],
        });
        usage.input += res.usage.input_tokens;
        usage.output += res.usage.output_tokens;
        if (res.stop_reason === "refusal") throw new AppError("ai_declined");
        if (res.stop_reason === "end_turn" && res.parsed_output != null) return { data: req.schema.parse(res.parsed_output), usage };
        throw new Error(`no usable output (${res.stop_reason})`);
      } catch (e) {
        if (e instanceof AppError) throw e;
        if (e instanceof Anthropic.RateLimitError) throw new AppError("ai_busy", { cause: e });
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
          logError("ai.auth", e);
          throw new AppError("ai_unavailable", { cause: e });
        }
        // The SDK has already retried connection and server errors.
        if (e instanceof Anthropic.APIConnectionError || (e instanceof Anthropic.APIError && typeof e.status === "number") || attempt >= 2) {
          logError("ai.request", e, { model: this.model });
          throw new AppError("ai_failed", { cause: e });
        }
      }
    }
  }
}
