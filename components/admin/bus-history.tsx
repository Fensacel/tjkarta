"use client";

import Link from "next/link";
import { BatteryCharging, Fuel, Wrench } from "lucide-react";
import { MaintenanceStatusBadge } from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils/format";
import {
  BUS_STATUS_LABELS,
  ENERGY_KIND_LABELS,
  INCIDENT_CATEGORY_LABELS,
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_KIND_LABELS,
} from "@/lib/utils/ops-labels";
import type { BusDetailDto } from "@/types/ops";

/** Status, maintenance, energy and incident history for one bus. */
export function BusHistory({ detail }: { detail: BusDetailDto }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-4">
        <p className="mb-2 text-sm font-medium">Riwayat status ({detail.statusLogs.length})</p>
        {detail.statusLogs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada laporan status.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {detail.statusLogs.map((log) => (
              <li key={log.id} className="space-y-1 py-2">
                <p className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{BUS_STATUS_LABELS[log.status]}</Badge>
                  {!log.publicVisible ? <Badge variant="outline">Internal</Badge> : null}
                  <span className="ml-auto text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  {log.note ?? "Tanpa catatan."}
                  {log.facilityName ? ` · ${log.facilityName}` : ""}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {log.driverName ? `Pengemudi ${log.driverName} · ` : ""}Dicatat oleh{" "}
                  {log.authorName}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-medium">
          <Wrench className="size-4" /> Perawatan ({detail.maintenance.length})
        </p>
        {detail.maintenance.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada catatan perawatan.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {detail.maintenance.map((record) => (
              <li key={record.id} className="space-y-1 py-2">
                <p className="flex flex-wrap items-center gap-2">
                  <MaintenanceStatusBadge status={record.status} />
                  <span>{MAINTENANCE_CATEGORY_LABELS[record.category]}</span>
                  <span className="ml-auto text-muted-foreground">
                    {formatDateTime(record.scheduledFor ?? record.createdAt)}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {MAINTENANCE_KIND_LABELS[record.kind]}
                  {record.odometerKm !== null ? ` · ${record.odometerKm} km` : ""}
                  {record.notes ? ` · ${record.notes}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-medium">
          <Fuel className="size-4" /> Bahan bakar & pengisian ({detail.energyLogs.length})
        </p>
        {detail.energyLogs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada catatan energi.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {detail.energyLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center gap-2 py-2">
                <Badge variant="outline">
                  {log.kind === "CHARGING" ? (
                    <BatteryCharging className="size-3" />
                  ) : (
                    <Fuel className="size-3" />
                  )}
                  {ENERGY_KIND_LABELS[log.kind]}
                </Badge>
                <span>{log.facilityName}</span>
                <span className="text-muted-foreground">
                  {log.litres !== null ? `${log.litres} L` : null}
                  {log.kwh !== null ? `${log.kwh} kWh` : null}
                </span>
                <span className="ml-auto text-muted-foreground">
                  {formatDateTime(log.startedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <p className="mb-2 text-sm font-medium">Insiden ({detail.incidents.length})</p>
        {detail.incidents.length === 0 ? (
          <p className="text-xs text-muted-foreground">Bus ini belum pernah terlibat insiden.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {detail.incidents.map((incident) => (
              <li key={incident.id} className="flex items-center gap-2 py-2">
                <span className="font-mono">{incident.code}</span>
                <span>{INCIDENT_CATEGORY_LABELS[incident.category]}</span>
                <Link
                  href="/admin/incidents"
                  className="ml-auto text-[11px] font-medium text-primary hover:underline"
                >
                  {incident.status}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}