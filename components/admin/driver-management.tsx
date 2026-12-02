"use client";

import { useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { useDriversQuery } from "@/hooks/use-ops-api";
import { DriverCreateForm } from "@/components/admin/driver-create-form";
import { DriverDetailSheet } from "@/components/admin/driver-detail-sheet";
import { DriverRoster } from "@/components/admin/driver-roster";

const PER_PAGE = 20;

/** Driver roster with search, activation filter and account creation. */
export function DriverManagement() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = useDebounce(search);
  const query = useDriversQuery({
    q: q || undefined,
    status: status === "ALL" ? undefined : status,
    page,
    perPage: PER_PAGE,
  });

  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="driver-search">Cari pengemudi</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="driver-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nama, email, SIM, atau nomor lambung"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div className="space-y-1.5 lg:w-44">
          <Label htmlFor="driver-status">Status akun</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger id="driver-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua</SelectItem>
              <SelectItem value="ACTIVE">Aktif</SelectItem>
              <SelectItem value="INACTIVE">Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={() => setCreating((value) => !value)}>
          <UserPlus className="size-4" />
          {creating ? "Tutup formulir" : "Tambah pengemudi"}
        </Button>
      </Card>

      {creating ? (
        <DriverCreateForm
          onDone={() => {
            setCreating(false);
            setPage(1);
            void query.refetch();
          }}
        />
      ) : null}

      {query.isLoading ? <ListSkeleton count={8} /> : null}

      {query.isError ? (
        <ErrorState
          title="Daftar pengemudi tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <EmptyState
          title="Tidak ada pengemudi"
          description="Ubah filter atau tambahkan akun pengemudi baru."
        />
      ) : null}

      <DriverRoster rows={rows} onSelect={setSelectedId} />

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

      <DriverDetailSheet driverId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}