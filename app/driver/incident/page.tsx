import { PageHeader } from "@/components/common/page-header";
import { DriverIncidentForm } from "@/components/driver/driver-incident-form";
import { PortalNav, DRIVER_NAV } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Lapor Insiden",
  description: "Kirim laporan insiden perjalanan ke pusat kendali operasional.",
  robots: { index: false, follow: false },
};

/** Driver incident reporting page. */
export default function DriverIncidentPage() {
  return (
    <>
      <PageHeader
        title="Lapor Insiden"
        description="Laporan dikirim ke administrator operasional dan menunggu verifikasi."
      />
      <PortalNav items={DRIVER_NAV} label="Navigasi portal pengemudi" />
      <DriverIncidentForm />
    </>
  );
}