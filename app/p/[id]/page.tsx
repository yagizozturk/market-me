import type { Metadata } from "next";
import { AiReportCard, EmptyDashboard, FocusMetricCard, KpiCard, PendingCard, WeeklyFocusCard } from "@/components/dashboard/cards";
import { DashboardTabs } from "@/components/dashboard/dashboard-tabs";
import { PageHeader } from "@/components/page-header";
import { reportSchema } from "@/lib/ai/schema";
import { analyze } from "@/lib/analysis";
import { buildDashboard } from "@/lib/dashboard";
import { getProfile, getProject, getProjectData, getReports } from "@/lib/data";
import { formatDay } from "@/lib/dates";
import { pendingEntries } from "@/lib/pending";

export const metadata: Metadata = { title: "Dashboard" };
// Server Actions used on this page (AI report generation) may run for a while.
export const maxDuration = 300;

export default async function DashboardPage({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const [project, data, profile, reports] = await Promise.all([getProject(id), getProjectData(id), getProfile(), getReports(id)]);
  const { asOf, store, derived, focus } = analyze(project, data.rows);

  if (store.isEmpty) {
    return (
      <>
        <PageHeader title={project.name} description="Dashboard" />
        <EmptyDashboard projectId={project.id} />
      </>
    );
  }

  const dashboard = buildDashboard(project, store, derived, data.notes, asOf);
  const pending = pendingEntries(project, store);
  const latestDone = reports.find((r) => r.status === "done");
  const parsedLatest = latestDone ? reportSchema.safeParse(latestDone.output) : null;
  const isPremium = profile?.is_premium ?? false;

  return (
    <>
      <PageHeader title={project.name} description={`Data through ${formatDay(asOf)} · 7-day windows`} />
      <div className="grid gap-4">
        <div className="grid gap-4 lg:grid-cols-3">
          <FocusMetricCard focus={dashboard.focus} />
          <PendingCard entries={pending} projectId={project.id} />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <WeeklyFocusCard insight={focus} projectId={project.id} />
          <AiReportCard
            projectId={project.id}
            isPremium={isPremium}
            trialsLeft={Math.max(0, 1 - (profile?.ai_reports_used ?? 0))}
            latest={
              latestDone
                ? { id: latestDone.id, createdAt: latestDone.created_at, output: parsedLatest?.success ? parsedLatest.data : null }
                : null
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {dashboard.kpis.map((k) => (
            <KpiCard key={k.key} kpi={k} />
          ))}
        </div>
        <DashboardTabs data={dashboard} />
      </div>
    </>
  );
}
