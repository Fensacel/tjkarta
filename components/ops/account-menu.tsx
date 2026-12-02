"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bus, LayoutDashboard, LogIn, LogOut, Settings, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fetchJson } from "@/lib/api/fetcher";
import { ROLE_LABELS } from "@/lib/utils/ops-labels";
import { useSessionQuery } from "@/hooks/use-ops-api";

/**
 * Session-aware header control: sign-in entry point for visitors, account menu
 * (portal shortcuts + sign out) for authenticated users.
 */
export function AccountMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useSessionQuery();
  const [pending, setPending] = React.useState(false);

  async function signOut() {
    setPending(true);

    try {
      await fetchJson("/api/auth/logout", { method: "POST" });
      await queryClient.invalidateQueries();
      toast.success("Anda telah keluar.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Gagal keluar. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  if (isLoading) {
    return <div className="size-9 animate-pulse rounded-xl bg-muted" aria-hidden />;
  }

  if (!user) {
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href="/login">
          <LogIn className="size-4" />
          <span className="hidden sm:inline">Masuk</span>
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-2.5 text-sm transition-colors hover:bg-muted"
          aria-label="Menu akun"
        >
          <UserRound className="size-4" />
          <span className="hidden max-w-[8rem] truncate sm:inline">{user.name}</span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="block text-sm font-medium">{user.name}</span>
          <span className="block text-xs font-normal text-muted-foreground">
            {user.email} · {ROLE_LABELS[user.role]}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {user.role === "ADMIN" ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <LayoutDashboard className="size-4" />
              Dasbor administrator
            </Link>
          </DropdownMenuItem>
        ) : null}

        {user.role === "DRIVER" ? (
          <DropdownMenuItem asChild>
            <Link href="/driver">
              <Bus className="size-4" />
              Portal pengemudi
            </Link>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings className="size-4" />
            Pengaturan
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} disabled={pending}>
          <LogOut className="size-4" />
          Keluar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}