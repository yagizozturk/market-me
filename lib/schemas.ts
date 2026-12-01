import { z } from "zod";
import { BUSINESS_MODELS, MONTHLY_BUDGETS, PRIMARY_GOALS, STAGES } from "@/lib/types";

const eventName = z
  .string()
  .trim()
  .max(60)
  .regex(/^[a-zA-Z0-9_]*$/, "Use letters, numbers and underscores only (GA4 event name).");

export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

export const projectFormSchema = z.object({
  name: z.string().trim().min(1, "Give your project a name.").max(80),
  url: z.string().trim().max(200),
  description: z.string().trim().max(1000),
  target_audience: z.string().trim().max(500),
  business_model: z.enum(BUSINESS_MODELS),
  stage: z.enum(STAGES),
  primary_goal: z.enum(PRIMARY_GOALS),
  monthly_budget: z.enum(MONTHLY_BUDGETS),
  weekly_hours: z.string().trim().regex(/^\d{0,3}$/, "Enter a whole number of hours."),
  focus_metric: z.string().min(1),
  activation_label: z.string().trim().min(1, "Required").max(40),
  activation_event: eventName,
  core_action_label: z.string().trim().min(1, "Required").max(40),
  core_action_event: eventName,
  has_search_console: z.boolean(),
  uses_semrush: z.boolean(),
  competitors: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v.split(",").map(normalizeDomain).filter(Boolean).length <= 3, "At most 3 competitor domains."),
});

export type ProjectFormValues = z.infer<typeof projectFormSchema>;

export const DEFAULT_PROJECT_FORM: ProjectFormValues = {
  name: "",
  url: "",
  description: "",
  target_audience: "",
  business_model: "freemium",
  stage: "launched",
  primary_goal: "activation",
  monthly_budget: "<$100",
  weekly_hours: "5",
  focus_metric: "activeUsers",
  activation_label: "",
  activation_event: "",
  core_action_label: "",
  core_action_event: "",
  has_search_console: true,
  uses_semrush: false,
  competitors: "",
};

/** Convert validated form values into a DB row. */
export function toProjectRow(v: ProjectFormValues) {
  return {
    name: v.name,
    url: v.url || null,
    description: v.description || null,
    target_audience: v.target_audience || null,
    business_model: v.business_model,
    stage: v.stage,
    primary_goal: v.primary_goal,
    monthly_budget: v.monthly_budget,
    weekly_hours: v.weekly_hours ? Number(v.weekly_hours) : null,
    focus_metric: v.focus_metric,
    activation_label: v.activation_label,
    activation_event: v.activation_event || null,
    core_action_label: v.core_action_label,
    core_action_event: v.core_action_event || null,
    has_search_console: v.has_search_console,
    uses_semrush: v.uses_semrush,
    competitors: [...new Set(v.competitors.split(",").map(normalizeDomain).filter(Boolean))].slice(0, 3),
  };
}

export const entrySchema = z.object({
  projectId: z.string().uuid(),
  period: z.enum(["day", "week", "month"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  values: z
    .array(
      z.object({
        key: z.string().min(1).max(60),
        competitor: z.string().max(200).nullable(),
        value: z.number().finite().nullable(),
        list_value: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).max(50).nullable(),
      }),
    )
    .max(200),
  note: z
    .object({
      text: z.string().max(2000),
      actions: z.array(z.object({ channel: z.string().max(40), description: z.string().max(300) })).max(10),
    })
    .nullable(),
});

export type EntryPayload = z.infer<typeof entrySchema>;

export function projectToFormValues(p: {
  name: string;
  url: string | null;
  description: string | null;
  target_audience: string | null;
  business_model: ProjectFormValues["business_model"];
  stage: ProjectFormValues["stage"];
  primary_goal: ProjectFormValues["primary_goal"];
  monthly_budget: string | null;
  weekly_hours: number | null;
  focus_metric: string;
  activation_label: string;
  activation_event: string | null;
  core_action_label: string;
  core_action_event: string | null;
  has_search_console: boolean;
  uses_semrush: boolean;
  competitors: string[];
}): ProjectFormValues {
  return {
    name: p.name,
    url: p.url ?? "",
    description: p.description ?? "",
    target_audience: p.target_audience ?? "",
    business_model: p.business_model,
    stage: p.stage,
    primary_goal: p.primary_goal,
    monthly_budget: (MONTHLY_BUDGETS as readonly string[]).includes(p.monthly_budget ?? "")
      ? (p.monthly_budget as ProjectFormValues["monthly_budget"])
      : "<$100",
    weekly_hours: p.weekly_hours === null ? "" : String(p.weekly_hours),
    focus_metric: p.focus_metric,
    activation_label: p.activation_label,
    activation_event: p.activation_event ?? "",
    core_action_label: p.core_action_label,
    core_action_event: p.core_action_event ?? "",
    has_search_console: p.has_search_console,
    uses_semrush: p.uses_semrush,
    competitors: p.competitors.join(", "),
  };
}
