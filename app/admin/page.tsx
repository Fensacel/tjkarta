import { OverviewStats } from "@/components/admin/overview-stats";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";
import { DataProvenanceNote } from "@/components/ops/status-badges";

export const metadata = {
  title: "Dasbor Administrator",
  description: "Ringkasan operasional armada, insiden, pengemudi, dan perawatan.",
  robots: { index: false, follow: false },
};

/** Administrator dashboard. */
export default function AdminPage() {
  return (
    <>
      <PageHeader
        title="Dasbor Administrator"
        description="Semua angka dihitung langsung dari basis data operasional, bukan estimasi."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <OverviewStats />
      <DataProvenanceNote className="mt-5 rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground" />
    </>
  );
}