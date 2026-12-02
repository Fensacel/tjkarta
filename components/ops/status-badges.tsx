import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  BUS_STATUS_LABELS,
  BUS_STATUS_TONES,
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_SEVERITY_TONES,
  INCIDENT_STATUS_LABELS,
  INCIDENT_STATUS_TONES,
  MAINTENANCE_STATUS_LABELS,
} from "@/lib/utils/ops-labels";
import type {
  BusStatus,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  MaintenanceStatus,
} from "@/types/ops";

export function BusStatusBadge({
  status,
  className,
}: {
  status: BusStatus;
  className?: string;
}) {
  return (
    <Badge variant={BUS_STATUS_TONES[status]} className={className}>
      {BUS_STATUS_LABELS[status]}
    </Badge>
  );
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  return <Badge variant={INCIDENT_STATUS_TONES[status]}>{INCIDENT_STATUS_LABELS[status]}</Badge>;
}

export function IncidentSeverityBadge({ severity }: { severity: IncidentSeverity }) {
  return (
    <Badge variant={INCIDENT_SEVERITY_TONES[severity]}>
      {INCIDENT_SEVERITY_LABELS[severity]}
    </Badge>
  );
}

export function IncidentCategoryBadge({ category }: { category: IncidentCategory }) {
  return <Badge variant="outline">{INCIDENT_CATEGORY_LABELS[category]}</Badge>;
}

export function MaintenanceStatusBadge({ status }: { status: MaintenanceStatus }) {
  const tone: BadgeProps["variant"] =
    status === "COMPLETED"
      ? "success"
      : status === "IN_PROGRESS"
        ? "accent"
        : status === "CANCELLED"
          ? "outline"
          : "warning";

  return <Badge variant={tone}>{MAINTENANCE_STATUS_LABELS[status]}</Badge>;
}

export function DataProvenanceNote({ className }: { className?: string }) {
  return (
    <p className={className}>
      Catatan: seluruh data armada, pengemudi, dan status operasional pada modul ini
      adalah <strong>data demonstrasi</strong> yang disimpan terpisah dari dataset GTFS
      resmi TransJakarta.
    </p>
  );
}