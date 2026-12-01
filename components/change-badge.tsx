import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react";
import { formatChange } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Week-over-week change. `higherIsBetter` decides whether up is shown as good. */
export function ChangeBadge({
  change,
  higherIsBetter = true,
  suffix = "WoW",
  className,
}: {
  change: number | null;
  higherIsBetter?: boolean;
  suffix?: string;
  className?: string;
}) {
  if (change === null || !Number.isFinite(change)) {
    return <span className={cn("text-xs text-muted-foreground", className)}>No prior week</span>;
  }
  const flat = Math.abs(change) < 0.5;
  const good = flat ? null : change > 0 === higherIsBetter;
  const Icon = flat ? MinusIcon : change > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-0.5 rounded-full px-1.5 text-xs font-medium tabular-nums text-foreground [&>svg]:size-3",
        good === null && "bg-muted [&>svg]:text-muted-foreground",
        good === true && "bg-good/12 [&>svg]:text-good",
        good === false && "bg-critical/12 [&>svg]:text-critical",
        className,
      )}
    >
      <Icon />
      {formatChange(change)} {suffix && <span className="font-normal text-muted-foreground">{suffix}</span>}
    </span>
  );
}
