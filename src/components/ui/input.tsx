import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const field = "w-full rounded-md border border-input bg-card text-base sm:text-sm placeholder:text-muted-foreground disabled:opacity-55 aria-invalid:border-destructive";

export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(field, "h-11 px-3 sm:h-10", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "min-h-24 px-3 py-2", className)} {...p} />;
export const Select = ({ className, children, ...p }: ComponentProps<"select">) => (
  <span className="relative block">
    <select className={cn(field, "h-11 appearance-none pr-9 pl-3 sm:h-10", className)} {...p}>{children}</select>
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
  </span>
);

/** Label, control and hint wired together by wrapping, so no ids are needed. */
export const Field = ({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) => (
  <label className={cn("block cursor-default space-y-1.5", className)}>
    <span className="block text-sm font-medium">{label}</span>
    {children}
    {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
  </label>
);
export const Check = ({ label, className, ...p }: ComponentProps<"input"> & { label: ReactNode }) => (
  <label className={cn("flex min-h-11 items-center gap-2.5 text-sm sm:min-h-9", className)}>
    <input type="checkbox" className="size-4.5 shrink-0 accent-primary" {...p} />
    <span>{label}</span>
  </label>
);
