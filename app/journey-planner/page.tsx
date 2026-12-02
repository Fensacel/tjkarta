import type { Metadata } from "next";
import { JourneyPlannerScreen } from "@/components/journey/journey-planner-screen";

export const metadata: Metadata = {
  title: "Rencana Perjalanan",
  description:
    "Susun perjalanan TransJakarta antar halte: opsi tanpa transit dan dengan satu transit berdasarkan data GTFS resmi.",
};

export default function JourneyPlannerPage({
  searchParams,
}: {
  searchParams?: { from?: string; to?: string };
}) {
  const from = typeof searchParams?.from === "string" ? searchParams.from : null;
  const to = typeof searchParams?.to === "string" ? searchParams.to : null;

  return <JourneyPlannerScreen initialFrom={from} initialTo={to} />;
}
