import type { Metadata } from "next";
import { StopsExplorer } from "@/components/stops/stops-explorer";

export const metadata: Metadata = {
  title: "Halte",
  description:
    "Cari halte TransJakarta berdasarkan nama atau kode, temukan halte terdekat, dan lihat rute yang melayaninya.",
};

export default function StopsPage() {
  return <StopsExplorer />;
}
