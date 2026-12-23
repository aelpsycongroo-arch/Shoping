import { Badge } from "@/components/ui/misc";
import type { ReviewAnalysis } from "@/lib/ai/schemas";
import type { Key, Locale, T } from "@/lib/i18n/messages";

export function ReviewFindings({ analysis, total, locale, t }: { analysis: ReviewAnalysis; total: number; locale: Locale; t: T }) {
  return (
    <div className="space-y-5">
      <div><p className="max-w-prose">{analysis.summary[locale]}</p><p className="mt-1 text-sm text-muted-foreground">{t("reviews.basis", { n: total })}</p></div>
      <div><h3 className="mb-2">{t("reviews.complaints")}</h3>
        {analysis.complaints.length ? <ul className="space-y-2.5">{analysis.complaints.map((c, i) => (
          <li key={i} className="text-sm"><Badge tone={c.recurring ? "danger" : "neutral"}>{t(`complaint.${c.type}` as Key)}</Badge> {c.text[locale]} <span className="num text-muted-foreground">{t("reviews.mentions", { n: c.mentions, total })}</span></li>
        ))}</ul> : <p className="text-sm text-muted-foreground">{t("reviews.no_complaints")}</p>}</div>
      {analysis.positives.length > 0 && <div><h3 className="mb-2">{t("reviews.positives")}</h3><ul className="space-y-2">{analysis.positives.map((x, i) => <li key={i} className="text-sm">{x.text[locale]} <span className="num text-muted-foreground">{t("reviews.mentions", { n: x.mentions, total })}</span></li>)}</ul></div>}
    </div>
  );
}
