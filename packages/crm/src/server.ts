import Fastify from "fastify";
import { registerRoutes } from "./routes.js";
import { registerMcp } from "./mcp.js";

const app = Fastify({ logger: true });

await registerRoutes(app);
await registerMcp(app);

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
console.log(`CRM server listening on http://localhost:${port}`);
