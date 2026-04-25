import type { FastifyInstance } from "fastify";
import { listContacts, addContact } from "./store.js";
import { authHook } from "./auth.js";

export async function registerRoutes(app: FastifyInstance) {
  // Use register to scope the auth hook to REST routes only
  app.register(async (scoped) => {
    scoped.addHook("onRequest", authHook);

    scoped.get("/contacts", async () => {
      return listContacts();
    });

    scoped.post<{ Body: { name: string; email: string } }>(
      "/contacts",
      async (request, reply) => {
        const { name, email } = request.body;
        if (!name || !email) {
          return reply.code(400).send({ error: "name and email are required" });
        }
        const contact = addContact(name, email);
        return reply.code(201).send(contact);
      }
    );
  });
}
