"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, InlineLoader } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  opsKeys,
  useDriverDetailQuery,
  useOpsOptionsQuery,
  usePatchMutation,
} from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { formatDateTime, formatIsoRelative } from "@/lib/utils/format";
import type { DriverActivityItem, DriverRow } from "@/types/ops";

/** Driver profile, activity feed and administrative edits. */
export function DriverDetailSheet({
  driverId,
  onClose,
}: {
  driverId: string | null;
  onClose: () => void;
}) {
  const detail = useDriverDetailQuery(driverId);

  return (
    <Sheet
      open={Boolean(driverId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="tj-scroll w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{detail.data?.driver.name ?? "Detail pengemudi"}</SheetTitle>
          <SheetDescription>
            Perubahan akun dan penugasan langsung tersimpan di basis data operasional.
          </SheetDescription>
        </SheetHeader>

        {detail.isLoading ? <InlineLoader label="Memuat profil pengemudi..." /> : null}

        {detail.isError ? (
          <EmptyState
            title="Profil tidak dapat dimuat"
            description={detail.error instanceof Error ? detail.error.message : undefined}
          />
        ) : null}

        {detail.data ? (
          <DriverProfile driver={detail.data.driver} activity={detail.data.activity} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function DriverProfile({
  driver,
  activity,
}: {
  driver: DriverRow;
  activity: DriverActivityItem[];
}) {
  const options = useOpsOptionsQuery();
  const [busId, setBusId] = useState(driver.busId ?? "");
  const [password, setPassword] = useState("");

  const mutation = usePatchMutation<DriverRow>(
    `/api/admin/drivers/${encodeURIComponent(driver.id)}`,
    [["ops", "drivers"], opsKeys.driver(driver.id), opsKeys.adminStats],
  );

  async function patch(body: Record<string, unknown>, message: string) {
    try {
      await mutation.mutateAsync(body);
      toast.success(message);
    } catch (error) {
      toast.error(
        error instanceof ClientApiError ? error.message : "Perubahan gagal disimpan.",
      );
    }
  }

  return (
    <div className="space-y-4">
      <dl className="grid gap-2 rounded-xl border border-border p-3 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="break-all">{driver.email}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Telepon</dt>
          <dd>{driver.phone ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">SIM</dt>
          <dd>{driver.licenseNumber}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            {driver.active ? "Aktif" : "Nonaktif"} ·{" "}
            {driver.shiftStatus === "ON_SHIFT" ? "bertugas" : "tidak bertugas"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Bus / rute</dt>
          <dd>
            {driver.busFleetNumber ?? "—"} · {driver.routeLabel ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Login terakhir</dt>
          <dd>{formatDateTime(driver.lastLoginAt)}</dd>
        </div>
      </dl>

      <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3">
        <p className="text-xs font-medium">Administrasi akun</p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={driver.active ? "outline" : "default"}
            disabled={mutation.isPending}
            onClick={() =>
              void patch(
                { active: !driver.active },
                driver.active ? "Akun dinonaktifkan." : "Akun diaktifkan.",
              )
            }
          >
            {driver.active ? "Nonaktifkan akun" : "Aktifkan akun"}
          </Button>
          {driver.isDemoAccount ? <Badge variant="muted">Akun demonstrasi</Badge> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="driver-bus">Penugasan bus</Label>
          <Select value={busId} onValueChange={setBusId}>
            <SelectTrigger id="driver-bus">
              <SelectValue placeholder="Tanpa bus" />
            </SelectTrigger>
            <SelectContent>
              {(options.data?.buses ?? []).map((bus) => (
                <SelectItem key={bus.id} value={bus.id}>
                  {bus.fleetNumber} · {bus.plateNumber}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => void patch({ busId: busId || null }, "Penugasan bus diperbarui.")}
          >
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Simpan penugasan
          </Button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="driver-password">Kata sandi baru</Label>
          <input
            id="driver-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            placeholder="Minimal 8 karakter"
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending || password.length < 8}
            onClick={() => {
              void patch({ password }, "Kata sandi pengemudi diperbarui.");
              setPassword("");
            }}
          >
            Atur ulang kata sandi
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium">Aktivitas terakhir ({activity.length})</p>

        {activity.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada aktivitas tercatat.</p>
        ) : (
          <ol className="space-y-2">
            {activity.slice(0, 15).map((item) => (
              <li key={item.id} className="rounded-xl border border-border px-3 py-2 text-xs">
                <p className="flex flex-wrap items-center gap-2">
                  <Badge variant="muted" className="font-mono text-[10px]">
                    {item.kind}
                  </Badge>
                  <span className="font-medium">{item.title}</span>
                  <span className="ml-auto text-muted-foreground">
                    {formatIsoRelative(item.at)}
                  </span>
                </p>
                <p className="mt-1 text-muted-foreground">{item.detail}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}