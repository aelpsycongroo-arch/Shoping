import Link from "next/link";
import { requestQuote } from "@/app/actions/shop";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { MARKET_NAMES } from "@/components/shop/product";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Panel } from "@/components/ui/misc";
import type { T } from "@/lib/i18n/messages";
import type { ParsedUrl } from "@/lib/marketplace/url";

export function RequestForm({ link, signedIn, t }: { link: ParsedUrl; signedIn: boolean; t: T }) {
  return (
    <Panel title={t("request.title", { market: MARKET_NAMES[link.marketplace] })} className="max-w-2xl">
      <p className="mb-2">{t("request.explain")}</p>
      <p className="mb-5 text-sm break-all text-muted-foreground">{link.url}</p>
      {signedIn ? (
        <ActionForm action={requestQuote} className="space-y-4">
          <input type="hidden" name="url" value={link.url} />
          <Field label={t("request.note")} hint={t("request.note_hint")}><Textarea name="note" maxLength={1000} /></Field>
          <Submit>{t("request.submit")}</Submit>
        </ActionForm>
      ) : <Button asChild><Link href={`/login?next=${encodeURIComponent(`/search?q=${encodeURIComponent(link.url)}`)}`}>{t("request.sign_in")}</Link></Button>}
    </Panel>
  );
}
