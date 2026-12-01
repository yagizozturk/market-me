import { AppSidebar } from "@/components/app-sidebar";
import { getProfile, getProject, getProjects, requireUser } from "@/lib/data";

export default async function ProjectLayout({ children, params }: LayoutProps<"/p/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const [project, projects, profile] = await Promise.all([getProject(id), getProjects(), getProfile()]);

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <AppSidebar
        project={{ id: project.id, name: project.name }}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        email={user.email ?? ""}
        isPremium={profile?.is_premium ?? false}
      />
      <main className="min-w-0 flex-1 bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
}
