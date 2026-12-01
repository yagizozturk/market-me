import type { Period, Project } from "@/lib/types";

export type MetricSource = "GA4" | "Search Console" | "Semrush" | "Manual";
export type MetricLevel = "core" | "recommended" | "optional";
export type MetricType = "count" | "percent" | "seconds" | "position" | "score" | "currency" | "list";
export type MetricCondition = "searchConsole" | "semrush" | "paid";

export interface MetricDef {
  key: string;
  label: string;
  period: Period;
  source: MetricSource;
  level: MetricLevel;
  type: MetricType;
  whereToFind: string;
  meaning: string;
  /** The metric only applies when the project meets this condition. */
  requires?: MetricCondition;
  /** Optional metric that becomes "recommended" when the project meets this condition. */
  promoteWhen?: MetricCondition;
  /** Entered once per competitor (stored with the `competitor` column). */
  perCompetitor?: boolean;
  /** Columns for list metrics. */
  columns?: { key: string; label: string; numeric: boolean }[];
}

const GA4_YESTERDAY = "GA4, date range: Yesterday.";

export const CHANNELS = [
  { key: "ch_organicSearch", label: "Organic Search", channel: "organicSearch" },
  { key: "ch_direct", label: "Direct", channel: "direct" },
  { key: "ch_referral", label: "Referral", channel: "referral" },
  { key: "ch_organicSocial", label: "Organic Social", channel: "organicSocial" },
  { key: "ch_paidSearch", label: "Paid Search", channel: "paidSearch" },
  { key: "ch_paidSocial", label: "Paid Social", channel: "paidSocial" },
  { key: "ch_email", label: "Email", channel: "email" },
  { key: "ch_other", label: "Other", channel: "other" },
] as const;

export const PAID_CHANNEL_KEYS = ["ch_paidSearch", "ch_paidSocial"] as const;

const channelDefs: MetricDef[] = CHANNELS.map((c) => ({
  key: c.key,
  label: `New users: ${c.label}`,
  period: "day",
  source: "GA4",
  level: "core",
  type: "count",
  whereToFind: `${GA4_YESTERDAY} Reports > Acquisition > User acquisition, primary dimension "First user primary channel group". Use the New users value of the "${c.label}" row (0 if the row is missing).`,
  meaning: `New users whose first visit came from ${c.label}. Shows which channels actually bring people in.`,
}));

export const CATALOG: MetricDef[] = [
  // ---------------------------------------------------------------- Daily (GA4)
  {
    key: "activeUsers",
    label: "Active users",
    period: "day",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Reports snapshot, "Active users" card.`,
    meaning: "People who had an engaged session or opened the app that day. Your basic reach number.",
  },
  {
    key: "newUsers",
    label: "New users",
    period: "day",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Reports snapshot, "New users" card.`,
    meaning: "People who visited for the first time that day. The top of your funnel.",
  },
  {
    key: "returningUsers",
    label: "Returning users",
    period: "day",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Retention > Overview, "Returning users". If you leave it empty, Growth Cockpit approximates it as Active users − New users (shown as approximate).`,
    meaning: "People who came back after an earlier visit. The clearest early signal that the product is useful.",
  },
  {
    key: "engagementRate",
    label: "Engagement rate",
    period: "day",
    source: "GA4",
    level: "core",
    type: "percent",
    whereToFind: `${GA4_YESTERDAY} Reports > Acquisition > Traffic acquisition, "Engagement rate" in the Total row.`,
    meaning: "Share of sessions that lasted 10+ seconds, had a conversion or 2+ page views. Low values mean visitors bounce.",
  },
  ...channelDefs,
  {
    key: "signup",
    label: "Signups",
    period: "day",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Events, row "sign_up", column "Total users".`,
    meaning: "Unique people who created an account. Signups / New users is your signup conversion.",
  },
  {
    key: "activation",
    label: "Activation ({activationLabel})",
    period: "day",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Events, row "{activationEvent}", column "Total users".`,
    meaning: "Unique people who reached the first moment of value ({activationLabel}). Activation / Signups is your activation rate, usually the most important early-stage number.",
  },
  {
    key: "coreAction",
    label: "Core action ({coreActionLabel})",
    period: "day",
    source: "GA4",
    level: "recommended",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Events, row "{coreActionEvent}", column "Total users".`,
    meaning: "Unique people who did the thing your product exists for ({coreActionLabel}). Shows whether activated users keep using the product.",
  },
  {
    key: "sessions",
    label: "Sessions",
    period: "day",
    source: "GA4",
    level: "recommended",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Acquisition > Traffic acquisition, "Sessions" in the Total row.`,
    meaning: "Number of visits. Sessions per active user hints at how often people come back within a day.",
  },
  {
    key: "avgEngagementTime",
    label: "Avg. engagement time",
    period: "day",
    source: "GA4",
    level: "recommended",
    type: "seconds",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Overview, "Average engagement time per active user" (convert to seconds).`,
    meaning: "How long the page was actually in focus per active user. Rising time usually means people find something worth doing.",
  },
  {
    key: "checkout",
    label: "Checkouts started",
    period: "day",
    source: "GA4",
    level: "optional",
    promoteWhen: "paid",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Events, row "begin_checkout", column "Total users".`,
    meaning: "Unique people who started paying. Compared with purchases it shows checkout friction.",
  },
  {
    key: "purchase",
    label: "Purchases",
    period: "day",
    source: "GA4",
    level: "optional",
    promoteWhen: "paid",
    type: "count",
    whereToFind: `${GA4_YESTERDAY} Reports > Engagement > Events, row "purchase", column "Total users".`,
    meaning: "Unique people who completed a payment.",
  },
  {
    key: "revenue",
    label: "Revenue",
    period: "day",
    source: "GA4",
    level: "optional",
    promoteWhen: "paid",
    type: "currency",
    whereToFind: `${GA4_YESTERDAY} Reports > Monetization > Overview, "Total revenue" (or your payment provider's dashboard).`,
    meaning: "Money earned that day.",
  },

  // ---------------------------------------------------------------- Weekly (enter on Monday, last 7 days)
  {
    key: "wau",
    label: "Weekly active users (WAU)",
    period: "week",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: "GA4, last 7 days. Reports > Reports snapshot > \"User activity over time\" card, 7-day value.",
    meaning: "Unique people active in the last 7 days.",
  },
  {
    key: "mau",
    label: "Monthly active users (MAU)",
    period: "week",
    source: "GA4",
    level: "core",
    type: "count",
    whereToFind: "GA4. Reports > Reports snapshot > \"User activity over time\" card, 30-day value.",
    meaning: "Unique people active in the last 30 days. WAU / MAU is stickiness.",
  },
  {
    key: "d1Retention",
    label: "D1 retention",
    period: "week",
    source: "GA4",
    level: "core",
    type: "percent",
    whereToFind: "GA4 > Explore > Cohort exploration. Inclusion: first touch, granularity: daily. Average of the \"Day 1\" column for the last week's cohorts.",
    meaning: "Share of new users who came back the day after their first visit. Shows whether the first experience creates a reason to return.",
  },
  {
    key: "d7Retention",
    label: "D7 retention",
    period: "week",
    source: "GA4",
    level: "core",
    type: "percent",
    whereToFind: "GA4 > Explore > Cohort exploration. Inclusion: first touch, granularity: daily. \"Day 7\" column for the most recent cohorts that are at least 7 days old.",
    meaning: "Share of new users still active a week later. The best early proxy for product-market fit.",
  },
  {
    key: "funnelSignupToActivation",
    label: "Funnel: signup → {activationLabel}",
    period: "week",
    source: "GA4",
    level: "recommended",
    type: "percent",
    whereToFind: "GA4 > Explore > Funnel exploration, steps: sign_up → {activationEvent}, last 7 days. Completion rate of step 2.",
    meaning: "Share of new signups who reached activation within the funnel window. More precise than daily counts.",
  },
  {
    key: "funnelActivationToCore",
    label: "Funnel: {activationLabel} → {coreActionLabel}",
    period: "week",
    source: "GA4",
    level: "recommended",
    type: "percent",
    whereToFind: "GA4 > Explore > Funnel exploration, steps: {activationEvent} → {coreActionEvent}, last 7 days. Completion rate of step 2.",
    meaning: "Share of activated users who went on to the core action.",
  },
  {
    key: "topLandingPages",
    label: "Top landing pages",
    period: "week",
    source: "GA4",
    level: "recommended",
    type: "list",
    columns: [
      { key: "path", label: "Path", numeric: false },
      { key: "sessions", label: "Sessions", numeric: true },
    ],
    whereToFind: "GA4, last 7 days. Reports > Engagement > Landing page. Top 5–10 rows: path and sessions.",
    meaning: "Where visitors enter. Tells you which content or pages pull traffic.",
  },
  {
    key: "gscClicks",
    label: "Search clicks",
    period: "week",
    source: "Search Console",
    level: "core",
    requires: "searchConsole",
    type: "count",
    whereToFind: "Search Console > Performance > Search results, last 7 days. \"Total clicks\". Data lags 2–3 days.",
    meaning: "Clicks from Google search results to your site.",
  },
  {
    key: "gscImpressions",
    label: "Search impressions",
    period: "week",
    source: "Search Console",
    level: "core",
    requires: "searchConsole",
    type: "count",
    whereToFind: "Search Console > Performance > Search results, last 7 days. \"Total impressions\".",
    meaning: "How often your pages appeared in Google results. Leading indicator for SEO traffic.",
  },
  {
    key: "gscCtr",
    label: "Search CTR",
    period: "week",
    source: "Search Console",
    level: "core",
    requires: "searchConsole",
    type: "percent",
    whereToFind: "Search Console > Performance > Search results, last 7 days. \"Average CTR\".",
    meaning: "Clicks / impressions. Low CTR on page one usually means titles and descriptions don't sell the click.",
  },
  {
    key: "gscPosition",
    label: "Avg. search position",
    period: "week",
    source: "Search Console",
    level: "core",
    requires: "searchConsole",
    type: "position",
    whereToFind: "Search Console > Performance > Search results, last 7 days. \"Average position\".",
    meaning: "Average rank of your pages in Google (lower is better). 1–10 is page one.",
  },
  {
    key: "gscTopQueries",
    label: "Top search queries",
    period: "week",
    source: "Search Console",
    level: "recommended",
    requires: "searchConsole",
    type: "list",
    columns: [
      { key: "query", label: "Query", numeric: false },
      { key: "clicks", label: "Clicks", numeric: true },
      { key: "impressions", label: "Impr.", numeric: true },
      { key: "position", label: "Pos.", numeric: true },
    ],
    whereToFind: "Search Console > Performance > Search results > Queries tab, last 7 days. Top 5–10 rows.",
    meaning: "The searches you already show up for. Great source for content and title ideas.",
  },
  {
    key: "spend_paidSearch",
    label: "Spend: paid search",
    period: "week",
    source: "Manual",
    level: "recommended",
    type: "currency",
    whereToFind: "Your ad platform (e.g. Google Ads), last 7 days. Leave empty or 0 if you don't run ads.",
    meaning: "Money spent on search ads. Divided by paid-search new users it gives cost per new user.",
  },
  {
    key: "spend_paidSocial",
    label: "Spend: paid social",
    period: "week",
    source: "Manual",
    level: "recommended",
    type: "currency",
    whereToFind: "Your ad platform (Meta, Reddit, X, TikTok…), last 7 days.",
    meaning: "Money spent on social ads.",
  },
  {
    key: "spend_other",
    label: "Spend: other",
    period: "week",
    source: "Manual",
    level: "recommended",
    type: "currency",
    whereToFind: "Sponsorships, newsletters, tools bought for marketing, freelancers — last 7 days.",
    meaning: "Any other marketing money.",
  },
  {
    key: "marketingHours",
    label: "Marketing hours",
    period: "week",
    source: "Manual",
    level: "recommended",
    type: "count",
    whereToFind: "Your own estimate of hours spent on marketing and distribution in the last 7 days.",
    meaning: "Your time is your biggest budget. New users per marketing hour shows how efficiently you spend it.",
  },

  // ---------------------------------------------------------------- Monthly (Semrush)
  {
    key: "semAuthorityScore",
    label: "Authority Score",
    period: "month",
    source: "Semrush",
    level: "core",
    requires: "semrush",
    type: "score",
    whereToFind: "Semrush > Domain Overview, \"Authority Score\". Values are estimates; use them for trends and competitor comparison.",
    meaning: "Semrush's 0–100 estimate of domain strength, mostly driven by backlinks.",
  },
  {
    key: "semOrganicKeywords",
    label: "Organic keywords",
    period: "month",
    source: "Semrush",
    level: "core",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Domain Overview, \"Organic search > Keywords\".",
    meaning: "Number of keywords you rank for in Google's top 100 (estimate).",
  },
  {
    key: "semOrganicTraffic",
    label: "Organic traffic (est.)",
    period: "month",
    source: "Semrush",
    level: "core",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Domain Overview, \"Organic search > Traffic\".",
    meaning: "Semrush's monthly organic visit estimate. Good for comparing with competitors, not for absolute numbers.",
  },
  {
    key: "semReferringDomains",
    label: "Referring domains",
    period: "month",
    source: "Semrush",
    level: "core",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Domain Overview, \"Backlinks > Referring domains\".",
    meaning: "Number of unique websites linking to you. The main lever behind authority.",
  },
  {
    key: "semKwTop3",
    label: "Keywords in top 3",
    period: "month",
    source: "Semrush",
    level: "recommended",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Organic Research > Positions, \"Keywords by position\" filter: Top 3.",
    meaning: "Keywords where you're in the top 3 — these get most of the clicks.",
  },
  {
    key: "semKwTop4to10",
    label: "Keywords in 4–10",
    period: "month",
    source: "Semrush",
    level: "recommended",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Organic Research > Positions, \"Keywords by position\" filter: 4–10.",
    meaning: "Keywords on page one but below the top 3.",
  },
  {
    key: "semKwTop11to20",
    label: "Keywords in 11–20",
    period: "month",
    source: "Semrush",
    level: "recommended",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Organic Research > Positions, \"Keywords by position\" filter: 11–20.",
    meaning: "\"Striking distance\" keywords on page two. Pushing these to page one is usually the fastest SEO win.",
  },
  {
    key: "semKeywordGapMissing",
    label: "Keyword gap: missing",
    period: "month",
    source: "Semrush",
    level: "optional",
    requires: "semrush",
    type: "count",
    whereToFind: "Semrush > Keyword Gap, your domain vs. competitors, \"Missing\" tab count.",
    meaning: "Keywords all your competitors rank for but you don't. A ready-made content backlog.",
  },
  // Per-competitor metrics (stored with `competitor` set)
  ...(["semAuthorityScore", "semOrganicTraffic", "semOrganicKeywords", "semReferringDomains"] as const).map(
    (key): MetricDef => {
      const base = {
        semAuthorityScore: { label: "Authority Score", type: "score" as const },
        semOrganicTraffic: { label: "Organic traffic (est.)", type: "count" as const },
        semOrganicKeywords: { label: "Organic keywords", type: "count" as const },
        semReferringDomains: { label: "Referring domains", type: "count" as const },
      }[key];
      return {
        key,
        label: base.label,
        period: "month",
        source: "Semrush",
        level: "recommended",
        requires: "semrush",
        type: base.type,
        perCompetitor: true,
        whereToFind: "Semrush > Domain Overview for the competitor's domain. Same field as for your own domain.",
        meaning: "Competitor benchmark. Compare gaps and trends, not exact values.",
      };
    },
  ),
];

// ------------------------------------------------------------------ helpers

export function isPaidModel(project: Pick<Project, "business_model">): boolean {
  return ["freemium", "subscription", "one-time", "ecommerce"].includes(project.business_model);
}

export function meetsCondition(
  project: Pick<Project, "has_search_console" | "uses_semrush" | "business_model">,
  condition: MetricCondition,
): boolean {
  if (condition === "searchConsole") return project.has_search_console;
  if (condition === "semrush") return project.uses_semrush;
  return isPaidModel(project);
}

type ProjectLike = Pick<
  Project,
  | "has_search_console"
  | "uses_semrush"
  | "business_model"
  | "activation_label"
  | "core_action_label"
  | "activation_event"
  | "core_action_event"
>;

/** Replace {activationLabel} etc. with the project's own terms. */
export function fillLabels(text: string, project: Partial<ProjectLike>): string {
  return text
    .replaceAll("{activationLabel}", project.activation_label || "activation")
    .replaceAll("{coreActionLabel}", project.core_action_label || "core action")
    .replaceAll("{activationEvent}", project.activation_event || "your activation event")
    .replaceAll("{coreActionEvent}", project.core_action_event || "your core action event");
}

export interface ResolvedMetric extends MetricDef {
  effectiveLevel: MetricLevel;
}

/** Metrics that apply to this project for a period, with labels filled in and levels resolved. */
export function metricsFor(project: ProjectLike, period: Period, opts: { competitors?: boolean } = {}): ResolvedMetric[] {
  return CATALOG.filter((m) => m.period === period)
    .filter((m) => (opts.competitors === undefined ? true : !!m.perCompetitor === opts.competitors))
    .filter((m) => !m.requires || meetsCondition(project, m.requires))
    .map((m) => ({
      ...m,
      label: fillLabels(m.label, project),
      whereToFind: fillLabels(m.whereToFind, project),
      meaning: fillLabels(m.meaning, project),
      effectiveLevel: m.promoteWhen && meetsCondition(project, m.promoteWhen) ? "recommended" : m.level,
    }));
}

export function coreMetricsFor(project: ProjectLike, period: Period): ResolvedMetric[] {
  return metricsFor(project, period, { competitors: false }).filter((m) => m.effectiveLevel === "core");
}

export function findMetric(key: string): MetricDef | undefined {
  return CATALOG.find((m) => m.key === key && !m.perCompetitor);
}

export const SOURCE_ORDER: MetricSource[] = ["GA4", "Search Console", "Semrush", "Manual"];

// ------------------------------------------------------------------ focus metric options

export interface FocusMetricOption {
  key: string;
  label: string;
  type: MetricType;
  /** Where the value comes from: a raw daily/weekly metric or a derived one. */
  kind: "daily" | "weekly" | "derived";
}

export const FOCUS_METRIC_OPTIONS: FocusMetricOption[] = [
  { key: "activeUsers", label: "Active users", type: "count", kind: "daily" },
  { key: "newUsers", label: "New users", type: "count", kind: "daily" },
  { key: "returningUsers", label: "Returning users", type: "count", kind: "daily" },
  { key: "signup", label: "Signups", type: "count", kind: "daily" },
  { key: "activation", label: "Activations", type: "count", kind: "daily" },
  { key: "coreAction", label: "Core actions", type: "count", kind: "daily" },
  { key: "purchase", label: "Purchases", type: "count", kind: "daily" },
  { key: "revenue", label: "Revenue", type: "currency", kind: "daily" },
  { key: "returningShare", label: "Returning share", type: "percent", kind: "derived" },
  { key: "signupConversion", label: "Signup conversion", type: "percent", kind: "derived" },
  { key: "activationRate", label: "Activation rate", type: "percent", kind: "derived" },
  { key: "wau", label: "Weekly active users", type: "count", kind: "weekly" },
  { key: "d7Retention", label: "D7 retention", type: "percent", kind: "weekly" },
  { key: "stickiness", label: "Stickiness (WAU/MAU)", type: "percent", kind: "derived" },
  { key: "gscClicks", label: "Search clicks", type: "count", kind: "weekly" },
];

export function focusOption(key: string): FocusMetricOption {
  return FOCUS_METRIC_OPTIONS.find((o) => o.key === key) ?? FOCUS_METRIC_OPTIONS[0];
}
