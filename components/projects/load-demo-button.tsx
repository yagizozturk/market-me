"use client";

import { useTransition } from "react";
import { SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { loadDemoData } from "@/lib/actions/demo";

export function LoadDemoButton({ variant = "outline" }: { variant?: "default" | "outline" | "secondary" }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await loadDemoData();
          if (res?.error) toast.error(res.error);
        })
      }
    >
      <SparklesIcon />
      {pending ? "Loading demo…" : "Load demo data"}
    </Button>
  );
}
