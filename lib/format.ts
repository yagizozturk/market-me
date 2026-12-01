import type { MetricType } from "@/lib/metrics/catalog";

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const oneDec = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (Math.abs(value) >= 100) return intFmt.format(value);
  return oneDec.format(value);
}

export function formatValue(value: number | null | undefined, type: MetricType | "ratio"): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) return "—";
  switch (type) {
    case "percent":
      return `${oneDec.format(value)}%`;
    case "seconds": {
      const m = Math.floor(value / 60);
      const s = Math.round(value % 60);
      return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
    }
    case "currency":
      return `$${value >= 100 ? intFmt.format(value) : value.toFixed(2)}`;
    case "position":
      return oneDec.format(value);
    case "ratio":
      return `${value.toFixed(2)}×`;
    default:
      return formatNumber(value);
  }
}

/** "+12%" / "−8%" for a relative change in percent. */
export function formatChange(pct: number | null | undefined, digits = 0): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return "—";
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "±";
  return `${sign}${Math.abs(pct).toFixed(digits)}%`;
}

export function pctChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined) return null;
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
