"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectFormSchema, toProjectRow, type ProjectFormValues } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

type Result = { error: string } | undefined;

export async function createProject(values: ProjectFormValues): Promise<Result> {
  const parsed = projectFormSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").insert(toProjectRow(parsed.data)).select("id").single();
  if (error || !data) return { error: error?.message ?? "Could not create the project." };
  revalidatePath("/projects");
  redirect(`/p/${data.id}`);
}

export async function updateProject(id: string, values: ProjectFormValues): Promise<Result | { ok: true }> {
  const parsed = projectFormSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update(toProjectRow(parsed.data)).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/p/${id}`, "layout");
  return { ok: true };
}

export async function deleteProject(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/projects");
  redirect("/projects");
}
