"use client";

import { useState } from "react";
import { ScrollText, Search } from "lucide-react";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/use-debounce";
import { useAuditQuery } from "@/hooks/use-ops-api";
import { formatDateTime, formatIsoRelative } from "@/lib/utils/format";
import { ROLE_LABELS } from "@/lib/utils/ops-labels";
import type { AuditRow } from "@/types/ops";

const PER_PAGE = 25;

/** Read-only audit trail browser. Entries are append-only and never editable. */
export function AuditLogView() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);

  const query = useAuditQuery({ q: q || undefined, page, perPage: PER_PAGE });
  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="space-y-1.5">
          <Label htmlFor="audit-search">Cari aksi, entitas, atau pelaku</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="audit-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Contoh: INCIDENT_VERIFY atau Bus"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </Card>

      {query.isLoading ? <ListSkeleton count={8} /> : null}

      {query.isError ? (
        <ErrorState
          title="Jejak audit tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <EmptyState
          title="Belum ada catatan audit"
          description="Setiap perubahan status, verifikasi insiden, dan administrasi akun akan tercatat di sini."
        />
      ) : null}

      {rows.length > 0 ? (
        <ol className="space-y-2">
          {rows.map((row) => (
            <li key={row.id}>
              <AuditEntry row={row} />
            </li>
          ))}
        </ol>
      ) : null}

      {meta ? (
        <PaginationBar
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          perPage={meta.perPage}
          onPageChange={setPage}
          busy={query.isFetching}
        />
      ) : null}
    </div>
  );
}

function AuditEntry({ row }: { row: AuditRow }) {
  const metadata =
    row.metadata && typeof row.metadata === "object" ? JSON.stringify(row.metadata) : null;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="font-mono text-[11px]">
          {row.action}
        </Badge>
        <Badge variant="outline">{row.entityType}</Badge>
        {row.actorRole ? (
          <Badge variant="muted">{ROLE_LABELS[row.actorRole]}</Badge>
        ) : (
          <Badge variant="muted">Sistem</Badge>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {formatIsoRelative(row.createdAt)}
        </span>
      </div>

      <dl className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
        <div>
          <dt className="font-medium text-foreground">Pelaku</dt>
          <dd>{row.actorName ?? "Sistem / anonim"}</dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">Entitas</dt>
          <dd className="truncate font-mono">{row.entityId ?? "—"}</dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">Waktu & IP</dt>
          <dd>
            {formatDateTime(row.createdAt)} · {row.ipAddress ?? "IP tidak tercatat"}
          </dd>
        </div>
      </dl>

      {metadata ? (
        <details className="mt-2">
          <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <ScrollText className="size-3.5" /> Metadata
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-muted/60 p-3 text-[11px] leading-relaxed">
            {metadata}
          </pre>
        </details>
      ) : null}
    </Card>
  );
}