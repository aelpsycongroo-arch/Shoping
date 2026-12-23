"use client";
import { LoaderCircle } from "lucide-react";
import { useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Note } from "@/components/ui/misc";
import { useErrorText, useT } from "@/lib/i18n/client";
import type { ActionState } from "@/lib/action";
import type { Key } from "@/lib/i18n/messages";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Any server action as a form: pending state, translated errors, success toast. Typed values survive a failed submit. */
export function ActionForm({ action, children, className, confirm, reset }: { action: Action; children: ReactNode; className?: string; confirm?: string; reset?: boolean }) {
  const [state, dispatch] = useActionState(action, null);
  const t = useT();
  const errorText = useErrorText();
  const ref = useRef<HTMLFormElement>(null);
  const kept = useRef<FormData>(null);
  useEffect(() => {
    if (state?.done) { toast.success(t(state.done as Key)); if (reset) return; }
    // React clears uncontrolled fields after an action; put back what the person typed.
    if (state && kept.current && ref.current && (state.error || !reset)) restore(ref.current, kept.current);
  }, [state, t, reset]);
  return (
    <form ref={ref} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
      action={(fd) => { kept.current = fd; dispatch(fd); }}>
      {children}
      {state?.error && <Note tone="danger" role="alert" className="mt-3">{errorText(state.error)}</Note>}
    </form>
  );
}

function restore(form: HTMLFormElement, fd: FormData) {
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || !el.name || el.name.startsWith("$")) continue;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = fd.getAll(el.name).includes(el.value);
    else if (!(el instanceof HTMLInputElement && (el.type === "hidden" || el.type === "file" || el.type === "password"))) {
      const v = fd.get(el.name);
      if (typeof v === "string") el.value = v;
    }
  }
}

export function Submit({ children, ...p }: ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return <Button type="submit" aria-disabled={pending} {...p} disabled={pending || p.disabled}>{pending && <LoaderCircle className="animate-spin" />}{children}</Button>;
}
