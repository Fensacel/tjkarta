"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { opsKeys, useOpsOptionsQuery, usePatchMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { INCIDENT_SEVERITY_LABELS, INCIDENT_STATUS_LABELS } from "@/lib/utils/ops-labels";
import type { IncidentDetailDto, IncidentSeverity, IncidentStatus } from "@/types/ops";
import { IncidentActionButtons } from "@/components/admin/incident-action-buttons";

type IncidentAction =
  | "VERIFY"
  | "REJECT"
  | "SET_STATUS"
  | "SET_SEVERITY"
  | "ASSIGN"
  | "NOTE"
  | "RESOLVE";

const SEVERITIES: IncidentSeverity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const STATUSES: IncidentStatus[] = [
  "REPORTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
];

function errorMessage(error: unknown) {
  if (error instanceof ClientApiError) return error.message;
  return "Aksi gagal diproses. Coba lagi.";
}

/** Administrator actions for one incident. Mutations invalidate the queue. */
export function IncidentActionPanel({ detail }: { detail: IncidentDetailDto }) {
  const options = useOpsOptionsQuery();

  const [severity, setSeverity] = useState<IncidentSeverity>(
    detail.verifiedSeverity ?? detail.severity,
  );
  const [status, setStatus] = useState<IncidentStatus>(detail.status);
  const [supervisorId, setSupervisorId] = useState<string>("");
  const [note, setNote] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [publicVisible, setPublicVisible] = useState(detail.publicVisible);
  const [internal, setInternal] = useState(true);

  const mutation = usePatchMutation<IncidentDetailDto>(
    `/api/admin/incidents/${encodeURIComponent(detail.id)}`,
    [["ops", "incidents"], opsKeys.incident(detail.id), opsKeys.adminStats],
  );

  async function run(action: IncidentAction, extra: Record<string, unknown> = {}) {
    try {
      await mutation.mutateAsync({
        action,
        note: note || undefined,
        internal,
        publicVisible,
        ...extra,
      });
      toast.success("Insiden diperbarui.");
      setNote("");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3">
      <p className="text-xs font-medium">Tindakan administrator</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="action-severity">Tingkat keparahan</Label>
          <Select value={severity} onValueChange={(value) => setSeverity(value as IncidentSeverity)}>
            <SelectTrigger id="action-severity">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SEVERITIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {INCIDENT_SEVERITY_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="action-status">Status</Label>
          <Select value={status} onValueChange={(value) => setStatus(value as IncidentStatus)}>
            <SelectTrigger id="action-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {INCIDENT_STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="action-supervisor">Supervisor operasional</Label>
        <Select value={supervisorId} onValueChange={setSupervisorId}>
          <SelectTrigger id="action-supervisor">
            <SelectValue placeholder="Pilih supervisor" />
          </SelectTrigger>
          <SelectContent>
            {(options.data?.supervisors ?? []).map((supervisor) => (
              <SelectItem key={supervisor.id} value={supervisor.id}>
                {supervisor.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="action-note">Catatan</Label>
        <textarea
          id="action-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="Wajib untuk penolakan, opsional untuk aksi lain"
          className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="action-resolution">Catatan penyelesaian</Label>
        <input
          id="action-resolution"
          value={resolutionNote}
          onChange={(event) => setResolutionNote(event.target.value)}
          placeholder="Ringkasan tindakan penutupan insiden"
          className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="flex items-center gap-2">
          <Switch id="action-public" checked={publicVisible} onCheckedChange={setPublicVisible} />
          <Label htmlFor="action-public">Tampilkan ke penumpang</Label>
        </span>
        <span className="flex items-center gap-2">
          <Switch id="action-internal" checked={internal} onCheckedChange={setInternal} />
          <Label htmlFor="action-internal">Catatan internal</Label>
        </span>
      </div>
      <IncidentActionButtons
        busy={mutation.isPending}
        hasNote={note.trim().length > 0}
        onVerify={() => void run("VERIFY", { severity })}
        onReject={() => void run("REJECT")}
        onSetStatus={() =>
          void run("SET_STATUS", {
            status,
            resolutionNote: status === "RESOLVED" ? resolutionNote || undefined : undefined,
          })
        }
        onSetSeverity={() => void run("SET_SEVERITY", { severity })}
        onAssign={() => void run("ASSIGN", { supervisorId: supervisorId || null })}
        onResolve={() =>
          void run("RESOLVE", { resolutionNote: resolutionNote || note || undefined })
        }
        onNote={() => void run("NOTE")}
      />
    </div>
  );
}