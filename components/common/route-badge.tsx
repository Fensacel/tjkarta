import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { routeBadgeStyle } from "@/lib/utils/route-color";

/** Route identifier chip coloured with the GTFS feed colours. */
export function RouteBadge({
  shortName,
  color,
  textColor,
  size = "default",
  className,
}: {
  shortName: string;
  color?: string | null;
  textColor?: string | null;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-lg font-semibold tabular-nums",
        size === "sm" && "h-6 min-w-9 px-1.5 text-[11px]",
        size === "default" && "h-7 min-w-11 px-2 text-xs",
        size === "lg" && "h-9 min-w-14 px-2.5 text-sm",
        className,
      )}
      style={routeBadgeStyle(color, textColor)}
    >
      {shortName}
    </span>
  );
}

/** Service family chip (BRT, Mikrotrans, Transjabodetabek, …). */
export function ServiceTypeBadge({
  description,
  className,
}: {
  description: string;
  className?: string;
}) {
  const variant =
    description === "BRT"
      ? "default"
      : description === "Mikrotrans"
        ? "success"
        : description === "Transjabodetabek"
          ? "warning"
          : description === "Bus Wisata"
            ? "accent"
            : "muted";

  return (
    <Badge variant={variant} className={className}>
      {description || "Lainnya"}
    </Badge>
  );
}

/** Small labelled value pair, used in detail panels. */
export function StatBlock({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card px-3 py-2.5", className)}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}