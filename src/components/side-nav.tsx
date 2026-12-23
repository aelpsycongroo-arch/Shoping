"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Scrolls sideways on phones, stands as a column on wide screens. */
export function SideNav({ label, items }: { label: string; items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the current page can be outside the visible part of the row.
  useEffect(() => {
    const el = nav.current, on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.clientWidth) / 2;
  }, [path]);
  return (
    <nav ref={nav} aria-label={label} className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:px-0">
      {items.map((i) => { const on = i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`); return (
        <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={cn("flex min-h-10 shrink-0 items-center rounded-md px-3 text-sm whitespace-nowrap", on ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>{i.label}</Link>); })}
    </nav>
  );
}
