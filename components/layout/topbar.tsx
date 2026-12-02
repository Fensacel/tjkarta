"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Search, Settings, TramFront } from "lucide-react";
import { NAV_GROUP_LABELS, navItemForPath } from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AccountMenu } from "@/components/ops/account-menu";
import { NotificationBell } from "@/components/ops/notifications-bell";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";

/** Sticky command header: navigation trigger, breadcrumb, search, alerts, account. */
export function Topbar() {
  const pathname = usePathname();
  const setSearchOpen = useUiStore((state) => state.setSearchOpen);
  const setNavOpen = useUiStore((state) => state.setNavOpen);
  const current = navItemForPath(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setNavOpen(true)}
          aria-label="Buka menu navigasi"
        >
          <Menu className="size-5" />
        </Button>

        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <span className="grid size-8 place-items-center rounded bg-primary text-primary-foreground">
            <TramFront className="size-4" />
          </span>
          <span className="hidden text-title-md tracking-tight min-[360px]:inline">
            TRANSJAKARTA
          </span>
        </Link>

        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 sm:flex">
          {current ? (
            <>
              <span className="hidden text-label-md text-muted-foreground md:inline">
                {NAV_GROUP_LABELS[current.group]}
              </span>
              <ChevronRight
                aria-hidden
                className="hidden size-3.5 shrink-0 text-muted-foreground md:block"
              />
              <span className="truncate text-label-lg text-foreground">{current.label}</span>
              <span className="hidden truncate text-label-md text-muted-foreground xl:inline">
                · {current.description}
              </span>
            </>
          ) : (
            <span className="truncate text-label-lg text-foreground">
              TransJakarta Tracker
            </span>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-border bg-card px-3 text-body-md text-muted-foreground transition-colors hover:bg-muted md:flex"
            aria-label="Buka pencarian"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">
              Cari rute, koridor, halte...
            </span>
            <kbd className="shrink-0 rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-mono-sm">
              Ctrl K
            </kbd>
          </button>

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setSearchOpen(true)}
            aria-label="Buka pencarian"
          >
            <Search className="size-4" />
          </Button>

          <ThemeToggle />

          <NotificationBell />

          <AccountMenu />

          <Button variant="ghost" size="icon" asChild className="lg:hidden">
            <Link href="/settings" aria-label="Pengaturan">
              <Settings className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
