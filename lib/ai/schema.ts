import { z } from "zod";

const evidence = z.array(z.string()).describe('Concrete data points backing this claim, e.g. "Activation rate 33% (threshold 40%)".');

const healthScore = z.object({
  score: z.number().describe("0–100"),
  reason: z.string(),
});

export const reportSchema = z.object({
  headline: z.string().describe("One sentence: the single most important takeaway."),
  summary: z.string().describe("3–5 sentences on the overall state of growth."),
  healthScores: z.object({
    acquisition: healthScore,
    activation: healthScore,
    retention: healthScore,
    seo: healthScore,
  }),
  whatsWorking: z.array(z.object({ title: z.string(), detail: z.string(), evidence })),
  problems: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      likelyCauses: z.array(z.string()),
      confidence: z.enum(["low", "medium", "high"]),
      evidence,
    }),
  ),
  actionPlan: z
    .array(
      z.object({
        priority: z.number().describe("1 = most important"),
        title: z.string(),
        why: z.string(),
        steps: z.array(z.string()),
        effort: z.enum(["S", "M", "L"]),
        expectedImpact: z.string(),
        timeframe: z.string(),
      }),
    )
    .describe("At most 5 actions that fit the founder's weekly hours."),
  experimentsToRun: z.array(
    z.object({
      hypothesis: z.string(),
      test: z.string(),
      metric: z.string(),
      successCriteria: z.string(),
    }),
  ),
  previousActionsReview: z.array(
    z.object({
      action: z.string(),
      verdict: z.enum(["worked", "no_effect", "unclear", "not_done"]),
      evidence: z.string(),
    }),
  ),
  dataGaps: z.array(z.string()),
  questionsForYou: z.array(z.string()),
});

export type Report = z.infer<typeof reportSchema>;
export type ReportAction = Report["actionPlan"][number];

/** Clamp scores and cap the action plan after validation. */
export function normalizeReport(r: Report): Report {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  return {
    ...r,
    healthScores: {
      acquisition: { ...r.healthScores.acquisition, score: clamp(r.healthScores.acquisition.score) },
      activation: { ...r.healthScores.activation, score: clamp(r.healthScores.activation.score) },
      retention: { ...r.healthScores.retention, score: clamp(r.healthScores.retention.score) },
      seo: { ...r.healthScores.seo, score: clamp(r.healthScores.seo.score) },
    },
    actionPlan: [...r.actionPlan].sort((a, b) => a.priority - b.priority).slice(0, 5),
  };
}

type JsonSchema = { [key: string]: unknown };

/** JSON Schema for the report tool, in the shape strict tool use expects. */
export function reportJsonSchema(): JsonSchema {
  const raw = z.toJSONSchema(reportSchema) as JsonSchema;
  const strip = new Set(["$schema", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minItems", "maxItems", "minLength", "maxLength", "pattern", "format"]);
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const out: JsonSchema = {};
    for (const [k, v] of Object.entries(node as JsonSchema)) {
      if (strip.has(k)) continue;
      out[k] = k === "properties" ? Object.fromEntries(Object.entries(v as JsonSchema).map(([pk, pv]) => [pk, walk(pv)])) : walk(v);
    }
    if (out.type === "object" && out.properties) {
      out.additionalProperties = false;
      out.required = Object.keys(out.properties as JsonSchema);
    }
    return out;
  };
  return walk(raw) as JsonSchema;
}
