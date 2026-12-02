"use client";

import * as React from "react";
import { Info, Ticket, Wallet } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { StatBlock } from "@/components/common/route-badge";
import { EmptyState, ErrorState, InlineLoader } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFaresQuery } from "@/hooks/use-api";
import { formatNumber, formatRupiah, formatTransferWindow } from "@/lib/utils/format";
import type { Fare } from "@/types/transjakarta";

const PAYMENT_METHODS: Record<number, string> = {
  0: "Dibayar di dalam bus",
  1: "Dibayar sebelum naik",
};

const PAYMENT_NOTES: Record<number, string> = {
  0: "GTFS payment_method 0 — pembayaran dilakukan saat berada di kendaraan.",
  1: "GTFS payment_method 1 — pembayaran dilakukan sebelum menaiki kendaraan.",
};

interface FareGroup {
  price: number;
  currency: string;
  fares: Fare[];
}

/** Group identical prices so long GTFS fare lists stay readable. */
function groupByPrice(fares: Fare[]): FareGroup[] {
  const groups = new Map<string, FareGroup>();

  for (const fare of fares) {
    const key = `${fare.currency}:${fare.price}`;
    const group = groups.get(key);
    if (group) {
      group.fares.push(fare);
      continue;
    }
    groups.set(key, { price: fare.price, currency: fare.currency, fares: [fare] });
  }

  return [...groups.values()].sort((a, b) => a.price - b.price);
}

function FareRow({ fare }: { fare: Fare }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium tabular-nums">{formatRupiah(fare.price)}</p>
        <p className="text-xs text-muted-foreground">fare_id {fare.id}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="muted">{PAYMENT_METHODS[fare.payment_method] ?? "Metode tidak diketahui"}</Badge>
        <Badge variant={fare.transfers ? "success" : "outline"}>
          {fare.transfers ? `${fare.transfers} transfer` : "Tanpa transfer"}
        </Badge>
        <Badge variant="outline">{formatTransferWindow(fare.transfer_duration)}</Badge>
      </div>
    </div>
  );
}

/** Fare catalogue built from GTFS fare_attributes. */
export function FaresScreen() {
  const faresQuery = useFaresQuery();

  if (faresQuery.isPending) return <InlineLoader label="Memuat tarif…" />;

  if (faresQuery.isError) {
    return (
      <ErrorState
        message={
          faresQuery.error instanceof Error ? faresQuery.error.message : undefined
        }
        onRetry={() => void faresQuery.refetch()}
      />
    );
  }

  const fares = faresQuery.data?.items ?? [];

  if (fares.length === 0) {
    return (
      <EmptyState
        title="Belum ada data tarif"
        description="Umpan GTFS tidak memuat fare_attributes untuk jaringan ini."
      />
    );
  }

  const groups = groupByPrice(fares);
  const prices = groups.map((group) => group.price);
  const withTransfers = fares.filter((fare) => (fare.transfers ?? 0) > 0).length;
  const windows = fares
    .map((fare) => fare.transfer_duration)
    .filter((value): value is number => typeof value === "number");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tarif & aturan transfer"
        description="Nilai tarif, metode pembayaran, dan jendela transfer diambil apa adanya dari fare_attributes GTFS."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatBlock label="Entri tarif" value={formatNumber(fares.length)} />
        <StatBlock label="Kategori harga" value={formatNumber(groups.length)} />
        <StatBlock
          label="Rentang tarif"
          value={`${formatRupiah(Math.min(...prices))} – ${formatRupiah(Math.max(...prices))}`}
        />
        <StatBlock
          label="Ada transfer"
          value={formatNumber(withTransfers)}
          hint={
            windows.length > 0
              ? `Jendela terpanjang ${formatTransferWindow(Math.max(...windows))}`
              : undefined
          }
        />
      </div>

      {groups.map((group) => (
        <Card key={`${group.currency}-${group.price}`}>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" />
              {formatRupiah(group.price)}
            </CardTitle>
            <span className="text-xs text-muted-foreground">
              {group.currency} • {group.fares.length} entri
            </span>
          </CardHeader>
          <CardContent className="px-0 pt-0">
            <div className="divide-y divide-border">
              {group.fares.map((fare) => (
                <FareRow key={fare.id} fare={fare} />
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="size-4 text-primary" />
            Metode pembayaran pada data
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {Object.entries(PAYMENT_NOTES).map(([method, note]) => (
              <li key={method} className="flex gap-2">
                <span aria-hidden className="text-primary">
                  •
                </span>
                {note}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="size-4 text-primary" />
            Cara membaca halaman ini
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <SectionHeader
            title="Apa yang ditampilkan"
            description="Hanya nilai yang benar-benar ada pada umpan GTFS."
          />
          <p className="text-sm text-muted-foreground">
            Tarif tidak dihubungkan ke rute tertentu di halaman ini karena pemetaan
            fare_attributes ke fare_rules berada di sisi API. Estimasi biaya perjalanan
            pada perencana perjalanan memakai aturan yang sama dan ditampilkan sebagai
            perkiraan statis.
          </p>
          <StaticDataDisclaimer />
        </CardContent>
      </Card>

      <AttributionNote attribution={faresQuery.data?.meta?.attribution} />
    </div>
  );
}

