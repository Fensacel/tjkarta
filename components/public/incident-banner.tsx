"use client";

import { TriangleAlert } from "lucide-react";
import { IncidentSeverityBadge } from "@/components/ops/status-badges";
import { usePublicIncidentsQuery } from "@/hooks/use-ops-api";
import { formatDateTime } from "@/lib/utils/format";
import { INCIDENT_WARNINGS } from "@/lib/utils/ops-labels";

/**
 * Passenger warning banner for one GTFS route.
 *
 * Only verified, publicly visible incidents that are not yet resolved are shown
 * and no reporter identity is ever rendered.
 */
export function RouteIncidentBanner({ routeGtfsId }: { routeGtfsId: string }) {
  const query = usePublicIncidentsQuery({ routeGtfsId });

  const open = (query.data ?? []).filter(
    (incident) => incident.isRouteSpecific && incident.status !== "RESOLVED",
  );

  if (open.length === 0) return null;

  return (
    <div
      role="alert"
      className="space-y-2 rounded-2xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
    >
      {open.map((incident) => (
        <div key={incident.id} className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-semibold">
                Gangguan pada koridor ini
              </span>
              <IncidentSeverityBadge severity={incident.severity} />
            </p>
            <p className="leading-relaxed">{INCIDENT_WARNINGS[incident.category]}</p>
            <p className="text-xs text-amber-900/80 dark:text-amber-100/70">
              Kode {incident.code} · diperbarui {formatDateTime(incident.updatedAt)}
              {incident.estimatedDurationMinutes
                ? ` · perkiraan ${incident.estimatedDurationMinutes} menit`
                : ""}
            </p>
          </div>
        </div>
      ))}
      <p className="pl-7 text-xs text-amber-900/80 dark:text-amber-100/70">
        Informasi berasal dari laporan operasional yang telah diverifikasi petugas.
      </p>
    </div>
  );
}