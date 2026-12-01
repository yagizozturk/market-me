import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  CircleCheckIcon,
  ClipboardPenIcon,
  CrosshairIcon,
  SparklesIcon,
  TargetIcon,
} from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { ChangeBadge } from "@/components/change-badge";
import { FocusTrendChart, Sparkline } from "@/components/dashboard/charts";
import { EvidenceList } from "@/components/insights/insight-card";
import { LoadDemoButton } from "@/components/projects/load-demo-button";
import { GenerateReportButton } from "@/components/reports/generate-report-button";
import { SeverityBadge } from "@/components/severity-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DashboardData, Kpi } from "@/lib/dashboard";
import { formatValue } from "@/lib/format";
import type { PendingEntry } from "@/lib/pending";
import { STAGE_LABELS, type Insight } from "@/lib/rules";
import type { Report } from "@/lib/ai/schema";

// ------------------------------------------------------------------ focus metric

export function FocusMetricCard({ focus }: { focus: DashboardData["focus"] }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <TargetIcon className="size-3.5" /> Focus metric
        </CardDescription>
        <CardTitle>{focus.label}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
        <div className="grid gap-2">
          <div className="text-5xl font-semibold tracking-tight tabular-nums">
            {formatValue(focus.latest, focus.type)}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{focus.latestLabel}</span>
            {focus.avg7 !== null && (
              <span>
                · 7-day avg <span className="font-medium text-foreground tabular-nums">{formatValue(focus.avg7, focus.type)}</span>
              </span>
            )}
          </div>
          <ChangeBadge change={focus.change} />
          {focus.approx && <p className="text-xs text-muted-foreground">Approximated as active − new users.</p>}
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-xs text-muted-foreground">Last 12 weeks</p>
          <FocusTrendChart data={focus.trend} type={focus.type} />
        </div>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------------ this week's focus

export function WeeklyFocusCard({ insight, projectId }: { insight: Insight | null; projectId: string }) {
  if (!insight) {
    return (
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <CrosshairIcon className="size-3.5" /> This week&apos;s focus
          </CardDescription>
          <CardTitle className="flex items-center gap-2">
            <CircleCheckIcon className="size-5 text-good" /> Nothing urgent
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          No rule is firing. Keep logging data and use the time for your best-performing channel.
        </CardContent>
      </Card>
    );
  }
  return (
    <Card className="relative overflow-hidden ring-primary/30 lg:col-span-2">
      <div className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden />
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <CrosshairIcon className="size-3.5" /> This week&apos;s focus
        </CardDescription>
        <CardTitle className="text-lg">{insight.title}</CardTitle>
        <CardAction className="flex gap-1.5">
          <SeverityBadge severity={insight.severity} />
          <Badge variant="outline">{STAGE_LABELS[insight.stage]}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">{insight.diagnosis}</p>
        {insight.actions.length > 0 && (
          <ol className="grid gap-2">
            {insight.actions.map((a, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                  {i + 1}
                </span>
                <span>{a}</span>
              </li>
            ))}
          </ol>
        )}
        <EvidenceList evidence={insight.evidence} />
        <Link href={`/p/${projectId}/insights`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          See all insights <ArrowRightIcon className="size-3.5" />
        </Link>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------------ pending entries

export function PendingCard({ entries, projectId }: { entries: PendingEntry[]; projectId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardPenIcon className="size-4 text-muted-foreground" /> Pending entries
        </CardTitle>
        <CardDescription>Core inputs that are still empty.</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarCheckIcon className="size-4 text-good" /> All caught up. Nice.
          </p>
        ) : (
          <ul className="grid gap-1">
            {entries.slice(0, 6).map((e) => (
              <li key={`${e.period}-${e.date}`}>
                <Link
                  href={e.href}
                  className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{e.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {e.missing.length} missing: {e.missing.slice(0, 3).join(", ")}
                      {e.missing.length > 3 ? "…" : ""}
                    </span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
            {entries.length > 6 && (
              <li className="px-2 pt-1 text-xs text-muted-foreground">+{entries.length - 6} more</li>
            )}
          </ul>
        )}
        <ButtonLink href={`/p/${projectId}/entry`} variant="outline" size="sm" className="mt-3 w-full">
          Open data entry
        </ButtonLink>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------------ KPI

export function KpiCard({ kpi }: { kpi: Kpi }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="flex items-center justify-between gap-2">
          <Tooltip>
            <TooltipTrigger render={<span className="cursor-help truncate underline decoration-dotted underline-offset-4" />}>
              {kpi.label}
            </TooltipTrigger>
            <TooltipContent>{kpi.hint}{kpi.approx ? " (returning users approximated)" : ""}</TooltipContent>
          </Tooltip>
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{formatValue(kpi.value, kpi.type)}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        <ChangeBadge change={kpi.change} />
        <Sparkline data={kpi.spark} />
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------------ AI report

export function AiReportCard({
  projectId,
  isPremium,
  trialsLeft,
  latest,
}: {
  projectId: string;
  isPremium: boolean;
  trialsLeft: number;
  latest: { id: string; createdAt: string; output: Report | null } | null;
}) {
  if (!isPremium) {
    return (
      <Card className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-card to-card">
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <SparklesIcon className="size-3.5 text-primary" /> Premium
          </CardDescription>
          <CardTitle>Get your AI growth report</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            An AI growth advisor connects your rules, notes and trends, finds the root cause and gives you a 5-step plan
            that fits your weekly hours.
          </p>
          {latest?.output && (
            <Link href={`/p/${projectId}/reports/${latest.id}`} className="text-sm text-primary hover:underline">
              Open your report: “{latest.output.headline}”
            </Link>
          )}
          {trialsLeft > 0 ? (
            <GenerateReportButton projectId={projectId} label="Try it free (1 report)" />
          ) : (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              You&apos;ve used your free report. Premium is coming soon.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <SparklesIcon className="size-3.5 text-primary" /> AI growth report
        </CardDescription>
        <CardTitle>{latest?.output ? "Latest report" : "No report yet"}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {latest?.output ? (
          <Link href={`/p/${projectId}/reports/${latest.id}`} className="group grid gap-1">
            <span className="text-sm font-medium group-hover:underline">{latest.output.headline}</span>
            <span className="text-xs text-muted-foreground">{new Date(latest.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" })}</span>
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">Generate a report to get a prioritised action plan.</p>
        )}
        <GenerateReportButton projectId={projectId} variant={latest?.output ? "outline" : "default"} />
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------------ empty state

export function EmptyDashboard({ projectId }: { projectId: string }) {
  return (
    <Card className="items-center py-14 text-center">
      <CardContent className="flex max-w-lg flex-col items-center gap-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ClipboardPenIcon />
        </div>
        <div>
          <h2 className="text-lg font-medium">No data yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start by entering yesterday&apos;s numbers from GA4 — it takes about 5 minutes. Insights appear after a few
            days. Or load a demo project to see what the dashboard looks like with 12 weeks of data.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <ButtonLink href={`/p/${projectId}/entry`}>
            <ClipboardPenIcon /> Enter data
          </ButtonLink>
          <LoadDemoButton />
        </div>
      </CardContent>
    </Card>
  );
}
