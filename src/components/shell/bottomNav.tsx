"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { isActive, MAIN_NAV, MOBILE_MORE, MORE_NAV } from "./nav";
import { cn } from "../ui/core";

export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations("shell.nav");
  const items = [...MAIN_NAV, MOBILE_MORE];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgb(22_33_46/0.12)] md:hidden print:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5">
        {items.map(({ href, key, icon: Icon }) => {
          const active = href === "/more" ? pathname === "/more" || MORE_NAV.some((m) => isActive(pathname, m.href)) : isActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center justify-center gap-0.5 text-[11.5px]", active ? "font-bold text-ink" : "font-medium text-subtle")}>
              <Icon size={23} strokeWidth={active ? 2.3 : 1.8} />
              {t(key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
