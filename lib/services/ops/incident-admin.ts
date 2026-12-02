import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import { badRequest, notFound, type AuthUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyUser } from "@/lib/services/ops/notifications";
import { getIncidentDetail } from "@/lib/services/ops/incidents";
import type { IncidentSeverity, IncidentStatus } from "@/types/ops";

export interface IncidentAdminUpdateInput {
  action: "VERIFY" | "REJECT" | "SET_STATUS" | "SET_SEVERITY" | "ASSIGN" | "NOTE" | "RESOLVE";
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  supervisorId?: string | null;
  note?: string;
  internal: boolean;
  estimatedDurationMinutes?: number | null;
  resolutionNote?: string;
  publicVisible?: boolean;
  affectedBusIds?: string[];
  affectedRouteIds?: string[];
}

/**
 * Administrator incident workflow: verification, rejection, severity changes,
 * supervision assignment, status updates and internal notes. Every mutation
 * writes an `IncidentUpdate` row so the audit history stays complete.
 */
export async function applyIncidentUpdate(
  actor: AuthUser,
  incidentId: string,
  input: IncidentAdminUpdateInput,
  request?: Request,
) {
  const incident = await prisma.incident.findUnique({ where: { id: incidentId } });
  if (!incident) throw notFound("Insiden tidak ditemukan.");

  const data: Record<string, unknown> = {};
  const updateRows: Array<Record<string, unknown>> = [];
  let reporterNotice: { kind: string; title: string; body: string } | null = null;
  let notifySupervisorId: string | null = null;

  if (input.publicVisible !== undefined) data.publicVisible = input.publicVisible;
  if (input.estimatedDurationMinutes !== undefined) {
    data.estimatedDurationMinutes = input.estimatedDurationMinutes;
  }

  switch (input.action) {
    case "VERIFY": {
      const severity = input.severity ?? incident.severity;
      data.status = "VERIFIED";
      data.verifiedSeverity = severity;
      updateRows.push({
        kind: "VERIFICATION",
        note: input.note ?? "Laporan diverifikasi oleh administrator.",
        fromStatus: incident.status,
        toStatus: "VERIFIED",
        fromSeverity: incident.verifiedSeverity,
        toSeverity: severity,
        internal: input.internal,
      });
      reporterNotice = {
        kind: "INCIDENT_VERIFIED",
        title: `Laporan ${incident.code} terverifikasi`,
        body: "Laporan insiden Anda telah diverifikasi oleh petugas operasional.",
      };
      break;
    }

    case "REJECT": {
      if (!input.note) throw badRequest("Alasan penolakan wajib diisi.");
      data.status = "REJECTED";
      updateRows.push({
        kind: "VERIFICATION",
        note: input.note,
        fromStatus: incident.status,
        toStatus: "REJECTED",
        internal: input.internal,
      });
      reporterNotice = {
        kind: "INCIDENT_REJECTED",
        title: `Laporan ${incident.code} ditolak`,
        body: input.note,
      };
      break;
    }

    case "SET_STATUS": {
      if (!input.status) throw badRequest("Status baru wajib diisi.");

      data.status = input.status;

      if (input.status === "RESOLVED") {
        data.resolvedAt = new Date();
        data.resolutionNote =
          input.resolutionNote ?? input.note ?? "Insiden dinyatakan selesai.";
        reporterNotice = {
          kind: "INCIDENT_RESOLVED",
          title: `Laporan ${incident.code} selesai`,
          body: String(data.resolutionNote).slice(0, 240),
        };
      } else {
        data.resolvedAt = null;
      }

      updateRows.push({
        kind: "STATUS_CHANGE",
        note: input.note ?? null,
        fromStatus: incident.status,
        toStatus: input.status,
        internal: input.internal,
      });
      break;
    }

    case "RESOLVE": {
      data.status = "RESOLVED";
      data.resolvedAt = new Date();
      data.resolutionNote = input.resolutionNote ?? input.note ?? "Insiden dinyatakan selesai.";
      updateRows.push({
        kind: "STATUS_CHANGE",
        note: data.resolutionNote,
        fromStatus: incident.status,
        toStatus: "RESOLVED",
        internal: input.internal,
      });
      reporterNotice = {
        kind: "INCIDENT_RESOLVED",
        title: `Laporan ${incident.code} selesai`,
        body: String(data.resolutionNote).slice(0, 240),
      };
      break;
    }

    case "SET_SEVERITY": {
      if (!input.severity) throw badRequest("Tingkat keparahan baru wajib diisi.");
      data.severity = input.severity;

      if (incident.status === "VERIFIED" || incident.status === "IN_PROGRESS") {
        data.verifiedSeverity = input.severity;
      }

      updateRows.push({
        kind: "SEVERITY_CHANGE",
        note: input.note ?? null,
        fromSeverity: incident.verifiedSeverity ?? incident.severity,
        toSeverity: input.severity,
        internal: input.internal,
      });

      reporterNotice = {
        kind: "INCIDENT_SEVERITY_CHANGED",
        title: `Tingkat keparahan ${incident.code} diperbarui`,
        body: `Tingkat keparahan baru: ${input.severity}.`,
      };
      break;
    }

    case "ASSIGN": {
      if (input.supervisorId) {
        const supervisor = await prisma.user.findUnique({
          where: { id: input.supervisorId },
          include: { role: true },
        });

        if (!supervisor || !supervisor.active || supervisor.role.name !== "ADMIN") {
          throw badRequest("Supervisor operasional tidak valid.");
        }
      }

      data.assignedSupervisorId = input.supervisorId ?? null;
      if (incident.status === "REPORTED") data.status = "UNDER_REVIEW";

      updateRows.push({
        kind: "ASSIGNMENT",
        note:
          input.note ??
          (input.supervisorId
            ? "Ditugaskan ke supervisor operasional."
            : "Penugasan supervisor dibatalkan."),
        fromStatus: incident.status,
        toStatus: (data.status as IncidentStatus | undefined) ?? null,
        internal: input.internal,
      });

      notifySupervisorId = input.supervisorId ?? null;
      break;
    }

    case "NOTE": {
      if (!input.note) throw badRequest("Catatan tidak boleh kosong.");

      await prisma.incident.update({
        where: { id: incidentId },
        data: {
          ...(input.publicVisible !== undefined ? { publicVisible: input.publicVisible } : {}),
          ...(input.estimatedDurationMinutes !== undefined
            ? { estimatedDurationMinutes: input.estimatedDurationMinutes }
            : {}),
        },
      });

      await prisma.incidentUpdate.create({
        data: {
          incidentId,
          authorId: actor.id,
          kind: "NOTE",
          note: input.note,
          internal: input.internal,
        },
      });

      await recordAudit({
        actor,
        action: "INCIDENT_NOTE_ADDED",
        entityType: "Incident",
        entityId: incidentId,
        metadata: { internal: input.internal },
        request,
      });

      return getIncidentDetail(incidentId);
    }

    default:
      throw badRequest("Aksi tidak dikenali.");
  }

  const relationLinks: Record<string, unknown> = {};

  if (input.affectedBusIds) {
    relationLinks.buses = { set: input.affectedBusIds.map((id) => ({ id })) };
  }

  if (input.affectedRouteIds) {
    relationLinks.routes = { set: input.affectedRouteIds.map((id) => ({ id })) };
  }

  await prisma.$transaction(async (tx) => {
    await tx.incident.update({
      where: { id: incidentId },
      data: {
        ...(data as unknown as Prisma.IncidentUncheckedUpdateInput),
        ...relationLinks,
      },
    });

    for (const row of updateRows) {
      await tx.incidentUpdate.create({
        data: {
          ...(row as unknown as Prisma.IncidentUpdateUncheckedCreateInput),
          incidentId,
          authorId: actor.id,
        },
      });
    }
  });

  if (incident.reportedById && reporterNotice) {
    await notifyUser(incident.reportedById, {
      kind: reporterNotice.kind as never,
      title: reporterNotice.title,
      body: reporterNotice.body,
      entityType: "Incident",
      entityId: incidentId,
    });
  }

  if (notifySupervisorId && notifySupervisorId !== actor.id) {
    await notifyUser(notifySupervisorId, {
      kind: "INCIDENT_ASSIGNED",
      title: `Insiden ${incident.code} ditugaskan kepada Anda`,
      body: incident.description.slice(0, 200),
      entityType: "Incident",
      entityId: incidentId,
    });
  }

  await recordAudit({
    actor,
    action: `INCIDENT_${input.action}`,
    entityType: "Incident",
    entityId: incidentId,
    metadata: { action: input.action, affectedFields: Object.keys(data) },
    request,
  });

  return getIncidentDetail(incidentId);
}