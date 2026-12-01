"use client";

import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { createProject, updateProject } from "@/lib/actions/projects";
import { FOCUS_METRIC_OPTIONS } from "@/lib/metrics/catalog";
import { DEFAULT_PROJECT_FORM, projectFormSchema, type ProjectFormValues } from "@/lib/schemas";
import { BUSINESS_MODELS, MONTHLY_BUDGETS, PRIMARY_GOALS, STAGES } from "@/lib/types";

const option = (value: string, label: string) => ({ value, label });

const BUSINESS_MODEL_OPTIONS = BUSINESS_MODELS.map((v) =>
  option(v, { free: "Free", freemium: "Freemium", subscription: "Subscription", "one-time": "One-time purchase", ads: "Ads", ecommerce: "E-commerce" }[v]),
);
const STAGE_OPTIONS = STAGES.map((v) =>
  option(v, { "pre-launch": "Pre-launch", launched: "Just launched", early: "Early traction", growing: "Growing", scaling: "Scaling" }[v]),
);
const GOAL_OPTIONS = PRIMARY_GOALS.map((v) =>
  option(v, { signups: "More signups", activation: "Better activation", retention: "Better retention", "first-revenue": "First revenue", revenue: "More revenue" }[v]),
);
const BUDGET_OPTIONS = MONTHLY_BUDGETS.map((v) => option(v, v));
const FOCUS_OPTIONS = FOCUS_METRIC_OPTIONS.map((o) => option(o.key, o.label));
const YES_NO = [option("yes", "Yes"), option("no", "No")];

function SelectField({
  value,
  onChange,
  options,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => v !== null && onChange(String(v))} items={options}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ProjectForm({
  projectId,
  defaultValues,
  submitLabel = "Create project",
  onDone,
}: {
  projectId?: string;
  defaultValues?: ProjectFormValues;
  submitLabel?: string;
  onDone?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: defaultValues ?? DEFAULT_PROJECT_FORM,
  });

  function onSubmit(values: ProjectFormValues) {
    startTransition(async () => {
      if (projectId) {
        const res = await updateProject(projectId, values);
        if (res && "error" in res) toast.error(res.error);
        else {
          toast.success("Project saved");
          onDone?.();
        }
      } else {
        const res = await createProject(values);
        if (res?.error) toast.error(res.error);
      }
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <Section title="Basics" description="What you're building and for whom. The AI report uses this to tailor advice.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="My product" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website</FormLabel>
                  <FormControl>
                    <Input placeholder="https://example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea rows={2} placeholder="One or two sentences about what the product does." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="target_audience"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Target audience</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Freelance designers who invoice monthly" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Separator />

        <Section title="Business" description="Stage, goal and resources decide which advice makes sense right now.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="business_model"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Business model</FormLabel>
                  <SelectField value={field.value} onChange={field.onChange} options={BUSINESS_MODEL_OPTIONS} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="stage"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stage</FormLabel>
                  <SelectField value={field.value} onChange={field.onChange} options={STAGE_OPTIONS} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="primary_goal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Primary goal</FormLabel>
                  <SelectField value={field.value} onChange={field.onChange} options={GOAL_OPTIONS} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="monthly_budget"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monthly marketing budget</FormLabel>
                  <SelectField value={field.value} onChange={field.onChange} options={BUDGET_OPTIONS} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="weekly_hours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hours per week for growth</FormLabel>
                  <FormControl>
                    <Input inputMode="numeric" placeholder="5" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="focus_metric"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Focus metric</FormLabel>
                  <SelectField value={field.value} onChange={field.onChange} options={FOCUS_OPTIONS} />
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </Section>

        <Separator />

        <Section
          title="Your funnel"
          description="Name the moments that matter in your product and the GA4 events that track them."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="activation_label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Activation (first value)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. first invoice sent" {...field} />
                  </FormControl>
                  <FormDescription>The first moment a new user gets real value.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="activation_event"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Activation GA4 event</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. invoice_sent" className="font-mono" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="core_action_label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Core action (habit)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. invoice paid" {...field} />
                  </FormControl>
                  <FormDescription>The repeated action your product exists for.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="core_action_event"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Core action GA4 event</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. invoice_paid" className="font-mono" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </Section>

        <Separator />

        <Section title="Data sources" description="Turns Search Console and Semrush fields and checks on or off.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="has_search_console"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Google Search Console connected?</FormLabel>
                  <SelectField value={field.value ? "yes" : "no"} onChange={(v) => field.onChange(v === "yes")} options={YES_NO} />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="uses_semrush"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Do you use Semrush?</FormLabel>
                  <SelectField value={field.value ? "yes" : "no"} onChange={(v) => field.onChange(v === "yes")} options={YES_NO} />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="competitors"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Competitors</FormLabel>
                <FormControl>
                  <Input placeholder="competitor1.com, competitor2.com" {...field} />
                </FormControl>
                <FormDescription>Up to 3 domains, comma separated. Used for monthly Semrush comparisons.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
