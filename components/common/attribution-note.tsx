import { ExternalLink, Info } from "lucide-react";
import type { Attribution } from "@/types/transjakarta";
import { cn } from "@/lib/utils/cn";

/**
 * Attribution block required by the data licence. Rendered wherever API data is
 * shown, including the "data diubah" notice from the upstream envelope.
 */
export function AttributionNote({
  attribution,
  className,
}: {
  attribution?: Attribution;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground",
        className,
      )}
    >
      <p className="flex items-start gap-2">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {attribution
            ? `${attribution.source} — ${attribution.notice}`
            : "Sumber data: PT Transportasi Jakarta (GTFS) melalui API Indonesia."}
        </span>
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-5">
        <span>
          Lisensi:{" "}
          <a
            className="font-medium text-foreground hover:underline"
            href={attribution?.license_url ?? "https://creativecommons.org/licenses/by/4.0/"}
            target="_blank"
            rel="noreferrer noopener"
          >
            {attribution?.license ?? "CC BY 4.0"}
          </a>
        </span>
        <span className="inline-flex items-center gap-1">
          <a
            className="font-medium text-foreground hover:underline"
            href={attribution?.source_url ?? "https://transjakarta.co.id"}
            target="_blank"
            rel="noreferrer noopener"
          >
            Sumber
          </a>
          <ExternalLink className="size-3" />
        </span>
        <span className="inline-flex items-center gap-1">
          <a
            className="font-medium text-foreground hover:underline"
            href={attribution?.attribution_page ?? "https://apiindonesia.id"}
            target="_blank"
            rel="noreferrer noopener"
          >
            API Indonesia
          </a>
          <ExternalLink className="size-3" />
        </span>
      </p>
    </div>
  );
}

/** Short reminder that the feed is a static timetable, not live vehicle data. */
export function StaticDataDisclaimer({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 text-xs leading-relaxed text-muted-foreground",
        className,
      )}
    >
      <Info className="mt-0.5 size-3.5 shrink-0" />
      Data GTFS bersifat statis: tidak ada posisi bus, waktu tiba, maupun durasi
      tempuh real-time. Waktu tempuh tidak dihitung karena tidak tersedia di data
      sumber.
    </p>
  );
}