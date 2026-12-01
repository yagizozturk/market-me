"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateReport } from "@/lib/actions/reports";

export function GenerateReportButton({
  projectId,
  label = "Generate report",
  variant = "default",
}: {
  projectId: string;
  label?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      const res = await generateReport(projectId);
      if ("ok" in res) {
        toast.success("Your AI growth report is ready");
        router.push(`/p/${projectId}/reports/${res.reportId}`);
        return;
      }
      toast.error(res.error, {
        description: res.missing?.length ? (
          <ul className="mt-1 list-disc pl-4">
            {res.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        ) : undefined,
        duration: res.missing ? 12000 : 6000,
      });
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button onClick={onClick} disabled={pending} variant={variant}>
        {pending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
        {pending ? "Analysing your data…" : label}
      </Button>
      {pending && <p className="text-xs text-muted-foreground">This usually takes 30–90 seconds. Keep this tab open.</p>}
    </div>
  );
}
