import type { ListRow, MetricRow, Period } from "@/lib/types";

/** Fast lookups over metric rows: (period, key, competitor) -> date -> value. */
export class MetricStore {
  private values = new Map<string, Map<string, number>>();
  private lists = new Map<string, Map<string, ListRow[]>>();
  readonly rows: MetricRow[];

  constructor(rows: MetricRow[]) {
    this.rows = rows;
    for (const r of rows) {
      const k = MetricStore.id(r.period, r.key, r.competitor);
      if (r.value !== null && r.value !== undefined && !Number.isNaN(Number(r.value))) {
        if (!this.values.has(k)) this.values.set(k, new Map());
        this.values.get(k)!.set(r.date, Number(r.value));
      }
      if (Array.isArray(r.list_value)) {
        if (!this.lists.has(k)) this.lists.set(k, new Map());
        this.lists.get(k)!.set(r.date, r.list_value);
      }
    }
  }

  private static id(period: Period, key: string, competitor?: string | null) {
    return `${period}|${key}|${competitor ?? ""}`;
  }

  get(period: Period, key: string, date: string, competitor?: string | null): number | null {
    return this.values.get(MetricStore.id(period, key, competitor))?.get(date) ?? null;
  }

  list(period: Period, key: string, date: string): ListRow[] | null {
    return this.lists.get(MetricStore.id(period, key, null))?.get(date) ?? null;
  }

  has(period: Period, key: string, date: string, competitor?: string | null): boolean {
    return this.get(period, key, date, competitor) !== null || this.list(period, key, date) !== null;
  }

  get isEmpty(): boolean {
    return this.values.size === 0 && this.lists.size === 0;
  }

  /** Most recent date with a value for this key. */
  latestDate(period: Period, key: string, competitor?: string | null): string | null {
    const m = this.values.get(MetricStore.id(period, key, competitor));
    if (!m || m.size === 0) return null;
    let best: string | null = null;
    for (const d of m.keys()) if (!best || d > best) best = d;
    return best;
  }

  /** Most recent date with any value for the period. */
  latestAnyDate(period: Period): string | null {
    let best: string | null = null;
    for (const r of this.rows) if (r.period === period && (!best || r.date > best)) best = r.date;
    return best;
  }
}
