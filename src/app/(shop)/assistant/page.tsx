import Link from "next/link";
import { AssistantRunner } from "@/components/shop/assistant-runner";
import { Note, PageHead } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/provider";
import { getUser } from "@/lib/auth";
import { getMarketplaces } from "@/lib/catalogue";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function generateMetadata() { return { title: (await getT())("nav.assistant") }; }

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; m?: string | string[] }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 1000) : "";
  const m = typeof sp.m === "string" ? sp.m.split(",") : [];
  const [t, user, markets, db] = await Promise.all([getT(), getUser(), getMarketplaces(), supabaseServer()]);
  const { data: past } = user ? await db.from("ai_recommendations").select("id, query, created_at").neq("status", "failed").order("created_at", { ascending: false }).limit(8) : { data: null };
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHead title={t("nav.assistant")} sub={t("assistant.intro")} />
      {!aiConfigured() ? <Note tone="warning">{t("error.ai_unavailable")} <Link className="font-medium underline" href={`/search?q=${encodeURIComponent(q)}`}>{t("assistant.use_search")}</Link></Note>
        : !user ? <Note tone="info">{t("assistant.sign_in")} <Link className="font-medium underline" href={`/login?next=${encodeURIComponent(`/assistant?q=${encodeURIComponent(q)}&m=${m.join(",")}`)}`}>{t("auth.sign_in")}</Link></Note>
          : <AssistantRunner key={q} initialQuery={q} initialMarkets={m} markets={markets.filter((x) => x.is_enabled).map(({ id, name }) => ({ id, name }))} />}
      {past && past.length > 0 && <section className="mt-12"><h2 className="mb-3">{t("assistant.past")}</h2><ul className="divide-y border-y">{past.map((r) => (
        <li key={r.id}><Link href={`/assistant/${r.id}`} className="flex min-h-12 items-center justify-between gap-4 py-2 hover:text-primary"><span className="line-clamp-1">{r.query}</span><span className="num shrink-0 text-sm text-muted-foreground">{date(r.created_at)}</span></Link></li>))}</ul></section>}
    </div>
  );
}
