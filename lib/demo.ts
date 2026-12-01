// Demo data for "ChessVolt": 12 weeks of daily, weekly and monthly data (with competitors).
// Pure and deterministic, shared by the "Load demo data" action and scripts/seed-demo.ts.
// Shaped to trigger a handful of rules: low activation, weak D1/D7 and stickiness,
// channel concentration, an organic-social surge, low CTR on page one, striking distance,
// flat referring domains, a big competitor gap and expensive paid search.

import { addDays, lastNDays, lastNWeeks, lastNMonths, mondayOf, monthStart, todayISO } from "@/lib/dates";
import type { MetricRow, Note, Project } from "@/lib/types";

export const DEMO_PROJECT: Omit<Project, "id" | "user_id" | "created_at"> = {
  name: "ChessVolt (demo)",
  url: "https://chessvolt.com",
  description:
    "Chess practice platform that imports your Chess.com / Lichess games and drills your own mistakes with spaced repetition.",
  target_audience: "Club and online chess players rated 800–1800 who want to stop repeating the same mistakes.",
  business_model: "freemium",
  stage: "early",
  primary_goal: "retention",
  monthly_budget: "<$100",
  weekly_hours: 5,
  focus_metric: "returningUsers",
  activation_label: "game import",
  core_action_label: "review session",
  activation_event: "games_imported",
  core_action_event: "review_completed",
  has_search_console: true,
  uses_semrush: true,
  competitors: ["chessable.com", "aimchess.com"],
};

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoData(now: Date = new Date()): { rows: MetricRow[]; notes: Note[] } {
  const rand = rng(42);
  const noise = (spread: number) => 1 + (rand() * 2 - 1) * spread;
  const today = todayISO(now);
  const yesterday = addDays(today, -1);
  const days = lastNDays(yesterday, 84);
  const rows: MetricRow[] = [];
  const day = (date: string, key: string, value: number) =>
    rows.push({ period: "day", date, key, competitor: null, value: Math.round(value * 10) / 10, list_value: null });

  const dailyNew: Record<string, number> = {};
  days.forEach((date, i) => {
    const t = i / (days.length - 1);
    const daysAgo = days.length - 1 - i;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekend = dow === 0 || dow === 6 ? 1.18 : 1;
    const base = (52 + 34 * t) * weekend;

    const ch = {
      ch_organicSearch: base * 0.68 * noise(0.12),
      ch_direct: base * 0.13 * noise(0.2),
      ch_referral: base * 0.06 * noise(0.3),
      ch_organicSocial: base * 0.06 * noise(0.35) * (daysAgo <= 6 ? 2.7 : 1),
      ch_paidSearch: daysAgo <= 17 ? base * 0.02 * noise(0.3) : 0,
      ch_paidSocial: 0,
      ch_email: base * 0.02 * noise(0.5) * (daysAgo === 10 || daysAgo === 9 ? 4 : 1),
      ch_other: base * 0.02 * noise(0.5),
    };
    let newUsers = 0;
    for (const [k, v] of Object.entries(ch)) {
      const n = Math.round(v);
      newUsers += n;
      day(date, k, n);
    }
    dailyNew[date] = newUsers;

    const returning = Math.round((30 + 16 * t) * weekend * noise(0.1));
    day(date, "newUsers", newUsers);
    day(date, "returningUsers", returning);
    day(date, "activeUsers", newUsers + returning);
    day(date, "engagementRate", (53 + 4 * t) * noise(0.04));
    day(date, "sessions", (newUsers + returning) * 1.38 * noise(0.05));
    day(date, "avgEngagementTime", (138 + 30 * t) * noise(0.08));

    const signup = Math.round(newUsers * 0.105 * noise(0.2));
    const activation = Math.round(signup * 0.33 * noise(0.25));
    day(date, "signup", signup);
    day(date, "activation", activation);
    day(date, "coreAction", Math.round(returning * 0.32 + activation * 0.45));
    const checkout = Math.round(signup * 0.09 * noise(0.6));
    const purchase = Math.round(checkout * 0.5 * noise(0.4));
    day(date, "checkout", checkout);
    day(date, "purchase", purchase);
    day(date, "revenue", purchase * 7.99);
  });

  // Weekly entries (Mondays), each describing the 7 days before it.
  const weeks = lastNWeeks(mondayOf(today), 12);
  const week = (date: string, key: string, value: number | null, list: MetricRow["list_value"] = null) =>
    rows.push({ period: "week", date, key, competitor: null, value: value === null ? null : Math.round(value * 10) / 10, list_value: list });

  let lastClicks = 0;
  weeks.forEach((monday, i) => {
    const t = i / (weeks.length - 1);
    const isLast = i === weeks.length - 1;
    const windowDays = lastNDays(addDays(monday, -1), 7);
    const newSum = windowDays.reduce((s, d) => s + (dailyNew[d] ?? 0), 0);
    const wau = newSum * 0.9 + 95 + 40 * t;
    week(monday, "wau", wau * noise(0.03));
    week(monday, "mau", wau * 4.4 * noise(0.03));
    week(monday, "d1Retention", (20 + 2 * t) * noise(0.08));
    week(monday, "d7Retention", (7 + 1 * t) * noise(0.1));
    week(monday, "funnelSignupToActivation", (33 + 2 * t) * noise(0.06));
    week(monday, "funnelActivationToCore", (45 + 2 * t) * noise(0.05));
    week(monday, "topLandingPages", null, [
      { path: "/", sessions: Math.round(newSum * 0.42) },
      { path: "/blog/how-to-stop-blundering", sessions: Math.round(newSum * 0.21 * (i >= 8 ? 1.4 : 0.6)) },
      { path: "/import", sessions: Math.round(newSum * 0.12) },
      { path: "/blog/spaced-repetition-chess", sessions: Math.round(newSum * 0.08) },
      { path: "/pricing", sessions: Math.round(newSum * 0.05) },
    ]);

    // Search Console: impressions jump in the last week while clicks stay flat.
    const impressions = (13500 + 6000 * t) * noise(0.04) * (isLast ? 1.24 : 1);
    const finalClicks = isLast ? lastClicks * 1.02 : (255 + 85 * t) * noise(0.04);
    lastClicks = finalClicks;
    week(monday, "gscImpressions", impressions);
    week(monday, "gscClicks", finalClicks);
    week(monday, "gscCtr", (finalClicks / impressions) * 100);
    week(monday, "gscPosition", (9.6 - 0.9 * t) * noise(0.02));
    week(monday, "gscTopQueries", null, [
      { query: "how to stop blundering chess", clicks: 48, impressions: 2100, position: 6.2 },
      { query: "chess spaced repetition", clicks: 31, impressions: 1250, position: 4.8 },
      { query: "lichess game analysis", clicks: 12, impressions: 3400, position: 14.1 },
      { query: "chessable alternative", clicks: 9, impressions: 880, position: 11.6 },
      { query: "chess tactics trainer free", clicks: 7, impressions: 2950, position: 18.3 },
    ]);

    week(monday, "spend_paidSearch", i >= weeks.length - 3 ? 60 : 0);
    week(monday, "spend_paidSocial", 0);
    week(monday, "spend_other", i === 5 ? 25 : 0);
    week(monday, "marketingHours", isLast ? 6 : 4 + Math.round(rand() * 2));
  });

  // Monthly Semrush data (6 months, incl. competitors).
  const months = lastNMonths(monthStart(today), 6);
  const month = (date: string, key: string, value: number, competitor: string | null = null) =>
    rows.push({ period: "month", date, key, competitor, value: Math.round(value), list_value: null });
  const referring = [48, 55, 61, 64, 64, 63];
  months.forEach((m, i) => {
    const t = i / (months.length - 1);
    month(m, "semAuthorityScore", 14 + 5 * t);
    month(m, "semOrganicKeywords", 380 + 340 * t);
    month(m, "semOrganicTraffic", 900 + 800 * t);
    month(m, "semReferringDomains", referring[i]);
    month(m, "semKwTop3", 18 + 12 * t);
    month(m, "semKwTop4to10", 60 + 35 * t);
    month(m, "semKwTop11to20", 110 + 50 * t);
    month(m, "semKeywordGapMissing", 4300 - 200 * t);
    month(m, "semAuthorityScore", 58, "chessable.com");
    month(m, "semOrganicTraffic", 395000 + 15000 * t, "chessable.com");
    month(m, "semOrganicKeywords", 93000 + 3000 * t, "chessable.com");
    month(m, "semReferringDomains", 9700 + 150 * t, "chessable.com");
    month(m, "semAuthorityScore", 40 + Math.round(t), "aimchess.com");
    month(m, "semOrganicTraffic", 50000 + 4000 * t, "aimchess.com");
    month(m, "semOrganicKeywords", 11500 + 900 * t, "aimchess.com");
    month(m, "semReferringDomains", 1450 + 60 * t, "aimchess.com");
  });

  const notes: Note[] = [
    {
      date: addDays(yesterday, -40),
      text: "Shipped new onboarding: import step auto-detects Lichess username.",
      actions: [{ channel: "product", description: "Onboarding import redesign" }],
    },
    {
      date: addDays(yesterday, -25),
      text: "Published blog post “How to stop blundering in 5 minutes a day”.",
      actions: [{ channel: "seo", description: "New long-form blog post" }],
    },
    {
      date: addDays(yesterday, -17),
      text: "Started a small Google Ads test ($60/week) on “chess tactics trainer”.",
      actions: [{ channel: "paidSearch", description: "Google Ads test" }],
    },
    {
      date: addDays(yesterday, -10),
      text: "Sent re-engagement email to users inactive for 14+ days.",
      actions: [{ channel: "email", description: "Re-engagement email" }],
    },
    {
      date: addDays(yesterday, -6),
      text: "Posted a build-in-public update on r/chess (140 upvotes).",
      actions: [{ channel: "organicSocial", description: "Reddit post on r/chess" }],
    },
  ];

  return { rows, notes };
}
