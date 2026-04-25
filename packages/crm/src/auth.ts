import type { FastifyRequest, FastifyReply } from "fastify";

// Hardcoded token for easy local testing. Pass as `Authorization: Bearer test-token`.
const VALID_TOKEN = process.env.CRM_API_TOKEN ?? "test-token";

export async function authHook(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return reply.code(401).send({ error: "Missing bearer token" });
  }
  const token = header.slice(7);
  if (token !== VALID_TOKEN) {
    return reply.code(403).send({ error: "Invalid token" });
  }
}
