import type { Metadata } from "next";
import { StopDetailView } from "@/components/stops/stop-detail-view";

export const metadata: Metadata = {
  title: "Detail halte",
  description:
    "Detail halte TransJakarta dari data GTFS: koordinat, rute yang melayani, dan halte di sekitarnya.",
};

export default function StopDetailPage({ params }: { params: { id: string } }) {
  return <StopDetailView id={params.id} />;
}
