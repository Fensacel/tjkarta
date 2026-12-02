import { PageHeader } from "@/components/common/page-header";
import { DriverStatusForm } from "@/components/driver/driver-status-form";
import { DRIVER_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Status Bus",
  description: "Laporkan perubahan status operasional bus yang Anda kemudikan.",
  robots: { index: false, follow: false },
};

/** Driver status report page. */
export default function DriverStatusPage() {
  return (
    <>
      <PageHeader
        title="Status Bus"
        description="Setiap laporan dicatat dengan penulis, waktu, dan lokasi opsional."
      />
      <PortalNav items={DRIVER_NAV} label="Navigasi portal pengemudi" />
      <DriverStatusForm />
    </>
  );
}