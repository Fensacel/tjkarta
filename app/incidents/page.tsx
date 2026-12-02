import { PageHeader } from "@/components/common/page-header";
import { IncidentBoard } from "@/components/public/incident-board";

export const metadata = {
  title: "Gangguan Layanan",
  description:
    "Daftar gangguan layanan TransJakarta yang telah diverifikasi petugas operasional.",
};

/** Passenger incident board. */
export default function IncidentsPage() {
  return (
    <>
      <PageHeader
        title="Gangguan Layanan"
        description="Laporan operasional terverifikasi yang memengaruhi layanan koridor. Diperbarui langsung dari basis data operasi."
      />
      <IncidentBoard />
    </>
  );
}