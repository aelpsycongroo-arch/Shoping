import "server-only";
import { ProviderError } from "./types";

type Options = { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string; timeoutMs?: number; /** Only for calls that are safe to repeat. */ retry?: boolean };

export async function fetchJson(provider: string, url: string, o: Options = {}): Promise<unknown> {
  const attempts = o.retry ? 2 : 1;
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, {
        method: o.method ?? "GET", headers: o.headers, body: o.body, cache: "no-store", redirect: "error",
        signal: AbortSignal.timeout(o.timeoutMs ?? 12_000),
      });
      const text = await res.text();
      if (!res.ok) throw new ProviderError(provider, `HTTP ${res.status}`, res.status >= 500 || res.status === 429);
      try { return JSON.parse(text); } catch { throw new ProviderError(provider, "response was not JSON"); }
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(provider, (e as Error).name === "TimeoutError" ? "timed out" : "network error", true, { cause: e });
      if (!err.retryable || i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}
