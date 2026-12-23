"use client";
import { ImageUp, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useErrorText, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Market = { id: string; name: string };
type Mode = "ask" | "search";

/** The front door: describe a need to the assistant, search by keyword, paste a link, or drop in a photo. */
export function Composer({ markets, initialMode = "ask", initialQuery = "", initialMarkets = [], className }: { markets: Market[]; initialMode?: Mode; initialQuery?: string; initialMarkets?: string[]; className?: string }) {
  const t = useT();
  const errorText = useErrorText();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [q, setQ] = useState(initialQuery);
  const [chosen, setChosen] = useState<string[]>(initialMarkets);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (text: string, to: Mode, ids?: string[]) => {
    const p = new URLSearchParams();
    if (text) p.set("q", text);
    if (ids?.length) p.set("ids", ids.join(","));
    if (chosen.length) p.set("m", chosen.join(","));
    router.push(`/${to === "ask" ? "assistant" : "search"}?${p}`);
  };
  const submit = () => {
    const text = q.trim();
    if (!text) return;
    // A pasted link always means "this exact product".
    go(text, /https?:\/\//.test(text) ? "search" : mode);
  };
  const upload = async (file: File) => {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/image-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: await shrink(file), marketplaces: chosen }) });
      const data = (await res.json()) as { error?: string; query?: string; ids?: string[] };
      if (data.error === "sign_in_required") router.push("/login?next=/");
      else if (!res.ok) setError(errorText(data.error ?? "unexpected"));
      else go(data.query ?? "", "search", data.ids);
    } catch { setError(errorText("image_unreadable")); } finally { setBusy(false); }
  };

  return (
    <form className={cn("rounded-lg bg-card text-card-foreground", className)} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div role="radiogroup" aria-label={t("composer.mode")} className="flex gap-5 px-4 pt-3 text-sm">
        {(["ask", "search"] as const).map((m) => (
          <label key={m} className={cn("border-b-2 py-1.5 has-focus-visible:outline-2 has-focus-visible:outline-ring", mode === m ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />{t(`composer.${m}`)}
          </label>
        ))}
      </div>
      <textarea aria-label={t(`composer.${mode}`)} value={q} onChange={(e) => setQ(e.target.value)} maxLength={1000} rows={mode === "ask" ? 3 : 1}
        placeholder={t(`composer.placeholder_${mode}`)} className="block w-full resize-none bg-transparent px-4 py-3 text-lg outline-none placeholder:text-muted-foreground"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-3">
        <fieldset className="flex flex-wrap gap-x-4">
          <legend className="sr-only">{t("composer.markets")}</legend>
          {markets.map((m) => (
            <label key={m.id} className="flex min-h-9 items-center gap-1.5 text-sm">
              <input type="checkbox" className="size-4 accent-primary" checked={chosen.includes(m.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, m.id] : c.filter((x) => x !== m.id)))} />{m.name}
            </label>
          ))}
        </fieldset>
        <div className="ml-auto flex gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          <Button type="button" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? <LoaderCircle className="animate-spin" /> : <ImageUp />}{t("composer.photo")}</Button>
          <Button type="submit" disabled={!q.trim()}>{t(`composer.submit_${mode}`)}</Button>
        </div>
      </div>
      {error && <p role="alert" className="px-4 pb-3 text-sm text-destructive">{error}</p>}
    </form>
  );
}

/** Phone photos are several MB; the model needs about 1000 px. */
async function shrink(file: File) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}
