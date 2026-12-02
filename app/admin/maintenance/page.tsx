import { MaintenanceView } from "@/components/admin/maintenance-view";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Perawatan",
  description: "Registrasi perawatan terjadwal dan perbaikan tidak terjadwal.",
  robots: { index: false, follow: false },
};

/** Maintenance register page. */
export default function AdminMaintenancePage() {
  return (
    <>
      <PageHeader
        title="Perawatan & Perbaikan"
        description="Jadwalkan servis, catat perbaikan tak terjadwal, dan pantau progres pekerjaan."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <MaintenanceView />
    </>
  );
}