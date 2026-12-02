import { PageHeader } from "@/components/common/page-header";
import { FleetStatusBoard } from "@/components/public/fleet-status-board";

export const metadata = {
  title: "Status Armada",
  description: "Status operasional bus yang dipublikasikan operator TransJakarta.",
};

/** Passenger fleet status page. */
export default function FleetPage() {
  return (
    <>
      <PageHeader
        title="Status Armada"
        description="Status operasional terakhir per bus, termasuk catatan dari pengemudi. Lokasi yang ditampilkan adalah laporan terakhir, bukan pelacakan langsung."
      />
      <FleetStatusBoard />
    </>
  );
}