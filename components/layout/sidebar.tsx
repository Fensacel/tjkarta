"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LifeBuoy,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SunMoon,
  TramFront,
} from "lucide-react";
import { useTheme } from "next-themes";
import { isActivePath, navGroupsForRole, type NavItem } from "@/components/layout/nav-items";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useHydrated } from "@/hooks/use-debounce";
import { useSessionQuery } from "@/hooks/use-ops-api";
import { ROLE_LABELS } from "@/lib/utils/ops-labels";
import { cn } from "@/lib/utils/cn";

/** localStorage flag for the collapsed desktop rail. */
const COLLAPSE_KEY = "tj.sidebar.collapsed";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  const initials = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return initials || "TJ";
}

function NavEntry({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  const Icon = item.icon;

  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg border px-2.5 py-2 text-label-lg transition-colors",
        collapsed && "justify-center px-0",
        active
          ? "border-border bg-muted text-foreground"
          : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {/* Active rail: the one coloured accent the command rail allows. */}
      <span
        aria-hidden
        className={cn(
          "absolute -left-px top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary transition-opacity",
          active ? "opacity-100" : "opacity-0",
          collapsed && "hidden",
        )}
      />
      <Icon
        className={cn(
          "size-4 shrink-0",
          active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
        )}
      />
      {collapsed ? null : (
        <>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {item.href === "/live" ? (
            <span
              aria-label="Simulasi berjalan"
              className="size-2 shrink-0 rounded-full bg-status-active"
            />
          ) : null}
        </>
      )}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="flex flex-col gap-0.5">
        <span>{item.label}</span>
        <span className="text-[11px] font-normal opacity-80">{item.description}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Desktop "command rail": grouped navigation, theme switch and the session
 * footer. The collapsed state is per browser and kept in localStorage.
 */
export function Sidebar() {
  const pathname = usePathname();
  const { data: user } = useSessionQuery();
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const [collapsed, setCollapsed] = React.useState(false);

  const groups = navGroupsForRole(user?.role);
  const dark = hydrated ? resolvedTheme === "dark" : true;

  React.useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  function toggleCollapsed() {
    setCollapsed((previous) => {
      const next = !previous;
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface lg:flex",
        collapsed ? "w-[4.25rem]" : "w-60",
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-border",
          collapsed ? "justify-center px-2" : "justify-between gap-3 px-4",
        )}
      >
        <Link href="/" className="flex min-w-0 items-center gap-3 hover:opacity-90">
          <span className="grid size-8 shrink-0 place-items-center rounded bg-primary text-primary-foreground">
            <TramFront className="size-4" />
          </span>
          {collapsed ? null : (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-title-md tracking-tight">TRANSJAKARTA</span>
              <span className="block truncate text-label-sm text-muted-foreground">
                Command · Fleet Intel
              </span>
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Tampilkan bilah samping" : "Ringkas bilah samping"}
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <ScrollArea className="flex-1">
        <nav
          aria-label="Navigasi utama"
          className={cn("flex flex-col gap-5 py-4", collapsed ? "px-2" : "px-3")}
        >
          {groups.map((group) => (
            <div key={group.id} className="flex flex-col gap-1">
              {collapsed ? (
                <span aria-hidden className="mx-auto my-1 h-px w-6 bg-border" />
              ) : (
                <span className="tj-label px-2 pb-1">{group.label}</span>
              )}

              {group.items.map((item) => (
                <NavEntry
                  key={item.href}
                  item={item}
                  active={isActivePath(pathname, item.href)}
                  collapsed={collapsed}
                />
              ))}
            </div>
          ))}
        </nav>
      </ScrollArea>

      <div className={cn("shrink-0 space-y-1 border-t border-border p-3", collapsed && "px-2")}>
        <button
          type="button"
          onClick={() => setTheme(dark ? "light" : "dark")}
          title="Ubah tema"
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <SunMoon className="size-4 shrink-0" />
          {collapsed ? null : (
            <>
              <span className="flex-1 text-left">Tema</span>
              <span className="rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-mono-sm">
                {dark ? "Gelap" : "Terang"}
              </span>
            </>
          )}
        </button>

        <Link
          href="/help"
          title="Bantuan & dukungan"
          className={cn(
            "flex items-center gap-3 rounded-lg px-2 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <LifeBuoy className="size-4 shrink-0" />
          {collapsed ? null : <span className="flex-1 text-left">Bantuan & dukungan</span>}
        </Link>

        {user ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border border-border px-2 py-1.5",
              collapsed && "justify-center border-0 px-0",
            )}
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted font-mono text-mono-sm font-semibold">
              {initialsOf(user.name)}
            </span>
            {collapsed ? null : (
              <>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-label-md">{user.name}</span>
                  <span className="block truncate text-label-sm text-muted-foreground">
                    Peran: {ROLE_LABELS[user.role]}
                  </span>
                </span>
                <Link
                  href="/settings"
                  aria-label="Pengaturan akun"
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Settings className="size-3.5" />
                </Link>
              </>
            )}
          </div>
        ) : (
          <Link
            href="/login"
            title="Masuk"
            className={cn(
              "flex items-center gap-3 rounded-lg px-2 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <LogIn className="size-4 shrink-0" />
            {collapsed ? null : "Masuk"}
          </Link>
        )}
      </div>
    </aside>
  );
}
