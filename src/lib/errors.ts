/** An expected failure with a code the UI can translate (`error.<code>`). */
export class AppError extends Error {
  constructor(public readonly code: string, options?: ErrorOptions) {
    super(code, options);
    this.name = "AppError";
  }
}

/** Database functions raise short snake_case codes; anything else is an internal error. */
export function errorCode(e: unknown): string {
  if (e instanceof AppError) return e.code;
  const pg = e as { message?: string; code?: string } | null;
  if (pg?.code === "P0001" && /^[a-z_]{3,40}$/.test(pg.message ?? "")) return pg.message!;
  if (pg?.code === "23514" || pg?.code === "22P02") return "invalid_input";
  if (pg?.code === "23505") return "duplicate";
  if (pg?.code === "23503") return "in_use";
  if (pg?.code === "42501") return "forbidden";
  return "unexpected";
}

/** Structured log line; Vercel and most log tools index JSON. Never pass customer data in `context`. */
export function logError(scope: string, e: unknown, context: Record<string, unknown> = {}) {
  const err = e instanceof Error ? { name: e.name, message: e.message, stack: e.stack } : { message: JSON.stringify(e) };
  console.error(JSON.stringify({ level: "error", scope, ...context, err }));
}

/** Throws a Supabase error so callers can use a single try/catch. */
export function unwrap<T>(r: { data: T; error: unknown }): NonNullable<T> {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
}
