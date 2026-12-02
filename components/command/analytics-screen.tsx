"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BusFront, CheckCircle2, TriangleAlert, Users, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, InlineErrorNote } from "@/components/common/states";
import { KpiCard } from "@/components/command/kpi-card";
import {
  useAdminIncidentsQuery,
  useAdminStatsQuery,
  useMaintenanceQuery,
} from "@/hooks/use-ops-api";
import { formatNumber } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import {
  BUS_STATUS_LABELS,
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_SEVERITY_LABELS,
  MAINTENANCE_CATEGORY_LABELS,
} from "@/lib/utils/ops-labels";
import type { IncidentCategory, IncidentSeverity } from "@/types/ops";

const SEVERITY_ORDER: IncidentSeverity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

/** Horizontal bar list shared by every distribution panel. */
function Distribution({
  title,
  description,
  rows,
  emptyLabel,
  tone = "bg-primary",
}: {
  title: string;
  description: string;
  rows: { label: string; value: number }[];
  emptyLabel: string;
  tone?: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <section className="tj-card p-4">
      <div className="space-y-0.5">
        <h2 className="font-display text-title-md">{title}</h2>
        <p className="text-[11px] text-muted-foreground">{description}</p>
      </div>

      {rows.length === 0 ? (
        <p className="pt-4 text-xs text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{row.label}</span>
                <span className="shrink-0 font-mono text-mono-sm tabular-nums text-muted-foreground">
                  {formatNumber(row.value)}
                </span>
              </div>
              <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <span
                  className={cn("block h-full rounded-full", tone)}
                  style={{ width: `${Math.max(3, (row.value / max) * 100)}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Operational analytics: every figure is a count over the operations database. */
export function AnalyticsScreen() {
  const statsQuery = useAdminStatsQuery(60_000);
  const incidentsQuery = useAdminIncidentsQuery({ perPage: 100 });
  const maintenanceQuery = useMaintenanceQuery({ perPage: 100, status: "ALL" });

  const stats = statsQuery.data?.stats;

  const statusRows = React.useMemo(
    () =>
      stats
        ? [
            { label: BUS_STATUS_LABELS.IN_SERVICE, value: stats.inService },
            { label: BUS_STATUS_LABELS.REFUELING, value: stats.refueling },
            { label: BUS_STATUS_LABELS.CHARGING, value: stats.charging },
            { label: BUS_STATUS_LABELS.MAINTENANCE, value: stats.maintenance },
            { label: BUS_STATUS_LABELS.BREAKDOWN, value: stats.breakdown },
            { label: BUS_STATUS_LABELS.OUT_OF_SERVICE, value: stats.outOfService },
          ].filter((row) => row.value > 0)
        : [],
    [stats],
  );

  const severityRows = React.useMemo(() => {
    const counts = new Map<IncidentSeverity, number>();
    for (const incident of incidentsQuery.data?.items ?? []) {
      if (incident.status === "RESOLVED" || incident.status === "REJECTED") continue;
      counts.set(incident.severity, (counts.get(incident.severity) ?? 0) + 1);
    }
    return SEVERITY_ORDER.filter((severity) => (counts.get(severity) ?? 0) > 0).map(
      (severity) => ({
        label: INCIDENT_SEVERITY_LABELS[severity],
        value: counts.get(severity) ?? 0,
      }),
    );
  }, [incidentsQuery.data]);

  const categoryRows = React.useMemo(() => {
    const counts = new Map<IncidentCategory, number>();
    for (const incident of incidentsQuery.data?.items ?? []) {
      counts.set(incident.category, (counts.get(incident.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([category, value]) => ({ label: INCIDENT_CATEGORY_LABELS[category], value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [incidentsQuery.data]);

  const maintenanceRows = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of maintenanceQuery.data?.items ?? []) {
      const label = MAINTENANCE_CATEGORY_LABELS[record.category];
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [maintenanceQuery.data]);

  if (statsQuery.isError) {
    return (
      <ErrorState
        title="Analitik tidak dapat dimuat"
        message={statsQuery.error instanceof Error ? statsQuery.error.message : undefined}
        onRetry={() => void statsQuery.refetch()}
      />
    );
  }

  const deployment = stats && stats.totalBuses > 0 ? stats.inService / stats.totalBuses : null;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg">
            Analitik Operasional
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Sebaran status armada, insiden, dan pekerjaan perawatan yang dihitung langsung dari
            basis data operasi. Tidak ada angka yang diestimasi.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">Basis data operasional</Badge>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin">
              Dasbor admin
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Indikator utama">
        <KpiCard
          label="Total armada"
          value={stats ? formatNumber(stats.totalBuses) : null}
          icon={BusFront}
          hint={stats ? `${formatNumber(stats.activeDrivers)} pengemudi aktif` : undefined}
          unavailableHint="Memuat statistik operasional..."
        />
        <KpiCard
          label="Armada aktif"
          value={stats ? formatNumber(stats.inService) : null}
          icon={CheckCircle2}
          tone="active"
          progress={deployment}
          hint={
            deployment === null
              ? "Belum ada data deployment"
              : `${Math.round(deployment * 100)}% dari total armada`
          }
          unavailableHint="Memuat statistik operasional..."
        />
        <KpiCard
          label="Insiden aktif"
          value={stats ? formatNumber(stats.activeIncidents) : null}
          icon={TriangleAlert}
          tone="warning"
          hint={stats ? `${formatNumber(stats.criticalIncidents)} kritis` : undefined}
          unavailableHint="Memuat statistik operasional..."
        />
        <KpiCard
          label="Perawatan terbuka"
          value={stats ? formatNumber(stats.openMaintenance) : null}
          icon={Wrench}
          tone="info"
          hint={stats ? `${formatNumber(stats.onShiftDrivers)} pengemudi bertugas` : undefined}
          unavailableHint="Memuat statistik operasional..."
        />
      </section>

      {incidentsQuery.isError || maintenanceQuery.isError ? (
        <InlineErrorNote message="Sebagian panel tidak dapat dimuat. Angka yang tampil hanya berasal dari panel yang berhasil." />
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        <Distribution
          title="Sebaran status armada"
          description="Jumlah bus per status operasional saat ini."
          rows={statusRows}
          emptyLabel="Belum ada status armada tercatat."
        />
        <Distribution
          title="Insiden menurut keparahan"
          description="Insiden belum selesai, dikelompokkan menurut tingkat keparahan."
          rows={severityRows}
          emptyLabel="Tidak ada insiden aktif."
          tone="bg-status-critical"
        />
        <Distribution
          title="Kategori insiden"
          description="Enam kategori laporan terbanyak pada basis data."
          rows={categoryRows}
          emptyLabel="Belum ada laporan insiden."
          tone="bg-status-warning"
        />
        <Distribution
          title="Jenis perawatan"
          description="Pekerjaan perawatan yang tercatat, dikelompokkan per kategori."
          rows={maintenanceRows}
          emptyLabel="Belum ada catatan perawatan."
          tone="bg-status-info"
        />

        <section className="tj-card p-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-title-md">Pengemudi & pengawasan</h2>
            <p className="text-[11px] text-muted-foreground">
              Angka dari tabel pengemudi dan penugasan aktif.
            </p>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Terdaftar</dt>
              <dd className="font-mono tabular-nums">{formatNumber(stats?.totalDrivers ?? 0)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Aktif</dt>
              <dd className="font-mono tabular-nums">{formatNumber(stats?.activeDrivers ?? 0)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Sedang bertugas</dt>
              <dd className="font-mono tabular-nums">{formatNumber(stats?.onShiftDrivers ?? 0)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Insiden belum diverifikasi</dt>
              <dd className="font-mono tabular-nums">
                {formatNumber(stats?.unverifiedIncidents ?? 0)}
              </dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="flex-1">
              <Link href="/admin/drivers">
                <Users />
                Pengemudi
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="flex-1">
              <Link href="/admin/maintenance">
                <Wrench />
                Perawatan
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default AnalyticsScreen;