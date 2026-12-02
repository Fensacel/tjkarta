"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

/** Sub navigation used inside the driver and administrator portals. */
export function PortalNav({
  items,
  label,
}: {
  items: { href: string; label: string }[];
  label: string;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1"
    >
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/driver" && item.href !== "/admin" && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-center text-xs font-medium transition-colors sm:text-sm",
              active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const DRIVER_NAV = [
  { href: "/driver", label: "Ringkasan" },
  { href: "/driver/status", label: "Status Bus" },
  { href: "/driver/incident", label: "Lapor Insiden" },
  { href: "/driver/history", label: "Riwayat" },
];

export const ADMIN_NAV = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/fleet", label: "Armada" },
  { href: "/admin/incidents", label: "Insiden" },
  { href: "/admin/drivers", label: "Pengemudi" },
  { href: "/admin/buses", label: "Bus" },
  { href: "/admin/maintenance", label: "Perawatan" },
  { href: "/admin/audit", label: "Audit" },
];