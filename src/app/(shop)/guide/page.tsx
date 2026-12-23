import { PageHead } from "@/components/ui/misc";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("nav.guide") }; }

export default async function Guide() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHead title={t("nav.guide")} sub={t("guide.intro")} />
      <ol className="space-y-8 border-l-2 border-primary/30 pl-6">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <li key={n} className="relative"><span aria-hidden className="absolute top-1 -left-[33px] size-4 rounded-full border-4 border-background bg-primary ring-2 ring-primary" />
            <h2 className="text-lg">{t(`guide.s${n}`)}</h2><p className="mt-1.5 max-w-prose">{t(`guide.s${n}_long`)}</p></li>
        ))}
      </ol>
      <section className="mt-12 space-y-5"><h2>{t("guide.faq")}</h2>
        {([1, 2, 3, 4] as const).map((n) => <details key={n} className="border-b pb-4"><summary className="font-medium">{t(`guide.q${n}`)}</summary><p className="mt-2 max-w-prose text-muted-foreground">{t(`guide.a${n}`)}</p></details>)}
      </section>
    </div>
  );
}
