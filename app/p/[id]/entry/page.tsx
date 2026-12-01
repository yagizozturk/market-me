import type { Metadata } from "next";
import { EntryForm, type EntryField } from "@/components/entry/entry-form";
import { PageHeader } from "@/components/page-header";
import { getProject } from "@/lib/data";
import { addDays, addMonths, defaultEntryDate, formatPeriodDate, isValidISODate, normalizeEntryDate, todayISO } from "@/lib/dates";
import { metricsFor, SOURCE_ORDER } from "@/lib/metrics/catalog";
import { createClient } from "@/lib/supabase/server";
import type { ListRow, Note, Period } from "@/lib/types";

export const metadata: Metadata = { title: "Data entry" };

function previousDate(period: Period, date: string) {
  if (period === "day") return addDays(date, -1);
  if (period === "week") return addDays(date, -7);
  return addMonths(date, -1);
}

export default async function EntryPage({ params, searchParams }: PageProps<"/p/[id]/entry">) {
  const { id } = await params;
  const sp = await searchParams;
  const project = await getProject(id);

  const periodParam = typeof sp.period === "string" ? sp.period : "day";
  const period: Period = periodParam === "week" || periodParam === "month" ? periodParam : "day";
  const rawDate = typeof sp.date === "string" && isValidISODate(sp.date) ? sp.date : defaultEntryDate(period);
  const date = normalizeEntryDate(period, rawDate > todayISO() ? defaultEntryDate(period) : rawDate);
  const prev = previousDate(period, date);

  const supabase = await createClient();
  const [{ data: rows }, { data: noteRow }] = await Promise.all([
    supabase
      .from("metric_values")
      .select("date, key, competitor, value, list_value")
      .eq("project_id", id)
      .eq("period", period)
      .in("date", [date, prev]),
    period === "day"
      ? supabase.from("notes").select("date, text, actions").eq("project_id", id).eq("date", date).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const find = (d: string, key: string, competitor: string | null) =>
    (rows ?? []).find((r) => r.date === d && r.key === key && (r.competitor ?? null) === competitor);

  const toField = (m: ReturnType<typeof metricsFor>[number], competitor: string | null): EntryField => {
    const cur = find(date, m.key, competitor);
    const before = find(prev, m.key, competitor);
    return {
      key: m.key,
      competitor,
      label: m.label,
      source: m.source,
      level: m.effectiveLevel,
      type: m.type,
      whereToFind: m.whereToFind,
      meaning: m.meaning,
      columns: m.columns ?? null,
      value: cur?.value === null || cur?.value === undefined ? null : Number(cur.value),
      listValue: (cur?.list_value as ListRow[] | null) ?? null,
      previous: before?.value === null || before?.value === undefined ? null : Number(before.value),
    };
  };

  const own = metricsFor(project, period, { competitors: false })
    .sort((a, b) => SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source))
    .map((m) => toField(m, null));
  const competitorDefs = metricsFor(project, period, { competitors: true });
  const competitorFields = project.competitors.flatMap((c) => competitorDefs.map((m) => toField(m, c)));

  const note: Note | null = noteRow
    ? { date, text: noteRow.text ?? "", actions: Array.isArray(noteRow.actions) ? noteRow.actions : [] }
    : null;

  return (
    <>
      <PageHeader
        title="Data entry"
        description={`${formatPeriodDate(period, date)} · compare with ${formatPeriodDate(period, prev)} (grey)`}
      />
      <EntryForm
        key={`${period}-${date}`}
        projectId={id}
        period={period}
        date={date}
        today={todayISO()}
        fields={[...own, ...competitorFields]}
        note={note}
        hasSemrush={project.uses_semrush}
      />
    </>
  );
}
