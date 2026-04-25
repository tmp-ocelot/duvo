import type { FastifyPluginAsync } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { runAgent, OUTPUTS_DIR } from "./loop.js";
import {
  createExecution,
  getExecution,
  listExecutions,
} from "./execution.js";
import {
  getAvailableMcps,
  getConnectedMcps,
  connectMcp,
  disconnectMcp,
} from "./mcp-registry.js";

const agentPlugin: FastifyPluginAsync = async (app) => {
  // --- Agent execution routes ---

  app.post<{ Body: { instruction: string } }>(
    "/agent/run",
    async (req, reply) => {
      const { instruction } = req.body ?? {};

      if (!instruction || typeof instruction !== "string") {
        return reply.status(400).send({ error: "instruction is required" });
      }

      const execution = createExecution(instruction);
      runAgent(execution).catch((err) => req.log.error(err));

      return reply.status(201).send({ id: execution.id });
    },
  );

  app.get("/executions", async () => listExecutions());

  app.get<{ Params: { id: string } }>(
    "/executions/:id",
    async (req, reply) => {
      const execution = getExecution(req.params.id);
      if (!execution) {
        return reply.status(404).send({ error: "Execution not found" });
      }
      return execution;
    },
  );

  app.get<{ Params: { filename: string } }>(
    "/downloads/:filename",
    async (req, reply) => {
      const safeName = path.basename(req.params.filename);
      const filePath = path.join(OUTPUTS_DIR, safeName);

      try {
        const content = await fs.promises.readFile(filePath);
        return reply
          .header(
            "Content-Disposition",
            `attachment; filename="${safeName}"`,
          )
          .send(content);
      } catch {
        return reply.status(404).send({ error: "File not found" });
      }
    },
  );

  // --- MCP connection routes ---

  app.get("/mcps/available", async () => getAvailableMcps());

  app.get("/mcps/connected", async () => getConnectedMcps());

  app.post<{ Body: { id: string } }>(
    "/mcps/connect",
    async (req, reply) => {
      const { id } = req.body ?? {};
      if (!id) {
        return reply.status(400).send({ error: "id is required" });
      }

      try {
        const conn = await connectMcp(id);
        return { id: conn.id, name: conn.name, tools: conn.tools };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Connection failed";
        return reply.status(502).send({ error: msg });
      }
    },
  );

  app.post<{ Body: { id: string } }>(
    "/mcps/disconnect",
    async (req, reply) => {
      const { id } = req.body ?? {};
      if (!id) {
        return reply.status(400).send({ error: "id is required" });
      }

      await disconnectMcp(id);
      return { ok: true };
    },
  );
};

export default agentPlugin;
