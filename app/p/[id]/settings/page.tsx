import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { DeleteProjectButton } from "@/components/projects/delete-project-button";
import { ProjectForm } from "@/components/projects/project-form";
import { projectToFormValues } from "@/lib/schemas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProject } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: PageProps<"/p/[id]/settings">) {
  const { id } = await params;
  const project = await getProject(id);
  return (
    <>
      <PageHeader title="Settings" description="Project profile, data sources and competitors." />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Project profile</CardTitle>
            <CardDescription>Used by the rules, the data-entry form and the AI report.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProjectForm projectId={project.id} defaultValues={projectToFormValues(project)} submitLabel="Save changes" />
          </CardContent>
        </Card>
        <Card className="ring-destructive/30">
          <CardHeader>
            <CardTitle>Danger zone</CardTitle>
            <CardDescription>Delete this project and all of its data.</CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteProjectButton projectId={project.id} projectName={project.name} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
