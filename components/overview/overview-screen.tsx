"use client";

import Link from "next/link";
import { ArrowRight, Bus, MapPin, Route as RouteIcon, Wallet } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { CardGridSkeleton, ErrorState, InlineLoader } from "@/components/common/states";
import { RouteCard } from "@/components/routes/route-card";
import { StatBlock } from "@/components/common/route-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useRoutesQuery, useStatsQuery } from "@/hooks/use-api";
import { formatNumber } from "@/lib/utils/format";

const QUICK_LINKS = [
  {
    href: "/routes",
    label: "Jelajahi rute",
    description: "Cari koridor BRT, Mikrotrans, dan layanan lainnya.",
    icon: Bus,
  },
  {
    href: "/stops",
    label: "Cari halte",
    description: "Temukan halte terdekat dan rute yang melayaninya.",
    icon: MapPin,
  },
  {
    href: "/journey-planner",
    label: "Rencana perjalanan",
    description: "Opsi langsung dan satu transit antar halte.",
    icon: RouteIcon,
  },
  {
    href: "/fares",
    label: "Tarif",
    description: "Tarif GTFS beserta aturan transfer yang tersedia.",
    icon: Wallet,
  },
];

function StatsSection() {
  const { data, isLoading, isError, error, refetch } = useStatsQuery();

  if (isLoading) return <InlineLoader label="Menghitung cakupan data…" />;

  if (isError) {
    return (
      <ErrorState
        title="Statistik tidak tersedia"
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />
    );
  }

  const stats = data?.stats;
  if (!stats) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatBlock label="Total rute" value={formatNumber(stats.totalRoutes)} />
      <StatBlock label="Total halte" value={formatNumber(stats.totalStops)} />
      <StatBlock
        label="Jenis layanan"
        value={formatNumber(stats.serviceTypes.length)}
        hint="BRT, Mikrotrans, Transjabodetabek, dll."
      />
      <StatBlock
        label="Kategori tarif"
        value={formatNumber(stats.fareCategories)}
        hint="Berdasarkan fare_attributes GTFS"
      />
    </div>
  );
}

function ServiceTypesSection() {
  const { data } = useStatsQuery();
  const types = data?.stats.serviceTypes ?? [];

  if (types.length === 0) return null;

  const max = Math.max(...types.map((item) => item.count), 1);

  return (
    <section>
      <SectionHeader
        title="Komposisi layanan"
        description="Jumlah rute per jenis layanan pada umpan GTFS."
      />
      <Card className="space-y-3 p-5">
        {types.map((item) => (
          <div key={item.name} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate font-medium">{item.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatNumber(item.count)} rute
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}

function QuickLinks() {
  return (
    <section>
      <SectionHeader title="Pintasan" description="Mulai dari bagian yang paling sering dibutuhkan." />
      <div className="grid gap-3 sm:grid-cols-2">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-card-hover"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <item.icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 font-display text-sm font-semibold">
                {item.label}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {item.description}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function FeaturedRoutes() {
  const { data, isLoading, isError, error, refetch } = useRoutesQuery({
    perPage: 6,
    page: 1,
  });

  return (
    <section>
      <SectionHeader
        title="Sorotan rute"
        description="Sebagian rute dari umpan GTFS; buka halaman rute untuk pencarian penuh."
        action={
          <Button variant="ghost" size="sm" asChild>
            <Link href="/routes">
              Lihat semua
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <CardGridSkeleton count={3} />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(data?.items ?? []).map((route) => (
            <RouteCard key={route.id} route={route} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Landing page: dataset coverage, service mix, quick links, featured routes. */
export function OverviewScreen() {
  return (
    <div className="space-y-7">
      <PageHeader
        title="Ringkasan jaringan"
        description="Cakupan data GTFS resmi TransJakarta: rute, halte, jenis layanan, dan tarif. Tidak ada data posisi bus real-time."
      >
        <Button asChild>
          <Link href="/journey-planner">
            <RouteIcon className="size-4" />
            Rencanakan perjalanan
          </Link>
        </Button>
      </PageHeader>

      <StatsSection />
      <QuickLinks />
      <ServiceTypesSection />
      <FeaturedRoutes />

      <StaticDataDisclaimer />
      <AttributionNote />
    </div>
  );
}

