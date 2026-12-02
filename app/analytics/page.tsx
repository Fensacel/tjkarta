import type { Metadata } from "next";
import { AnalyticsScreen } from "@/components/command/analytics-screen";

export const metadata: Metadata = {
  title: "Analitik Operasional",
  description:
    "Sebaran status armada, insiden, dan perawatan TransJakarta yang dihitung dari basis data operasional.",
  robots: { index: false, follow: false },
};

/** Administrator-only operational analytics (see `middleware.ts`). */
export default function AnalyticsPage() {
  return <AnalyticsScreen />;
}