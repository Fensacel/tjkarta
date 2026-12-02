import type { Metadata } from "next";
import { RouteDetailView } from "@/components/routes/route-detail-view";

export const metadata: Metadata = {
  title: "Detail rute",
  description:
    "Detail rute TransJakarta dari data GTFS: daftar halte per arah, tarif, dan interval keberangkatan.",
};

export default function RouteDetailPage({ params }: { params: { id: string } }) {
  return <RouteDetailView id={params.id} />;
}
