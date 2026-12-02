"use client";

import * as React from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fetchJson } from "@/lib/api/fetcher";
import { formatIsoRelative } from "@/lib/utils/format";
import { useNotificationsQuery, useSessionQuery } from "@/hooks/use-ops-api";

/**
 * In-app notification feed. Rows are persisted server side and polled; nothing
 * is fabricated in the browser.
 */
export function NotificationBell({ pollMs = 20_000 }: { pollMs?: number }) {
  const queryClient = useQueryClient();
  const { data: user } = useSessionQuery();
  const { data, isLoading } = useNotificationsQuery(Boolean(user), pollMs);
  const [pending, setPending] = React.useState(false);

  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  if (!user) return null;

  async function markAllRead() {
    setPending(true);
    try {
      await fetchJson("/api/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      await queryClient.invalidateQueries({ queryKey: ["ops", "notifications"] });
    } finally {
      setPending(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="relative flex size-9 items-center justify-center rounded-xl border border-border bg-card transition-colors hover:bg-muted"
          aria-label={`Notifikasi${unread > 0 ? ` (${unread} belum dibaca)` : ""}`}
        >
          <Bell className="size-4" />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between gap-2">
          <span>Notifikasi</span>
          {unread > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => void markAllRead()}
              disabled={pending}
            >
              <CheckCheck className="size-3.5" />
              Tandai dibaca
            </Button>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">Memuat...</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              Belum ada notifikasi.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.id} className="px-3 py-2.5">
                  <div className="flex items-start gap-2">
                    <span
                      aria-hidden
                      className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                        item.readAt ? "bg-muted-foreground/40" : "bg-primary"
                      }`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-medium leading-snug">{item.title}</p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                      <p className="text-[11px] text-muted-foreground/80">
                        {formatIsoRelative(item.createdAt)}
                      </p>
                      {item.entityType === "Incident" && item.entityId && user.role === "ADMIN" ? (
                        <Link
                          href={`/admin/incidents/${item.entityId}`}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Buka insiden
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}