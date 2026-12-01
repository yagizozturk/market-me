import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, SparklesIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { GenerateReportButton } from "@/components/reports/generate-report-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { reportSchema } from "@/lib/ai/schema";
import { getProfile, getReports } from "@/lib/data";
import { formatDay } from "@/lib/dates";

export const metadata: Metadata = { title: "AI reports" };
// generateReport runs on this page and can take a while.
export const maxDuration = 300;

const STATUS_BADGE = {
  running: { label: "Running", variant: "secondary" as const },
  done: { label: "Done", variant: "default" as const },
  failed: { label: "Failed", variant: "destructive" as const },
};

export default async function ReportsPage({ params }: PageProps<"/p/[id]/reports">) {
  const { id } = await params;
  const [reports, profile] = await Promise.all([getReports(id), getProfile()]);
  const isPremium = profile?.is_premium ?? false;
  const canGenerate = isPremium || (profile?.ai_reports_used ?? 0) < 1;

  return (
    <>
      <PageHeader
        title="AI reports"
        description={
          isPremium
            ? "Premium: generate a fresh report whenever you have new data."
            : canGenerate
              ? "You have 1 free AI report."
              : "You've used your free report. Premium is coming soon."
        }
        actions={canGenerate ? <GenerateReportButton projectId={id} /> : undefined}
      />
      {reports.length === 0 ? (
        <Card className="items-center py-12 text-center">
          <CardContent className="flex max-w-md flex-col items-center gap-3">
            <SparklesIcon className="size-8 text-primary" />
            <p className="font-medium">No reports yet</p>
            <p className="text-sm text-muted-foreground">
              Reports need core metrics on at least 70% of the last 14 days. The AI reads your daily, weekly and monthly
              data, notes and fired rules, and returns a prioritised plan.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2">
          {reports.map((r) => {
            const parsed = r.status === "done" ? reportSchema.safeParse(r.output) : null;
            const headline = parsed?.success ? parsed.data.headline : r.status === "failed" ? r.error : "Generating…";
            const s = STATUS_BADGE[r.status];
            const body = (
              <Card size="sm" className="transition-shadow hover:shadow-sm">
                <CardContent className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{headline}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · data through{" "}
                      {formatDay(r.period_end)}
                      {r.model ? ` · ${r.model}` : ""}
                      {r.input_tokens ? ` · ${r.input_tokens.toLocaleString()} in / ${(r.output_tokens ?? 0).toLocaleString()} out tokens` : ""}
                    </p>
                  </div>
                  <Badge variant={s.variant}>{s.label}</Badge>
                  {r.status === "done" && <ArrowRightIcon className="size-4 text-muted-foreground" />}
                </CardContent>
              </Card>
            );
            return r.status === "done" ? (
              <Link key={r.id} href={`/p/${id}/reports/${r.id}`}>
                {body}
              </Link>
            ) : (
              <div key={r.id}>{body}</div>
            );
          })}
        </div>
      )}
    </>
  );
}
