/**
 * Seeds the "ChessVolt (demo)" project for an existing user.
 *
 *   npm run seed:demo -- you@example.com
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (the secret key bypasses RLS,
 * so this script must only ever run on your own machine).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { DEMO_PROJECT, generateDemoData } from "../lib/demo";

config({ path: ".env.local" });
config();

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run seed:demo -- you@example.com");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local");

  const supabase = createClient(url, secret, { auth: { persistSession: false } });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) throw new Error(`No user with email ${email}. Sign in to the app once first.`);

  const { data: project, error } = await supabase
    .from("projects")
    .insert({ ...DEMO_PROJECT, user_id: profile.id })
    .select("id")
    .single();
  if (error || !project) throw error ?? new Error("Could not create project");

  const { rows, notes } = generateDemoData();
  const records = rows.map((r) => ({ ...r, project_id: project.id }));
  for (let i = 0; i < records.length; i += 500) {
    const { error: e } = await supabase.from("metric_values").insert(records.slice(i, i + 500));
    if (e) throw e;
  }
  const { error: notesError } = await supabase.from("notes").insert(notes.map((n) => ({ ...n, project_id: project.id })));
  if (notesError) throw notesError;

  console.log(`Seeded ${records.length} metric values and ${notes.length} notes into project ${project.id}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
