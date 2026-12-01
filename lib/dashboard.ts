// Shapes analysis results into plain, serializable data for the dashboard. Pure.

import { addDays, formatDay, formatMonth, lastNDays, lastNMonths, lastNWeeks, mondayOf, monthStart } from "@/lib/dates";
import { pctChange } from "@/lib/format";
import { CHANNELS, focusOption, type MetricType } from "@/lib/metrics/catalog";
import { dailyValue, snapshotValue, weeklySeries, type Derived } from "@/lib/metrics/derived";
import type { MetricStore } from "@/lib/metrics/store";
import type { Note, Project } from "@/lib/types";

export interface Kpi {
  key: string;
  label: string;
  type: MetricType;
  value: number | null;
  change: number | null;
  hint: string;
  spark: (number | null)[];
  approx?: boolean;
}

export function buildDashboard(project: Project, store: MetricStore, derived: Derived, notes: Note[], asOf: string) {
  const noteByDate = new Map(notes.map((n) => [n.date, n.text || n.actions.map((a) => a.description).join(", ")]));
  const days28 = lastNDays(asOf, 28);
  const days56 = lastNDays(asOf, 56);
  const weekly12 = (key: string) => weeklySeries(store, project, key, asOf, 12);
  const dailySpark = (key: string) => days28.map((d) => dailyValue(store, key, d).value);

  // ---------------------------------------------------------------- focus metric
  const opt = focusOption(project.focus_metric);
  let latest: number | null = null;
  let latestLabel = "";
  if (opt.kind === "daily") {
    for (const d of lastNDays(asOf, 7).reverse()) {
      const v = dailyValue(store, opt.key, d).value;
      if (v !== null) {
        latest = v;
        latestLabel = d === asOf ? "Yesterday" : formatDay(d);
        break;
      }
    }
  } else {
    latest = snapshotValue(derived.cur, opt.key);
    latestLabel = opt.kind === "weekly" ? "This week" : "Last 7 days";
  }
  const focus = {
    key: opt.key,
    label: opt.label,
    type: opt.type,
    latest,
    latestLabel,
    avg7: opt.kind === "daily" ? (derived.cur.daily[opt.key]?.avg ?? null) : null,
    change: derived.wow(opt.key),
    approx: opt.key === "returningUsers" && derived.cur.returningApprox,
    trend: weekly12(opt.key).map((p) => ({ label: formatDay(addDays(p.asOf, -6)), value: p.value })),
  };

  // ---------------------------------------------------------------- KPIs
  const weeklySpark = (key: string) => weekly12(key).map((p) => p.value);
  const kpis: Kpi[] = [
    { key: "activeUsers", label: "Active users", type: "count", value: derived.cur.daily.activeUsers?.avg ?? null, change: derived.wow("activeUsers"), hint: "7-day average per day", spark: dailySpark("activeUsers") },
    { key: "newUsers", label: "New users", type: "count", value: derived.cur.daily.newUsers?.avg ?? null, change: derived.wow("newUsers"), hint: "7-day average per day", spark: dailySpark("newUsers") },
    { key: "returningShare", label: "Returning share", type: "percent", value: derived.cur.rates.returningShare, change: derived.wow("returningShare"), hint: "Returning ÷ active, last 7 days", spark: weeklySpark("returningShare"), approx: derived.cur.returningApprox },
    { key: "signupConversion", label: "Signup conversion", type: "percent", value: derived.cur.rates.signupConversion, change: derived.wow("signupConversion"), hint: "Signups ÷ new users, last 7 days", spark: weeklySpark("signupConversion") },
    { key: "activationRate", label: "Activation rate", type: "percent", value: derived.cur.rates.activationRate, change: derived.wow("activationRate"), hint: `Signup → ${project.activation_label}`, spark: weeklySpark("activationRate") },
    { key: "d7Retention", label: "D7 retention", type: "percent", value: derived.cur.weekly.d7Retention ?? null, change: derived.wow("d7Retention"), hint: "Latest weekly cohort", spark: weeklySpark("d7Retention") },
  ];
  if (project.has_search_console) {
    kpis.push({ key: "gscClicks", label: "Search clicks", type: "count", value: derived.cur.weekly.gscClicks ?? null, change: derived.wow("gscClicks"), hint: "Last 7 days (Search Console)", spark: weeklySpark("gscClicks") });
  }

  // ---------------------------------------------------------------- product
  const sum = (k: string) => derived.cur.daily[k]?.sum ?? 0;
  const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : null);
  const funnel = [
    { name: "New users", value: sum("newUsers"), rate: null },
    { name: "Signups", value: sum("signup"), rate: rate(sum("signup"), sum("newUsers")) },
    { name: capitalize(project.activation_label), value: sum("activation"), rate: rate(sum("activation"), sum("signup")) },
    { name: capitalize(project.core_action_label), value: sum("coreAction"), rate: rate(sum("coreAction"), sum("activation")) },
  ];
  const newReturning = days56.map((d) => ({
    label: formatDay(d),
    newUsers: store.get("day", "newUsers", d),
    returningUsers: dailyValue(store, "returningUsers", d).value,
    note: noteByDate.get(d) ?? null,
  }));

  // ---------------------------------------------------------------- acquisition
  const channelData = days28.map((d) => ({
    label: formatDay(d),
    note: noteByDate.get(d) ?? null,
    ...Object.fromEntries(CHANNELS.map((c) => [c.key, store.get("day", c.key, d)])),
  }));
  const usedChannels = CHANNELS.filter((c) =>
    channelData.some((row) => ((row[c.key as keyof typeof row] as number | null) ?? 0) > 0),
  );
  const weeks = lastNWeeks(mondayOf(addDays(asOf, 1)), 6);
  const spendRows = weeks
    .map((w) => {
      const window = lastNDays(addDays(w, -1), 7);
      const sumDays = (k: string) => window.reduce((s, d) => s + (store.get("day", k, d) ?? 0), 0);
      const paidSearch = store.get("week", "spend_paidSearch", w);
      const paidSocial = store.get("week", "spend_paidSocial", w);
      const other = store.get("week", "spend_other", w);
      const hours = store.get("week", "marketingHours", w);
      const searchUsers = sumDays("ch_paidSearch");
      const socialUsers = sumDays("ch_paidSocial");
      const newUsers = sumDays("newUsers");
      return {
        week: formatDay(w),
        paidSearch,
        paidSocial,
        other,
        costSearch: paidSearch && searchUsers ? paidSearch / searchUsers : null,
        costSocial: paidSocial && socialUsers ? paidSocial / socialUsers : null,
        hours,
        usersPerHour: hours && newUsers ? newUsers / hours : null,
      };
    })
    .reverse();
  const hasSpend = spendRows.some((r) => r.paidSearch || r.paidSocial || r.other || r.hours);

  // ---------------------------------------------------------------- SEO
  const gscWeeks = lastNWeeks(mondayOf(addDays(asOf, 1)), 12);
  const gscSeries = (key: string) => gscWeeks.map((w) => ({ label: formatDay(w), value: store.get("week", key, w) }));
  const months = lastNMonths(monthStart(addDays(asOf, 1)), 6);
  const positions = months
    .map((m) => ({
      label: formatMonth(m).split(" ")[0],
      top3: store.get("month", "semKwTop3", m),
      top4to10: store.get("month", "semKwTop4to10", m),
      top11to20: store.get("month", "semKwTop11to20", m),
    }))
    .filter((r) => r.top3 !== null || r.top4to10 !== null || r.top11to20 !== null);
  const compMetrics = [
    { key: "semAuthorityScore", label: "Authority Score", type: "score" as const },
    { key: "semOrganicTraffic", label: "Organic traffic (est.)", type: "count" as const },
    { key: "semOrganicKeywords", label: "Organic keywords", type: "count" as const },
    { key: "semReferringDomains", label: "Referring domains", type: "count" as const },
  ];
  const competitorTable = {
    columns: ["You", ...project.competitors],
    rows: compMetrics.map((m) => ({
      label: m.label,
      type: m.type,
      own: derived.cur.monthly[m.key]?.[0] ?? null,
      ownChange: pctChange(derived.cur.monthly[m.key]?.[0], derived.cur.monthly[m.key]?.[1]),
      competitors: project.competitors.map((c) => derived.cur.competitors[c]?.[m.key] ?? null),
    })),
  };

  return {
    focus,
    kpis,
    product: { funnel, newReturning },
    acquisition: {
      channelData,
      // Colour follows the channel (its fixed catalog slot), not its position among the visible ones.
      channels: (usedChannels.length ? usedChannels : CHANNELS).map((c) => ({
        key: c.key,
        label: c.label,
        color: `var(--chart-${CHANNELS.findIndex((x) => x.key === c.key) + 1})`,
      })),
      spendRows,
      hasSpend,
      costPerNewUser: derived.cur.rates.costPerNewUser,
    },
    seo: {
      gscClicks: gscSeries("gscClicks"),
      gscImpressions: gscSeries("gscImpressions"),
      hasGsc: gscWeeks.some((w) => store.get("week", "gscClicks", w) !== null),
      positions,
      competitorTable,
      hasSemrush: months.some((m) => store.get("month", "semAuthorityScore", m) !== null),
      strikingDistanceRatio: derived.cur.rates.strikingDistanceRatio,
    },
  };
}

function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export type DashboardData = ReturnType<typeof buildDashboard>;
