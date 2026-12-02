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
import type { DriverRow } from "@/types/ops";

const inputClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Create a driver account (user + profile + optional assignment). */
export function DriverCreateForm({ onDone }: { onDone: () => void }) {
  const options = useOpsOptionsQuery();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [busId, setBusId] = useState("");
  const [routeId, setRouteId] = useState("");

  const mutation = usePostMutation<DriverRow>("/api/admin/drivers", [
    ["ops", "drivers"],
    opsKeys.adminStats,
  ]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await mutation.mutateAsync({
        name,
        email,
        password,
        licenseNumber,
        phone: phone || undefined,
        busId: busId || null,
        routeId: routeId || null,
      });
      toast.success("Akun pengemudi dibuat.");
      onDone();
    } catch (error) {
      toast.error(
        error instanceof ClientApiError ? error.message : "Gagal membuat akun pengemudi.",
      );
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm font-medium">Akun pengemudi baru</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-driver-name">Nama lengkap</Label>
            <input
              id="new-driver-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-driver-email">Email</Label>
            <input
              id="new-driver-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-driver-password">Kata sandi awal</Label>
            <input
              id="new-driver-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-driver-license">Nomor SIM</Label>
            <input
              id="new-driver-license"
              value={licenseNumber}
              onChange={(event) => setLicenseNumber(event.target.value)}
              required
              minLength={3}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-driver-phone">Telepon (opsional)</Label>
            <input
              id="new-driver-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-driver-bus">Bus</Label>
            <Select value={busId} onValueChange={setBusId}>
              <SelectTrigger id="new-driver-bus">
                <SelectValue placeholder="Belum ditugaskan" />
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

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="new-driver-route">Rute awal</Label>
            <Select value={routeId} onValueChange={setRouteId}>
              <SelectTrigger id="new-driver-route">
                <SelectValue placeholder="Belum ditugaskan" />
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

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan akun pengemudi
        </Button>
      </form>
    </Card>
  );
}