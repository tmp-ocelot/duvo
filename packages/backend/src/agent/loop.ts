import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Execution, ExecutionStep } from "./execution.js";
import { callMcpTool } from "./mcp-registry.js";
import { runEval } from "./eval.js";

const client = new Anthropic();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const OUTPUTS_DIR = path.resolve(__dirname, "../../outputs");

export async function runAgent(execution: Execution): Promise<void> {
  const startedAt = Date.now();

  try {
    const session = await client.beta.sessions.create({
      agent: process.env.AGENT_ID!,
      environment_id: process.env.ENVIRONMENT_ID!,
    });

    const stream = await client.beta.sessions.events.stream(session.id);

    await client.beta.sessions.events.send(session.id, {
      events: [
        {
          type: "user.message",
          content: [{ type: "text", text: execution.input }],
        },
      ],
    });

    const pendingSteps = new Map<
      string,
      { name: string; startedAt: number; source?: "builtin" | "mcp" }
    >();

    function completeStep(
      toolUseId: string,
      content?: Array<{ type: string; text?: string }>,
      source?: "builtin" | "mcp",
    ) {
      const pending = pendingSteps.get(toolUseId);
      const step: ExecutionStep = {
        name: pending?.name ?? "unknown",
        result: extractResultText(content),
        durationMs: pending ? Date.now() - pending.startedAt : 0,
        source: source ?? pending?.source ?? "builtin",
      };
      execution.steps.push(step);
      execution.durationMs = Date.now() - startedAt;
      if (pending) pendingSteps.delete(toolUseId);
    }

    for await (const event of stream) {
      if (
        event.type === "agent.tool_use" ||
        event.type === "agent.mcp_tool_use"
      ) {
        pendingSteps.set(event.id, {
          name: event.name,
          startedAt: Date.now(),
          source: "builtin",
        });
      } else if (event.type === "agent.custom_tool_use") {
        // MCP tool proxy: execute locally and send result back
        const stepStart = Date.now();
        let resultText: string;
        let isError = false;

        try {
          resultText = await callMcpTool(
            event.name,
            event.input as Record<string, unknown>,
          );
        } catch (err) {
          resultText = err instanceof Error ? err.message : "Tool call failed";
          isError = true;
        }

        await client.beta.sessions.events.send(session.id, {
          events: [
            {
              type: "user.custom_tool_result",
              custom_tool_use_id: event.id,
              content: [{ type: "text", text: resultText }],
              is_error: isError,
            },
          ],
        });

        const truncated =
          resultText.length > 200
            ? resultText.slice(0, 200) + "..."
            : resultText;
        execution.steps.push({
          name: event.name,
          result: truncated,
          durationMs: Date.now() - stepStart,
          source: "mcp",
        });
        execution.durationMs = Date.now() - startedAt;
      } else if (event.type === "agent.tool_result") {
        completeStep(event.tool_use_id, event.content);
      } else if (event.type === "agent.mcp_tool_result") {
        completeStep(event.mcp_tool_use_id, event.content);
      } else if (event.type === "agent.message") {
        for (const block of event.content) {
          if (block.type === "text") {
            execution.response += block.text;
          }
        }
      } else if (event.type === "session.status_terminated") {
        break;
      } else if (event.type === "session.status_idle") {
        if (event.stop_reason.type === "requires_action") continue;
        break;
      }
    }

    execution.files = await downloadSessionFiles(session.id);
    execution.status = "success";
    execution.durationMs = Date.now() - startedAt;

    // Fire-and-forget eval — does not block returning results
    runEval(execution).catch(() => {});

    await client.beta.sessions.archive(session.id).catch(() => {});
  } catch (err) {
    execution.status = "failure";
    execution.durationMs = Date.now() - startedAt;
    execution.response =
      err instanceof Error ? err.message : "Unknown error";
  }
}

function extractResultText(
  content?: Array<{ type: string; text?: string }>,
): string {
  if (!content) return "";
  const texts = content
    .filter((b) => b.type === "text" && b.text)
    .map((b) => b.text!);
  const joined = texts.join("\n");
  return joined.length > 200 ? joined.slice(0, 200) + "..." : joined;
}

async function downloadSessionFiles(
  sessionId: string,
): Promise<Array<{ name: string; url: string }>> {
  await fs.promises.mkdir(OUTPUTS_DIR, { recursive: true });

  let listing = await client.beta.files.list({
    scope_id: sessionId,
    betas: ["managed-agents-2026-04-01"],
  });

  if (listing.data.length === 0) {
    await new Promise((r) => setTimeout(r, 2000));
    listing = await client.beta.files.list({
      scope_id: sessionId,
      betas: ["managed-agents-2026-04-01"],
    });
  }

  const files: Array<{ name: string; url: string }> = [];

  for (const f of listing.data) {
    const safeName = path.basename(f.filename);
    if (!safeName || safeName === "." || safeName === "..") continue;

    const resp = await client.beta.files.download(f.id);
    const buffer = Buffer.from(await resp.arrayBuffer());
    await fs.promises.writeFile(path.join(OUTPUTS_DIR, safeName), buffer);
    files.push({ name: safeName, url: `/api/downloads/${safeName}` });
  }

  return files;
}
