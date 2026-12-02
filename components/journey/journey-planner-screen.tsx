"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Route as RouteIcon } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader } from "@/components/common/page-header";
import { JourneyForm } from "@/components/journey/journey-form";
import { JourneyResults } from "@/components/journey/journey-results";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useJourneyQuery } from "@/hooks/use-api";

interface JourneyPlannerScreenProps {
  initialFrom: string | null;
  initialTo: string | null;
}

const TIPS = [
  "Pencarian memakai data GTFS statis: hanya hubungan langsung dan satu transit yang dihitung.",
  "Jumlah transit dihitung dari pergantian koridor, bukan dari jumlah perhentian.",
  "Frekuensi keberangkatan diambil dari fare/trips GTFS, bukan jadwal keberangkatan aktual.",
];

/**
 * Journey planner screen. Selection lives in component state and is mirrored to
 * the URL so a search can be shared; the URL is never read back, which keeps the
 * route static and avoids client-only search param APIs.
 */
export function JourneyPlannerScreen({ initialFrom, initialTo }: JourneyPlannerScreenProps) {
  const router = useRouter();
  const [from, setFrom] = React.useState<string | null>(initialFrom);
  const [to, setTo] = React.useState<string | null>(initialTo);

  const journey = useJourneyQuery(from, to);
  const fromLabel = journey.data?.from.name ?? null;
  const toLabel = journey.data?.to.name ?? null;

  const onSubmit = ({ from: nextFrom, to: nextTo }: { from: string | null; to: string | null }) => {
    setFrom(nextFrom);
    setTo(nextTo);

    const params = new URLSearchParams();
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    const query = params.toString();
    router.replace(query ? `/journey-planner?${query}` : "/journey-planner", {
      scroll: false,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Rencana perjalanan"
        description="Pilih halte asal dan tujuan untuk melihat opsi langsung maupun satu transit, diurutkan berdasarkan jumlah halte dan transit."
      />

      <JourneyForm
        from={from}
        to={to}
        fromLabel={fromLabel}
        toLabel={toLabel}
        onSubmit={onSubmit}
        busy={journey.isFetching}
      />

      <JourneyResults from={from} to={to} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RouteIcon className="size-4 text-primary" />
            Catatan metodologi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {TIPS.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span aria-hidden className="text-primary">
                  •
                </span>
                {tip}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <StaticDataDisclaimer />
      <AttributionNote />
    </div>
  );
}
