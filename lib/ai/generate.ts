import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import type { ReportContext } from "@/lib/ai/context";
import { MOCK_REPORT } from "@/lib/ai/mock";
import { REPORT_TOOL_NAME, SYSTEM_PROMPT, userMessage } from "@/lib/ai/prompt";
import { normalizeReport, reportJsonSchema, reportSchema, type Report } from "@/lib/ai/schema";

export interface GenerationResult {
  output: Report;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export function aiModel() {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

export async function generateReportOutput(context: ReportContext): Promise<GenerationResult> {
  if (process.env.AI_MOCK === "true") {
    return { output: MOCK_REPORT, model: "mock", inputTokens: 0, outputTokens: 0 };
  }

  const client = new Anthropic();
  const model = aiModel();

  // The current models don't accept a forced tool_choice, so the tool is offered with
  // tool_choice "auto" + strict schema and the prompt asks for exactly one call.
  // Streaming avoids HTTP timeouts on long outputs; we only need the final message.
  const message = await client.beta.messages
    .stream({
      model,
      max_tokens: 32000,
      // If the model declines for policy reasons, let the API retry on its default fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      tools: [
        {
          name: REPORT_TOOL_NAME,
          description: "Submit the structured growth report. Call this exactly once with the complete report.",
          strict: true,
          input_schema: reportJsonSchema() as Anthropic.Beta.BetaTool.InputSchema,
        },
      ],
      tool_choice: { type: "auto" },
      messages: [{ role: "user", content: userMessage(JSON.stringify(context)) }],
    })
    .finalMessage();

  if (message.stop_reason === "refusal") {
    throw new Error("The model declined to generate this report.");
  }
  if (message.stop_reason === "max_tokens") {
    throw new Error("The report was cut off (max tokens reached). Please try again.");
  }

  const toolUse = message.content.find((b) => b.type === "tool_use" && b.name === REPORT_TOOL_NAME);
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("The model did not return a structured report. Please try again.");
  }

  const parsed = reportSchema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new Error(`The report did not match the expected format: ${parsed.error.issues[0]?.message ?? "unknown error"}`);
  }

  const usage = message.usage;
  return {
    output: normalizeReport(parsed.data),
    model: message.model,
    inputTokens: (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
    outputTokens: usage.output_tokens ?? 0,
  };
}
