"use server";

import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buildContext, type PreviousReport } from "@/lib/ai/context";
import { aiModel, generateReportOutput } from "@/lib/ai/generate";
import { reportSchema } from "@/lib/ai/schema";
import { analyze } from "@/lib/analysis";
import { getProfile, getProject, getProjectData } from "@/lib/data";
import { dailyCoverage } from "@/lib/pending";
import { createClient } from "@/lib/supabase/server";
import type { ActionStatus, AiReportRow } from "@/lib/types";

const MIN_COVERAGE = 0.7;
const FREE_TRIALS = 1;

export type GenerateResult =
  | { ok: true; reportId: string }
  | { error: string; missing?: string[]; needsPremium?: boolean };

export async function generateReport(projectId: string): Promise<GenerateResult> {
  const profile = await getProfile();
  if (!profile) return { error: "Please sign in again." };
  if (!profile.is_premium && profile.ai_reports_used >= FREE_TRIALS) {
    return { error: "You've used your free AI report. Upgrade to Premium to generate more.", needsPremium: true };
  }

  const project = await getProject(projectId);
  const { rows, notes } = await getProjectData(projectId);
  const { asOf, store, derived, insights } = analyze(project, rows);

  // Require reasonably complete core data for the last 14 days.
  const coverage = dailyCoverage(project, store, asOf, 14);
  const missing = coverage
    .filter((c) => c.ratio < MIN_COVERAGE)
    .map((c) => `${c.label}: ${c.entered}/${c.total} days`);
  if (missing.length) {
    return {
      error: `Core metrics are entered on fewer than ${MIN_COVERAGE * 100}% of the last 14 days. Fill these in first:`,
      missing,
    };
  }

  const supabase = await createClient();

  // Previous report (for the action review).
  const { data: prevRows } = await supabase
    .from("ai_reports")
    .select("created_at, output, action_status")
    .eq("project_id", projectId)
    .eq("status", "done")
    .order("created_at", { ascending: false })
    .limit(1);
  let previousReport: PreviousReport | null = null;
  const prev = prevRows?.[0];
  const prevParsed = prev ? reportSchema.safeParse(prev.output) : null;
  if (prev && prevParsed?.success) {
    previousReport = { createdAt: prev.created_at, output: prevParsed.data, actionStatus: prev.action_status ?? {} };
  }

  const { data: created, error: insertError } = await supabase
    .from("ai_reports")
    .insert({ project_id: projectId, status: "running", period_end: asOf, model: process.env.AI_MOCK === "true" ? "mock" : aiModel() })
    .select("id")
    .single();
  if (insertError || !created) return { error: insertError?.message ?? "Could not start the report." };

  try {
    const context = buildContext({ project, store, derived, insights, notes, asOf, previousReport });
    const result = await generateReportOutput(context);
    await supabase
      .from("ai_reports")
      .update({
        status: "done",
        output: result.output,
        model: result.model,
        input_tokens: result.inputTokens,
        output_tokens: result.outputTokens,
      })
      .eq("id", created.id);
    if (!profile.is_premium) await supabase.rpc("increment_ai_reports_used");
    revalidatePath(`/p/${projectId}`, "layout");
    return { ok: true, reportId: created.id };
  } catch (e) {
    let message = e instanceof Error ? e.message : "Unknown error";
    if (e instanceof Anthropic.AuthenticationError) message = "The Anthropic API key is missing or invalid.";
    else if (e instanceof Anthropic.RateLimitError) message = "The AI service is busy (rate limited). Try again in a minute.";
    else if (e instanceof Anthropic.APIError) message = `AI service error (${e.status ?? "network"}): ${e.message}`;
    await supabase.from("ai_reports").update({ status: "failed", error: message }).eq("id", created.id);
    revalidatePath(`/p/${projectId}`, "layout");
    return { error: message };
  }
}

const statusSchema = z.object({
  reportId: z.string().uuid(),
  index: z.number().int().min(0).max(20),
  status: z.enum(["todo", "done", "skipped"]),
});

export async function setActionStatus(reportId: string, index: number, status: ActionStatus) {
  const parsed = statusSchema.safeParse({ reportId, index, status });
  if (!parsed.success) return { error: "Invalid input." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("ai_reports").select("project_id, action_status").eq("id", reportId).maybeSingle();
  if (error || !data) return { error: "Report not found." };
  const next = { ...((data as Pick<AiReportRow, "action_status">).action_status ?? {}), [String(index)]: status };
  const { error: updateError } = await supabase.from("ai_reports").update({ action_status: next }).eq("id", reportId);
  if (updateError) return { error: updateError.message };
  revalidatePath(`/p/${data.project_id}`, "layout");
  return { ok: true as const };
}
