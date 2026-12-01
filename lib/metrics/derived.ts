import { addDays, addMonths, lastNDays, mondayOf, monthStart } from "@/lib/dates";
import { pctChange } from "@/lib/format";
import { CATALOG, CHANNELS, PAID_CHANNEL_KEYS, type MetricType } from "@/lib/metrics/catalog";
import type { MetricStore } from "@/lib/metrics/store";
import type { Project } from "@/lib/types";

export interface DailyStat {
  /** Average over the days that have a value. */
  avg: number | null;
  /** Sum over the days that have a value. */
  sum: number;
  /** How many of the 7 days have a value. */
  days: number;
}

export const DERIVED_KEYS = [
  "engagementRate",
  "returningShare",
  "signupConversion",
  "activationRate",
  "coreUsageRate",
  "stickiness",
  "checkoutConversion",
  "costPerNewUser",
  "usersPerMarketingHour",
  "strikingDistanceRatio",
  "authorityGap",
  "trafficGapX",
] as const;
export type DerivedKey = (typeof DERIVED_KEYS)[number];

export const DERIVED_META: Record<DerivedKey, { label: string; type: MetricType | "ratio" }> = {
  engagementRate: { label: "Engagement rate", type: "percent" },
  returningShare: { label: "Returning share", type: "percent" },
  signupConversion: { label: "Signup conversion", type: "percent" },
  activationRate: { label: "Activation rate", type: "percent" },
  coreUsageRate: { label: "Activation → core usage", type: "percent" },
  stickiness: { label: "Stickiness (WAU/MAU)", type: "percent" },
  checkoutConversion: { label: "Checkout conversion", type: "percent" },
  costPerNewUser: { label: "Cost per paid new user", type: "currency" },
  usersPerMarketingHour: { label: "New users per marketing hour", type: "count" },
  strikingDistanceRatio: { label: "Striking-distance ratio", type: "ratio" },
  authorityGap: { label: "Authority gap", type: "score" },
  trafficGapX: { label: "Traffic gap", type: "ratio" },
};

/** All derived values for one 7-day window ending at `asOf`. */
export interface Snapshot {
  asOf: string;
  /** Week-start (Monday) the weekly values belong to. */
  week: string;
  month: string;
  daily: Record<string, DailyStat>;
  returningApprox: boolean;
  weekly: Record<string, number | null>;
  /** Monthly values: [current, previous, two months ago]. */
  monthly: Record<string, [number | null, number | null, number | null]>;
  competitors: Record<string, Record<string, number | null>>;
  rates: Record<DerivedKey, number | null>;
  activationSource: "funnel" | "daily" | null;
  channelSums: Record<string, number>;
  channelShares: Record<string, number | null>;
  paidCost: { paidSearch: number | null; paidSocial: number | null };
  /** New users in the 7 days covered by the weekly entry. */
  weekNewUsers: number;
}

const DAILY_KEYS = CATALOG.filter((m) => m.period === "day").map((m) => m.key);
const WEEKLY_KEYS = CATALOG.filter((m) => m.period === "week" && m.type !== "list").map((m) => m.key);
const MONTHLY_KEYS = CATALOG.filter((m) => m.period === "month" && !m.perCompetitor).map((m) => m.key);
const COMPETITOR_KEYS = CATALOG.filter((m) => m.perCompetitor).map((m) => m.key);

const ratio = (a: number | null | undefined, b: number | null | undefined, scale = 100) =>
  a === null || a === undefined || !b ? null : (a / b) * scale;

/** Daily value, approximating returning users as active − new when it's missing. */
export function dailyValue(store: MetricStore, key: string, date: string): { value: number | null; approx: boolean } {
  const v = store.get("day", key, date);
  if (v !== null || key !== "returningUsers") return { value: v, approx: false };
  const active = store.get("day", "activeUsers", date);
  const fresh = store.get("day", "newUsers", date);
  if (active === null || fresh === null) return { value: null, approx: false };
  return { value: Math.max(0, active - fresh), approx: true };
}

function dailyStat(store: MetricStore, key: string, days: string[]): DailyStat & { approx: boolean } {
  let sum = 0;
  let count = 0;
  let approx = false;
  for (const d of days) {
    const { value, approx: a } = dailyValue(store, key, d);
    if (value === null) continue;
    sum += value;
    count += 1;
    approx ||= a;
  }
  return { sum, days: count, avg: count ? sum / count : null, approx };
}

/** Weekly value for the week of `week`, falling back to the previous week if not entered yet. */
function weeklyValue(store: MetricStore, key: string, week: string): number | null {
  return store.get("week", key, week) ?? store.get("week", key, addDays(week, -7));
}

function monthlyTriple(
  store: MetricStore,
  key: string,
  month: string,
  competitor: string | null = null,
): [number | null, number | null, number | null] {
  // Use this month if entered, otherwise anchor on last month.
  const anchor = store.get("month", key, month, competitor) !== null ? month : addMonths(month, -1);
  return [
    store.get("month", key, anchor, competitor),
    store.get("month", key, addMonths(anchor, -1), competitor),
    store.get("month", key, addMonths(anchor, -2), competitor),
  ];
}

export function computeSnapshot(
  store: MetricStore,
  project: Pick<Project, "competitors">,
  asOf: string,
): Snapshot {
  const days = lastNDays(asOf, 7);
  const week = mondayOf(addDays(asOf, 1));
  const month = monthStart(addDays(asOf, 1));

  const daily: Record<string, DailyStat> = {};
  let returningApprox = false;
  for (const key of DAILY_KEYS) {
    const s = dailyStat(store, key, days);
    daily[key] = { avg: s.avg, sum: s.sum, days: s.days };
    if (key === "returningUsers") returningApprox = s.approx;
  }

  const weekly: Record<string, number | null> = {};
  for (const key of WEEKLY_KEYS) weekly[key] = weeklyValue(store, key, week);

  const monthly: Snapshot["monthly"] = {};
  for (const key of MONTHLY_KEYS) monthly[key] = monthlyTriple(store, key, month);

  const competitors: Snapshot["competitors"] = {};
  for (const c of project.competitors ?? []) {
    competitors[c] = {};
    for (const key of COMPETITOR_KEYS) competitors[c][key] = monthlyTriple(store, key, month, c)[0];
  }

  // Channels
  const channelSums: Record<string, number> = {};
  let totalChannels = 0;
  for (const c of CHANNELS) {
    channelSums[c.key] = daily[c.key]?.sum ?? 0;
    totalChannels += channelSums[c.key];
  }
  const channelShares: Record<string, number | null> = {};
  for (const c of CHANNELS) channelShares[c.key] = totalChannels ? (channelSums[c.key] / totalChannels) * 100 : null;

  // Weekly entries describe the 7 days before their Monday.
  const weekEntryDate = store.get("week", "wau", week) !== null ? week : addDays(week, -7);
  const weekDays = lastNDays(addDays(weekEntryDate, -1), 7);
  const weekNewUsers = dailyStat(store, "newUsers", weekDays).sum;
  const paidUsers = {
    paidSearch: dailyStat(store, "ch_paidSearch", weekDays).sum,
    paidSocial: dailyStat(store, "ch_paidSocial", weekDays).sum,
  };
  const spendSearch = weeklyValue(store, "spend_paidSearch", week);
  const spendSocial = weeklyValue(store, "spend_paidSocial", week);
  const paidCost = {
    paidSearch: spendSearch && paidUsers.paidSearch ? spendSearch / paidUsers.paidSearch : null,
    paidSocial: spendSocial && paidUsers.paidSocial ? spendSocial / paidUsers.paidSocial : null,
  };
  const paidSpend = (spendSearch ?? 0) + (spendSocial ?? 0);
  const paidNewUsers = PAID_CHANNEL_KEYS.reduce((s, k) => s + dailyStat(store, k, weekDays).sum, 0);

  const avg = (k: string) => daily[k]?.avg ?? null;
  const funnelAct = weekly.funnelSignupToActivation;
  const funnelCore = weekly.funnelActivationToCore;

  const [top3] = monthly.semKwTop3 ?? [null];
  const [top4to10] = monthly.semKwTop4to10 ?? [null];
  const [top11to20] = monthly.semKwTop11to20 ?? [null];
  const ownAuthority = monthly.semAuthorityScore?.[0] ?? null;
  const ownTraffic = monthly.semOrganicTraffic?.[0] ?? null;
  const compAuthority = Object.values(competitors)
    .map((c) => c.semAuthorityScore)
    .filter((v): v is number => v !== null && v !== undefined);
  const compTraffic = Object.values(competitors)
    .map((c) => c.semOrganicTraffic)
    .filter((v): v is number => v !== null && v !== undefined);

  const rates: Snapshot["rates"] = {
    engagementRate: avg("engagementRate"),
    returningShare: ratio(avg("returningUsers"), avg("activeUsers")),
    signupConversion: ratio(avg("signup"), avg("newUsers")),
    activationRate: funnelAct ?? ratio(avg("activation"), avg("signup")),
    coreUsageRate: funnelCore ?? ratio(avg("coreAction"), avg("activation")),
    stickiness: ratio(weekly.wau, weekly.mau),
    checkoutConversion: ratio(avg("purchase"), avg("checkout")),
    costPerNewUser: paidSpend > 0 && paidNewUsers > 0 ? paidSpend / paidNewUsers : null,
    usersPerMarketingHour: weekly.marketingHours ? weekNewUsers / weekly.marketingHours : null,
    strikingDistanceRatio:
      top11to20 !== null && (top3 ?? 0) + (top4to10 ?? 0) > 0 ? top11to20 / ((top3 ?? 0) + (top4to10 ?? 0)) : null,
    authorityGap: ownAuthority !== null && compAuthority.length ? Math.max(...compAuthority) - ownAuthority : null,
    trafficGapX: ownTraffic && compTraffic.length ? Math.max(...compTraffic) / ownTraffic : null,
  };

  return {
    asOf,
    week,
    month,
    daily,
    returningApprox,
    weekly,
    monthly,
    competitors,
    rates,
    activationSource: funnelAct !== null && funnelAct !== undefined ? "funnel" : rates.activationRate !== null ? "daily" : null,
    channelSums,
    channelShares,
    paidCost,
    weekNewUsers,
  };
}

/** Resolve any metric key (daily → 7-day average, weekly, monthly, derived) from a snapshot. */
export function snapshotValue(s: Snapshot, key: string): number | null {
  if (key in s.rates) return s.rates[key as DerivedKey];
  if (key in s.daily) return s.daily[key].avg;
  if (key in s.weekly) return s.weekly[key];
  if (key in s.monthly) return s.monthly[key][0];
  if (key.startsWith("share_")) return s.channelShares[key.slice(6)] ?? null;
  return null;
}

export interface Derived {
  cur: Snapshot;
  prev: Snapshot; // 7 days earlier
  prev2: Snapshot; // 14 days earlier
  monthAgo: Snapshot; // 28 days earlier
  /** Week-over-week relative change (percent) of any key. */
  wow: (key: string) => number | null;
  /** Value from N weeks ago (0 = current). */
  weeksAgo: (key: string, n: 0 | 1 | 2) => number | null;
}

export function computeDerived(store: MetricStore, project: Pick<Project, "competitors">, asOf: string): Derived {
  const cur = computeSnapshot(store, project, asOf);
  const prev = computeSnapshot(store, project, addDays(asOf, -7));
  const prev2 = computeSnapshot(store, project, addDays(asOf, -14));
  const monthAgo = computeSnapshot(store, project, addDays(asOf, -28));
  const snaps = [cur, prev, prev2];
  return {
    cur,
    prev,
    prev2,
    monthAgo,
    wow: (key) => pctChange(snapshotValue(cur, key), snapshotValue(prev, key)),
    weeksAgo: (key, n) => snapshotValue(snaps[n], key),
  };
}

/** Weekly series of any key for the last `count` weeks ending at `asOf` (oldest first). */
export function weeklySeries(
  store: MetricStore,
  project: Pick<Project, "competitors">,
  key: string,
  asOf: string,
  count: number,
): { asOf: string; value: number | null }[] {
  return Array.from({ length: count }, (_, i) => {
    const end = addDays(asOf, -7 * (count - 1 - i));
    return { asOf: end, value: snapshotValue(computeSnapshot(store, project, end), key) };
  });
}
