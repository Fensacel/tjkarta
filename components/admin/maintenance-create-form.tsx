"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { opsKeys, useOpsOptionsQuery, usePostMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { localInputToIso } from "@/lib/utils/format";
import {
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_KIND_LABELS,
  MAINTENANCE_STATUS_LABELS,
} from "@/lib/utils/ops-labels";
import type {
  MaintenanceCategory,
  MaintenanceDto,
  MaintenanceKind,
  MaintenanceStatus,
} from "@/types/ops";

const inputClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const KINDS: MaintenanceKind[] = ["SCHEDULED", "UNSCHEDULED"];
const CATEGORIES = Object.keys(MAINTENANCE_CATEGORY_LABELS) as MaintenanceCategory[];
const STATUSES: MaintenanceStatus[] = ["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

/** Schedule or log a maintenance job for one bus. */
export function MaintenanceCreateForm({ onDone }: { onDone: () => void }) {
  const options = useOpsOptionsQuery();

  const [busId, setBusId] = useState("");
  const [kind, setKind] = useState<MaintenanceKind>("SCHEDULED");
  const [category, setCategory] = useState<MaintenanceCategory>("ROUTINE_SERVICE");
  const [status, setStatus] = useState<MaintenanceStatus>("PLANNED");
  const [scheduledFor, setScheduledFor] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [notes, setNotes] = useState("");

  const mutation = usePostMutation<MaintenanceDto>("/api/admin/maintenance", [
    ["ops", "maintenance"],
    opsKeys.adminStats,
  ]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!busId) {
      toast.error("Pilih bus terlebih dahulu.");
      return;
    }

    try {
      await mutation.mutateAsync({
        busId,
        kind,
        category,
        status,
        scheduledFor: scheduledFor ? localInputToIso(scheduledFor) : null,
        startedAt: status === "IN_PROGRESS" ? new Date().toISOString() : null,
        completedAt: status === "COMPLETED" ? new Date().toISOString() : null,
        odometerKm: odometerKm ? Number(odometerKm) : null,
        notes: notes || null,
      });
      toast.success("Catatan perawatan dibuat.");
      onDone();
    } catch (error) {
      toast.error(
        error instanceof ClientApiError ? error.message : "Gagal membuat catatan perawatan.",
      );
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm font-medium">Perawatan baru</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="maintenance-bus">Bus</Label>
            <Select value={busId} onValueChange={setBusId}>
              <SelectTrigger id="maintenance-bus">
                <SelectValue placeholder="Pilih bus" />
              </SelectTrigger>
              <SelectContent>
                {(options.data?.buses ?? []).map((bus) => (
                  <SelectItem key={bus.id} value={bus.id}>
                    {bus.fleetNumber} · {bus.plateNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maintenance-kind">Jenis</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as MaintenanceKind)}>
              <SelectTrigger id="maintenance-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {MAINTENANCE_KIND_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maintenance-category">Kategori</Label>
            <Select
              value={category}
              onValueChange={(value) => setCategory(value as MaintenanceCategory)}
            >
              <SelectTrigger id="maintenance-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {MAINTENANCE_CATEGORY_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maintenance-status-new">Status awal</Label>
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as MaintenanceStatus)}
            >
              <SelectTrigger id="maintenance-status-new">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {MAINTENANCE_STATUS_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maintenance-schedule">Jadwal</Label>
            <input
              id="maintenance-schedule"
              type="datetime-local"
              value={scheduledFor}
              onChange={(event) => setScheduledFor(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maintenance-odometer">Odometer (km)</Label>
            <input
              id="maintenance-odometer"
              type="number"
              min={0}
              value={odometerKm}
              onChange={(event) => setOdometerKm(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="maintenance-notes">Catatan</Label>
          <textarea
            id="maintenance-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            placeholder="Rincian pekerjaan atau temuan teknisi"
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan perawatan
        </Button>
      </form>
    </Card>
  );
}