"use client";

import { Loader2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { BUS_STATUS_LABELS, BUS_STATUS_ORDER } from "@/lib/utils/ops-labels";
import type { BusStatus } from "@/types/ops";

interface BusEditCardProps {
  status: BusStatus;
  statusNote: string;
  active: boolean;
  isPublicStatus: boolean;
  busy: boolean;
  onStatusChange: (status: BusStatus) => void;
  onNoteChange: (note: string) => void;
  onActiveChange: (active: boolean) => void;
  onPublicChange: (visible: boolean) => void;
  onSaveStatus: () => void;
  onSaveSettings: () => void;
}

/** Editable operational fields for one bus. */
export function BusEditCard({
  status,
  statusNote,
  active,
  isPublicStatus,
  busy,
  onStatusChange,
  onNoteChange,
  onActiveChange,
  onPublicChange,
  onSaveStatus,
  onSaveSettings,
}: BusEditCardProps) {
  return (
    <Card className="space-y-3 p-4">
      <p className="text-sm font-medium">Ubah data operasional</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bus-status">Status</Label>
          <Select value={status} onValueChange={(value) => onStatusChange(value as BusStatus)}>
            <SelectTrigger id="bus-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BUS_STATUS_ORDER.map((value) => (
                <SelectItem key={value} value={value}>
                  {BUS_STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bus-status-note">Catatan status</Label>
          <input
            id="bus-status-note"
            value={statusNote}
            onChange={(event) => onNoteChange(event.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-2">
          <Switch id="bus-active" checked={active} onCheckedChange={onActiveChange} />
          <Label htmlFor="bus-active">Bus aktif</Label>
        </span>
        <span className="flex items-center gap-2">
          <Switch
            id="bus-public-status"
            checked={isPublicStatus}
            onCheckedChange={onPublicChange}
          />
          <Label htmlFor="bus-public-status">Status publik</Label>
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={onSaveStatus}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan status
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onSaveSettings}>
          Simpan pengaturan
        </Button>
      </div>
    </Card>
  );
}