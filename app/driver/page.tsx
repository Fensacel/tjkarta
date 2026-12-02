import { PageHeader } from "@/components/common/page-header";
import { DriverDashboard } from "@/components/driver/driver-dashboard";
import { DRIVER_NAV, PortalNav } from "@/components/ops/portal-nav";
import { DataProvenanceNote } from "@/components/ops/status-badges";

export const metadata = {
  title: "Portal Pengemudi",
  description: "Ringkasan penugasan bus, shift, dan status operasional pengemudi.",
  robots: { index: false, follow: false },
};

/** Driver portal landing page (mobile first). */
export default function DriverPage() {
  return (
    <>
      <PageHeader
        title="Portal Pengemudi"
        description="Kelola shift, status bus, dan laporan insiden dari perangkat seluler."
      />
      <PortalNav items={DRIVER_NAV} label="Navigasi portal pengemudi" />
      <DriverDashboard />
      <DataProvenanceNote className="mt-6 text-[11px] leading-relaxed text-muted-foreground" />
    </>
  );
}