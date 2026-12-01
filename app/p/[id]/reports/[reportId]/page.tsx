import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { PageHeader } from "@/components/page-header";
import { ReportView } from "@/components/reports/report-view";
import { reportSchema } from "@/lib/ai/schema";
import { getProject } from "@/lib/data";
import { formatDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { AiReportRow } from "@/lib/types";

export const metadata: Metadata = { title: "AI report" };

export default async function ReportPage({ params }: PageProps<"/p/[id]/reports/[reportId]">) {
  const { id, reportId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) notFound();
  const project = await getProject(id);
  const supabase = await createClient();
  const { data } = await supabase.from("ai_reports").select("*").eq("id", reportId).eq("project_id", id).maybeSingle();
  const row = data as AiReportRow | null;
  if (!row) notFound();
  const parsed = reportSchema.safeParse(row.output);

  const date = new Date(row.created_at).toLocaleDateString("en-US", { dateStyle: "long" });
  const title = `${project.name} — AI growth report (${date})`;

  return (
    <>
      <PageHeader
        title="AI growth report"
        description={`${date} · data through ${formatDay(row.period_end)}${row.model ? ` · ${row.model}` : ""}`}
        actions={
          <ButtonLink href={`/p/${id}/reports`} variant="ghost" size="sm">
            <ArrowLeftIcon /> All reports
          </ButtonLink>
        }
      />
      {row.status === "done" && parsed.success ? (
        <ReportView reportId={row.id} report={parsed.data} initialStatus={row.action_status ?? {}} title={title} />
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          {row.status === "running" ? "This report is still being generated." : `This report failed: ${row.error ?? "unknown error"}`}
        </p>
      )}
    </>
  );
}
