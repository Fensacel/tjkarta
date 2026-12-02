import { BusManagement } from "@/components/admin/bus-management";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Registrasi Bus",
  description: "Daftar bus operasional dan pendaftaran armada baru.",
  robots: { index: false, follow: false },
};

/** Bus registry page. */
export default function AdminBusesPage() {
  return (
    <>
      <PageHeader
        title="Registrasi Bus"
        description="Setiap bus baru terdaftar sebagai tidak beroperasi sampai penugasan diberikan."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <BusManagement />
    </>
  );
}