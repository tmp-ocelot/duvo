export interface ExecutionStep {
  name: string;
  result: string;
  durationMs: number;
  source?: "builtin" | "mcp";
}

export interface ExecutionEval {
  status: "in_progress" | "complete" | "failed";
  score?: number;
  reasoning?: string;
}

export interface Execution {
  id: string;
  input: string;
  status: "in_progress" | "success" | "failure";
  durationMs: number;
  steps: ExecutionStep[];
  response: string;
  files: Array<{ name: string; url: string }>;
  eval?: ExecutionEval;
}

export interface McpCatalogEntry {
  id: string;
  name: string;
  url: string;
  description: string;
}

export interface ConnectedMcp {
  id: string;
  name: string;
  tools: Array<{ name: string; description: string }>;
}
