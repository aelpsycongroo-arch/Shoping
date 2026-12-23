import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-secondary text-secondary-foreground", info: "bg-accent text-accent-foreground", success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground", danger: "bg-destructive/10 text-destructive",
};
export type Tone = keyof typeof tones;

export const Badge = ({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)} {...p} />
);
export const Note = ({ tone = "neutral", className, ...p }: ComponentProps<"div"> & { tone?: Tone }) => (
  <div className={cn("rounded-md px-4 py-3 text-sm", tones[tone], className)} {...p} />
);
export const Panel = ({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn("rounded-lg border bg-card p-4 sm:p-5", className)}>
    {(title || action) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="text-lg">{title}</h2>}{action}</div>}
    {children}
  </section>
);
export const PageHead = ({ title, children, sub }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div className="space-y-1"><h1>{title}</h1>{sub && <p className="max-w-prose text-muted-foreground">{sub}</p>}</div>
    {children}
  </div>
);
export const Empty = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed px-5 py-10">
    <p className="font-medium">{title}</p>
    {children && <div className="mt-1.5 max-w-prose space-y-4 text-sm text-muted-foreground">{children}</div>}
  </div>
);
/** Label/value rows, e.g. price breakdowns. */
export const Rows = ({ rows, className }: { rows: (false | "" | null | undefined | { k: ReactNode; v: ReactNode; strong?: boolean })[]; className?: string }) => (
  <dl className={cn("divide-y text-sm", className)}>
    {rows.map((r, i) => r && (
      <div key={i} className={cn("flex items-baseline justify-between gap-6 py-2", r.strong && "text-base font-semibold")}>
        <dt className={r.strong ? "" : "text-muted-foreground"}>{r.k}</dt><dd className="num text-right break-words">{r.v}</dd>
      </div>
    ))}
  </dl>
);
export const Table = ({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) => (
  <div className={cn("overflow-x-auto rounded-lg border bg-card", className)}>
    <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top [&_th]:px-3 [&_th]:py-2.5">
      <thead className="border-b bg-muted text-left text-muted-foreground"><tr>{head.map((h, i) => <th key={i} className="font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
  </div>
);
