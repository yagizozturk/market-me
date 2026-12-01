"use client";

import { useState } from "react";
import { InsightCard } from "@/components/insights/insight-card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STAGE_LABELS, type Insight, type InsightStage, type Severity } from "@/lib/rules";

const STAGE_OPTIONS = [
  { value: "all", label: "All stages" },
  ...(Object.keys(STAGE_LABELS) as InsightStage[]).map((s) => ({ value: s, label: STAGE_LABELS[s] })),
];
const SEVERITY_OPTIONS = [
  { value: "all", label: "All severities" },
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Info" },
  { value: "good", label: "Good" },
];

function Filter({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(String(v ?? "all"))} items={options}>
      <SelectTrigger className="w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function InsightsList({ insights }: { insights: Insight[] }) {
  const [stage, setStage] = useState<InsightStage | "all">("all");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [showInsufficient, setShowInsufficient] = useState(false);

  const filtered = insights.filter(
    (i) =>
      (stage === "all" || i.stage === stage) &&
      (severity === "all" || i.severity === severity) &&
      (showInsufficient || !i.insufficientData),
  );
  const hiddenInsufficient = insights.filter((i) => i.insufficientData).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Filter value={stage} onChange={(v) => setStage(v as InsightStage | "all")} options={STAGE_OPTIONS} label="Stage" />
        <Filter value={severity} onChange={(v) => setSeverity(v as Severity | "all")} options={SEVERITY_OPTIONS} label="Severity" />
        {hiddenInsufficient > 0 && (
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={showInsufficient} onChange={(e) => setShowInsufficient(e.target.checked)} />
            Show “not enough data” ({hiddenInsufficient})
          </label>
        )}
      </div>
      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">No insights match these filters.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((i) => (
            <InsightCard key={i.id} insight={i} />
          ))}
        </div>
      )}
    </div>
  );
}
