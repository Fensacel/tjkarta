import { IncidentVerificationQueue } from "@/components/admin/incident-verification-queue";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Verifikasi Insiden",
  description: "Antrean verifikasi laporan insiden dari pengemudi.",
  robots: { index: false, follow: false },
};

/** Incident verification queue. */
export default function AdminIncidentsPage() {
  return (
    <>
      <PageHeader
        title="Verifikasi Insiden"
        description="Verifikasi atau tolak laporan, atur tingkat keparahan, dan tugaskan supervisor operasional."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <IncidentVerificationQueue />
    </>
  );
}