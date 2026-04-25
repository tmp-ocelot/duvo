import Fastify from "fastify";
import agentPlugin from "./agent/plugin.js";

const app = Fastify({ logger: true });

app.get("/health", async () => ({ status: "ok" }));
app.register(agentPlugin);

app.listen({ port: 5001 }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
});
