"use client";

import * as React from "react";
import { Database, Palette, RotateCcw, Sliders, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { FavoritesPanel } from "@/components/favorites/favorites-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useHydrated } from "@/hooks/use-debounce";
import { useFavoritesStore } from "@/stores/favorites-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useRecentsStore } from "@/stores/recents-store";
import { formatDistance, formatNumber } from "@/lib/utils/format";
import type { RouteViewMode } from "@/stores/preferences-store";

const THEME_OPTIONS = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Ikuti sistem" },
];

const PAGE_SIZE_OPTIONS = [12, 24, 48];
const RADIUS_OPTIONS = [500, 1000, 2000, 5000];

const ENDPOINTS = [
  "/api/transjakarta/routes",
  "/api/transjakarta/stops",
  "/api/transjakarta/stops/nearby",
  "/api/transjakarta/journey",
  "/api/transjakarta/fares",
  "/api/transjakarta/schedules",
  "/api/transjakarta/stats",
];

/** One labelled preference row. */
function SettingRow({
  label,
  description,
  htmlFor,
  children,
}: {
  label: string;
  description: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 max-w-xl space-y-0.5">
        <Label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Local settings: theme, discovery defaults, saved data and data-source notes. */
export function SettingsScreen() {
  const hydrated = useHydrated();
  const { theme, setTheme } = useTheme();

  const nearbyRadius = usePreferencesStore((state) => state.nearbyRadius);
  const pageSize = usePreferencesStore((state) => state.pageSize);
  const routeView = usePreferencesStore((state) => state.routeView);
  const showGeometryNotice = usePreferencesStore((state) => state.showGeometryNotice);
  const setNearbyRadius = usePreferencesStore((state) => state.setNearbyRadius);
  const setPageSize = usePreferencesStore((state) => state.setPageSize);
  const setRouteView = usePreferencesStore((state) => state.setRouteView);
  const setShowGeometryNotice = usePreferencesStore((state) => state.setShowGeometryNotice);

  const favoriteRoutes = useFavoritesStore((state) => state.routes);
  const favoriteStops = useFavoritesStore((state) => state.stops);
  const clearFavorites = useFavoritesStore((state) => state.clearAll);
  const recentRoutes = useRecentsStore((state) => state.routes);
  const recentStops = useRecentsStore((state) => state.stops);
  const clearRecents = useRecentsStore((state) => state.clear);

  const onClearFavorites = () => {
    const confirmed = window.confirm(
      "Hapus semua rute dan halte yang disimpan? Tindakan ini tidak dapat dibatalkan.",
    );
    if (!confirmed) return;
    clearFavorites();
    toast.success("Semua simpanan dihapus");
  };

  const onClearRecents = () => {
    const confirmed = window.confirm(
      "Hapus riwayat rute dan halte yang terakhir dilihat? Tindakan ini tidak dapat dibatalkan.",
    );
    if (!confirmed) return;
    clearRecents();
    toast.success("Riwayat dihapus");
  };

  const onResetPreferences = () => {
    setNearbyRadius(1000);
    setPageSize(12);
    setRouteView("grid");
    setShowGeometryNotice(true);
    toast.success("Preferensi dikembalikan ke pengaturan awal");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengaturan"
        description="Semua pengaturan disimpan di perangkat ini (localStorage) dan tidak dikirim ke server."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="size-4 text-primary" />
            Tampilan
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border pt-0">
          <SettingRow
            label="Tema"
            description="Terang, gelap, atau mengikuti preferensi sistem operasi."
            htmlFor="theme-select"
          >
            <Select value={hydrated ? (theme ?? "system") : "system"} onValueChange={setTheme}>
              <SelectTrigger id="theme-select" className="h-10 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {THEME_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sliders className="size-4 text-primary" />
            Preferensi pencarian
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border pt-0">
          <SettingRow
            label="Radius halte terdekat"
            description={`Dipakai saat mencari halte di sekitar Anda (${formatDistance(nearbyRadius)}).`}
            htmlFor="radius-select"
          >
            <Select
              value={String(nearbyRadius)}
              onValueChange={(value) => setNearbyRadius(Number(value))}
            >
              <SelectTrigger id="radius-select" className="h-10 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RADIUS_OPTIONS.map((radius) => (
                  <SelectItem key={radius} value={String(radius)}>
                    {formatDistance(radius)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            label="Jumlah baris per halaman"
            description="Berlaku untuk daftar rute dan daftar halte."
            htmlFor="page-size-select"
          >
            <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
              <SelectTrigger id="page-size-select" className="h-10 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size} baris
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            label="Tata letak daftar rute"
            description="Tampilan kartu atau tabel ringkas."
            htmlFor="route-view-select"
          >
            <Select value={routeView} onValueChange={(value) => setRouteView(value as RouteViewMode)}>
              <SelectTrigger id="route-view-select" className="h-10 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="grid">Kartu</SelectItem>
                <SelectItem value="list">Tabel</SelectItem>
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            label="Catatan geometri peta"
            description="Tampilkan keterangan bahwa jalur ditarik lurus antar halte."
          >
            <Switch
              checked={hydrated ? showGeometryNotice : true}
              onCheckedChange={setShowGeometryNotice}
              aria-label="Tampilkan catatan geometri peta"
            />
          </SettingRow>

          <div className="flex justify-end pt-3">
            <Button variant="outline" size="sm" onClick={onResetPreferences}>
              <RotateCcw className="size-4" />
              Kembalikan pengaturan awal
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trash2 className="size-4 text-primary" />
            Data di perangkat ini
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border pt-0">
          <SettingRow
            label="Simpanan"
            description={`${formatNumber(favoriteRoutes.length)} rute dan ${formatNumber(
              favoriteStops.length,
            )} halte tersimpan.`}
          >
            <Button
              variant="outline"
              size="sm"
              onClick={onClearFavorites}
              disabled={!hydrated || (favoriteRoutes.length === 0 && favoriteStops.length === 0)}
            >
              <Trash2 className="size-4" />
              Hapus simpanan
            </Button>
          </SettingRow>

          <SettingRow
            label="Riwayat terakhir dilihat"
            description={`${formatNumber(recentRoutes.length)} rute dan ${formatNumber(
              recentStops.length,
            )} halte pada riwayat.`}
          >
            <Button
              variant="outline"
              size="sm"
              onClick={onClearRecents}
              disabled={!hydrated || (recentRoutes.length === 0 && recentStops.length === 0)}
            >
              <RotateCcw className="size-4" />
              Hapus riwayat
            </Button>
          </SettingRow>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <SectionHeader
          title="Simpanan & riwayat"
          description="Rute dan halte yang Anda tandai, tersimpan hanya di browser ini."
        />
        <FavoritesPanel />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="size-4 text-primary" />
            Sumber data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <p className="text-sm text-muted-foreground">
            Aplikasi ini meneruskan data GTFS statis PT Transportasi Jakarta melalui API
            Indonesia. Tidak ada posisi kendaraan, waktu tiba, atau durasi tempuh
            real-time pada sumber data.
          </p>
          <div className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Endpoint aplikasi
            </p>
            <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
              {ENDPOINTS.map((endpoint) => (
                <li key={endpoint} className="font-mono">
                  {endpoint}
                </li>
              ))}
            </ul>
          </div>
          <StaticDataDisclaimer />
          <AttributionNote />
        </CardContent>
      </Card>

    </div>
  );
}

