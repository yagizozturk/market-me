import { yesterdayISO } from "@/lib/dates";
import { computeDerived } from "@/lib/metrics/derived";
import { MetricStore } from "@/lib/metrics/store";
import { pickFocus, runRules } from "@/lib/rules";
import type { MetricRow, Project } from "@/lib/types";

/** Build the store, derived metrics, insights and weekly focus for a project. Pure. */
export function analyze(project: Project, rows: MetricRow[], now: Date = new Date()) {
  const asOf = yesterdayISO(now);
  const store = new MetricStore(rows);
  const derived = computeDerived(store, project, asOf);
  const insights = store.isEmpty ? [] : runRules({ project, store, derived, asOf });
  const focus = pickFocus(insights, project);
  return { asOf, store, derived, insights, focus };
}
