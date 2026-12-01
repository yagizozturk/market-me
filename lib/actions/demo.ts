"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DEMO_PROJECT, generateDemoData } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

/** Creates the "ChessVolt (demo)" project with 12 weeks of data and opens its dashboard. */
export async function loadDemoData(): Promise<{ error: string } | undefined> {
  const supabase = await createClient();
  const { data: project, error } = await supabase.from("projects").insert(DEMO_PROJECT).select("id").single();
  if (error || !project) return { error: error?.message ?? "Could not create the demo project." };

  const { rows, notes } = generateDemoData();
  const records = rows.map((r) => ({ ...r, project_id: project.id }));
  for (let i = 0; i < records.length; i += 500) {
    const { error: insertError } = await supabase.from("metric_values").insert(records.slice(i, i + 500));
    if (insertError) return { error: insertError.message };
  }
  const { error: notesError } = await supabase.from("notes").insert(notes.map((n) => ({ ...n, project_id: project.id })));
  if (notesError) return { error: notesError.message };

  revalidatePath("/projects");
  redirect(`/p/${project.id}`);
}
