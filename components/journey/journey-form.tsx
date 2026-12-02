"use client";

import { ArrowDownUp, Compass, Search } from "lucide-react";
import { StopPicker } from "@/components/stops/stop-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { StaticDataDisclaimer } from "@/components/common/attribution-note";

interface JourneyFormProps {
  from: string | null;
  to: string | null;
  fromLabel?: string | null;
  toLabel?: string | null;
  onSubmit: (next: { from: string | null; to: string | null }) => void;
  busy?: boolean;
}

/** Origin/destination form for the journey planner. */
export function JourneyForm({
  from,
  to,
  fromLabel,
  toLabel,
  onSubmit,
  busy = false,
}: JourneyFormProps) {
  const valueLabel = (label?: string | null) => label ?? null;
  const canSubmit = Boolean(from && to && from !== to);

  return (
    <Card className="p-5 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Dari</Label>
          <StopPicker
            label="Halte keberangkatan"
            value={from}
            valueLabel={valueLabel(fromLabel)}
            placeholder="Pilih halte asal"
            allowNearby
            onSelect={(stop) => onSubmit({ from: stop.id, to })}
          />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label="Tukar asal dan tujuan"
          onClick={() => onSubmit({ from: to, to: from })}
          className="mx-auto sm:mb-1.5"
        >
          <ArrowDownUp className="size-4" />
        </Button>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Ke</Label>
          <StopPicker
            label="Halte tujuan"
            value={to}
            valueLabel={valueLabel(toLabel)}
            placeholder="Pilih halte tujuan"
            onSelect={(stop) => onSubmit({ from, to: stop.id })}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => onSubmit({ from, to })} disabled={!canSubmit || busy}>
          <Search className="size-4" />
          {busy ? "Mencari…" : "Cari perjalanan"}
        </Button>
        {from && to && from === to ? (
          <span className="text-xs text-destructive">
            Halte asal dan tujuan tidak boleh sama.
          </span>
        ) : null}
        {!from || !to ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Compass className="size-3.5" />
            Pilih halte asal dan tujuan untuk melihat opsi perjalanan.
          </span>
        ) : null}
      </div>

      <StaticDataDisclaimer className="mt-4 border-t border-border pt-3" />
    </Card>
  );
}