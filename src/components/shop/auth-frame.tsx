import type { ReactNode } from "react";
export const AuthFrame = ({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) => (
  <div className="mx-auto w-full max-w-md px-4 py-10"><h1>{title}</h1>{lead && <p className="mt-2 text-muted-foreground">{lead}</p>}<div className="mt-6 space-y-5">{children}</div></div>
);
