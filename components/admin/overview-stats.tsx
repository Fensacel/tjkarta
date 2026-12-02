"use client";

import Link from "next/link";
import { Activity, BusFront, ShieldAlert, Wrench } from "lucide-react";
import { SectionHeader } from "@/components/common/page-header";
import { StatBlock } from "@/components/common/route-badge";
import { ErrorState, InlineLoader } from "@/components/common/states";
import { BusStatusBadge } from "@/components/ops/status-badges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminStatsQuery } from "@/hooks/use-ops-api";
import { formatDateTime, formatNumber, formatIsoRelative } from "@/lib/utils/format";
import { BUS_STATUS_LABELS } from "@/lib/utils/ops-labels";
import type { AdminStats } from "@/types/ops";

/** Live operational counters plus the latest fleet status reports. */
export function OverviewStats() {
  const query = useAdminStatsQuery();

  if (query.isLoading) return <InlineLoader label="Menghitung statistik operasional..." />;

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Statistik tidak dapat dimuat"
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const { stats, recentLogs } = query.data;
  const statusRows: { label: string; value: number }[] = [
    { label: BUS_STATUS_LABELS.IN_SERVICE, value: stats.inService },
    { label: BUS_STATUS_LABELS.REFUELING, value: stats.refueling },
    { label: BUS_STATUS_LABELS.CHARGING, value: stats.charging },
    { label: BUS_STATUS_LABELS.MAINTENANCE, value: stats.maintenance },
    { label: BUS_STATUS_LABELS.BREAKDOWN, value: stats.breakdown },
    { label: BUS_STATUS_LABELS.OUT_OF_SERVICE, value: stats.outOfService },
  ];

  const maxStatus = Math.max(1, ...statusRows.map((row) => row.value));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatBlock
          label="Total bus"
          value={formatNumber(stats.totalBuses)}
          hint={`${formatNumber(stats.inService)} beroperasi`}
        />
        <StatBlock
          label="Insiden aktif"
          value={formatNumber(stats.activeIncidents)}
          hint={`${formatNumber(stats.unverifiedIncidents)} belum diverifikasi`}
        />
        <StatBlock
          label="Pengemudi"
          value={formatNumber(stats.activeDrivers)}
          hint={`${formatNumber(stats.onShiftDrivers)} sedang bertugas dari ${formatNumber(
            stats.totalDrivers,
          )} terdaftar`}
        />
        <StatBlock
          label="Perawatan terbuka"
          value={formatNumber(stats.openMaintenance)}
          hint="Status direncanakan atau dikerjakan"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeader
            title="Sebaran status armada"
            description="Dihitung langsung dari tabel operasional."
          />
          <ul className="space-y-2">
            {statusRows.map((row) => (
              <li key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span>{row.label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatNumber(row.value)}
                  </span>
                </div>
                <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${Math.round((row.value / maxStatus) * 100)}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/fleet">
                <BusFront className="size-4" /> Armada
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/incidents">
                <ShieldAlert className="size-4" /> Verifikasi insiden
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/maintenance">
                <Wrench className="size-4" /> Perawatan
              </Link>
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeader
            title="Laporan status terakhir"
            description="Delapan pembaruan status paling baru dari seluruh armada."
          />
          {recentLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada laporan status tercatat.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex items-start gap-3 py-2.5">
                  <Activity className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{log.fleetNumber}</span>
                      <BusStatusBadge status={log.status} />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {log.note ?? "Tanpa catatan."}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {log.authorName} · {formatIsoRelative(log.createdAt)} ·{" "}
                      {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export type { AdminStats };