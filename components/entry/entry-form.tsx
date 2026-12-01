"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { InfoIcon, PlusIcon, SaveIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { saveEntry } from "@/lib/actions/entry";
import { formatPeriodDate, mondayOf } from "@/lib/dates";
import { formatValue } from "@/lib/format";
import type { MetricLevel, MetricSource, MetricType } from "@/lib/metrics/catalog";
import type { ListRow, Note, Period } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface EntryField {
  key: string;
  competitor: string | null;
  label: string;
  source: MetricSource;
  level: MetricLevel;
  type: MetricType;
  whereToFind: string;
  meaning: string;
  columns: { key: string; label: string; numeric: boolean }[] | null;
  value: number | null;
  listValue: ListRow[] | null;
  previous: number | null;
}

interface FormValues {
  fields: Record<string, string>;
  noteText: string;
  actions: { channel: string; description: string }[];
}

const CHANNEL_OPTIONS = [
  { value: "product", label: "Product" },
  { value: "seo", label: "SEO / content" },
  { value: "organicSocial", label: "Organic social" },
  { value: "community", label: "Community" },
  { value: "email", label: "Email" },
  { value: "paidSearch", label: "Paid search" },
  { value: "paidSocial", label: "Paid social" },
  { value: "partnerships", label: "Partnerships / PR" },
  { value: "other", label: "Other" },
];

const LEVEL_VARIANT: Record<MetricLevel, "default" | "secondary" | "outline"> = {
  core: "default",
  recommended: "secondary",
  optional: "outline",
};

const UNIT: Partial<Record<MetricType, string>> = { percent: "%", seconds: "sec", currency: "$", position: "pos" };

/** Field names are index based so domain names (with dots) don't become nested paths. */
const fieldName = (i: number) => `f${i}`;

function listToText(rows: ListRow[] | null, columns: EntryField["columns"]): string {
  if (!rows || !columns) return "";
  return rows.map((r) => columns.map((c) => r[c.key] ?? "").join(", ")).join("\n");
}

function textToList(text: string, columns: NonNullable<EntryField["columns"]>): ListRow[] | null {
  const rows = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      // The first column may contain commas (e.g. a query): split from the right.
      const parts = line.split(",").map((p) => p.trim());
      const numericCount = columns.length - 1;
      const head = parts.slice(0, Math.max(1, parts.length - numericCount)).join(", ");
      const tail = parts.slice(Math.max(1, parts.length - numericCount));
      const row: ListRow = { [columns[0].key]: head };
      columns.slice(1).forEach((c, i) => {
        const raw = tail[i] ?? "";
        const n = Number(raw.replace(/[^0-9.\-]/g, ""));
        row[c.key] = c.numeric ? (Number.isFinite(n) ? n : 0) : raw;
      });
      return row;
    });
  return rows.length ? rows.slice(0, 50) : null;
}

function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(/,/g, "").replace(/[%$]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function EntryForm({
  projectId,
  period,
  date,
  today,
  fields,
  note,
  hasSemrush,
}: {
  projectId: string;
  period: Period;
  date: string;
  today: string;
  fields: EntryField[];
  note: Note | null;
  hasSemrush: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<{ label: string; value: string; previous: string }[] | null>(null);

  const form = useForm<FormValues>({
    defaultValues: {
      fields: Object.fromEntries(
        fields.map((f, i) => [
          fieldName(i),
          f.type === "list" ? listToText(f.listValue, f.columns) : f.value === null ? "" : String(f.value),
        ]),
      ),
      noteText: note?.text ?? "",
      actions: note?.actions ?? [],
    },
  });
  const actions = useFieldArray({ control: form.control, name: "actions" });

  const groups = useMemo(() => {
    const own = new Map<MetricSource, { field: EntryField; index: number }[]>();
    const comps = new Map<string, { field: EntryField; index: number }[]>();
    fields.forEach((field, index) => {
      if (field.competitor) {
        comps.set(field.competitor, [...(comps.get(field.competitor) ?? []), { field, index }]);
      } else {
        own.set(field.source, [...(own.get(field.source) ?? []), { field, index }]);
      }
    });
    return { own: [...own.entries()], comps: [...comps.entries()] };
  }, [fields]);

  function navigate(nextPeriod: Period, nextDate?: string) {
    const qs = new URLSearchParams({ period: nextPeriod });
    if (nextDate) qs.set("date", nextDate);
    router.push(`/p/${projectId}/entry?${qs.toString()}`);
  }

  function buildPayload(values: FormValues) {
    const out: { key: string; competitor: string | null; value: number | null; list_value: ListRow[] | null }[] = [];
    const errors: string[] = [];
    fields.forEach((f, i) => {
      const raw = values.fields[fieldName(i)] ?? "";
      if (f.type === "list") {
        out.push({ key: f.key, competitor: f.competitor, value: null, list_value: textToList(raw, f.columns!) });
        return;
      }
      const n = parseNumber(raw);
      if (Number.isNaN(n)) errors.push(`${f.label}: not a number`);
      else if (n !== null && n < 0) errors.push(`${f.label}: can't be negative`);
      else if (n !== null && f.type === "percent" && n > 100) errors.push(`${f.label}: percent above 100`);
      else out.push({ key: f.key, competitor: f.competitor, value: n, list_value: null });
    });
    return { out, errors };
  }

  function suspicious(values: FormValues) {
    return fields
      .map((f, i) => {
        if (f.type === "list" || f.previous === null || f.previous <= 0) return null;
        const n = parseNumber(values.fields[fieldName(i)] ?? "");
        if (n === null || Number.isNaN(n)) return null;
        if (n > f.previous * 5 || n < f.previous * 0.2) {
          return {
            label: f.competitor ? `${f.label} (${f.competitor})` : f.label,
            value: formatValue(n, f.type),
            previous: formatValue(f.previous, f.type),
          };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  function save(values: FormValues) {
    const { out, errors } = buildPayload(values);
    if (errors.length) {
      toast.error("Please fix these fields", { description: errors.slice(0, 5).join(" · ") });
      return;
    }
    startTransition(async () => {
      const res = await saveEntry({
        projectId,
        period,
        date,
        values: out,
        note:
          period === "day"
            ? { text: values.noteText, actions: values.actions.filter((a) => a.description.trim()) }
            : null,
      });
      if ("error" in res) toast.error(res.error);
      else {
        toast.success(`Saved ${formatPeriodDate(period, date)}`, { description: `${res.saved} values stored.` });
        setConfirm(null);
        router.refresh();
      }
    });
  }

  function onSubmit(values: FormValues) {
    const flagged = suspicious(values);
    if (flagged.length) setConfirm(flagged);
    else save(values);
  }

  const dateInput =
    period === "month" ? (
      <Input
        type="month"
        className="w-44"
        value={date.slice(0, 7)}
        max={today.slice(0, 7)}
        onChange={(e) => e.target.value && navigate(period, `${e.target.value}-01`)}
      />
    ) : (
      <Input
        type="date"
        className="w-44"
        value={date}
        max={today}
        onChange={(e) => e.target.value && navigate(period, period === "week" ? mondayOf(e.target.value) : e.target.value)}
      />
    );

  const renderField = ({ field: f, index }: { field: EntryField; index: number }) => {
    const name = `fields.${fieldName(index)}` as const;
    const id = `field-${index}`;
    return (
      <div key={id} className={cn("grid gap-1.5", f.type === "list" && "sm:col-span-2")}>
        <div className="flex items-center gap-1.5">
          <Label htmlFor={id} className="min-w-0 truncate">
            {f.label}
          </Label>
          <Tooltip>
            <TooltipTrigger
              render={
                <button type="button" className="text-muted-foreground hover:text-foreground" aria-label={`About ${f.label}`} />
              }
            >
              <InfoIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent className="block max-w-sm space-y-1.5 py-2 text-left">
              <p>
                <span className="font-semibold">Where to find: </span>
                {f.whereToFind}
              </p>
              <p>
                <span className="font-semibold">What it means: </span>
                {f.meaning}
              </p>
            </TooltipContent>
          </Tooltip>
          <Badge variant={LEVEL_VARIANT[f.level]} className="ml-auto capitalize">
            {f.level}
          </Badge>
        </div>
        {f.type === "list" ? (
          <>
            <Textarea
              id={id}
              rows={4}
              className="font-mono text-xs"
              placeholder={`One row per line: ${f.columns!.map((c) => c.label.toLowerCase()).join(", ")}`}
              {...form.register(name)}
            />
            <p className="text-xs text-muted-foreground">Columns: {f.columns!.map((c) => c.label).join(" · ")}</p>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input id={id} inputMode="decimal" autoComplete="off" className="pr-10 tabular-nums" {...form.register(name)} />
              {UNIT[f.type] && (
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                  {UNIT[f.type]}
                </span>
              )}
            </div>
            <span className="w-20 shrink-0 text-right text-xs text-muted-foreground tabular-nums" title="Previous period">
              {f.previous === null ? "—" : formatValue(f.previous, f.type)}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={period} onValueChange={(v) => navigate(v as Period)}>
          <TabsList>
            <TabsTrigger value="day">Daily</TabsTrigger>
            <TabsTrigger value="week">Weekly</TabsTrigger>
            <TabsTrigger value="month" disabled={!hasSemrush}>
              Monthly
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Label className="text-muted-foreground">{period === "day" ? "Day" : period === "week" ? "Week of (Monday)" : "Month"}</Label>
          {dateInput}
        </div>
      </div>

      {period === "week" && (
        <p className="text-sm text-muted-foreground">
          Enter weekly values on Monday, using the last 7 days. Search Console data lags 2–3 days.
        </p>
      )}
      {period === "month" && (
        <p className="text-sm text-muted-foreground">
          Semrush values are estimates — they&apos;re used for trends and competitor comparison.
        </p>
      )}

      {groups.own.map(([source, items]) => (
        <Card key={source}>
          <CardHeader>
            <CardTitle>{source}</CardTitle>
            <CardDescription>Grey numbers show the previous period.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{items.map(renderField)}</CardContent>
        </Card>
      ))}

      {groups.comps.map(([competitor, items]) => (
        <Card key={competitor}>
          <CardHeader>
            <CardTitle>Competitor: {competitor}</CardTitle>
            <CardDescription>Semrush Domain Overview for this domain.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{items.map(renderField)}</CardContent>
        </Card>
      ))}

      {period === "day" && (
        <Card>
          <CardHeader>
            <CardTitle>Note & actions</CardTitle>
            <CardDescription>
              What did you do today? Notes show up on charts and help the AI connect actions to results.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Textarea rows={2} placeholder="e.g. Posted on r/startups, fixed signup bug on mobile" {...form.register("noteText")} />
            <div className="grid gap-2">
              {actions.fields.map((a, i) => (
                <div key={a.id} className="flex flex-col gap-2 sm:flex-row">
                  <Controller
                    control={form.control}
                    name={`actions.${i}.channel`}
                    render={({ field }) => (
                      <Select
                        value={field.value || "other"}
                        onValueChange={(v) => field.onChange(String(v ?? "other"))}
                        items={CHANNEL_OPTIONS}
                      >
                        <SelectTrigger className="w-full sm:w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CHANNEL_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Input placeholder="What exactly did you do?" {...form.register(`actions.${i}.description`)} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove action" onClick={() => actions.remove(i)}>
                    <Trash2Icon />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() => actions.append({ channel: "product", description: "" })}
              >
                <PlusIcon /> Add action
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="sticky bottom-0 -mx-4 flex justify-end border-t bg-background/90 px-4 py-3 backdrop-blur md:mx-0 md:rounded-xl md:border">
        <Button type="submit" disabled={pending}>
          <SaveIcon /> {pending ? "Saving…" : "Save"}
        </Button>
      </div>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TriangleAlertIcon className="size-4 text-serious" /> Double-check these values
            </DialogTitle>
            <DialogDescription>
              They are more than 5× higher or over 80% lower than the previous period. Typos happen — is this right?
            </DialogDescription>
          </DialogHeader>
          <ul className="grid gap-1 text-sm">
            {confirm?.map((c) => (
              <li key={c.label} className="flex justify-between gap-3 rounded-md bg-muted px-3 py-1.5">
                <span className="truncate">{c.label}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-muted-foreground">{c.previous} →</span> <span className="font-medium">{c.value}</span>
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Let me fix it
            </Button>
            <Button disabled={pending} onClick={() => save(form.getValues())}>
              {pending ? "Saving…" : "Yes, save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
