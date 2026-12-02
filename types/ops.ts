/**
 * Shared DTOs for the fleet-management modules.
 *
 * These mirror the Prisma enums as string unions so client components can use
 * them without importing the Prisma runtime.
 */

export type RoleName = "PASSENGER" | "DRIVER" | "ADMIN";

export type BusStatus =
  | "IN_SERVICE"
  | "RESTING"
  | "REFUELING"
  | "CHARGING"
  | "MAINTENANCE"
  | "BREAKDOWN"
  | "INCIDENT"
  | "OUT_OF_SERVICE";

export type BusType = "DIESEL" | "ELECTRIC" | "HYBRID";

export type ShiftStatus = "ON_SHIFT" | "OFF_SHIFT";

export type IncidentCategory =
  | "TRAFFIC_ACCIDENT"
  | "ROAD_CLOSURE"
  | "HEAVY_TRAFFIC"
  | "FLOOD"
  | "VEHICLE_BREAKDOWN"
  | "ROAD_CONSTRUCTION"
  | "FALLEN_TREE"
  | "BUS_STOP_DISRUPTION"
  | "OTHER";

export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type IncidentStatus =
  | "REPORTED"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "REJECTED";

export type IncidentUpdateKind =
  | "CREATED"
  | "STATUS_CHANGE"
  | "SEVERITY_CHANGE"
  | "VERIFICATION"
  | "ASSIGNMENT"
  | "NOTE";

export type VehicleCondition = "GOOD" | "MINOR_ISSUE" | "MAJOR_ISSUE" | "UNSAFE";

export type MaintenanceKind = "SCHEDULED" | "UNSCHEDULED";

export type MaintenanceCategory =
  | "ROUTINE_SERVICE"
  | "ENGINE"
  | "BRAKES"
  | "TIRES"
  | "ELECTRICAL"
  | "BODY_INTERIOR"
  | "AIR_CONDITIONING"
  | "CLEANING"
  | "OTHER";

export type MaintenanceStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type EnergyLogKind = "REFUELING" | "CHARGING";

export type NotificationKind =
  | "INCIDENT_REPORTED"
  | "INCIDENT_VERIFIED"
  | "INCIDENT_REJECTED"
  | "INCIDENT_SEVERITY_CHANGED"
  | "INCIDENT_ASSIGNED"
  | "INCIDENT_RESOLVED"
  | "BUS_BREAKDOWN"
  | "MAINTENANCE_SCHEDULED"
  | "DRIVER_STATUS_CHANGED"
  | "SHIFT_STARTED"
  | "SHIFT_ENDED"
  | "ACCOUNT_UPDATED";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  driverId: string | null;
  busId: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

/** Driver dashboard payload: assignment, shift and last known status. */
export interface DriverOverview {
  driver: {
    id: string;
    licenseNumber: string;
    phone: string | null;
    active: boolean;
    hiredAt: string | null;
  };
  assignment: {
    id: string;
    busId: string;
    startedAt: string | null;
    endedAt: string | null;
    shiftStatus: ShiftStatus;
    route: { id: string; routeId: string; shortName: string; longName: string } | null;
    trip: { id: string; tripId: string; headsign: string | null } | null;
  } | null;
  bus: {
    id: string;
    fleetNumber: string;
    plateNumber: string;
    busType: BusType;
    status: BusStatus;
    statusUpdatedAt: string;
    statusNote: string | null;
    lastLatitude: number | null;
    lastLongitude: number | null;
    lastLocationAt: string | null;
  } | null;
  assignedRouteId: string | null;
  lastShiftMinutes: number | null;
  openIncidentCount: number;
  notices: string[];
}

export interface DriverHistoryItem {
  id: string;
  kind: "STATUS" | "SHIFT" | "INCIDENT" | "CONDITION" | "ENERGY";
  at: string;
  title: string;
  detail: string;
}

export interface FleetRow {
  id: string;
  fleetNumber: string;
  plateNumber: string;
  busType: BusType;
  status: BusStatus;
  statusUpdatedAt: string;
  statusNote: string | null;
  isPublicStatus: boolean;
  active: boolean;
  isDemoRecord: boolean;
  driverName: string | null;
  routeLabel: string | null;
  lastLatitude: number | null;
  lastLongitude: number | null;
  lastLocationAt: string | null;
  activeIncident: {
    id: string;
    code: string;
    category: IncidentCategory;
    status: IncidentStatus;
  } | null;
}

export interface FleetMapPoint {
  id: string;
  fleetNumber: string;
  busType: BusType;
  status: BusStatus;
  latitude: number;
  longitude: number;
  lastLocationAt: string;
  stale: boolean;
  ageMinutes: number | null;
}

export interface AdminStats {
  totalBuses: number;
  inService: number;
  refueling: number;
  charging: number;
  maintenance: number;
  breakdown: number;
  outOfService: number;
  activeIncidents: number;
  /** Unresolved incidents whose severity is CRITICAL. */
  criticalIncidents: number;
  totalDrivers: number;
  activeDrivers: number;
  onShiftDrivers: number;
  openMaintenance: number;
  unverifiedIncidents: number;
}

export interface IncidentUpdateDto {
  id: string;
  kind: IncidentUpdateKind;
  note: string | null;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  fromSeverity: IncidentSeverity | null;
  toSeverity: IncidentSeverity | null;
  internal: boolean;
  authorName: string;
  authorRole: RoleName;
  createdAt: string;
}

export interface IncidentSummaryDto {
  id: string;
  code: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  verifiedSeverity: IncidentSeverity | null;
  status: IncidentStatus;
  description: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  publicVisible: boolean;
  busFleetNumber: string | null;
  routeLabel: string | null;
  driverName: string | null;
  reporterName: string;
  supervisorName: string | null;
  latitude: number | null;
  longitude: number | null;
  photoCount: number;
  estimatedDurationMinutes: number | null;
}

export interface IncidentDetailDto extends IncidentSummaryDto {
  photoUrls: string[];
  resolutionNote: string | null;
  affectedBuses: { id: string; fleetNumber: string }[];
  affectedRoutes: { id: string; shortName: string; longName: string }[];
  updates: IncidentUpdateDto[];
}

export interface PublicIncidentDto {
  id: string;
  code: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  description: string;
  occurredAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  estimatedDurationMinutes: number | null;
  routeLabel: string | null;
  /**
   * Reported coordinates of the disruption. Road-level incidents are public
   * information (road closure, flooding, halted bus); `null` when the report
   * carried no location, in which case the map draws no marker for it.
   */
  latitude: number | null;
  longitude: number | null;
  isRouteSpecific: boolean;
}

/**
 * One row of the merged fleet activity feed. The `kind` field records which
 * operational table produced the row, so the UI never presents a maintenance
 * booking as if it were a GPS report.
 */
export type ActivityKind = "STATUS" | "INCIDENT" | "MAINTENANCE" | "ENERGY";

export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  at: string;
  /** Fleet number, or the incident code for network-wide incidents. */
  vehicle: string;
  /** Route label when the record carries one, otherwise `null`. */
  route: string | null;
  /** Operational action in Indonesian, e.g. "Masuk perawatan". */
  activity: string;
  /** Status token used for the row badge, e.g. `IN_SERVICE` or `IN_PROGRESS`. */
  status: string;
  /** Badge tone hint aligned with the shared badge variants. */
  tone: "default" | "secondary" | "outline" | "muted" | "accent" | "success" | "warning";
  /** Shortnote/annotation recorded with the action, when present. */
  detail: string | null;
  /** Internal link to the record that produced this row. */
  href: string | null;
}

export interface PublicFleetDto {
  id: string;
  fleetNumber: string;
  busType: BusType;
  status: BusStatus;
  statusUpdatedAt: string;
  statusNote: string | null;
  routeLabel: string | null;
  latitude: number | null;
  longitude: number | null;
  lastLocationAt: string | null;
}

export interface MaintenanceDto {
  id: string;
  busId: string;
  fleetNumber: string;
  kind: MaintenanceKind;
  category: MaintenanceCategory;
  status: MaintenanceStatus;
  condition: VehicleCondition | null;
  scheduledFor: string | null;
  startedAt: string | null;
  completedAt: string | null;
  odometerKm: number | null;
  notes: string | null;
  createdAt: string;
  createdByName: string;
}

export interface DriverRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  licenseNumber: string;
  active: boolean;
  isDemoAccount: boolean;
  busId: string | null;
  busFleetNumber: string | null;
  routeLabel: string | null;
  shiftStatus: ShiftStatus;
  openIncidentCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface BusOption {
  id: string;
  fleetNumber: string;
  plateNumber: string;
  busType: BusType;
  status: BusStatus;
  active: boolean;
}

export interface RouteOption {
  id: string;
  routeId: string;
  shortName: string;
  longName: string;
}

export interface NotificationDto {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorName: string | null;
  actorRole: RoleName | null;
  ipAddress: string | null;
  createdAt: string;
  metadata: unknown;
}

export interface BusStatusLogDto {
  id: string;
  status: BusStatus;
  note: string | null;
  facilityName: string | null;
  latitude: number | null;
  longitude: number | null;
  estimatedCompletionAt: string | null;
  publicVisible: boolean;
  authorName: string;
  driverName: string | null;
  createdAt: string;
}

export interface EnergyLogDto {
  id: string;
  kind: EnergyLogKind;
  facilityName: string;
  startedAt: string;
  estimatedCompletionAt: string | null;
  completedAt: string | null;
  litres: number | null;
  kwh: number | null;
  notes: string | null;
  driverName: string | null;
}

export interface BusDetailDto {
  bus: {
    id: string;
    fleetNumber: string;
    plateNumber: string;
    busType: BusType;
    capacity: number | null;
    status: BusStatus;
    statusUpdatedAt: string;
    statusNote: string | null;
    isPublicStatus: boolean;
    active: boolean;
    isDemoRecord: boolean;
    lastLatitude: number | null;
    lastLongitude: number | null;
    lastLocationAt: string | null;
  };
  assignedDrivers: { id: string; name: string; licenseNumber: string; active: boolean }[];
  routeLabel: string | null;
  statusLogs: BusStatusLogDto[];
  maintenance: MaintenanceDto[];
  energyLogs: EnergyLogDto[];
  incidents: { id: string; code: string; category: IncidentCategory; status: IncidentStatus }[];
}

export interface DriverActivityItem {
  id: string;
  kind: "STATUS" | "SHIFT" | "INCIDENT" | "CONDITION";
  at: string;
  title: string;
  detail: string;
}