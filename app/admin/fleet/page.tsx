import { FleetMapView } from "@/components/admin/fleet-map-view";
import { FleetMonitoringTable } from "@/components/admin/fleet-monitoring-table";
import { PageHeader } from "@/components/common/page-header";
import { SectionHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Pemantauan Armada",
  description: "Tabel pemantauan armada dan posisi GPS terakhir yang dilaporkan.",
  robots: { index: false, follow: false },
};

/** Fleet monitoring: table plus last-known positions. */
export default function AdminFleetPage() {
  return (
    <>
      <PageHeader
        title="Pemantauan Armada"
        description="Cari, filter, dan urutkan seluruh bus. Status berasal dari laporan pengemudi atau administrator."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />

      <FleetMonitoringTable />

      <section className="mt-8">
        <SectionHeader
          title="Peta posisi terakhir"
          description="Hanya bus dengan laporan GPS yang pernah diterima."
        />
        <FleetMapView />
      </section>
    </>
  );
}