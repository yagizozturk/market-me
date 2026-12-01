import type { Report } from "@/lib/ai/schema";
import type { ActionStatus } from "@/lib/types";

const VERDICT: Record<string, string> = { worked: "Worked", no_effect: "No effect", unclear: "Unclear", not_done: "Not done" };

export function reportToMarkdown(r: Report, status: Record<string, ActionStatus> = {}, title = "AI growth report"): string {
  const lines: string[] = [`# ${title}`, "", `**${r.headline}**`, "", r.summary, "", "## Health scores", ""];
  for (const [area, s] of Object.entries(r.healthScores)) {
    lines.push(`- **${area[0].toUpperCase()}${area.slice(1)}: ${s.score}/100** — ${s.reason}`);
  }
  lines.push("", "## Action plan", "");
  r.actionPlan.forEach((a, i) => {
    const st = status[String(i)] ?? "todo";
    lines.push(`### ${i + 1}. ${a.title} ${st === "done" ? "✅" : st === "skipped" ? "⏭️" : ""}`.trim());
    lines.push("", `${a.why}`, "", `Effort: ${a.effort} · Impact: ${a.expectedImpact} · Timeframe: ${a.timeframe}`, "");
    a.steps.forEach((s) => lines.push(`- [${st === "done" ? "x" : " "}] ${s}`));
    lines.push("");
  });
  if (r.whatsWorking.length) {
    lines.push("## What's working", "");
    r.whatsWorking.forEach((w) => lines.push(`- **${w.title}** — ${w.detail} _(${w.evidence.join("; ")})_`));
    lines.push("");
  }
  if (r.problems.length) {
    lines.push("## Problems", "");
    r.problems.forEach((p) => {
      lines.push(`- **${p.title}** (confidence: ${p.confidence}) — ${p.detail}`);
      p.likelyCauses.forEach((c) => lines.push(`  - Likely cause: ${c}`));
      lines.push(`  - Evidence: ${p.evidence.join("; ")}`);
    });
    lines.push("");
  }
  if (r.experimentsToRun.length) {
    lines.push("## Experiments to run", "");
    r.experimentsToRun.forEach((e) =>
      lines.push(`- **${e.hypothesis}** — Test: ${e.test}. Metric: ${e.metric}. Success: ${e.successCriteria}.`),
    );
    lines.push("");
  }
  if (r.previousActionsReview.length) {
    lines.push("## Previous actions", "");
    r.previousActionsReview.forEach((p) => lines.push(`- ${p.action}: **${VERDICT[p.verdict] ?? p.verdict}** — ${p.evidence}`));
    lines.push("");
  }
  if (r.dataGaps.length) {
    lines.push("## Data gaps", "", ...r.dataGaps.map((d) => `- ${d}`), "");
  }
  if (r.questionsForYou.length) {
    lines.push("## Questions for you", "", ...r.questionsForYou.map((q) => `- ${q}`), "");
  }
  return lines.join("\n");
}
