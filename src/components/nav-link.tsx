"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 현재 페이지면 강조되는 메뉴 링크 */
export function NavLink({
  href,
  children,
  exact = false,
  variant = "top",
}: {
  href: string;
  children: React.ReactNode;
  exact?: boolean;
  variant?: "top" | "side";
}) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(href + "/");
  const base =
    variant === "side"
      ? "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition whitespace-nowrap"
      : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition whitespace-nowrap";
  const tone = active
    ? "bg-brand-50 text-brand-700"
    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
  return (
    <Link href={href} className={`${base} ${tone}`} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}
