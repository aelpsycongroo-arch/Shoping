import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";
import { getT } from "@/lib/i18n/server";
export default async function NotFound() { const t = await getT(); return <div className="mx-auto max-w-2xl px-4 py-16"><Empty title={t("common.not_found")}><p>{t("common.not_found_hint")}</p><Button asChild><Link href="/">{t("nav.home")}</Link></Button></Empty></div>; }
