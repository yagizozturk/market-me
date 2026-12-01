// Every rule threshold lives here, in one place.
// Percent values are in percent units (e.g. 40 means 40%).

export const THRESHOLDS = {
  /** Minimum weekly denominator before a rate rule is allowed to judge. */
  minWeeklySample: 30,
  /** Minimum weekly impressions before CTR rules judge. */
  minWeeklyImpressions: 100,
  /** Minimum previous-week users in a channel before a "surge" is reported. */
  minChannelUsersForSurge: 10,

  engagementRate: 50,
  signupConversion: 3,
  activationRate: 40,
  coreUsageRate: 50,
  d1Retention: 25,
  d7Retention: 10,
  stickiness: 25,
  checkoutConversion: 30,

  /** Returning share dropped more than this many percent week over week. */
  returningShareDropPct: -15,
  /** Single channel share of new users above this is a concentration risk. */
  channelConcentrationShare: 60,
  /** New users dropped more than this many percent week over week. */
  newUsersDropPct: -20,
  /** A channel grew more than this many percent week over week. */
  channelSurgePct: 50,

  /** CTR below this while ranking on page one (position <= gscPageOnePosition). */
  gscCtr: 2,
  gscPageOnePosition: 10,
  /** Impressions up by more than this while clicks are "flat". */
  gscImpressionsUpPct: 20,
  /** Clicks change within +/- this is considered flat. */
  gscClicksFlatPct: 5,
  /** Average position got worse by more than this over ~a month (4 weeks). */
  gscPositionWorsening: 3,

  strikingDistanceRatio: 1,
  authorityGap: 20,
  trafficGapX: 10,

  /** Cost per new user (in your currency) considered too high for paid channels. */
  maxCostPerNewUser: 5,
  /** New users per marketing hour dropped by more than this many percent week over week. */
  effortEfficiencyDropPct: -30,
} as const;

export type ThresholdKey = keyof typeof THRESHOLDS;
