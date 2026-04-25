import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { listContacts, addContact } from "./store.js";

function createMcpServer(): McpServer {
  const mcp = new McpServer({ name: "duvo-crm", version: "0.1.0" });

  mcp.tool("list_contacts", "List all contacts in the CRM", {}, async () => {
    const contacts = listContacts();
    return { content: [{ type: "text", text: JSON.stringify(contacts, null, 2) }] };
  });

  mcp.tool(
    "add_contact",
    "Add a new contact to the CRM",
    { name: z.string(), email: z.string().email() },
    async ({ name, email }) => {
      const contact = addContact(name, email);
      return { content: [{ type: "text", text: JSON.stringify(contact, null, 2) }] };
    }
  );

  return mcp;
}

export async function registerMcp(app: FastifyInstance) {
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  app.post("/mcp", async (request, reply) => {
    const sessionId = request.headers["mcp-session-id"] as string | undefined;

    // Existing session — forward the message
    if (sessionId && sessions.has(sessionId)) {
      const transport = sessions.get(sessionId)!;
      await transport.handleRequest(request.raw, reply.raw, request.body);
      return reply.hijack();
    }

    // New session — spin up a fresh server + transport
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => crypto.randomUUID() });
    const mcp = createMcpServer();
    await mcp.connect(transport);

    transport.onclose = () => {
      if (transport.sessionId) sessions.delete(transport.sessionId);
    };

    await transport.handleRequest(request.raw, reply.raw, request.body);
    if (transport.sessionId) sessions.set(transport.sessionId, transport);
    return reply.hijack();
  });

  app.get("/mcp", async (request, reply) => {
    const sessionId = request.headers["mcp-session-id"] as string | undefined;
    const transport = sessionId ? sessions.get(sessionId) : undefined;
    if (!transport) {
      return reply.code(400).send({ error: "Invalid or missing session ID" });
    }
    await transport.handleRequest(request.raw, reply.raw);
    return reply.hijack();
  });

  app.delete("/mcp", async (request, reply) => {
    const sessionId = request.headers["mcp-session-id"] as string | undefined;
    const transport = sessionId ? sessions.get(sessionId) : undefined;
    if (!transport) {
      return reply.code(400).send({ error: "Invalid or missing session ID" });
    }
    await transport.close();
    sessions.delete(sessionId!);
    return reply.code(204).send();
  });
}
