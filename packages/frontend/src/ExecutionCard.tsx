import { useState } from "react";
import type { Execution, ExecutionEval } from "./types";

const STATUS_CONFIG = {
  success: { label: "Success", color: "#22c55e" },
  in_progress: { label: "In Progress", color: "#3b82f6" },
  failure: { label: "Failed", color: "#ef4444" },
} as const;

export function ExecutionCard({ execution }: { execution: Execution }) {
  const [expanded, setExpanded] = useState(
    execution.status === "in_progress",
  );
  const status = STATUS_CONFIG[execution.status];

  return (
    <div
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: "16px 20px",
        marginBottom: 12,
        background: "#fff",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: status.color,
              display: "inline-block",
            }}
          />
          <span style={{ fontSize: 13, color: "#6b7280" }}>
            {status.label}
          </span>
          <span style={{ fontSize: 13, color: "#9ca3af" }}>
            &middot; {formatDuration(execution.durationMs)}
          </span>
          {execution.eval && <EvalBadge eval={execution.eval} />}
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 18,
            color: "#9ca3af",
            padding: "0 4px",
          }}
        >
          {expanded ? "\u2212" : "+"}
        </button>
      </div>

      <div style={{ marginTop: 8, fontSize: 14, color: "#1f2937" }}>
        {execution.input}
      </div>

      {expanded && (
        <div style={{ marginTop: 16 }}>
          {execution.steps.length > 0 && (
            <>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#6b7280",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Execution Steps
              </div>
              {execution.steps.map((step, i) => (
                <div
                  key={i}
                  style={{
                    borderLeft: "3px solid #e5e7eb",
                    padding: "8px 12px",
                    marginBottom: 6,
                    background: "#f9fafb",
                    borderRadius: "0 4px 4px 0",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      {step.source === "mcp" && (
                        <span
                          style={{
                            fontSize: 10,
                            padding: "1px 5px",
                            background: "#e0f2fe",
                            color: "#0369a1",
                            borderRadius: 3,
                            fontWeight: 600,
                          }}
                        >
                          MCP
                        </span>
                      )}
                      <span style={{ fontWeight: 500, fontSize: 13 }}>
                        {step.name}
                      </span>
                    </span>
                    <span style={{ fontSize: 12, color: "#9ca3af" }}>
                      {formatDuration(step.durationMs)}
                    </span>
                  </div>
                  {step.result && (
                    <div
                      style={{
                        fontSize: 12,
                        color: "#6b7280",
                        marginTop: 2,
                      }}
                    >
                      {step.result}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {execution.response && (
            <pre
              style={{
                marginTop: 12,
                background: "#f9fafb",
                padding: 12,
                borderRadius: 4,
                whiteSpace: "pre-wrap",
                fontSize: 12,
                color: "#374151",
                maxHeight: 200,
                overflow: "auto",
              }}
            >
              {execution.response}
            </pre>
          )}

          {execution.files.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {execution.files.map((f) => (
                <a
                  key={f.url}
                  href={f.url}
                  download
                  style={{
                    display: "inline-block",
                    marginRight: 12,
                    fontSize: 13,
                    color: "#3b82f6",
                  }}
                >
                  {f.name}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function EvalBadge({ eval: ev }: { eval: ExecutionEval }) {
  if (ev.status === "in_progress") {
    return (
      <span style={{ fontSize: 11, color: "#9ca3af", marginLeft: 4 }}>
        &middot; Evaluating...
      </span>
    );
  }
  if (ev.status === "failed") {
    return (
      <span style={{ fontSize: 11, color: "#ef4444", marginLeft: 4 }}>
        &middot; Eval failed
      </span>
    );
  }
  const score = ev.score ?? 0;
  const color = score >= 0.8 ? "#22c55e" : score >= 0.5 ? "#f59e0b" : "#ef4444";
  return (
    <span
      title={ev.reasoning}
      style={{
        fontSize: 11,
        marginLeft: 4,
        color: "#6b7280",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        cursor: ev.reasoning ? "help" : undefined,
      }}
    >
      &middot;
      <span
        style={{
          background: color,
          color: "#fff",
          padding: "1px 6px",
          borderRadius: 10,
          fontWeight: 600,
          fontSize: 10,
        }}
      >
        {score.toFixed(1)}
      </span>
    </span>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
