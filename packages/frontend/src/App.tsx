import { useState, useEffect } from "react";
import type { Execution } from "./types";
import { ExecutionCard } from "./ExecutionCard";
import { McpPanel } from "./McpPanel";

export function App() {
  const [instruction, setInstruction] = useState("");
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function fetchExecutions() {
    try {
      const res = await fetch("/api/executions");
      if (res.ok) setExecutions(await res.json());
    } catch {
      // silently ignore poll failures
    }
  }

  // Poll while any execution or eval is in progress
  useEffect(() => {
    const needsPolling = executions.some(
      (e) =>
        e.status === "in_progress" ||
        e.eval?.status === "in_progress",
    );
    if (!needsPolling) return;

    const id = setInterval(fetchExecutions, 2000);
    return () => clearInterval(id);
  }, [executions]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!instruction.trim() || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction }),
      });
      if (res.ok) {
        setInstruction("");
        await fetchExecutions();
      }
    } catch {
      // ignore
    } finally {
      setSubmitting(false);
    }
  }

  // Initial load
  useEffect(() => {
    fetchExecutions();
  }, []);

  return (
    <div style={{ maxWidth: 720, margin: "40px auto", padding: "0 20px" }}>
      <h2 style={{ marginBottom: 4 }}>Agentic Automation Platform</h2>
      <p style={{ color: "#6b7280", marginTop: 0, marginBottom: 24 }}>
        Submit instructions to create new agent execution runs
      </p>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: 8, marginBottom: 32 }}
      >
        <input
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Enter agent instructions..."
          style={{
            flex: 1,
            padding: "10px 14px",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            fontSize: 14,
          }}
        />
        <button
          type="submit"
          disabled={submitting || !instruction.trim()}
          style={{
            padding: "10px 20px",
            background: submitting ? "#9ca3af" : "#374151",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: submitting ? "default" : "pointer",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          {submitting ? "..." : "Submit"}
        </button>
      </form>

      <McpPanel />

      {executions.length > 0 && (
        <>
          <h3 style={{ marginBottom: 12 }}>Executions</h3>
          {executions.map((exec) => (
            <ExecutionCard key={exec.id} execution={exec} />
          ))}
        </>
      )}
    </div>
  );
}
