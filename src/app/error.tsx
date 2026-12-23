"use client";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/client";
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useT();
  return <div className="mx-auto max-w-2xl px-4 py-16"><Empty title={t("common.error")}><p>{t("common.error_hint")}{error.digest && <span className="num"> ({error.digest})</span>}</p><Button onClick={() => retry()}>{t("common.retry")}</Button></Empty></div>;
}
