"use client";

import { Activity, Bus, ClipboardList, Gauge, TriangleAlert } from "lucide-react";
import { EmptyState, InlineLoader } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDriverHistoryQuery } from "@/hooks/use-ops-api";
import { formatDateTime } from "@/lib/utils/format";
import type { DriverHistoryItem } from "@/types/ops";

const ICONS: Record<DriverHistoryItem["kind"], React.ReactNode> = {
  STATUS: <Gauge className="size-4" />,
  SHIFT: <Activity className="size-4" />,
  INCIDENT: <TriangleAlert className="size-4" />,
  CONDITION: <ClipboardList className="size-4" />,
  ENERGY: <Bus className="size-4" />,
};

/** Personal activity history: shifts, status reports, incidents, conditions. */
export function DriverHistory() {
  const { data, isLoading, isError } = useDriverHistoryQuery() as {
    data?: DriverHistoryItem[];
    isLoading: boolean;
    isError: boolean;
  };

  if (isLoading) return <InlineLoader label="Memuat riwayat..." />;

  if (isError || !data) {
    return <EmptyState title="Riwayat tidak tersedia" description="Coba muat ulang halaman." />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title="Belum ada aktivitas"
        description="Aktivitas shift, laporan status, dan laporan insiden Anda akan tampil di sini."
      />
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Riwayat aktivitas</CardTitle>
        <CardDescription>{data.length} aktivitas terakhir Anda.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {data.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                {ICONS[item.kind]}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-medium leading-snug">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.detail}</p>
                <p className="text-[11px] text-muted-foreground/80">{formatDateTime(item.at)}</p>
              </div>
              <Badge variant="outline">{item.kind}</Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}