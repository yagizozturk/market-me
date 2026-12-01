import { addDays, lastNDays, lastNMonths, lastNWeeks, mondayOf, monthStart } from "@/lib/dates";
import { CATALOG, fillLabels } from "@/lib/metrics/catalog";
import { dailyValue, type Derived } from "@/lib/metrics/derived";
import type { MetricStore } from "@/lib/metrics/store";
import type { Insight } from "@/lib/rules";
import type { ActionStatus, Note, Project } from "@/lib/types";
import type { Report } from "@/lib/ai/schema";

export interface PreviousReport {
  createdAt: string;
  output: Report;
  actionStatus: Record<string, ActionStatus>;
}

export interface ContextInput {
  project: Project;
  store: MetricStore;
  derived: Derived;
  insights: Insight[];
  notes: Note[];
  asOf: string;
  previousReport: PreviousReport | null;
}

const round = (v: number | null) => (v === null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);

function roundRecord(r: Record<string, number | null>) {
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, round(v)]));
}

/** Only keep series that contain at least one value. */
function compactSeries(series: Record<string, (number | null)[]>) {
  return Object.fromEntries(Object.entries(series).filter(([, vals]) => vals.some((v) => v !== null)));
}

/** Build the data package sent to the model. Pure: same input, same output. */
export function buildContext(input: ContextInput) {
  const { project, store, derived, insights, notes, asOf, previousReport } = input;
  const label = (key: string) => fillLabels(CATALOG.find((m) => m.key === key)?.label ?? key, project);

  // Daily: last 28 days
  const days = lastNDays(asOf, 28);
  const dailyKeys = CATALOG.filter((m) => m.period === "day").map((m) => m.key);
  const daily = compactSeries(
    Object.fromEntries(dailyKeys.map((k) => [k, days.map((d) => round(dailyValue(store, k, d).value))])),
  );

  // Weekly: last 12 weeks
  const weeks = lastNWeeks(mondayOf(addDays(asOf, 1)), 12);
  const weeklyDefs = CATALOG.filter((m) => m.period === "week");
  const weekly = compactSeries(
    Object.fromEntries(
      weeklyDefs.filter((m) => m.type !== "list").map((m) => [m.key, weeks.map((w) => round(store.get("week", m.key, w)))]),
    ),
  );
  const latestList = (key: string) => {
    for (const w of [...weeks].reverse()) {
      const l = store.list("week", key, w);
      if (l) return { week: w, rows: l };
    }
    return null;
  };

  // Monthly: last 6 months (own + competitors)
  const months = lastNMonths(monthStart(addDays(asOf, 1)), 6);
  const monthlyDefs = CATALOG.filter((m) => m.period === "month" && !m.perCompetitor);
  const monthly = compactSeries(
    Object.fromEntries(monthlyDefs.map((m) => [m.key, months.map((mo) => round(store.get("month", m.key, mo)))])),
  );
  const competitorKeys = CATALOG.filter((m) => m.perCompetitor).map((m) => m.key);
  const competitors = Object.fromEntries(
    project.competitors.map((c) => [
      c,
      compactSeries(Object.fromEntries(competitorKeys.map((k) => [k, months.map((mo) => round(store.get("month", k, mo, c)))]))),
    ]),
  );

  const notesWindow = notes.filter((n) => n.date >= addDays(asOf, -27) && n.date <= asOf);

  return {
    asOf,
    project: {
      name: project.name,
      url: project.url,
      description: project.description,
      targetAudience: project.target_audience,
      businessModel: project.business_model,
      stage: project.stage,
      primaryGoal: project.primary_goal,
      monthlyBudget: project.monthly_budget,
      weeklyHours: project.weekly_hours,
      focusMetric: project.focus_metric,
      activation: { label: project.activation_label, event: project.activation_event },
      coreAction: { label: project.core_action_label, event: project.core_action_event },
      hasSearchConsole: project.has_search_console,
      usesSemrush: project.uses_semrush,
      competitors: project.competitors,
    },
    metricLabels: Object.fromEntries(
      [...Object.keys(daily), ...Object.keys(weekly), ...Object.keys(monthly)].map((k) => [k, label(k)]),
    ),
    daily: {
      note: "One value per day, oldest first. null = not entered.",
      returningUsersApproximated: derived.cur.returningApprox,
      dates: days,
      series: daily,
    },
    weekly: {
      note: "Each week is entered on Monday and covers the previous 7 days. null = not entered.",
      weeks,
      series: weekly,
      latestTopLandingPages: latestList("topLandingPages"),
      latestTopQueries: latestList("gscTopQueries"),
    },
    monthly: {
      note: "Semrush estimates: use for trends and competitor comparison, not absolute numbers.",
      months,
      series: monthly,
      competitors,
    },
    derived: {
      note: "Percent values are in percent units. Daily-based values are 7-day averages.",
      last7Days: roundRecord(derived.cur.rates),
      previous7Days: roundRecord(derived.prev.rates),
      channelSharesLast7Days: roundRecord(derived.cur.channelShares),
      channelNewUsersLast7Days: derived.cur.channelSums,
      channelNewUsersPrevious7Days: derived.prev.channelSums,
      activationRateSource: derived.cur.activationSource,
    },
    triggeredRules: insights.map((i) => ({
      id: i.id,
      stage: i.stage,
      severity: i.severity,
      title: i.title,
      diagnosis: i.diagnosis,
      evidence: i.evidence,
      insufficientData: i.insufficientData ?? false,
    })),
    notes: notesWindow.map((n) => ({ date: n.date, text: n.text, actions: n.actions })),
    previousReport: previousReport
      ? {
          createdAt: previousReport.createdAt,
          headline: previousReport.output.headline,
          actions: previousReport.output.actionPlan.map((a, i) => ({
            title: a.title,
            expectedImpact: a.expectedImpact,
            status: previousReport.actionStatus[String(i)] ?? "todo",
          })),
        }
      : null,
  };
}

export type ReportContext = ReturnType<typeof buildContext>;
