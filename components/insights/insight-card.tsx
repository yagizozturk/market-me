import { CheckIcon } from "lucide-react";
import { SeverityBadge, severityAccent } from "@/components/severity-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { STAGE_LABELS, type Insight } from "@/lib/rules";
import { cn } from "@/lib/utils";

export function EvidenceList({ evidence }: { evidence: Insight["evidence"] }) {
  if (!evidence.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {evidence.map((e, i) => (
        <span key={i} className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs">
          <span className="text-muted-foreground">{e.metric}</span>
          <span className="font-medium tabular-nums">{e.value}</span>
          {e.threshold && <span className="text-muted-foreground">· target {e.threshold}</span>}
        </span>
      ))}
    </div>
  );
}

export function InsightCard({ insight, compact = false }: { insight: Insight; compact?: boolean }) {
  return (
    <Card size={compact ? "sm" : "default"} className={cn("border-l-4", severityAccent(insight.severity))}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={insight.severity} />
          <Badge variant="outline">{STAGE_LABELS[insight.stage]}</Badge>
        </div>
        <CardTitle className="mt-1">{insight.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <p className="text-sm text-muted-foreground">{insight.diagnosis}</p>
        {insight.actions.length > 0 && (
          <ul className="grid gap-1.5">
            {insight.actions.map((a, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        )}
        <EvidenceList evidence={insight.evidence} />
      </CardContent>
    </Card>
  );
}
