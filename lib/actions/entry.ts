"use server";

import { revalidatePath } from "next/cache";
import { normalizeEntryDate } from "@/lib/dates";
import { entrySchema, type EntryPayload } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export async function saveEntry(payload: EntryPayload): Promise<{ ok: true; saved: number } | { error: string }> {
  const parsed = entrySchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { projectId, period, values, note } = parsed.data;
  const date = normalizeEntryDate(period, parsed.data.date);
  const supabase = await createClient();

  // RLS ensures the user owns the project; this also gives a clear error message.
  const { data: project } = await supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return { error: "Project not found." };

  const { error } = await supabase.rpc("upsert_metric_values", {
    p_project_id: projectId,
    p_period: period,
    p_date: date,
    p_values: values,
  });
  if (error) return { error: error.message };

  if (period === "day" && note) {
    const actions = note.actions.filter((a) => a.description.trim());
    if (!note.text.trim() && actions.length === 0) {
      await supabase.from("notes").delete().eq("project_id", projectId).eq("date", date);
    } else {
      const { error: noteError } = await supabase
        .from("notes")
        .upsert({ project_id: projectId, date, text: note.text.trim(), actions }, { onConflict: "project_id,date" });
      if (noteError) return { error: noteError.message };
    }
  }

  revalidatePath(`/p/${projectId}`, "layout");
  return { ok: true, saved: values.filter((v) => v.value !== null || v.list_value !== null).length };
}
