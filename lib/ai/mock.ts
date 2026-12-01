import type { Report } from "@/lib/ai/schema";

/** Fixed sample report returned when AI_MOCK=true. */
export const MOCK_REPORT: Report = {
  headline: "Activation is the bottleneck: two out of three signups never import a game.",
  summary:
    "Traffic is growing steadily (+60% new users over 12 weeks), mostly from organic search, and signup conversion is healthy at ~10%. But only about a third of signups reach the activation step, which caps everything downstream: D1 and D7 retention and stickiness are all below benchmark. The Reddit post six days ago produced the biggest jump in organic social so far. SEO has real momentum but is held back by low click-through on page one and stalled backlinks.",
  healthScores: {
    acquisition: { score: 68, reason: "Steady organic growth and good signup conversion, but over 60% of new users depend on one channel." },
    activation: { score: 32, reason: "Activation rate is ~33% vs. a 40% benchmark and hasn't improved since the onboarding change." },
    retention: { score: 38, reason: "D1 ~21% and D7 ~8% are below benchmark; stickiness is ~23%." },
    seo: { score: 55, reason: "Rankings improve and impressions grow, but CTR is ~1.7% on page one and referring domains are flat." },
  },
  whatsWorking: [
    {
      title: "Organic search is compounding",
      detail: "Organic search new users and Search Console impressions have grown every month; the blog post on blundering is now the #2 landing page.",
      evidence: ["Search impressions +40% over 12 weeks", "Average position 9.6 → 8.7", "/blog/how-to-stop-blundering is the #2 landing page"],
    },
    {
      title: "Reddit post worked",
      detail: "The r/chess update brought the largest organic social week on record.",
      evidence: ["Organic social new users +140% week over week", "Note on the same day: r/chess post, 140 upvotes"],
    },
  ],
  problems: [
    {
      title: "Most signups never import a game",
      detail: "Only about one in three signups reaches the activation step. Since the core loop depends on imported games, this is very likely the root cause of weak D1/D7 retention too.",
      likelyCauses: [
        "Users need to connect a Chess.com/Lichess account, which feels like a big step right after signup.",
        "Import may take long enough that users leave before seeing their first drill.",
      ],
      confidence: "medium",
      evidence: ["Activation rate 33% (threshold 40%)", "D1 retention 21% (threshold 25%)", "D7 retention 8% (threshold 10%)"],
    },
    {
      title: "Page-one rankings don't earn clicks",
      detail: "You average position ~8.7 but CTR is only ~1.7%, and last week's impression jump didn't move clicks.",
      likelyCauses: ["Titles don't match the query wording", "No compelling benefit in meta descriptions"],
      confidence: "high",
      evidence: ["Search CTR 1.7% (threshold 2%)", "Impressions +24% WoW, clicks +2%"],
    },
  ],
  actionPlan: [
    {
      priority: 1,
      title: "Let new users drill a sample game before importing",
      why: "Shows the value in the first minute and makes the import feel worth it.",
      steps: [
        "Pick 1 famous game with 5 typical mistakes and turn it into a demo drill.",
        "Show it right after signup with a single button: 'Now do this with your own games'.",
        "Track demo_completed → games_imported in GA4.",
      ],
      effort: "M",
      expectedImpact: "Activation rate from ~33% toward 40%+",
      timeframe: "This week",
    },
    {
      priority: 2,
      title: "Same-day nudge for signups who didn't import",
      why: "Recovers users who were interrupted during onboarding.",
      steps: ["Send an email 2 hours after signup if games_imported hasn't fired.", "Link straight to the import screen with the username pre-filled."],
      effort: "S",
      expectedImpact: "+3–5 points activation",
      timeframe: "This week",
    },
    {
      priority: 3,
      title: "Rewrite titles for your top 5 search pages",
      why: "You already rank on page one; better titles turn impressions into clicks for free.",
      steps: ["Open Search Console > Pages, sort by impressions.", "Rewrite title and meta description using the top query's wording plus a concrete benefit."],
      effort: "S",
      expectedImpact: "CTR from ~1.7% toward 2.5%",
      timeframe: "Next 2 weeks",
    },
    {
      priority: 4,
      title: "Repeat the Reddit play",
      why: "It was your best social week; check whether it is repeatable.",
      steps: ["Post one more build-in-public update with a concrete learning (r/chess or r/chessbeginners).", "Log it in today's note."],
      effort: "S",
      expectedImpact: "Another week with 2× organic social signups",
      timeframe: "Next 7 days",
    },
  ],
  experimentsToRun: [
    {
      hypothesis: "A sample drill before import increases activation.",
      test: "Show the demo drill to every other new signup for 2 weeks.",
      metric: "Activation rate (signup → game import)",
      successCriteria: "+7 points vs. control with at least 60 signups per group",
    },
  ],
  previousActionsReview: [],
  dataGaps: [
    "Activation → review session has too few users per week to judge reliably.",
    "Checkout data is too small to analyse monetisation yet.",
  ],
  questionsForYou: [
    "How long does a typical game import take?",
    "Do you know why users who don't import leave — have you asked any of them?",
  ],
};
