import type { Metadata } from "next";
import { RoutesExplorer } from "@/components/routes/routes-explorer";

export const metadata: Metadata = {
  title: "Rute",
  description:
    "Semua rute TransJakarta dari data GTFS resmi: BRT, Mikrotrans, Transjabodetabek, dan layanan lainnya.",
};

export default function RoutesPage() {
  return <RoutesExplorer />;
}
