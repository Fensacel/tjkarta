import type { Metadata } from "next";
import { LiveMapScreen } from "@/components/live/live-map-screen";

export const metadata: Metadata = {
  title: "Peta Langsung (Simulasi)",
  description:
    "Simulasi pergerakan armada TransJakarta di atas koridor GTFS: bus bergerak dari fase dan kecepatan deterministik, bukan pelacakan GPS.",
};

export default function LivePage() {
  return <LiveMapScreen />;
}