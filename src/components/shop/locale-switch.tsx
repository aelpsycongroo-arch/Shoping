import { setLocale } from "@/app/actions/locale";
import { LOCALES, type Locale } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

const NAMES: Record<Locale, string> = { mn: "МН", en: "EN", zh: "中文" };

export function LocaleSwitch({ locale, label }: { locale: Locale; label: string }) {
  return (
    <form action={setLocale} role="group" aria-label={label} className="flex">
      {LOCALES.map((l) => (
        <button key={l} name="locale" value={l} lang={l} aria-pressed={l === locale}
          className={cn("min-h-9 min-w-9 rounded-sm px-1.5 text-sm whitespace-nowrap", l === locale ? "font-semibold underline decoration-2 underline-offset-6" : "opacity-75 hover:opacity-100")}>
          {NAMES[l]}
        </button>
      ))}
    </form>
  );
}
