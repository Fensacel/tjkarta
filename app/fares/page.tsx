import type { Metadata } from "next";
import { FaresScreen } from "@/components/fares/fares-screen";

export const metadata: Metadata = {
  title: "Tarif",
  description:
    "Daftar tarif TransJakarta dan aturan transfer dari fare_attributes GTFS resmi, termasuk metode pembayaran.",
};

export default function FaresPage() {
  return <FaresScreen />;
}
