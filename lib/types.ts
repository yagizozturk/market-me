export const BUSINESS_MODELS = ["free", "freemium", "subscription", "one-time", "ads", "ecommerce"] as const;
export const STAGES = ["pre-launch", "launched", "early", "growing", "scaling"] as const;
export const PRIMARY_GOALS = ["signups", "activation", "retention", "first-revenue", "revenue"] as const;
export const MONTHLY_BUDGETS = ["$0", "<$100", "$100-500", "$500-2,000", "$2,000+"] as const;

export type BusinessModel = (typeof BUSINESS_MODELS)[number];
export type Stage = (typeof STAGES)[number];
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];

export type Period = "day" | "week" | "month";

export interface Project {
  id: string;
  user_id: string;
  name: string;
  url: string | null;
  description: string | null;
  target_audience: string | null;
  business_model: BusinessModel;
  stage: Stage;
  primary_goal: PrimaryGoal;
  monthly_budget: string | null;
  weekly_hours: number | null;
  focus_metric: string;
  activation_label: string;
  core_action_label: string;
  activation_event: string | null;
  core_action_event: string | null;
  has_search_console: boolean;
  uses_semrush: boolean;
  competitors: string[];
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  is_premium: boolean;
  ai_reports_used: number;
  created_at: string;
}

export type ListRow = Record<string, string | number>;

export interface MetricRow {
  period: Period;
  date: string; // YYYY-MM-DD
  key: string;
  competitor: string | null;
  value: number | null;
  list_value: ListRow[] | null;
}

export interface NoteAction {
  channel: string;
  description: string;
}

export interface Note {
  id?: string;
  project_id?: string;
  date: string;
  text: string;
  actions: NoteAction[];
}

export type ReportStatus = "running" | "done" | "failed";
export type ActionStatus = "todo" | "done" | "skipped";

export interface AiReportRow {
  id: string;
  project_id: string;
  status: ReportStatus;
  period_end: string;
  output: unknown;
  action_status: Record<string, ActionStatus>;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  error: string | null;
  created_at: string;
}
