import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, FolderOpenIcon, GlobeIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { LoadDemoButton } from "@/components/projects/load-demo-button";
import { NewProjectDialog } from "@/components/projects/new-project-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserMenu } from "@/components/user-menu";
import { getProfile, getProjects, requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Projects" };

const STAGE_LABEL: Record<string, string> = {
  "pre-launch": "Pre-launch",
  launched: "Just launched",
  early: "Early traction",
  growing: "Growing",
  scaling: "Scaling",
};

export default async function ProjectsPage() {
  const user = await requireUser();
  const [projects, profile] = await Promise.all([getProjects(), getProfile()]);

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <UserMenu email={user.email ?? ""} isPremium={profile?.is_premium ?? false} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
            <p className="text-sm text-muted-foreground">One project per product you want to grow.</p>
          </div>
          {projects.length > 0 && (
            <div className="flex gap-2">
              <LoadDemoButton />
              <NewProjectDialog />
            </div>
          )}
        </div>

        {projects.length === 0 ? (
          <Card className="items-center py-12 text-center">
            <CardContent className="flex max-w-md flex-col items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FolderOpenIcon />
              </div>
              <div>
                <h2 className="text-lg font-medium">Create your first project</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tell us about your product, then log a few numbers from GA4 each day. Or explore a demo project with
                  12 weeks of realistic data first.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <NewProjectDialog />
                <LoadDemoButton />
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <Link key={p.id} href={`/p/${p.id}`} className="group rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
                <Card className="h-full transition-shadow group-hover:shadow-md">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-2">
                      <span className="truncate">{p.name}</span>
                      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </CardTitle>
                    {p.url && (
                      <CardDescription className="flex items-center gap-1 truncate">
                        <GlobeIcon className="size-3" />
                        {p.url.replace(/^https?:\/\//, "")}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {p.description && <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>}
                    <div className="mt-auto flex flex-wrap gap-1.5">
                      <Badge variant="secondary">{STAGE_LABEL[p.stage] ?? p.stage}</Badge>
                      <Badge variant="outline">Goal: {p.primary_goal.replace("-", " ")}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
