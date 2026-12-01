import { describe, expect, it } from "vitest";
import { addDays, lastNDays, lastNWeeks, mondayOf } from "@/lib/dates";
import { DEMO_PROJECT, generateDemoData } from "@/lib/demo";
import { computeDerived } from "@/lib/metrics/derived";
import { MetricStore } from "@/lib/metrics/store";
import {
  activationRule,
  channelConcentrationRule,
  channelSurgeRule,
  engagementRule,
  gscCtrRule,
  missingCoreRule,
  pickFocus,
  runRules,
  searchConsoleRule,
  signupConversionRule,
  type Insight,
  type RuleContext,
  type RuleProject,
} from "@/lib/rules";
import type { MetricRow } from "@/lib/types";

const NOW = new Date("2026-06-17T12:00:00Z"); // a Wednesday
const ASOF = "2026-06-16";

const baseProject: RuleProject = {
  has_search_console: true,
  uses_semrush: false,
  business_model: "freemium",
  activation_label: "game import",
  core_action_label: "review session",
  activation_event: "games_imported",
  core_action_event: "review_completed",
  competitors: [],
  focus_metric: "activeUsers",
  primary_goal: "activation",
};

/** Build rows with constant daily values for the last `days` days. */
function dailyRows(values: Record<string, number>, days = 21, end = ASOF): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const date of lastNDays(end, days)) {
    for (const [key, value] of Object.entries(values)) {
      rows.push({ period: "day", date, key, competitor: null, value, list_value: null });
    }
  }
  return rows;
}

function weeklyRows(values: Record<string, number>, weeks = 3): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const date of lastNWeeks(mondayOf(addDays(ASOF, 1)), weeks)) {
    for (const [key, value] of Object.entries(values)) {
      rows.push({ period: "week", date, key, competitor: null, value, list_value: null });
    }
  }
  return rows;
}

function ctx(rows: MetricRow[], project: Partial<RuleProject> = {}): RuleContext {
  const p = { ...baseProject, ...project };
  const store = new MetricStore(rows);
  return { project: p, store, derived: computeDerived(store, p, ASOF), asOf: ASOF };
}

const healthyDaily = {
  activeUsers: 100,
  newUsers: 60,
  returningUsers: 40,
  engagementRate: 60,
  ch_organicSearch: 20,
  ch_direct: 15,
  ch_referral: 10,
  ch_organicSocial: 10,
  ch_paidSearch: 0,
  ch_paidSocial: 0,
  ch_email: 3,
  ch_other: 2,
  signup: 10,
  activation: 6,
};

describe("activation rule", () => {
  it("flags activation below 40% as critical and fills project labels", () => {
    const i = activationRule(ctx(dailyRows({ ...healthyDaily, signup: 10, activation: 3 })));
    expect(i?.severity).toBe("critical");
    expect(i?.title).toContain("{activationLabel}"); // raw rule output; filled by runRules
    const filled = runRules(ctx(dailyRows({ ...healthyDaily, signup: 10, activation: 3 }))).find((x) => x.id === "low-activation");
    expect(filled?.title).toContain("game import");
  });

  it("returns null when activation is healthy", () => {
    expect(activationRule(ctx(dailyRows(healthyDaily)))).toBeNull();
  });

  it("prefers the weekly funnel over daily counts", () => {
    const rows = [...dailyRows({ ...healthyDaily, activation: 2 }), ...weeklyRows({ funnelSignupToActivation: 55 })];
    expect(activationRule(ctx(rows))).toBeNull();
  });

  it("says 'Not enough data' when weekly signups are below 30", () => {
    const i = activationRule(ctx(dailyRows({ ...healthyDaily, signup: 2, activation: 0 })));
    expect(i?.insufficientData).toBe(true);
    expect(i?.title).toMatch(/Not enough data/);
  });
});

describe("rate rules use 7-day averages, not a single day", () => {
  it("ignores a single bad day", () => {
    const rows = dailyRows(healthyDaily).map((r) =>
      r.date === ASOF && r.key === "engagementRate" ? { ...r, value: 10 } : r,
    );
    expect(engagementRule(ctx(rows))).toBeNull();
  });

  it("flags low signup conversion", () => {
    const i = signupConversionRule(ctx(dailyRows({ ...healthyDaily, signup: 1 })));
    expect(i?.id).toBe("low-signup-conversion");
  });
});

describe("channel rules", () => {
  it("flags a channel above 60% share", () => {
    const i = channelConcentrationRule(ctx(dailyRows({ ...healthyDaily, ch_organicSearch: 200 })));
    expect(i?.title).toContain("Organic Search");
  });

  it("reports a surging channel as good news", () => {
    const rows = [
      ...dailyRows({ ...healthyDaily, ch_organicSocial: 5 }, 14, addDays(ASOF, -7)),
      ...dailyRows({ ...healthyDaily, ch_organicSocial: 12 }, 7),
    ];
    const i = channelSurgeRule(ctx(rows));
    expect(i?.severity).toBe("good");
  });
});

describe("measurement rules", () => {
  it("warns when Search Console is not connected", () => {
    expect(searchConsoleRule(ctx([], { has_search_console: false }))?.id).toBe("no-search-console");
    expect(searchConsoleRule(ctx([]))).toBeNull();
  });

  it("lists missing core metrics", () => {
    const i = missingCoreRule(ctx(dailyRows({ activeUsers: 10 })));
    expect(i?.stage).toBe("measurement");
  });
});

describe("GSC CTR rule", () => {
  it("flags low CTR on page one", () => {
    const rows = weeklyRows({ gscCtr: 1.2, gscPosition: 7, gscImpressions: 5000, gscClicks: 60 });
    expect(gscCtrRule(ctx(rows))?.id).toBe("low-gsc-ctr");
  });
  it("ignores low CTR beyond page one", () => {
    const rows = weeklyRows({ gscCtr: 1.2, gscPosition: 15, gscImpressions: 5000, gscClicks: 60 });
    expect(gscCtrRule(ctx(rows))).toBeNull();
  });
});

describe("pickFocus", () => {
  const mk = (id: string, stage: Insight["stage"], severity: Insight["severity"], metrics: string[] = []): Insight => ({
    id,
    stage,
    severity,
    title: id,
    diagnosis: "",
    actions: [],
    evidence: [],
    metrics,
  });

  it("puts measurement gaps first", () => {
    const f = pickFocus([mk("a", "activation", "critical"), mk("m", "measurement", "warning")], baseProject);
    expect(f?.id).toBe("m");
  });

  it("prefers insights about the focus metric, then the primary goal", () => {
    const project = { focus_metric: "returningUsers", primary_goal: "signups" as const };
    const list = [mk("act", "activation", "critical"), mk("acq", "acquisition", "info"), mk("ret", "retention", "warning", ["d7Retention"])];
    expect(pickFocus(list, project)?.id).toBe("ret");
    expect(pickFocus(list.slice(0, 2), project)?.id).toBe("acq");
  });

  it("breaks ties by severity", () => {
    const f = pickFocus([mk("w", "activation", "warning"), mk("c", "activation", "critical")], baseProject);
    expect(f?.id).toBe("c");
  });

  it("never picks good news or insufficient data when there are problems", () => {
    const insufficient = { ...mk("n", "measurement", "info"), insufficientData: true };
    const f = pickFocus([mk("g", "activation", "good"), insufficient, mk("x", "revenue", "info")], baseProject);
    expect(f?.id).toBe("x");
  });
});

describe("demo data", () => {
  it("triggers the intended rules", () => {
    const { rows } = generateDemoData(NOW);
    const project = { ...DEMO_PROJECT };
    const store = new MetricStore(rows);
    const insights = runRules({ project, store, derived: computeDerived(store, project, ASOF), asOf: ASOF });
    const ids = insights.map((i) => i.id);
    for (const expected of [
      "low-activation",
      "low-d7Retention",
      "low-stickiness",
      "channel-concentration",
      "channel-surge",
      "low-gsc-ctr",
      "gsc-impressions-not-clicks",
      "striking-distance",
      "referring-domains-flat",
      "competitor-gap",
      "high-cost-per-user",
    ]) {
      expect(ids).toContain(expected);
    }
    expect(ids).not.toContain("missing-core");
    // Focus metric is returningUsers, so a retention insight wins.
    expect(pickFocus(insights, project)?.stage).toBe("retention");
  });
});
