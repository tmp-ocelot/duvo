import { useState, useEffect } from "react";
import type { McpCatalogEntry, ConnectedMcp } from "./types";

export function McpPanel() {
  const [available, setAvailable] = useState<McpCatalogEntry[]>([]);
  const [connected, setConnected] = useState<ConnectedMcp[]>([]);
  const [loading, setLoading] = useState<string | null>(null);

  async function fetchState() {
    const [avail, conn] = await Promise.all([
      fetch("/api/mcps/available").then((r) => r.json()),
      fetch("/api/mcps/connected").then((r) => r.json()),
    ]);
    setAvailable(avail);
    setConnected(conn);
  }

  useEffect(() => {
    fetchState();
  }, []);

  const connectedIds = new Set(connected.map((c) => c.id));

  async function handleToggle(id: string) {
    setLoading(id);
    const action = connectedIds.has(id) ? "disconnect" : "connect";
    await fetch(`/api/mcps/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await fetchState();
    setLoading(null);
  }

  if (available.length === 0) return null;

  return (
    <div style={{ marginBottom: 28 }}>
      <h3 style={{ marginBottom: 8 }}>MCP Connections</h3>
      {available.map((mcp) => {
        const isConnected = connectedIds.has(mcp.id);
        const conn = connected.find((c) => c.id === mcp.id);
        const isLoading = loading === mcp.id;

        return (
          <div
            key={mcp.id}
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 8,
              padding: "12px 16px",
              marginBottom: 8,
              background: isConnected ? "#f0fdf4" : "#fff",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <span style={{ fontWeight: 500, fontSize: 14 }}>
                  {mcp.name}
                </span>
                <span
                  style={{ fontSize: 12, color: "#6b7280", marginLeft: 8 }}
                >
                  {mcp.description}
                </span>
              </div>
              <button
                onClick={() => handleToggle(mcp.id)}
                disabled={isLoading}
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  border: "1px solid #d1d5db",
                  borderRadius: 4,
                  cursor: isLoading ? "default" : "pointer",
                  background: isConnected ? "#fff" : "#374151",
                  color: isConnected ? "#374151" : "#fff",
                }}
              >
                {isLoading
                  ? "..."
                  : isConnected
                    ? "Disconnect"
                    : "Connect"}
              </button>
            </div>
            {isConnected && conn && conn.tools.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  display: "flex",
                  gap: 6,
                  flexWrap: "wrap",
                }}
              >
                {conn.tools.map((t) => (
                  <span
                    key={t.name}
                    style={{
                      fontSize: 11,
                      padding: "2px 8px",
                      background: "#e0f2fe",
                      color: "#0369a1",
                      borderRadius: 10,
                    }}
                  >
                    {t.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
