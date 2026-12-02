import type { Metadata } from "next";
import { OverviewScreen } from "@/components/overview/overview-screen";

export const metadata: Metadata = {
  title: "Ringkasan Jaringan",
  description:
    "Cakupan data GTFS TransJakarta: jumlah rute, halte, jenis layanan, tarif, dan pintasan ke rencana perjalanan.",
};

export default function OverviewPage() {
  return <OverviewScreen />;
}
