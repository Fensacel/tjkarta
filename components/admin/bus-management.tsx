"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Search } from "lucide-react";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { BusStatusBadge } from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useBusesQuery } from "@/hooks/use-ops-api";
import { BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";
import { BusCreateForm } from "@/components/admin/bus-create-form";

/** Bus register: create, browse and open one bus. */
export function BusManagement() {
  const query = useBusesQuery();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const buses = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = query.data ?? [];
    if (!term) return rows;
    return rows.filter(
      (bus) =>
        bus.fleetNumber.toLowerCase().includes(term) ||
        bus.plateNumber.toLowerCase().includes(term),
    );
  }, [query.data, search]);

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="bus-search">Cari bus</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="bus-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nomor lambung atau pelat"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <Button onClick={() => setCreating((value) => !value)}>
          <Plus className="size-4" />
          {creating ? "Tutup formulir" : "Daftarkan bus"}
        </Button>
      </Card>

      {creating ? (
        <BusCreateForm
          onDone={() => {
            setCreating(false);
            void query.refetch();
          }}
        />
      ) : null}

      {query.isLoading ? <ListSkeleton count={8} /> : null}

      {query.isError ? (
        <ErrorState
          title="Daftar bus tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && buses.length === 0 ? (
        <EmptyState
          title="Tidak ada bus"
          description="Ubah kata kunci pencarian atau daftarkan bus baru ke basis data operasional."
        />
      ) : null}

      {buses.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {buses.map((bus) => (
            <li key={bus.id}>
              <Link
                href={`/admin/buses/${bus.id}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{bus.fleetNumber}</Badge>
                    <BusStatusBadge status={bus.status} />
                    <Badge variant="outline">{BUS_TYPE_LABELS[bus.busType]}</Badge>
                    {!bus.active ? <Badge variant="muted">Nonaktif</Badge> : null}
                  </span>
                  <span className="block font-mono text-[11px] text-muted-foreground">
                    {bus.plateNumber}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}