import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { addDays, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { AiReportRow, MetricRow, Note, Profile, Project } from "@/lib/types";

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return (data as Profile | null) ?? { id: user.id, email: user.email ?? null, is_premium: false, ai_reports_used: 0, created_at: "" };
});

export const getProjects = cache(async (): Promise<Project[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: true });
  return (data as Project[] | null) ?? [];
});

export const getProject = cache(async (id: string): Promise<Project> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return data as Project;
});

const PAGE = 1000;

/** Load metric rows for a project. Pages through results (PostgREST caps responses at 1000 rows). */
async function loadRows(projectId: string, period: MetricRow["period"], since: string): Promise<MetricRow[]> {
  const supabase = await createClient();
  const out: MetricRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("metric_values")
      .select("period, date, key, competitor, value, list_value")
      .eq("project_id", projectId)
      .eq("period", period)
      .gte("date", since)
      .order("date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(
      ...(data ?? []).map((r) => ({
        ...r,
        value: r.value === null ? null : Number(r.value),
      })) as MetricRow[],
    );
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Everything the dashboard, insights and AI report need. */
export const getProjectData = cache(async (projectId: string) => {
  const today = todayISO();
  const supabase = await createClient();
  const [daily, weekly, monthly, notesRes] = await Promise.all([
    loadRows(projectId, "day", addDays(today, -120)),
    loadRows(projectId, "week", addDays(today, -7 * 20)),
    loadRows(projectId, "month", addDays(today, -31 * 9)),
    supabase
      .from("notes")
      .select("id, date, text, actions")
      .eq("project_id", projectId)
      .gte("date", addDays(today, -120))
      .order("date", { ascending: true }),
  ]);
  return {
    rows: [...daily, ...weekly, ...monthly],
    notes: ((notesRes.data as Note[] | null) ?? []).map((n) => ({ ...n, actions: Array.isArray(n.actions) ? n.actions : [] })),
  };
});

export const getReports = cache(async (projectId: string): Promise<AiReportRow[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_reports")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as AiReportRow[] | null) ?? [];
});
