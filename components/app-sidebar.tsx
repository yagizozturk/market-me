"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  ClipboardPenIcon,
  LayoutDashboardIcon,
  LightbulbIcon,
  MenuIcon,
  PlusIcon,
  SettingsIcon,
  SparklesIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UserMenu } from "@/components/user-menu";
import { cn } from "@/lib/utils";

interface Props {
  project: { id: string; name: string };
  projects: { id: string; name: string }[];
  email: string;
  isPremium: boolean;
}

function ProjectSwitcher({ project, projects }: Pick<Props, "project" | "projects">) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" className="h-10 w-full justify-between px-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                {project.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate">{project.name}</span>
            </span>
            <ChevronsUpDownIcon className="text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Projects</DropdownMenuLabel>
          {projects.map((p) => (
            <DropdownMenuItem key={p.id} render={<Link href={`/p/${p.id}`} />}>
              <span className="truncate">{p.name}</span>
              {p.id === project.id && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/projects" />}>
          <PlusIcon /> All projects / new project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Nav({ projectId, onNavigate }: { projectId: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const base = `/p/${projectId}`;
  const items = [
    { href: base, label: "Dashboard", icon: LayoutDashboardIcon, exact: true },
    { href: `${base}/entry`, label: "Data entry", icon: ClipboardPenIcon },
    { href: `${base}/insights`, label: "Insights", icon: LightbulbIcon },
    { href: `${base}/reports`, label: "AI reports", icon: SparklesIcon },
    { href: `${base}/settings`, label: "Settings", icon: SettingsIcon },
  ];
  return (
    <nav className="grid gap-0.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
              active && "bg-sidebar-accent font-medium text-sidebar-foreground",
            )}
          >
            <item.icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ onNavigate, ...props }: Props & { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <Link href="/projects" className="px-2 pt-1">
        <Logo />
      </Link>
      <ProjectSwitcher project={props.project} projects={props.projects} />
      <Nav projectId={props.project.id} onNavigate={onNavigate} />
      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
        <span className="truncate px-1 text-xs text-muted-foreground">{props.email}</span>
        <div className="flex shrink-0 items-center">
          <ThemeToggle />
          <UserMenu email={props.email} isPremium={props.isPremium} />
        </div>
      </div>
    </div>
  );
}

export function AppSidebar(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 border-r bg-sidebar md:block">
        <SidebarBody {...props} />
      </aside>
      {/* Mobile */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Open menu" />}>
            <MenuIcon />
          </SheetTrigger>
          <SheetContent side="left" className="w-72 bg-sidebar p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarBody {...props} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <span className="truncate font-medium">{props.project.name}</span>
      </header>
    </>
  );
}
