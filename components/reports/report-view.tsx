"use client";

import { useState, useTransition } from "react";
import {
  CheckIcon,
  CircleHelpIcon,
  CopyIcon,
  FlaskConicalIcon,
  HistoryIcon,
  SearchXIcon,
  SkipForwardIcon,
  ThumbsUpIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { setActionStatus } from "@/lib/actions/reports";
import { reportToMarkdown } from "@/lib/ai/markdown";
import type { Report } from "@/lib/ai/schema";
import type { ActionStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const VERDICT_META: Record<Report["previousActionsReview"][number]["verdict"], { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  worked: { label: "Worked", variant: "default" },
  no_effect: { label: "No effect", variant: "destructive" },
  unclear: { label: "Unclear", variant: "secondary" },
  not_done: { label: "Not done", variant: "outline" },
};

function Section({ title, icon: Icon, children }: { title: string; icon: typeof CheckIcon; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Icon className="size-4 text-muted-foreground" /> {title}
      </h2>
      {children}
    </section>
  );
}

function Evidence({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((e, i) => (
        <span key={i} className="rounded-md border bg-background px-2 py-0.5 text-xs text-muted-foreground">
          {e}
        </span>
      ))}
    </div>
  );
}

export function ReportView({
  reportId,
  report,
  initialStatus,
  title,
}: {
  reportId: string;
  report: Report;
  initialStatus: Record<string, ActionStatus>;
  title: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [, startTransition] = useTransition();

  function updateStatus(index: number, next: ActionStatus) {
    const prev = status;
    const value = status[String(index)] === next ? "todo" : next;
    setStatus({ ...status, [String(index)]: value });
    startTransition(async () => {
      const res = await setActionStatus(reportId, index, value);
      if ("error" in res) {
        setStatus(prev);
        toast.error(res.error);
      }
    });
  }

  async function copyMarkdown() {
    await navigator.clipboard.writeText(reportToMarkdown(report, status, title));
    toast.success("Copied as Markdown");
  }

  const scores = Object.entries(report.healthScores) as [keyof Report["healthScores"], { score: number; reason: string }][];

  return (
    <div className="grid gap-8">
      <Card className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden />
        <CardHeader>
          <CardTitle className="text-xl leading-snug">{report.headline}</CardTitle>
          <CardAction>
            <Button variant="outline" size="sm" onClick={copyMarkdown}>
              <CopyIcon /> Copy as Markdown
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{report.summary}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {scores.map(([area, s]) => (
          <Card key={area} size="sm">
            <CardHeader>
              <CardDescription className="capitalize">{area === "seo" ? "SEO" : area}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {s.score}
                <span className="text-sm font-normal text-muted-foreground">/100</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Progress value={s.score} aria-label={`${area} health`} />
              <p className="text-xs text-muted-foreground">{s.reason}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Section title="Action plan" icon={CheckIcon}>
        <div className="grid gap-3">
          {report.actionPlan.map((a, i) => {
            const st = status[String(i)] ?? "todo";
            return (
              <Card key={i} className={cn(st !== "todo" && "opacity-70")}>
                <CardHeader>
                  <CardTitle className={cn("flex items-start gap-3", st === "done" && "line-through decoration-muted-foreground")}>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                      {i + 1}
                    </span>
                    {a.title}
                  </CardTitle>
                  <CardDescription className="pl-9">{a.why}</CardDescription>
                  <CardAction className="flex gap-1">
                    <Button
                      size="sm"
                      variant={st === "done" ? "default" : "outline"}
                      onClick={() => updateStatus(i, "done")}
                      aria-pressed={st === "done"}
                    >
                      <CheckIcon /> Done
                    </Button>
                    <Button
                      size="sm"
                      variant={st === "skipped" ? "secondary" : "ghost"}
                      onClick={() => updateStatus(i, "skipped")}
                      aria-pressed={st === "skipped"}
                    >
                      <SkipForwardIcon /> Skip
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-3 pl-13">
                  <ol className="grid list-decimal gap-1 pl-4 text-sm">
                    {a.steps.map((s, j) => (
                      <li key={j}>{s}</li>
                    ))}
                  </ol>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">Effort {a.effort}</Badge>
                    <Badge variant="outline">{a.timeframe}</Badge>
                    <Badge variant="outline">Impact: {a.expectedImpact}</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">Marking actions done or skipped feeds into your next report.</p>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        {report.whatsWorking.length > 0 && (
          <Section title="What's working" icon={ThumbsUpIcon}>
            {report.whatsWorking.map((w, i) => (
              <Card key={i} size="sm">
                <CardHeader>
                  <CardTitle>{w.title}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2">
                  <p className="text-sm text-muted-foreground">{w.detail}</p>
                  <Evidence items={w.evidence} />
                </CardContent>
              </Card>
            ))}
          </Section>
        )}
        {report.problems.length > 0 && (
          <Section title="Problems" icon={TriangleAlertIcon}>
            {report.problems.map((p, i) => (
              <Card key={i} size="sm">
                <CardHeader>
                  <CardTitle>{p.title}</CardTitle>
                  <CardAction>
                    <Badge variant="outline">Confidence: {p.confidence}</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-2">
                  <p className="text-sm text-muted-foreground">{p.detail}</p>
                  {p.likelyCauses.length > 0 && (
                    <ul className="list-disc pl-5 text-sm">
                      {p.likelyCauses.map((c, j) => (
                        <li key={j}>{c}</li>
                      ))}
                    </ul>
                  )}
                  <Evidence items={p.evidence} />
                </CardContent>
              </Card>
            ))}
          </Section>
        )}
      </div>

      {report.experimentsToRun.length > 0 && (
        <Section title="Experiments to run" icon={FlaskConicalIcon}>
          <div className="grid gap-3 md:grid-cols-2">
            {report.experimentsToRun.map((e, i) => (
              <Card key={i} size="sm">
                <CardHeader>
                  <CardTitle>{e.hypothesis}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-1 text-sm">
                  <p><span className="text-muted-foreground">Test: </span>{e.test}</p>
                  <p><span className="text-muted-foreground">Metric: </span>{e.metric}</p>
                  <p><span className="text-muted-foreground">Success: </span>{e.successCriteria}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
      )}

      {report.previousActionsReview.length > 0 && (
        <Section title="Previous actions" icon={HistoryIcon}>
          <Card size="sm">
            <CardContent className="grid divide-y">
              {report.previousActionsReview.map((p, i) => (
                <div key={i} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-start sm:gap-3">
                  <Badge variant={VERDICT_META[p.verdict].variant} className="shrink-0">
                    {VERDICT_META[p.verdict].label}
                  </Badge>
                  <div className="text-sm">
                    <p className="font-medium">{p.action}</p>
                    <p className="text-muted-foreground">{p.evidence}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </Section>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        {report.dataGaps.length > 0 && (
          <Section title="Data gaps" icon={SearchXIcon}>
            <ul className="grid gap-1.5 text-sm">
              {report.dataGaps.map((d, i) => (
                <li key={i} className="rounded-md bg-muted px-3 py-2">{d}</li>
              ))}
            </ul>
          </Section>
        )}
        {report.questionsForYou.length > 0 && (
          <Section title="Questions for you" icon={CircleHelpIcon}>
            <ul className="grid gap-1.5 text-sm">
              {report.questionsForYou.map((q, i) => (
                <li key={i} className="rounded-md bg-muted px-3 py-2">{q}</li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
  );
}
