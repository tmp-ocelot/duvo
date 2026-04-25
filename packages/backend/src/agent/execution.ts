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

let nextId = 1;
const store = new Map<string, Execution>();

export function createExecution(input: string): Execution {
  const id = `exec_${nextId++}`;
  const execution: Execution = {
    id,
    input,
    status: "in_progress",
    durationMs: 0,
    steps: [],
    response: "",
    files: [],
  };
  store.set(id, execution);
  return execution;
}

export function getExecution(id: string): Execution | undefined {
  return store.get(id);
}

export function listExecutions(): Execution[] {
  return [...store.values()].reverse();
}
