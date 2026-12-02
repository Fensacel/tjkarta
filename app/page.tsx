import type { Metadata } from "next";
import { CommandDashboard } from "@/components/command/command-dashboard";

export const metadata: Metadata = {
  title: "Ringkasan Operasional",
  description:
    "Dasbor operasional TransJakarta: indikator armada, peta koridor GTFS, insiden terverifikasi, dan aktivitas armada dari basis data operasi.",
};

export default function HomePage() {
  return <CommandDashboard />;
}
