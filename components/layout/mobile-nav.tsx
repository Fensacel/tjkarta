"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItemsForRole, isActivePath } from "@/components/layout/nav-items";
import { useSessionQuery } from "@/hooks/use-ops-api";
import { cn } from "@/lib/utils/cn";

/** Mobile bottom navigation bar (safe-area aware). */
export function MobileNav() {
  const pathname = usePathname();
  const { data: user } = useSessionQuery();
  const items = navItemsForRole(user?.role)
    .filter((item) => item.primary || item.roles?.length)
    .slice(0, 5);

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1">
        {items.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;

          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-label-sm transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}