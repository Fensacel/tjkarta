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
import { Switch } from "@/components/ui/switch";
import { opsKeys, useOpsOptionsQuery, usePostMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";
import type { BusDetailDto, BusType } from "@/types/ops";

const inputClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const BUS_TYPES: BusType[] = ["DIESEL", "ELECTRIC", "HYBRID"];

/** Register a new bus. New buses start as OUT_OF_SERVICE. */
export function BusCreateForm({ onDone }: { onDone: () => void }) {
  const options = useOpsOptionsQuery();

  const [fleetNumber, setFleetNumber] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [busType, setBusType] = useState<BusType>("DIESEL");
  const [capacity, setCapacity] = useState("");
  const [routeId, setRouteId] = useState("");
  const [isPublicStatus, setPublicStatus] = useState(true);

  const mutation = usePostMutation<BusDetailDto>("/api/admin/buses", [
    opsKeys.buses,
    ["ops", "fleet"],
    ["ops", "options"],
    opsKeys.adminStats,
  ]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await mutation.mutateAsync({
        fleetNumber,
        plateNumber,
        busType,
        capacity: capacity ? Number(capacity) : null,
        routeId: routeId || null,
        isPublicStatus,
      });
      toast.success("Bus terdaftar dengan status tidak beroperasi.");
      onDone();
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Gagal mendaftarkan bus.");
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm font-medium">Bus baru</p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="bus-fleet">Nomor lambung</Label>
            <input
              id="bus-fleet"
              value={fleetNumber}
              onChange={(event) => setFleetNumber(event.target.value)}
              required
              minLength={2}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bus-plate">Nomor pelat</Label>
            <input
              id="bus-plate"
              value={plateNumber}
              onChange={(event) => setPlateNumber(event.target.value)}
              required
              minLength={3}
              placeholder="B 1234 XYZ"
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bus-type">Jenis</Label>
            <Select value={busType} onValueChange={(value) => setBusType(value as BusType)}>
              <SelectTrigger id="bus-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BUS_TYPES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {BUS_TYPE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bus-capacity">Kapasitas</Label>
            <input
              id="bus-capacity"
              type="number"
              min={1}
              max={300}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="bus-route">Rute (opsional)</Label>
            <Select value={routeId} onValueChange={setRouteId}>
              <SelectTrigger id="bus-route">
                <SelectValue placeholder="Belum ada rute" />
              </SelectTrigger>
              <SelectContent>
                {(options.data?.routes ?? []).slice(0, 60).map((route) => (
                  <SelectItem key={route.id} value={route.id}>
                    {route.shortName} · {route.longName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border p-3">
          <Switch id="bus-public" checked={isPublicStatus} onCheckedChange={setPublicStatus} />
          <Label htmlFor="bus-public">Status bus boleh tampil ke penumpang</Label>
        </div>

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan bus
        </Button>
      </form>
    </Card>
  );
}