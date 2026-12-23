import { cn } from "@/lib/utils";

export type Stop = { label: string; detail?: string | null; state?: "done" | "current" | "todo" };

/** The journey from seller to Ulaanbaatar. Used by the guide and by order tracking. Horizontal on wide screens, vertical on phones. */
export function RouteLine({ stops, className }: { stops: Stop[]; className?: string }) {
  return (
    <ol className={cn("grid md:auto-cols-fr md:grid-flow-col", className)}>
      {stops.map((s, i) => {
        const state = s.state ?? "todo";
        const last = i === stops.length - 1;
        return (
          <li key={i} aria-current={state === "current" ? "step" : undefined} className="relative flex gap-3 pb-5 last:pb-0 md:block md:pr-4 md:pb-0">
            {!last && <span aria-hidden className={cn("absolute top-3 bottom-[-0.75rem] left-[7px] w-0.5 md:top-[7px] md:right-0 md:bottom-auto md:left-2 md:h-0.5 md:w-auto", state === "done" ? "bg-primary" : "bg-border")} />}
            <span aria-hidden className={cn("relative mt-1 size-4 shrink-0 rounded-full border-2 md:mt-0 md:block", state === "todo" ? "border-input bg-card" : "border-primary bg-primary", state === "current" && "ring-4 ring-primary/20")} />
            <span className="block md:mt-3">
              <span className={cn("block text-sm font-medium", state === "todo" && s.state && "font-normal text-muted-foreground")}>{s.label}</span>
              {s.detail && <span className="num block text-sm text-muted-foreground">{s.detail}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
