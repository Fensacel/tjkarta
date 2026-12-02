import { PageHeader } from "@/components/common/page-header";
import { DriverHistory } from "@/components/driver/driver-history";
import { DRIVER_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Riwayat Aktivitas",
  description: "Riwayat shift, laporan status, kondisi kendaraan, dan laporan insiden Anda.",
  robots: { index: false, follow: false },
};

/** Driver personal history page. */
export default function DriverHistoryPage() {
  return (
    <>
      <PageHeader
        title="Riwayat Aktivitas"
        description="Kronologi aktivitas operasional Anda, terbaru lebih dahulu."
      />
      <PortalNav items={DRIVER_NAV} label="Navigasi portal pengemudi" />
      <DriverHistory />
    </>
  );
}