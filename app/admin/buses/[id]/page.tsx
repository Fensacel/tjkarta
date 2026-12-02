import { BusDetailView } from "@/components/admin/bus-detail-view";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Detail Bus",
  description: "Riwayat status, perawatan, energi, dan insiden satu bus.",
  robots: { index: false, follow: false },
};

/** Single bus detail page. */
export default function AdminBusDetailPage({ params }: { params: { id: string } }) {
  return (
    <>
      <PageHeader
        title="Detail Bus"
        description="Data operasional lengkap beserta riwayat yang tersimpan di basis data."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <BusDetailView busId={params.id} />
    </>
  );
}