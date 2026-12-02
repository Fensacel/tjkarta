"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, InlineLoader } from "@/components/common/states";
import { IncidentSeverityBadge, IncidentStatusBadge } from "@/components/ops/status-badges";
import { formatIsoRelative } from "@/lib/utils/format";
import { INCIDENT_WARNINGS } from "@/lib/utils/ops-labels";
import { cn } from "@/lib/utils/cn";
import type { PublicIncidentDto } from "@/types/ops";

export interface RecentIncidentsProps {
  incidents: PublicIncidentDto[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  /** Severity filter: show only incidents impacting the corridor network. */
  className?: string;
  emptyHint?: string;
}

const SEVERITY_RANK: Record<PublicIncidentDto["severity"], number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

/**
 * Recent verified incidents.
 *
 * Only rows the operations database marks as publicly visible are rendered, and
 * the impact sentence is the published warning for the incident category - no
 * impact is invented client side.
 */
export function RecentIncidents({
  incidents,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  className,
  emptyHint,
}: RecentIncidentsProps) {
  if (isLoading) return <InlineLoader label="Memuat insiden terbaru..." />;

  if (isError) {
    return (
      <ErrorState
        title="Insiden tidak dapat dimuat"
        message={errorMessage}
        onRetry={onRetry}
        className="px-4 py-8"
      />
    );
  }

  if (incidents.length === 0) {
    return (
      <EmptyState
        title="Tidak ada gangguan aktif"
        description={
          emptyHint ??
          "Belum ada insiden terverifikasi yang dipublikasikan. Laporan pengemudi masuk melalui antrean verifikasi."
        }
        className="px-4 py-8"
      />
    );
  }

  const rows = [...incidents].sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  return (
    <ul className={cn("space-y-2", className)}>
      {rows.map((incident) => (
        <li key={incident.id}>
          <Link
            href="/incidents"
            className="group block rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-status-critical/10 text-status-critical">
                <TriangleAlert className="size-3.5" />
              </span>
              <span className="truncate font-mono text-mono-md tabular-nums">{incident.code}</span>
              <IncidentSeverityBadge severity={incident.severity} />
              <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                {formatIsoRelative(incident.occurredAt)}
              </span>
            </div>

            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-foreground/90">
              {incident.description}
            </p>

            <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
              {incident.routeLabel ?? "Berlaku untuk seluruh jaringan"}
            </p>

            <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3 shrink-0 text-status-active" />
              {INCIDENT_WARNINGS[incident.category]}
            </p>

            <div className="mt-2 flex items-center gap-2">
              <IncidentStatusBadge status={incident.status} />
              <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                Detail
                <ArrowRight className="size-3" />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export interface IncidentsPanelProps extends RecentIncidentsProps {
  onViewAll?: string;
}

/** Card wrapper with the "view all" affordance used on the dashboard. */
export function IncidentsPanel({
  onViewAll = "/incidents",
  incidents,
  ...rest
}: IncidentsPanelProps) {
  return (
    <section className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 className="font-display text-title-md">Insiden terbaru</h2>
        <Badge variant="muted" className="tabular-nums">
          {incidents.length}
        </Badge>
        <Button asChild variant="ghost" size="sm" className="ml-auto h-7 px-2">
          <Link href={onViewAll}>
            Semua
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>
      <div className="tj-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
        <RecentIncidents incidents={incidents} {...rest} />
      </div>
    </section>
  );
}

export default RecentIncidents;