import { defaultEntryDate, formatPeriodDate, lastNDays } from "@/lib/dates";
import { coreMetricsFor } from "@/lib/metrics/catalog";
import type { MetricStore } from "@/lib/metrics/store";
import type { Period, Project } from "@/lib/types";

export interface PendingEntry {
  period: Period;
  date: string;
  label: string;
  missing: string[];
  href: string;
}

type P = Pick<
  Project,
  "id" | "has_search_console" | "uses_semrush" | "business_model" | "activation_label" | "core_action_label" | "activation_event" | "core_action_event"
>;

function missingFor(project: P, store: MetricStore, period: Period, date: string): string[] {
  return coreMetricsFor(project, period)
    .filter((m) => {
      if (store.get(period, m.key, date) !== null) return false;
      // Returning users can be approximated from active − new.
      if (m.key === "returningUsers") {
        return store.get("day", "activeUsers", date) === null || store.get("day", "newUsers", date) === null;
      }
      return true;
    })
    .map((m) => m.label);
}

/** Missing core entries: yesterday (and the rest of the last 7 days), this week, this month. */
export function pendingEntries(project: P, store: MetricStore, now: Date = new Date()): PendingEntry[] {
  const out: PendingEntry[] = [];
  const href = (period: Period, date: string) => `/p/${project.id}/entry?period=${period}&date=${date}`;

  const yesterday = defaultEntryDate("day", now);
  for (const date of lastNDays(yesterday, 7).reverse()) {
    const missing = missingFor(project, store, "day", date);
    if (missing.length === 0) continue;
    out.push({
      period: "day",
      date,
      label: date === yesterday ? "Yesterday" : formatPeriodDate("day", date),
      missing,
      href: href("day", date),
    });
  }

  const week = defaultEntryDate("week", now);
  const weekMissing = missingFor(project, store, "week", week);
  if (weekMissing.length) {
    out.push({ period: "week", date: week, label: "This week", missing: weekMissing, href: href("week", week) });
  }

  if (project.uses_semrush) {
    const month = defaultEntryDate("month", now);
    const monthMissing = missingFor(project, store, "month", month);
    if (monthMissing.length) {
      out.push({ period: "month", date: month, label: "This month", missing: monthMissing, href: href("month", month) });
    }
  }
  return out;
}

/** Share of the last `days` days where every core daily metric was entered, per metric. */
export function dailyCoverage(project: P, store: MetricStore, asOf: string, days = 14) {
  const dates = lastNDays(asOf, days);
  return coreMetricsFor(project, "day").map((m) => {
    const entered = dates.filter(
      (d) =>
        store.get("day", m.key, d) !== null ||
        (m.key === "returningUsers" && store.get("day", "activeUsers", d) !== null && store.get("day", "newUsers", d) !== null),
    ).length;
    return { key: m.key, label: m.label, entered, total: days, ratio: entered / days };
  });
}

