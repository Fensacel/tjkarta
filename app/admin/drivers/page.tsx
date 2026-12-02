import { DriverManagement } from "@/components/admin/driver-management";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Manajemen Pengemudi",
  description: "Roster pengemudi, penugasan bus, dan administrasi akun.",
  robots: { index: false, follow: false },
};

/** Driver management page. */
export default function AdminDriversPage() {
  return (
    <>
      <PageHeader
        title="Manajemen Pengemudi"
        description="Buat akun pengemudi, tetapkan bus, atur ulang kata sandi, dan tinjau aktivitasnya."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <DriverManagement />
    </>
  );
}