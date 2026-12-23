import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** Only same-site paths, so ?next= cannot send people to another website. */
export const safeNext = (next: string | null | undefined) =>
  next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : "/account";
