"use client";

import * as React from "react";
import { Camera, CheckCircle2, Loader2, MapPin, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { InlineLoader } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useGeolocation } from "@/hooks/use-geolocation";
import { opsKeys, useDriverOverviewQuery, usePostMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { INCIDENT_CATEGORY_LABELS, INCIDENT_SEVERITY_LABELS } from "@/lib/utils/ops-labels";
import { localInputToIso } from "@/lib/utils/format";
import type { IncidentCategory, IncidentSeverity } from "@/types/ops";

const CATEGORIES = Object.keys(INCIDENT_CATEGORY_LABELS) as IncidentCategory[];
const SEVERITIES = Object.keys(INCIDENT_SEVERITY_LABELS) as IncidentSeverity[];

function nowLocalInput(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

async function uploadPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);

  const response = await fetch("/api/uploads", { method: "POST", body: form });
  const body = (await response.json().catch(() => null)) as
    | { success: true; data: { path: string } }
    | { success: false; error: { message: string } }
    | null;

  if (!response.ok || !body || body.success === false) {
    throw new ClientApiError(
      body && body.success === false ? body.error.message : "Gagal mengunggah foto.",
      "UPLOAD_FAILED",
      response.status,
    );
  }

  return body.data.path;
}

/** Mobile-first incident report form for drivers. */
export function DriverIncidentForm() {
  const overview = useDriverOverviewQuery();
  const geolocation = useGeolocation();

  const [category, setCategory] = React.useState<IncidentCategory>("HEAVY_TRAFFIC");
  const [severity, setSeverity] = React.useState<IncidentSeverity>("MEDIUM");
  const [description, setDescription] = React.useState("");
  const [occurredAt, setOccurredAt] = React.useState(nowLocalInput);
  const [estimatedDuration, setEstimatedDuration] = React.useState("");
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [coords, setCoords] = React.useState<{ latitude: number; longitude: number } | null>(null);

  const mutation = usePostMutation<{ code: string }>("/api/driver/incidents", [
    opsKeys.driverIncidents,
    opsKeys.driverOverview,
  ]);

  async function attachPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const path = await uploadPhoto(file);
      setPhotoUrls((previous) => [...previous, path].slice(0, 4));
      toast.success("Foto terlampir.");
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function useCurrentPosition() {
    const position = await geolocation.request();
    if (!position) return;
    setCoords({ latitude: position.lat, longitude: position.lng });
    toast.success("Koordinat disiapkan untuk laporan.");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (description.trim().length < 10) {
      toast.error("Deskripsi minimal 10 karakter.");
      return;
    }

    try {
      const result = await mutation.mutateAsync({
        category,
        severity,
        description,
        occurredAt: localInputToIso(occurredAt) ?? new Date().toISOString(),
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        routeId: overview.data?.assignedRouteId ?? undefined,
        photoUrls,
        estimatedDurationMinutes: estimatedDuration ? Number(estimatedDuration) : undefined,
      });

      toast.success(`Laporan ${result.code} terkirim dan menunggu verifikasi.`);
      setDescription("");
      setPhotoUrls([]);
      setEstimatedDuration("");
      setOccurredAt(nowLocalInput());
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Gagal mengirim laporan.");
    }
  }

  if (overview.isLoading) return <InlineLoader label="Memuat data penugasan..." />;

  const bus = overview.data?.bus;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lampiran otomatis</CardTitle>
          <CardDescription>
            Bus dan identitas pengemudi dilampirkan otomatis dari sesi login dan tidak dapat
            diubah dari formulir ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-xs text-muted-foreground">
          <p>Bus: {bus ? `${bus.fleetNumber} · ${bus.plateNumber}` : "Belum ditugaskan"}</p>
          <p>
            Rute:{" "}
            {overview.data?.assignment?.route
              ? `${overview.data.assignment.route.shortName} · ${overview.data.assignment.route.longName}`
              : "Belum ada rute"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Detail insiden</CardTitle>
          <CardDescription>
            Pilih kategori, tingkat keparahan yang Anda sarankan, dan waktu kejadian.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="category">Kategori insiden</Label>
            <Select
              value={category}
              onValueChange={(value) => setCategory(value as IncidentCategory)}
            >
              <SelectTrigger id="category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {INCIDENT_CATEGORY_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="severity">Saran tingkat keparahan</Label>
            <Select
              value={severity}
              onValueChange={(value) => setSeverity(value as IncidentSeverity)}
            >
              <SelectTrigger id="severity">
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
            <p className="text-[11px] text-muted-foreground">
              Administrator dapat menyesuaikan tingkat keparahan saat verifikasi.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">
              Deskripsi <span className="text-destructive">*</span>
            </Label>
            <textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              placeholder="Jelaskan situasi, lokasi, dan dampak terhadap perjalanan"
              className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="occurredAt">Waktu kejadian</Label>
              <input
                id="occurredAt"
                type="datetime-local"
                value={occurredAt}
                onChange={(event) => setOccurredAt(event.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="duration">Perkiraan durasi (menit)</Label>
              <input
                id="duration"
                type="number"
                min={1}
                max={10080}
                value={estimatedDuration}
                onChange={(event) => setEstimatedDuration(event.target.value)}
                placeholder="Contoh: 45"
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lokasi & foto</CardTitle>
          <CardDescription>Opsional, tetapi sangat membantu proses verifikasi.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => void useCurrentPosition()}
            disabled={geolocation.loading}
          >
            {geolocation.loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <MapPin className="size-4" />
            )}
            Gunakan posisi saat ini
          </Button>

          <p className="text-xs text-muted-foreground">
            {coords
              ? `Koordinat: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
              : "Belum ada koordinat."}
          </p>

          <div className="space-y-2">
            <Label htmlFor="incident-photo" className="flex items-center gap-2">
              <Camera className="size-4" /> Foto bukti (opsional, maksimal 4)
            </Label>
            <input
              id="incident-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => void attachPhoto(event)}
              disabled={uploading || photoUrls.length >= 4}
              className="block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs"
            />
            {uploading ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Upload className="size-3.5 animate-pulse" /> Mengunggah...
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {photoUrls.map((url) => (
                <span
                  key={url}
                  className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px]"
                >
                  <CheckCircle2 className="size-3 text-emerald-600" />
                  {url.replace("/uploads/", "")}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
        Kirim laporan insiden
      </Button>
    </form>
  );
}