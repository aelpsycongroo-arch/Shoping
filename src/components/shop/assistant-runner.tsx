"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Field, Textarea } from "@/components/ui/input";
import { Note, Panel } from "@/components/ui/misc";
import { useErrorText, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { RouteLine } from "./route-line";

const STAGES = ["understanding", "searching", "reading_reviews", "comparing"] as const;
type Event = { stage?: (typeof STAGES)[number]; id?: string; error?: string };

export function AssistantRunner({ initialQuery, initialMarkets, markets, auto = true, label }: { initialQuery: string; initialMarkets: string[]; markets: { id: string; name: string }[]; auto?: boolean; label?: string }) {
  const t = useT();
  const errorText = useErrorText();
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [m, setM] = useState(initialMarkets);
  const [stage, setStage] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const run = async (query: string) => {
    if (!query.trim()) return;
    setError(null); setStage(0);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, marketplaces: m }) });
      if (!res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "", finished = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const e = JSON.parse(line) as Event;
        if (e.stage) setStage(STAGES.indexOf(e.stage));
        if (e.error) { finished = true; setError(errorText(e.error)); setStage(null); }
        if (e.id) { finished = true; router.push(`/assistant/${e.id}`); }
      };
      for (;;) {
        const { value, done } = await reader.read();
        buf += value ?? "";
        const lines = buf.split("\n");
        buf = lines.pop()!;
        lines.forEach(handle);
        if (done) { handle(buf); break; }
      }
      if (!finished) throw new Error();
    } catch { setError(errorText("ai_failed")); setStage(null); }
  };
  useEffect(() => {
    if (!auto || !initialQuery || started.current) return;
    started.current = true; // Strict Mode runs effects twice; this request costs money
    // Drop ?q= so a refresh or the back button does not run it again.
    window.history.replaceState(null, "", "/assistant");
    void run(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (stage !== null) return (
    <Panel><p className="mb-6 font-medium">{q}</p>
      <div role="status" aria-live="polite"><span className="sr-only">{t(`stage.${STAGES[stage]}`)}</span>
        <RouteLine stops={STAGES.map((s, i) => ({ label: t(`stage.${s}`), state: i < stage ? "done" : i === stage ? "current" : "todo" }))} /></div>
      <p className="mt-6 text-sm text-muted-foreground">{t("assistant.wait")}</p></Panel>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(q); }}>
      <Field label={label ?? t("assistant.label")}><Textarea value={q} onChange={(e) => setQ(e.target.value)} maxLength={1000} rows={4} required placeholder={t("composer.placeholder_ask")} className="text-base sm:text-base" /></Field>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {markets.map((x) => <Check key={x.id} label={x.name} checked={m.includes(x.id)} onChange={(e) => setM((c) => (e.target.checked ? [...c, x.id] : c.filter((y) => y !== x.id)))} />)}
        <Button type="submit" className={cn("ml-auto")} disabled={!q.trim()}>{t("composer.submit_ask")}</Button>
      </div>
      {error && <Note tone="danger" role="alert">{error}</Note>}
    </form>
  );
}
