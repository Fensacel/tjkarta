"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Bus, ChevronDown, Clock, Info, Wallet } from "lucide-react";
import { RouteBadge } from "@/components/common/route-badge";
import { EmptyState, ErrorState, InlineLoader } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useJourneyQuery } from "@/hooks/use-api";
import { cn } from "@/lib/utils/cn";
import { formatHeadway, formatRupiah } from "@/lib/utils/format";
import type { JourneyLeg, JourneyOption } from "@/types/transjakarta";

function LegTimeline({ leg }: { leg: JourneyLeg }) {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
      <div className="flex items-center gap-2">
        <RouteBadge
          shortName={leg.route.short_name}
          color={leg.route.color}
          textColor={leg.route.text_color}
          size="sm"
        />
        <span className="truncate text-xs font-medium">{leg.route.long_name}</span>
        <Badge variant="outline" className="ml-auto shrink-0">
          arah {leg.direction}
        </Badge>
      </div>

      <ol className="space-y-1.5 border-l border-dashed border-border pl-3">
        {leg.stops.map((stop, index) => {
          const isBoard = index === 0;
          const isAlight = index === leg.stops.length - 1;

          return (
            <li key={`${stop.stop_id}-${stop.stop_sequence}`} className="relative text-xs">
              <span
                className={cn(
                  "absolute -left-[19px] top-1.5 size-2.5 rounded-full border-2 border-background",
                  isBoard
                    ? "bg-primary"
                    : isAlight
                      ? "bg-foreground"
                      : "bg-muted-foreground/60",
                )}
              />
              <Link
                href={`/stops/${encodeURIComponent(stop.stop_id)}`}
                className={cn(
                  "hover:underline",
                  isBoard || isAlight
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {stop.name}
              </Link>
              {isBoard ? (
                <span className="ml-1.5 text-[11px] text-primary">naik</span>
              ) : null}
              {isAlight ? (
                <span className="ml-1.5 text-[11px] text-foreground">turun</span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3.5" />
        Frekuensi keberangkatan {formatHeadway(leg.headwaySecs)}
      </p>
    </div>
  );
}

function OptionCard({ option, index }: { option: JourneyOption; index: number }) {
  const [expanded, setExpanded] = React.useState(index === 0);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-4 py-3">
        {option.legs.map((leg, legIndex) => (
          <React.Fragment key={`${option.id}-${legIndex}`}>
            {legIndex > 0 ? (
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
            ) : null}
            <RouteBadge
              shortName={leg.route.short_name}
              color={leg.route.color}
              textColor={leg.route.text_color}
              size="sm"
            />
          </React.Fragment>
        ))}

        <span className="ml-auto text-xs font-medium text-muted-foreground">
          Opsi {index + 1}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 px-4 py-3">
        <Badge variant={option.transfers === 0 ? "success" : "warning"}>
          {option.transfers === 0 ? "Tanpa transit" : `${option.transfers} transit`}
        </Badge>
        <Badge variant="muted">{option.totalStops} halte dilalui</Badge>
        <Badge variant="muted" className="gap-1">
          <Wallet className="size-3" />
          {option.fareIdr === null ? "Tarif tidak tersedia" : formatRupiah(option.fareIdr)}
        </Badge>
      </div>

      <div className="space-y-2 px-4 pb-4">
        <div className="flex items-start gap-2 rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Durasi tempuh tidak ditampilkan: data GTFS resmi tidak memuat waktu
            antar-halte. Gunakan frekuensi tiap segmen sebagai acuan.
          </span>
        </div>

        {expanded
          ? option.legs.map((leg, legIndex) => (
              <LegTimeline key={`${option.id}-timeline-${legIndex}`} leg={leg} />
            ))
          : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((value) => !value)}
          >
            <ChevronDown
              className={cn("size-4 transition-transform", expanded && "rotate-180")}
            />
            {expanded ? "Sembunyikan halte" : "Lihat urutan halte"}
          </Button>
          {option.legs[0] ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/routes/${encodeURIComponent(option.legs[0].route.id)}`}>
                <Bus className="size-4" />
                Detail rute pertama
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

/** Result list for a journey search; renders every ranked option. */
export function JourneyResults({ from, to }: { from: string | null; to: string | null }) {
  const query = useJourneyQuery(from, to);

  if (!from || !to) return null;

  if (query.isLoading) return <InlineLoader label="Menyusun opsi perjalanan…" />;

  if (query.isError) {
    return (
      <ErrorState
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const result = query.data;
  if (!result) return null;

  if (result.options.length === 0) {
    return (
      <EmptyState
        title="Belum ada opsi perjalanan"
        description={
          result.emptyReason ??
          "Tidak ditemukan hubungan langsung maupun satu transit pada data GTFS untuk pasangan halte ini."
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {result.from.name} <ArrowRight className="inline size-3" /> {result.to.name} •{" "}
        {result.options.length} opsi berbasis data GTFS statis
      </p>
      {result.options.map((option, index) => (
        <OptionCard key={option.id} option={option} index={index} />
      ))}
    </div>
  );
}
