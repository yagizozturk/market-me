// Date helpers. All dates are plain "YYYY-MM-DD" strings interpreted in UTC,
// which keeps comparisons and DB round-trips simple.

const DAY_MS = 24 * 60 * 60 * 1000;

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseISO(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function todayISO(now: Date = new Date()): string {
  return toISO(now);
}

export function addDays(iso: string, days: number): string {
  return toISO(new Date(parseISO(iso).getTime() + days * DAY_MS));
}

export function yesterdayISO(now: Date = new Date()): string {
  return addDays(todayISO(now), -1);
}

/** Monday of the week that contains `iso`. */
export function mondayOf(iso: string): string {
  const d = parseISO(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(iso, -dow);
}

export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + months);
  return toISO(d);
}

/** Inclusive list of days from `start` to `end`. */
export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The `count` days ending at (and including) `end`. */
export function lastNDays(end: string, count: number): string[] {
  return daysBetween(addDays(end, -(count - 1)), end);
}

/** The `count` week-start dates (Mondays) ending at `endMonday`. */
export function lastNWeeks(endMonday: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endMonday, -7 * (count - 1 - i)));
}

export function lastNMonths(endMonth: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(endMonth, -(count - 1 - i)));
}

/** Default entry date for a period: yesterday / this week's Monday / this month's 1st. */
export function defaultEntryDate(period: "day" | "week" | "month", now: Date = new Date()): string {
  const today = todayISO(now);
  if (period === "day") return yesterdayISO(now);
  if (period === "week") return mondayOf(today);
  return monthStart(today);
}

export function normalizeEntryDate(period: "day" | "week" | "month", iso: string): string {
  if (period === "week") return mondayOf(iso);
  if (period === "month") return monthStart(iso);
  return iso;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDay(iso: string): string {
  const d = parseISO(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function formatMonth(iso: string): string {
  const d = parseISO(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatPeriodDate(period: "day" | "week" | "month", iso: string): string {
  if (period === "day") return formatDay(iso);
  if (period === "week") return `Week of ${formatDay(iso)}`;
  return formatMonth(iso);
}

export function isValidISODate(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseISO(s).getTime());
}
