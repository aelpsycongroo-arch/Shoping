import Link from "next/link";
import { cn } from "@/lib/utils";
export const Tabs = ({ items, current }: { items: { id: string; label: string; href: string }[]; current: string }) => <nav className="mb-5 flex gap-5 overflow-x-auto border-b text-sm">{items.map((i) => <Link key={i.id} href={i.href} aria-current={i.id === current ? "page" : undefined} className={cn("-mb-px flex min-h-11 items-center border-b-2 whitespace-nowrap", i.id === current ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>{i.label}</Link>)}</nav>;
