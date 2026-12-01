import { CircleCheckIcon, InfoIcon, OctagonAlertIcon, TriangleAlertIcon } from "lucide-react";
import type { Severity } from "@/lib/rules";
import { cn } from "@/lib/utils";

const META: Record<Severity, { label: string; icon: typeof InfoIcon; className: string }> = {
  critical: { label: "Critical", icon: OctagonAlertIcon, className: "bg-critical/12 [&>svg]:text-critical" },
  warning: { label: "Warning", icon: TriangleAlertIcon, className: "bg-warning/18 [&>svg]:text-[color-mix(in_oklch,var(--warning),black_25%)] dark:[&>svg]:text-warning" },
  info: { label: "Info", icon: InfoIcon, className: "bg-primary/10 [&>svg]:text-primary" },
  good: { label: "Good", icon: CircleCheckIcon, className: "bg-good/12 [&>svg]:text-good" },
};

/** Status is always shown as icon + label, never colour alone. */
export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const m = META[severity];
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium text-foreground [&>svg]:size-3",
        m.className,
        className,
      )}
    >
      <m.icon />
      {m.label}
    </span>
  );
}

export function severityAccent(severity: Severity) {
  return {
    critical: "border-l-critical",
    warning: "border-l-warning",
    info: "border-l-primary",
    good: "border-l-good",
  }[severity];
}
