import Anthropic from "@anthropic-ai/sdk";
import type { Execution } from "./execution.js";

const client = new Anthropic();

const SYSTEM = `You are observing an end-to-end run of an agentic execution run. Your task is to evaluate if the agent did its job well.

Assign a score from 0 to 1:
- 0 — agent did not complete the task at hand as instructed
- 0.5 — agent partially completed the task
- 1 — agent completed the task as instructed

Respond with ONLY valid JSON: {"score": <number>, "reasoning": "<one sentence>"}`;

export async function runEval(execution: Execution): Promise<void> {
  execution.eval = { status: "in_progress" };

  try {
    const context = buildEvalContext(execution);

    const response = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 256,
      system: SYSTEM,
      messages: [{ role: "user", content: context }],
    });

    const text = response.content.find(
      (b): b is Anthropic.TextBlock => b.type === "text",
    )?.text ?? "";

    const parsed = JSON.parse(text);
    execution.eval = {
      status: "complete",
      score: Number(parsed.score),
      reasoning: String(parsed.reasoning),
    };
  } catch {
    execution.eval = { status: "failed" };
  }
}

function buildEvalContext(execution: Execution): string {
  const parts: string[] = [];

  parts.push(`## User instruction\n${execution.input}`);

  if (execution.steps.length > 0) {
    parts.push(
      `## Execution steps\n` +
        execution.steps
          .map(
            (s) =>
              `- ${s.source === "mcp" ? "[MCP] " : ""}${s.name} (${s.durationMs}ms)${s.result ? `: ${s.result}` : ""}`,
          )
          .join("\n"),
    );
  }

  parts.push(`## Agent response\n${execution.response}`);

  if (execution.files.length > 0) {
    parts.push(
      `## Output files\n` +
        execution.files.map((f) => `- ${f.name}`).join("\n"),
    );
  }

  return parts.join("\n\n");
}
