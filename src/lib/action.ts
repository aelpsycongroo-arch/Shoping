import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError, errorCode, logError } from "@/lib/errors";

/** `done` is a message key shown as a toast; `error` maps to `error.<code>`. `at` makes every result distinct. */
export type ActionState = { at: number; done?: string; error?: string } | null;

export function parseForm<S extends z.ZodType>(schema: S, fd: FormData): z.infer<S> {
  const obj: Record<string, unknown> = {};
  for (const k of new Set(fd.keys())) {
    if (k.startsWith("$")) continue;
    const all = fd.getAll(k);
    obj[k] = k.endsWith("[]") ? all : all[all.length - 1];
  }
  const r = schema.safeParse(obj);
  if (!r.success) throw new AppError("invalid_input", { cause: r.error });
  return r.data;
}

/** Runs a server action body: expected failures become codes, unexpected ones are logged and hidden. */
export async function run(scope: string, body: () => Promise<string | void>): Promise<ActionState> {
  try {
    return { at: Date.now(), done: (await body()) ?? undefined };
  } catch (e) {
    unstable_rethrow(e); // redirect() and notFound() work by throwing
    const error = errorCode(e);
    if (error === "unexpected") logError(scope, e);
    return { at: Date.now(), error };
  }
}
