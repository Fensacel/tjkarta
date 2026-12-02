"use client";

import * as React from "react";
import { Camera, CheckCircle2, Loader2, MapPin, Upload } from "lucide-react";
import { toast } from "sonner";
import { InlineLoader } from "@/components/common/states";
import { BusStatusBadge } from "@/components/ops/status-badges";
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
import { Switch } from "@/components/ui/switch";
import { useGeolocation } from "@/hooks/use-geolocation";
import { opsKeys, useDriverOverviewQuery, usePostMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { BUS_STATUS_LABELS, DRIVER_REPORTABLE_STATUSES } from "@/lib/utils/ops-labels";
import { formatDateTime, localInputToIso } from "@/lib/utils/format";
import type { BusStatus } from "@/types/ops";

interface UploadResult {
  path: string;
  size: number;
  type: string;
}

async function uploadPhoto(file: File): Promise<UploadResult> {
  const form = new FormData();
  form.append("file", file);

  const response = await fetch("/api/uploads", { method: "POST", body: form });
  const body = (await response.json().catch(() => null)) as
    | { success: true; data: UploadResult }
    | { success: false; error: { message: string } }
    | null;

  if (!response.ok || !body || body.success === false) {
    throw new ClientApiError(
      body && body.success === false ? body.error.message : "Gagal mengunggah foto.",
      "UPLOAD_FAILED",
      response.status,
    );
  }

  return body.data;
}

function formatError(error: unknown) {
  if (error instanceof ClientApiError) return error.message;
  return "Terjadi kesalahan. Coba lagi.";
}

/** Driver status report form (mobile first) with the same rules as the API. */
export function DriverStatusForm() {
  const overview = useDriverOverviewQuery();
  const geolocation = useGeolocation();

  const [status, setStatus] = React.useState<BusStatus>("IN_SERVICE");
  const [note, setNote] = React.useState("");
  const [facilityName, setFacilityName] = React.useState("");
  const [startedAt, setStartedAt] = React.useState("");
  const [estimated, setEstimated] = React.useState("");
  const [publicVisible, setPublicVisible] = React.useState(true);
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [coords, setCoords] = React.useState<{ latitude: number; longitude: number } | null>(null);

  const mutation = usePostMutation("/api/driver/status", [
    opsKeys.driverOverview,
    opsKeys.driverHistory,
  ]);

  const current = overview.data?.bus;
  const needsFacility = status === "REFUELING" || status === "CHARGING";
  const requiresNote = status === "BREAKDOWN";

  async function attachPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const uploaded = await uploadPhoto(file);
      setPhotoUrls((previous) => [...previous, uploaded.path].slice(0, 4));
      toast.success("Foto terlampir.");
    } catch (error) {
      toast.error(formatError(error));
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

    if (requiresNote && note.trim().length < 5) {
      toast.error("Deskripsi kerusakan wajib diisi minimal 5 karakter.");
      return;
    }

    if (needsFacility && (!facilityName.trim() || !startedAt)) {
      toast.error("Lokasi fasilitas dan waktu mulai wajib diisi.");
      return;
    }

    try {
      await mutation.mutateAsync({
        status,
        note: note || undefined,
        facilityName: needsFacility ? facilityName : undefined,
        startedAt: needsFacility ? localInputToIso(startedAt) : undefined,
        estimatedCompletionAt: estimated ? localInputToIso(estimated) : undefined,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        publicVisible,
        photoUrls,
      });

      toast.success("Status bus berhasil dilaporkan.");
      setNote("");
      setPhotoUrls([]);
      setEstimated("");
    } catch (error) {
      toast.error(formatError(error));
    }
  }

  if (overview.isLoading) return <InlineLoader label="Memuat data bus..." />;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Bus saat ini</CardTitle>
          <CardDescription>
            {current
              ? `${current.fleetNumber} · ${current.plateNumber} · status terakhir ${formatDateTime(current.statusUpdatedAt)}`
              : "Belum ada bus yang ditugaskan."}
          </CardDescription>
        </CardHeader>
        {current ? (
          <CardContent className="flex flex-wrap items-center gap-3">
            <BusStatusBadge status={current.status} />
            <p className="text-xs text-muted-foreground">{current.statusNote ?? "Tanpa catatan."}</p>
          </CardContent>
        ) : null}
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Status baru</CardTitle>
          <CardDescription>
            Setiap perubahan dicatat beserta penulis, waktu, dan lokasi opsional.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="status">Status operasional</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as BusStatus)}>
              <SelectTrigger id="status">
                <SelectValue placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                {DRIVER_REPORTABLE_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {BUS_STATUS_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note">
              Catatan {requiresNote ? <span className="text-destructive">*</span> : "(opsional)"}
            </Label>
            <textarea
              id="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder={
                requiresNote
                  ? "Deskripsikan kerusakan yang terjadi"
                  : "Informasi tambahan untuk pusat kendali"
              }
              className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {needsFacility ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="facility">
                  Lokasi fasilitas <span className="text-destructive">*</span>
                </Label>
                <input
                  id="facility"
                  value={facilityName}
                  onChange={(event) => setFacilityName(event.target.value)}
                  placeholder="Contoh: SPBU Cempaka Putih"
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="startedAt">
                  Waktu mulai <span className="text-destructive">*</span>
                </Label>
                <input
                  id="startedAt"
                  type="datetime-local"
                  value={startedAt}
                  onChange={(event) => setStartedAt(event.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="estimated">Perkiraan selesai (opsional)</Label>
            <input
              id="estimated"
              type="datetime-local"
              value={estimated}
              onChange={(event) => setEstimated(event.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lokasi & bukti</CardTitle>
          <CardDescription>Koordinat hanya diambil saat Anda menekan tombol di bawah.</CardDescription>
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
              : "Belum ada koordinat. Laporan tetap dapat dikirim tanpa GPS."}
          </p>

          {status === "BREAKDOWN" ? (
            <div className="space-y-2">
              <Label htmlFor="photo" className="flex items-center gap-2">
                <Camera className="size-4" /> Foto bukti (opsional, maksimal 4)
              </Label>
              <input
                id="photo"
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
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        setPhotoUrls((previous) => previous.filter((item) => item !== url))
                      }
                      aria-label="Hapus foto"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="publicVisible">Tampilkan ke penumpang</Label>
              <p className="text-xs text-muted-foreground">
                Matikan bila status ini bersifat internal dan tidak untuk publik.
              </p>
            </div>
            <Switch id="publicVisible" checked={publicVisible} onCheckedChange={setPublicVisible} />
          </div>
        </CardContent>
      </Card>

      <Button type="submit" className="w-full" disabled={mutation.isPending || !current}>
        {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        Kirim laporan status
      </Button>
    </form>
  );
}