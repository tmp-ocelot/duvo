import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import Anthropic from "@anthropic-ai/sdk";

export interface McpCatalogEntry {
  id: string;
  name: string;
  url: string;
  description: string;
}

export interface McpToolInfo {
  name: string;
  description: string;
}

export interface ConnectedMcp {
  id: string;
  name: string;
  url: string;
  tools: McpToolInfo[];
  client: Client;
}

// Hardcoded catalog of available MCPs
const CATALOG: McpCatalogEntry[] = [
  {
    id: "crm",
    name: "Duvo CRM",
    url: "http://localhost:3001/mcp",
    description: "Contact management — list and add contacts",
  },
];

const connections = new Map<string, ConnectedMcp>();
const anthropic = new Anthropic();

export function getAvailableMcps(): McpCatalogEntry[] {
  return CATALOG;
}

export function getConnectedMcps(): Omit<ConnectedMcp, "client">[] {
  return [...connections.values()].map(({ client: _, ...rest }) => rest);
}

export async function connectMcp(id: string): Promise<ConnectedMcp> {
  if (connections.has(id)) return stripClient(connections.get(id)!) as ConnectedMcp;

  const entry = CATALOG.find((e) => e.id === id);
  if (!entry) throw new Error(`Unknown MCP: ${id}`);

  const transport = new StreamableHTTPClientTransport(new URL(entry.url));
  const client = new Client({ name: "duvo-backend", version: "0.1.0" });
  await client.connect(transport);

  const { tools } = await client.listTools();
  const toolInfos: McpToolInfo[] = tools.map((t) => ({
    name: t.name,
    description: t.description ?? "",
  }));

  const conn: ConnectedMcp = {
    id: entry.id,
    name: entry.name,
    url: entry.url,
    tools: toolInfos,
    client,
  };
  connections.set(id, conn);

  await syncAgentTools();
  return conn;
}

export async function disconnectMcp(id: string): Promise<void> {
  const conn = connections.get(id);
  if (!conn) return;

  await conn.client.close().catch(() => {});
  connections.delete(id);
  await syncAgentTools();
}

/** Route a custom tool call to the right MCP server. Returns the text result. */
export async function callMcpTool(
  prefixedName: string,
  input: Record<string, unknown>,
): Promise<string> {
  const sep = prefixedName.indexOf("__");
  if (sep === -1) throw new Error(`Not an MCP tool: ${prefixedName}`);

  const mcpId = prefixedName.slice(0, sep);
  const toolName = prefixedName.slice(sep + 2);

  const conn = connections.get(mcpId);
  if (!conn) throw new Error(`MCP not connected: ${mcpId}`);

  const result = await conn.client.callTool({ name: toolName, arguments: input });
  const texts = (result.content as Array<{ type: string; text?: string }>)
    .filter((b) => b.type === "text" && b.text)
    .map((b) => b.text!);
  return texts.join("\n");
}

export function isMcpTool(name: string): boolean {
  return name.includes("__") && connections.has(name.slice(0, name.indexOf("__")));
}

/** Update the managed agent's tools to include custom tool proxies for all connected MCPs. */
async function syncAgentTools(): Promise<void> {
  const agentId = process.env.AGENT_ID;
  if (!agentId) return;

  // Get current version for optimistic concurrency
  const agent = await anthropic.beta.agents.retrieve(agentId);

  const customTools: Array<{
    type: "custom";
    name: string;
    description: string;
    input_schema: { properties?: Record<string, unknown> | null };
  }> = [];

  for (const conn of connections.values()) {
    const { tools: mcpTools } = await conn.client.listTools();
    for (const t of mcpTools) {
      customTools.push({
        type: "custom",
        name: `${conn.id}__${t.name}`,
        description: `[${conn.name}] ${t.description ?? t.name}`,
        input_schema: (t.inputSchema as { properties?: Record<string, unknown> | null }) ?? {
          properties: {},
        },
      });
    }
  }

  await anthropic.beta.agents.update(agentId, {
    version: agent.version,
    tools: [
      { type: "agent_toolset_20260401", default_config: { enabled: true } },
      ...customTools,
    ],
  });
}

function stripClient({ client: _, ...rest }: ConnectedMcp) {
  return rest;
}
