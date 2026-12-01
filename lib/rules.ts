// Rule engine: pure functions that turn metrics into insights.
// Rules look at 7-day averages/sums, never a single day.

import { addDays, lastNDays } from "@/lib/dates";
import { formatChange, formatValue, pctChange } from "@/lib/format";
import { CHANNELS, coreMetricsFor, fillLabels, type MetricType } from "@/lib/metrics/catalog";
import { DERIVED_META, type Derived, type DerivedKey } from "@/lib/metrics/derived";
import type { MetricStore } from "@/lib/metrics/store";
import { THRESHOLDS as T } from "@/lib/thresholds";
import type { Project } from "@/lib/types";

export type Severity = "critical" | "warning" | "info" | "good";
export type InsightStage = "measurement" | "acquisition" | "activation" | "retention" | "seo" | "revenue" | "efficiency";

export const STAGE_LABELS: Record<InsightStage, string> = {
  measurement: "Measurement",
  acquisition: "Acquisition",
  activation: "Activation",
  retention: "Retention",
  seo: "SEO",
  revenue: "Revenue",
  efficiency: "Efficiency",
};

export interface Evidence {
  metric: string;
  value: string;
  threshold?: string;
}

export interface Insight {
  id: string;
  stage: InsightStage;
  severity: Severity;
  title: string;
  diagnosis: string;
  actions: string[];
  evidence: Evidence[];
  /** Metric keys this insight is about (used to pick the weekly focus). */
  metrics: string[];
  /** The rule could not judge because the sample is too small. */
  insufficientData?: boolean;
}

export type RuleProject = Pick<
  Project,
  | "has_search_console"
  | "uses_semrush"
  | "business_model"
  | "activation_label"
  | "core_action_label"
  | "activation_event"
  | "core_action_event"
  | "competitors"
  | "focus_metric"
  | "primary_goal"
>;

export interface RuleContext {
  project: RuleProject;
  store: MetricStore;
  derived: Derived;
  /** Last complete day (usually yesterday). */
  asOf: string;
}

export type Rule = (ctx: RuleContext) => Insight | null;

// ------------------------------------------------------------------ helpers

const pct = (v: number | null) => formatValue(v, "percent");
const fmt = (v: number | null, type: MetricType | "ratio") => formatValue(v, type);

function notEnoughData(id: string, stage: InsightStage, what: string, sample: number, metrics: string[]): Insight {
  return {
    id,
    stage,
    severity: "info",
    title: `Not enough data: ${what}`,
    diagnosis: `Only ${Math.round(sample)} in the last 7 days (need at least ${T.minWeeklySample}) — too few to judge ${what.toLowerCase()} reliably. Keep logging; this check turns on automatically.`,
    actions: [],
    evidence: [{ metric: "Weekly sample", value: String(Math.round(sample)), threshold: `≥ ${T.minWeeklySample}` }],
    metrics,
    insufficientData: true,
  };
}

const rate = (ctx: RuleContext, key: DerivedKey) => ctx.derived.cur.rates[key];
const sum7 = (ctx: RuleContext, key: string) => ctx.derived.cur.daily[key]?.sum ?? 0;

// ------------------------------------------------------------------ measurement

export const missingCoreRule: Rule = (ctx) => {
  const { project, store, asOf } = ctx;
  const missing: string[] = [];

  const days = lastNDays(asOf, 7);
  for (const m of coreMetricsFor(project, "day")) {
    const entered = days.filter(
      (d) =>
        store.get("day", m.key, d) !== null ||
        (m.key === "returningUsers" && store.get("day", "activeUsers", d) !== null && store.get("day", "newUsers", d) !== null),
    ).length;
    if (entered < 5) missing.push(`${m.label} (${entered}/7 days)`);
  }
  const week = ctx.derived.cur.week;
  for (const m of coreMetricsFor(project, "week")) {
    if (store.get("week", m.key, week) === null && store.get("week", m.key, addDays(week, -7)) === null) {
      missing.push(`${m.label} (weekly)`);
    }
  }
  if (project.uses_semrush) {
    for (const m of coreMetricsFor(project, "month")) {
      if (ctx.derived.cur.monthly[m.key]?.[0] === null) missing.push(`${m.label} (monthly)`);
    }
  }
  if (missing.length === 0) return null;
  return {
    id: "missing-core",
    stage: "measurement",
    severity: "warning",
    title: "Core metrics are missing",
    diagnosis: `Some core inputs weren't entered recently, so several checks can't run and trends may be misleading: ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? ` and ${missing.length - 6} more` : ""}.`,
    actions: [
      "Open Data entry and fill the missing core fields first — they power most insights.",
      "Block 10 minutes each morning (daily) and Monday (weekly) for logging.",
    ],
    evidence: [{ metric: "Missing core inputs", value: String(missing.length), threshold: "0" }],
    metrics: [],
  };
};

export const searchConsoleRule: Rule = ({ project }) => {
  if (project.has_search_console) return null;
  return {
    id: "no-search-console",
    stage: "measurement",
    severity: "warning",
    title: "Search Console isn't connected",
    diagnosis:
      "Without Google Search Console you can't see which searches show your site, your click-through rate or ranking changes — the cheapest acquisition channel stays invisible.",
    actions: [
      "Verify your domain in Google Search Console (DNS record, ~10 minutes).",
      "Submit your sitemap, then turn on “Search Console” in project settings.",
    ],
    evidence: [{ metric: "Search Console", value: "Not connected" }],
    metrics: ["gscClicks"],
  };
};

// ------------------------------------------------------------------ acquisition / product

export const engagementRule: Rule = (ctx) => {
  const v = rate(ctx, "engagementRate");
  if (v === null) return null;
  const sample = sum7(ctx, "activeUsers");
  if (sample < T.minWeeklySample) return notEnoughData("low-engagement", "acquisition", "Engagement rate", sample, ["engagementRate"]);
  if (v >= T.engagementRate) return null;
  return {
    id: "low-engagement",
    stage: "acquisition",
    severity: "warning",
    title: "Most visitors leave without engaging",
    diagnosis: `Only ${pct(v)} of sessions are engaged. Either the traffic doesn't match the promise, or the landing page doesn't show the value fast enough.`,
    actions: [
      "Compare engagement by channel in GA4 (Traffic acquisition) to find the low-quality source.",
      "Make the headline state the outcome and put the primary call-to-action above the fold.",
      "Check page speed on mobile (PageSpeed Insights) — slow pages kill engagement.",
    ],
    evidence: [{ metric: "Engagement rate (7d avg)", value: pct(v), threshold: `≥ ${T.engagementRate}%` }],
    metrics: ["engagementRate", "activeUsers", "newUsers"],
  };
};

export const signupConversionRule: Rule = (ctx) => {
  const v = rate(ctx, "signupConversion");
  if (v === null) return null;
  const sample = sum7(ctx, "newUsers");
  if (sample < T.minWeeklySample) return notEnoughData("low-signup-conversion", "acquisition", "Signup conversion", sample, ["signupConversion"]);
  if (v >= T.signupConversion) return null;
  return {
    id: "low-signup-conversion",
    stage: "acquisition",
    severity: "warning",
    title: "Few visitors sign up",
    diagnosis: `Signup conversion is ${pct(v)} (signups ÷ new users). Visitors arrive but don't see enough reason to create an account.`,
    actions: [
      "Let people try a piece of the product before asking for an account.",
      "Cut the signup form to email (or Google) only.",
      "Add one concrete proof point (number of users, a testimonial, a demo GIF) near the signup button.",
    ],
    evidence: [{ metric: "Signup conversion (7d)", value: pct(v), threshold: `≥ ${T.signupConversion}%` }],
    metrics: ["signupConversion", "signup", "newUsers"],
  };
};

export const activationRule: Rule = (ctx) => {
  const v = rate(ctx, "activationRate");
  if (v === null) return null;
  const sample = sum7(ctx, "signup");
  if (sample < T.minWeeklySample) return notEnoughData("low-activation", "activation", "Activation rate", sample, ["activationRate"]);
  if (v >= T.activationRate) return null;
  const source = ctx.derived.cur.activationSource === "funnel" ? "weekly funnel" : "daily counts";
  return {
    id: "low-activation",
    stage: "activation",
    severity: "critical",
    title: "Most signups never reach {activationLabel}",
    diagnosis: `Only ${pct(v)} of new signups reach {activationLabel} (from ${source}). Every other metric is capped by this: users who never experience the value can't be retained or monetised.`,
    actions: [
      "Watch 5 session recordings of new signups and note exactly where they stop before {activationLabel}.",
      "Remove or defer every onboarding step that isn't required for {activationLabel}.",
      "Send a same-day email to signups who didn't reach {activationLabel}, with a one-click path back.",
    ],
    evidence: [
      { metric: "Activation rate", value: pct(v), threshold: `≥ ${T.activationRate}%` },
      { metric: "Signups (7d)", value: fmt(sample, "count") },
    ],
    metrics: ["activationRate", "activation", "signup"],
  };
};

export const coreUsageRule: Rule = (ctx) => {
  const v = rate(ctx, "coreUsageRate");
  if (v === null) return null;
  const sample = sum7(ctx, "activation");
  if (sample < T.minWeeklySample) return notEnoughData("low-core-usage", "activation", "Activation → core usage", sample, ["coreUsageRate"]);
  if (v >= T.coreUsageRate) return null;
  return {
    id: "low-core-usage",
    stage: "activation",
    severity: "warning",
    title: "Activated users don't move on to {coreActionLabel}",
    diagnosis: `Only ${pct(v)} of users who reached {activationLabel} go on to {coreActionLabel}. The bridge between first value and the habit is weak.`,
    actions: [
      "Right after {activationLabel}, show a single clear next step that leads to {coreActionLabel}.",
      "Pre-fill or sample content so the first {coreActionLabel} takes under a minute.",
      "Trigger a reminder (email/push) 24 hours after {activationLabel} if {coreActionLabel} hasn't happened.",
    ],
    evidence: [{ metric: "Activation → core", value: pct(v), threshold: `≥ ${T.coreUsageRate}%` }],
    metrics: ["coreUsageRate", "coreAction", "activation"],
  };
};

// ------------------------------------------------------------------ retention

function weeklyRetentionRule(key: "d1Retention" | "d7Retention", threshold: number, severity: Severity): Rule {
  const label = key === "d1Retention" ? "D1 retention" : "D7 retention";
  return (ctx) => {
    const v = ctx.derived.cur.weekly[key];
    if (v === null || v === undefined) return null;
    const sample = ctx.derived.cur.weekNewUsers;
    if (sample < T.minWeeklySample) return notEnoughData(`low-${key}`, "retention", label, sample, [key]);
    if (v >= threshold) return null;
    const d1 = key === "d1Retention";
    return {
      id: `low-${key}`,
      stage: "retention",
      severity,
      title: d1 ? "New users don't come back the next day" : "Few users are still around after a week",
      diagnosis: d1
        ? `D1 retention is ${pct(v)}. The first session isn't creating a reason to return tomorrow.`
        : `D7 retention is ${pct(v)}. Users try the product but it hasn't become part of their week yet.`,
      actions: d1
        ? [
            "End the first session with a reason to return (a streak, a scheduled {coreActionLabel}, an unfinished item).",
            "Send a next-day email/push that links straight to {coreActionLabel}.",
          ]
        : [
            "Interview 3 users who stayed past day 7 — what do they get that others don't? Put that in front of new users.",
            "Add a weekly digest or reminder tied to {coreActionLabel}.",
            "Check that users reached {activationLabel} — low activation usually shows up as low D7.",
          ],
      evidence: [
        { metric: label, value: pct(v), threshold: `≥ ${threshold}%` },
        { metric: "Cohort size (week)", value: fmt(sample, "count") },
      ],
      metrics: [key, "returningUsers", "returningShare"],
    };
  };
}

export const d1Rule = weeklyRetentionRule("d1Retention", T.d1Retention, "warning");
export const d7Rule = weeklyRetentionRule("d7Retention", T.d7Retention, "warning");

export const stickinessRule: Rule = (ctx) => {
  const v = rate(ctx, "stickiness");
  if (v === null) return null;
  const mau = ctx.derived.cur.weekly.mau ?? 0;
  if (mau < T.minWeeklySample) return notEnoughData("low-stickiness", "retention", "Stickiness", mau, ["stickiness"]);
  if (v >= T.stickiness) return null;
  return {
    id: "low-stickiness",
    stage: "retention",
    severity: "warning",
    title: "Usage is occasional, not habitual",
    diagnosis: `Stickiness (WAU ÷ MAU) is ${pct(v)}: most monthly users aren't active in a given week.`,
    actions: [
      "Give users a weekly reason to return: a goal, a streak or fresh content tied to {coreActionLabel}.",
      "Send a weekly progress email to users inactive for 7+ days.",
    ],
    evidence: [
      { metric: "Stickiness", value: pct(v), threshold: `≥ ${T.stickiness}%` },
      { metric: "WAU / MAU", value: `${fmt(ctx.derived.cur.weekly.wau, "count")} / ${fmt(mau, "count")}` },
    ],
    metrics: ["stickiness", "wau", "mau", "returningUsers"],
  };
};

export const returningShareDropRule: Rule = (ctx) => {
  const change = ctx.derived.wow("returningShare");
  if (change === null) return null;
  const sample = sum7(ctx, "activeUsers");
  if (sample < T.minWeeklySample) return notEnoughData("returning-share-drop", "retention", "Returning share trend", sample, ["returningShare"]);
  if (change >= T.returningShareDropPct) return null;
  const approx = ctx.derived.cur.returningApprox ? " (returning users approximated as active − new)" : "";
  return {
    id: "returning-share-drop",
    stage: "retention",
    severity: "warning",
    title: "Fewer of your users are coming back",
    diagnosis: `The share of returning users fell ${formatChange(change)} week over week${approx}. Either retention got worse, or a burst of new traffic is diluting it — check new users before reacting.`,
    actions: [
      "Check whether a product change or outage happened last week (see your notes).",
      "If new users spiked, this may be fine — compare the absolute number of returning users.",
      "Reach out to recently inactive users with what's new.",
    ],
    evidence: [
      { metric: "Returning share", value: pct(rate(ctx, "returningShare")) },
      { metric: "Change WoW", value: formatChange(change), threshold: `> ${T.returningShareDropPct}%` },
    ],
    metrics: ["returningShare", "returningUsers"],
  };
};

// ------------------------------------------------------------------ channels

export const channelConcentrationRule: Rule = (ctx) => {
  const sample = sum7(ctx, "newUsers");
  const shares = ctx.derived.cur.channelShares;
  const top = CHANNELS.map((c) => ({ ...c, share: shares[c.key] })).sort((a, b) => (b.share ?? 0) - (a.share ?? 0))[0];
  if (!top || top.share === null) return null;
  if (sample < T.minWeeklySample) return notEnoughData("channel-concentration", "acquisition", "Channel mix", sample, ["newUsers"]);
  if (top.share <= T.channelConcentrationShare) return null;
  return {
    id: "channel-concentration",
    stage: "acquisition",
    severity: "info",
    title: `${top.label} brings ${Math.round(top.share)}% of new users`,
    diagnosis: `One channel dominates acquisition. That's fine early on, but a single algorithm change or lost ranking could cut growth overnight.`,
    actions: [
      `Keep investing in ${top.label}, but start one small, repeatable experiment in a second channel.`,
      "Pick the channel where your audience already hangs out (communities, newsletters, partners).",
    ],
    evidence: [{ metric: `${top.label} share`, value: pct(top.share), threshold: `≤ ${T.channelConcentrationShare}%` }],
    metrics: ["newUsers", top.key],
  };
};

export const newUsersDropRule: Rule = (ctx) => {
  const prevSum = ctx.derived.prev.daily.newUsers?.sum ?? 0;
  const change = pctChange(ctx.derived.cur.daily.newUsers?.avg, ctx.derived.prev.daily.newUsers?.avg);
  if (change === null) return null;
  if (prevSum < T.minWeeklySample) return notEnoughData("new-users-drop", "acquisition", "New users trend", prevSum, ["newUsers"]);
  if (change >= T.newUsersDropPct) return null;
  // Find the channel that lost the most users.
  const losses = CHANNELS.map((c) => ({
    label: c.label,
    diff: (ctx.derived.cur.channelSums[c.key] ?? 0) - (ctx.derived.prev.channelSums[c.key] ?? 0),
  })).sort((a, b) => a.diff - b.diff);
  const worst = losses[0];
  return {
    id: "new-users-drop",
    stage: "acquisition",
    severity: "warning",
    title: "New users dropped sharply",
    diagnosis: `New users are ${formatChange(change)} vs. the previous 7 days.${worst && worst.diff < 0 ? ` The biggest loss is ${worst.label} (${Math.round(worst.diff)} users).` : ""}`,
    actions: [
      "Check whether a one-off spike (launch, viral post) inflated last week — then this is a return to baseline.",
      "Look at Search Console for ranking drops and at referrers for a lost link or post.",
      "Restart whatever activity drove last week's traffic (see your notes).",
    ],
    evidence: [
      { metric: "New users (7d avg)", value: fmt(ctx.derived.cur.daily.newUsers?.avg ?? null, "count") },
      { metric: "Change WoW", value: formatChange(change), threshold: `> ${T.newUsersDropPct}%` },
    ],
    metrics: ["newUsers", "activeUsers"],
  };
};

export const channelSurgeRule: Rule = (ctx) => {
  const surges = CHANNELS.map((c) => {
    const cur = ctx.derived.cur.channelSums[c.key] ?? 0;
    const prev = ctx.derived.prev.channelSums[c.key] ?? 0;
    return { ...c, cur, prev, change: pctChange(cur, prev) };
  })
    .filter((c) => c.prev >= T.minChannelUsersForSurge && c.change !== null && c.change > T.channelSurgePct)
    .sort((a, b) => (b.change ?? 0) - (a.change ?? 0));
  const top = surges[0];
  if (!top) return null;
  return {
    id: "channel-surge",
    stage: "acquisition",
    severity: "good",
    title: `${top.label} is surging (${formatChange(top.change)})`,
    diagnosis: `${top.label} brought ${top.cur} new users in the last 7 days vs. ${top.prev} the week before. Something worked — find out what and repeat it.`,
    actions: [
      "Write down in today's note what you did in this channel last week.",
      "Repeat the same action this week (same format, different topic) to test if it's repeatable.",
    ],
    evidence: [
      { metric: `${top.label} new users (7d)`, value: String(top.cur) },
      { metric: "Change WoW", value: formatChange(top.change), threshold: `> +${T.channelSurgePct}%` },
    ],
    metrics: ["newUsers", top.key],
  };
};

// ------------------------------------------------------------------ SEO (Search Console)

export const gscCtrRule: Rule = (ctx) => {
  if (!ctx.project.has_search_console) return null;
  const { gscCtr: ctr, gscPosition: pos, gscImpressions: impr } = ctx.derived.cur.weekly;
  if (ctr === null || pos === null || ctr === undefined || pos === undefined) return null;
  if ((impr ?? 0) < T.minWeeklyImpressions) return null;
  if (ctr >= T.gscCtr || pos > T.gscPageOnePosition) return null;
  return {
    id: "low-gsc-ctr",
    stage: "seo",
    severity: "warning",
    title: "You rank on page one but few people click",
    diagnosis: `Average position is ${fmt(pos, "position")} but CTR is only ${pct(ctr)}. Your titles and descriptions aren't winning the click.`,
    actions: [
      "In Search Console > Queries, sort by impressions and rewrite titles for the top 5 pages to match the query wording.",
      "Add a concrete benefit or number to meta descriptions.",
      "Check if rich results (FAQ, ratings) are available for your pages.",
    ],
    evidence: [
      { metric: "Search CTR", value: pct(ctr), threshold: `≥ ${T.gscCtr}%` },
      { metric: "Avg. position", value: fmt(pos, "position"), threshold: `≤ ${T.gscPageOnePosition}` },
    ],
    metrics: ["gscCtr", "gscClicks", "gscPosition"],
  };
};

export const gscImpressionsNotClicksRule: Rule = (ctx) => {
  if (!ctx.project.has_search_console) return null;
  const imprChange = pctChange(ctx.derived.cur.weekly.gscImpressions, ctx.derived.prev.weekly.gscImpressions);
  const clickChange = pctChange(ctx.derived.cur.weekly.gscClicks, ctx.derived.prev.weekly.gscClicks);
  if (imprChange === null || clickChange === null) return null;
  if (imprChange <= T.gscImpressionsUpPct || clickChange > T.gscClicksFlatPct) return null;
  return {
    id: "gsc-impressions-not-clicks",
    stage: "seo",
    severity: "info",
    title: "More impressions, but clicks aren't following",
    diagnosis: `Impressions grew ${formatChange(imprChange)} while clicks changed ${formatChange(clickChange)}. You're showing up for new queries, probably low on the page or with a mismatched title.`,
    actions: [
      "Find the queries with new impressions in Search Console and check their positions.",
      "For queries at positions 5–15, improve the matching page's title and add a section that answers the query directly.",
    ],
    evidence: [
      { metric: "Impressions WoW", value: formatChange(imprChange), threshold: `> +${T.gscImpressionsUpPct}%` },
      { metric: "Clicks WoW", value: formatChange(clickChange), threshold: `≤ +${T.gscClicksFlatPct}%` },
    ],
    metrics: ["gscImpressions", "gscClicks"],
  };
};

export const gscPositionRule: Rule = (ctx) => {
  if (!ctx.project.has_search_console) return null;
  const now = ctx.derived.cur.weekly.gscPosition;
  const before = ctx.derived.monthAgo.weekly.gscPosition;
  if (now === null || before === null || now === undefined || before === undefined) return null;
  const diff = now - before; // positive = worse
  if (diff <= T.gscPositionWorsening) return null;
  return {
    id: "gsc-position-worse",
    stage: "seo",
    severity: "warning",
    title: "Average search position is slipping",
    diagnosis: `Average position went from ${fmt(before, "position")} to ${fmt(now, "position")} in about a month.`,
    actions: [
      "In Search Console > Pages, find the pages that lost the most clicks and refresh their content.",
      "Check whether competitors published better pages for your main queries.",
      "Make sure no technical issue (noindex, broken canonical, slow pages) appeared.",
    ],
    evidence: [{ metric: "Position change (4 weeks)", value: `+${diff.toFixed(1)}`, threshold: `≤ +${T.gscPositionWorsening}` }],
    metrics: ["gscPosition", "gscClicks"],
  };
};

// ------------------------------------------------------------------ SEO (Semrush)

export const strikingDistanceRule: Rule = (ctx) => {
  if (!ctx.project.uses_semrush) return null;
  const v = rate(ctx, "strikingDistanceRatio");
  if (v === null || v < T.strikingDistanceRatio) return null;
  const m = ctx.derived.cur.monthly;
  return {
    id: "striking-distance",
    stage: "seo",
    severity: "info",
    title: "Lots of keywords are one push away from page one",
    diagnosis: `You have ${fmt(m.semKwTop11to20?.[0] ?? null, "count")} keywords on page two (positions 11–20) vs. ${fmt((m.semKwTop3?.[0] ?? 0) + (m.semKwTop4to10?.[0] ?? 0), "count")} on page one. Moving these up is usually the fastest SEO win.`,
    actions: [
      "In Semrush Organic Research, filter positions 11–20 and sort by volume.",
      "For the top 5, expand the ranking page with a section that answers the query and add 2–3 internal links to it.",
    ],
    evidence: [{ metric: "Striking-distance ratio", value: fmt(v, "ratio"), threshold: `≥ ${T.strikingDistanceRatio}` }],
    metrics: ["strikingDistanceRatio", "semKwTop11to20"],
  };
};

export const referringDomainsRule: Rule = (ctx) => {
  if (!ctx.project.uses_semrush) return null;
  const [cur, , twoAgo] = ctx.derived.cur.monthly.semReferringDomains ?? [null, null, null];
  if (cur === null || twoAgo === null) return null;
  if (cur > twoAgo) return null;
  return {
    id: "referring-domains-flat",
    stage: "seo",
    severity: "warning",
    title: "No new sites have linked to you in 2 months",
    diagnosis: `Referring domains are at ${fmt(cur, "count")}, the same or lower than two months ago (${fmt(twoAgo, "count")}). Without new links, authority and rankings stall.`,
    actions: [
      "Publish one linkable asset (free tool, data study, template) per month.",
      "Get listed in 5 relevant directories, “alternatives to” pages or community resource lists.",
      "Pitch 3 niche newsletters or podcasts this month.",
    ],
    evidence: [{ metric: "Referring domains", value: `${fmt(twoAgo, "count")} → ${fmt(cur, "count")}`, threshold: "growing" }],
    metrics: ["semReferringDomains", "semAuthorityScore"],
  };
};

export const competitorGapRule: Rule = (ctx) => {
  if (!ctx.project.uses_semrush) return null;
  const gap = rate(ctx, "authorityGap");
  const trafficX = rate(ctx, "trafficGapX");
  const bigAuthority = gap !== null && gap > T.authorityGap;
  const bigTraffic = trafficX !== null && trafficX > T.trafficGapX;
  if (!bigAuthority && !bigTraffic) return null;
  const evidence: Evidence[] = [];
  if (gap !== null) evidence.push({ metric: "Authority gap", value: fmt(gap, "score"), threshold: `≤ ${T.authorityGap}` });
  if (trafficX !== null) evidence.push({ metric: "Traffic gap", value: fmt(trafficX, "ratio"), threshold: `≤ ${T.trafficGapX}×` });
  return {
    id: "competitor-gap",
    stage: "seo",
    severity: "info",
    title: "Competitors are far ahead in search",
    diagnosis:
      "Your biggest competitor has much more authority or traffic. Competing head-on for their main keywords will take years — win the niche first.",
    actions: [
      "Target long-tail, specific keywords (3+ words) where the top results are weak or off-topic.",
      "Write comparison pages (“X vs. Y”, “alternatives to X”) for your competitors.",
      "Use Semrush Keyword Gap to find low-difficulty keywords they rank for.",
    ],
    evidence,
    metrics: ["authorityGap", "trafficGapX", "semAuthorityScore"],
  };
};

// ------------------------------------------------------------------ revenue & efficiency

export const checkoutRule: Rule = (ctx) => {
  const v = rate(ctx, "checkoutConversion");
  if (v === null) return null;
  const sample = sum7(ctx, "checkout");
  if (sample < T.minWeeklySample) return notEnoughData("low-checkout", "revenue", "Checkout conversion", sample, ["checkoutConversion"]);
  if (v >= T.checkoutConversion) return null;
  return {
    id: "low-checkout",
    stage: "revenue",
    severity: "warning",
    title: "People start checkout but don't pay",
    diagnosis: `Only ${pct(v)} of started checkouts become purchases. Price surprise, forced account steps or payment friction are the usual suspects.`,
    actions: [
      "Go through checkout yourself on mobile and count the steps and fields.",
      "Show the final price (incl. tax) before checkout and add the payment methods your audience uses.",
      "Email abandoned checkouts within an hour.",
    ],
    evidence: [{ metric: "Checkout conversion", value: pct(v), threshold: `≥ ${T.checkoutConversion}%` }],
    metrics: ["checkoutConversion", "purchase", "revenue"],
  };
};

export const costPerUserRule: Rule = (ctx) => {
  const costs = ctx.derived.cur.paidCost;
  const expensive = (
    [
      ["Paid search", costs.paidSearch],
      ["Paid social", costs.paidSocial],
    ] as const
  ).filter(([, c]) => c !== null && c > T.maxCostPerNewUser);
  if (expensive.length === 0) return null;
  return {
    id: "high-cost-per-user",
    stage: "efficiency",
    severity: "warning",
    title: "Paid channels are expensive per new user",
    diagnosis: `${expensive.map(([l, c]) => `${l}: ${fmt(c, "currency")} per new user`).join(", ")}. At this stage that money usually buys more growth elsewhere (content, communities, product fixes).`,
    actions: [
      "Pause the worst-performing ad sets and keep only the best keyword/audience.",
      "Point ads at a landing page that matches the ad's promise exactly.",
      "Only scale paid once activation and retention are healthy — otherwise you pay for users who leave.",
    ],
    evidence: expensive.map(([l, c]) => ({ metric: `${l} cost / new user`, value: fmt(c, "currency"), threshold: `≤ $${T.maxCostPerNewUser}` })),
    metrics: ["costPerNewUser"],
  };
};

export const effortEfficiencyRule: Rule = (ctx) => {
  const cur = rate(ctx, "usersPerMarketingHour");
  const prev = ctx.derived.prev.rates.usersPerMarketingHour;
  const change = pctChange(cur, prev);
  if (change === null || change >= T.effortEfficiencyDropPct) return null;
  return {
    id: "effort-efficiency-drop",
    stage: "efficiency",
    severity: "info",
    title: "Your marketing hours are paying off less",
    diagnosis: `New users per marketing hour fell from ${fmt(prev, "count")} to ${fmt(cur, "count")} (${formatChange(change)}).`,
    actions: [
      "List last week's marketing activities and cut the one with no visible effect.",
      "Double down on the activity linked to the best week in your notes.",
    ],
    evidence: [{ metric: "New users / marketing hour", value: fmt(cur, "count"), threshold: `drop ≤ ${T.effortEfficiencyDropPct}%` }],
    metrics: ["usersPerMarketingHour"],
  };
};

// ------------------------------------------------------------------ good news

const GOOD_TREND_METRICS: { key: string; threshold: number; stage: InsightStage }[] = [
  { key: "engagementRate", threshold: T.engagementRate, stage: "acquisition" },
  { key: "signupConversion", threshold: T.signupConversion, stage: "acquisition" },
  { key: "activationRate", threshold: T.activationRate, stage: "activation" },
  { key: "coreUsageRate", threshold: T.coreUsageRate, stage: "activation" },
  { key: "stickiness", threshold: T.stickiness, stage: "retention" },
  { key: "d1Retention", threshold: T.d1Retention, stage: "retention" },
  { key: "d7Retention", threshold: T.d7Retention, stage: "retention" },
];

export const goodTrendRules: Rule[] = GOOD_TREND_METRICS.map(({ key, threshold, stage }) => (ctx) => {
  const w0 = ctx.derived.weeksAgo(key, 0);
  const w1 = ctx.derived.weeksAgo(key, 1);
  const w2 = ctx.derived.weeksAgo(key, 2);
  if (w0 === null || w1 === null || w2 === null) return null;
  if (!(w0 >= threshold && w0 > w1 && w1 > w2)) return null;
  const label = DERIVED_META[key as DerivedKey]?.label ?? (key === "d1Retention" ? "D1 retention" : "D7 retention");
  return {
    id: `good-${key}`,
    stage,
    severity: "good",
    title: `${label} is healthy and rising`,
    diagnosis: `${label} has improved two weeks in a row (${pct(w2)} → ${pct(w1)} → ${pct(w0)}) and is above the ${threshold}% benchmark.`,
    actions: ["Note what changed in the last two weeks so you can keep doing it."],
    evidence: [{ metric: label, value: pct(w0), threshold: `≥ ${threshold}%` }],
    metrics: [key],
  };
});

// ------------------------------------------------------------------ engine

export const RULES: Rule[] = [
  missingCoreRule,
  searchConsoleRule,
  engagementRule,
  signupConversionRule,
  activationRule,
  coreUsageRule,
  d1Rule,
  d7Rule,
  stickinessRule,
  returningShareDropRule,
  channelConcentrationRule,
  newUsersDropRule,
  channelSurgeRule,
  gscCtrRule,
  gscImpressionsNotClicksRule,
  gscPositionRule,
  strikingDistanceRule,
  referringDomainsRule,
  competitorGapRule,
  checkoutRule,
  costPerUserRule,
  effortEfficiencyRule,
  ...goodTrendRules,
];

function fillInsight(i: Insight, project: RuleProject): Insight {
  return {
    ...i,
    title: fillLabels(i.title, project),
    diagnosis: fillLabels(i.diagnosis, project),
    actions: i.actions.map((a) => fillLabels(a, project)),
  };
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, warning: 1, info: 2, good: 3 };

export function runRules(ctx: RuleContext): Insight[] {
  return RULES.map((r) => r(ctx))
    .filter((i): i is Insight => i !== null)
    .map((i) => fillInsight(i, ctx.project))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

// ------------------------------------------------------------------ weekly focus

const FOCUS_RELATED: Record<string, string[]> = {
  activeUsers: ["activeUsers", "newUsers", "returningUsers", "engagementRate"],
  newUsers: ["newUsers", "signupConversion", "engagementRate", "gscClicks"],
  returningUsers: ["returningUsers", "returningShare", "d1Retention", "d7Retention", "stickiness"],
  returningShare: ["returningUsers", "returningShare", "d1Retention", "d7Retention", "stickiness"],
  signup: ["signup", "signupConversion", "newUsers"],
  signupConversion: ["signup", "signupConversion"],
  activation: ["activation", "activationRate"],
  activationRate: ["activation", "activationRate"],
  coreAction: ["coreAction", "coreUsageRate"],
  wau: ["wau", "stickiness", "returningUsers"],
  d7Retention: ["d7Retention", "d1Retention", "returningUsers"],
  stickiness: ["stickiness", "wau", "mau"],
  gscClicks: ["gscClicks", "gscCtr", "gscPosition", "gscImpressions"],
  purchase: ["purchase", "checkoutConversion"],
  revenue: ["revenue", "purchase", "checkoutConversion"],
};

const GOAL_STAGES: Record<Project["primary_goal"], InsightStage[]> = {
  signups: ["acquisition", "seo"],
  activation: ["activation"],
  retention: ["retention"],
  "first-revenue": ["revenue"],
  revenue: ["revenue"],
};

const STAGE_PRIORITY: Partial<Record<InsightStage, number>> = {
  activation: 3,
  retention: 4,
  acquisition: 5,
  seo: 5,
  revenue: 6,
  efficiency: 7,
};

export function focusBucket(i: Insight, project: Pick<Project, "focus_metric" | "primary_goal">): number {
  if (i.stage === "measurement") return 0;
  const related = FOCUS_RELATED[project.focus_metric] ?? [project.focus_metric];
  if (i.metrics.some((m) => related.includes(m))) return 1;
  if (GOAL_STAGES[project.primary_goal]?.includes(i.stage)) return 2;
  return STAGE_PRIORITY[i.stage] ?? 8;
}

/** Pick the single most important insight for this week. */
export function pickFocus(insights: Insight[], project: Pick<Project, "focus_metric" | "primary_goal">): Insight | null {
  const candidates = insights.filter((i) => i.severity !== "good" && !i.insufficientData);
  if (candidates.length === 0) return insights.find((i) => i.severity === "good") ?? null;
  return [...candidates].sort(
    (a, b) => focusBucket(a, project) - focusBucket(b, project) || SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity],
  )[0];
}

