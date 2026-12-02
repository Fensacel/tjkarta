"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LifeBuoy, LogIn, Settings, TramFront } from "lucide-react";
import { isActivePath, navGroupsForRole } from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSessionQuery } from "@/hooks/use-ops-api";
import { ROLE_LABELS } from "@/lib/utils/ops-labels";
import { cn } from "@/lib/utils/cn";
import { useUiStore } from "@/stores/ui-store";

/**
 * Mobile navigation drawer: the full grouped command navigation plus the bottom
 * utilities, so every route stays reachable on a phone.
 */
export function NavDrawer() {
  const pathname = usePathname();
  const open = useUiStore((state) => state.navOpen);
  const setOpen = useUiStore((state) => state.setNavOpen);
  const { data: user } = useSessionQuery();
  const groups = navGroupsForRole(user?.role);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="w-[19rem] gap-0 p-0 sm:max-w-[19rem]">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded bg-primary text-primary-foreground">
            <TramFront className="size-4" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-title-md tracking-tight">TRANSJAKARTA</span>
            <span className="block truncate text-label-sm text-muted-foreground">
              Command · Fleet Intel
            </span>
          </span>
        </div>

        <SheetHeader className="sr-only">
          <SheetTitle>Navigasi utama</SheetTitle>
          <SheetDescription>Semua halaman TransJakarta Command.</SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <nav aria-label="Navigasi utama" className="flex flex-col gap-5 px-3 py-4">
            {groups.map((group) => (
              <div key={group.id} className="flex flex-col gap-1">
                <span className="tj-label px-2 pb-1">{group.label}</span>
                {group.items.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border px-2.5 py-2 text-label-lg transition-colors",
                        active
                          ? "border-border bg-muted text-foreground"
                          : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-primary" : "text-muted-foreground",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </ScrollArea>

        <div className="shrink-0 space-y-1 border-t border-border p-3">
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/help"
              onClick={() => setOpen(false)}
              className="flex flex-1 items-center gap-2 rounded-lg px-2 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LifeBuoy className="size-4 shrink-0" />
              Bantuan & dukungan
            </Link>
          </div>

          {user ? (
            <div className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted font-mono text-mono-sm font-semibold">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-label-md">{user.name}</span>
                <span className="block truncate text-label-sm text-muted-foreground">
                  Peran: {ROLE_LABELS[user.role]}
                </span>
              </span>
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                aria-label="Pengaturan akun"
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Settings className="size-3.5" />
              </Link>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogIn className="size-4 shrink-0" />
              Masuk
            </Link>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default NavDrawer;
