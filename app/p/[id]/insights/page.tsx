import type { Metadata } from "next";
import { InsightsList } from "@/components/insights/insights-list";
import { PageHeader } from "@/components/page-header";
import { EmptyDashboard } from "@/components/dashboard/cards";
import { analyze } from "@/lib/analysis";
import { getProject, getProjectData } from "@/lib/data";
import { formatDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage({ params }: PageProps<"/p/[id]/insights">) {
  const { id } = await params;
  const [project, data] = await Promise.all([getProject(id), getProjectData(id)]);
  const { asOf, store, insights } = analyze(project, data.rows);

  return (
    <>
      <PageHeader
        title="Insights"
        description={`Every rule that fired for the 7 days ending ${formatDay(asOf)}. Rules judge 7-day averages, never a single day.`}
      />
      {store.isEmpty ? <EmptyDashboard projectId={id} /> : <InsightsList insights={insights} />}
    </>
  );
}
