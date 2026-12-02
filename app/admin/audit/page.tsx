import { AuditLogView } from "@/components/admin/audit-log-view";
import { PageHeader } from "@/components/common/page-header";
import { ADMIN_NAV, PortalNav } from "@/components/ops/portal-nav";

export const metadata = {
  title: "Jejak Audit",
  description: "Catatan tindakan sensitif pada platform operasional.",
  robots: { index: false, follow: false },
};

/** Audit trail page. */
export default function AdminAuditPage() {
  return (
    <>
      <PageHeader
        title="Jejak Audit"
        description="Entri bersifat append-only: tidak dapat diedit atau dihapus dari antarmuka."
      />
      <PortalNav items={ADMIN_NAV} label="Navigasi dasbor administrator" />
      <AuditLogView />
    </>
  );
}