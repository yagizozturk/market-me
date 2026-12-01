"use client";

import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ProjectForm } from "@/components/projects/project-form";

export function NewProjectDialog({ trigger }: { trigger?: React.ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          trigger ?? (
            <Button>
              <PlusIcon /> New project
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            A few questions about your product. You can change everything later in Settings.
          </DialogDescription>
        </DialogHeader>
        <ProjectForm />
      </DialogContent>
    </Dialog>
  );
}
