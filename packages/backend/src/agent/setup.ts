import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

async function setup() {
  const environment = await client.beta.environments.create({
    name: "duvo-default",
    config: {
      type: "cloud",
      networking: { type: "unrestricted" },
    },
  });

  const agent = await client.beta.agents.create({
    name: "Duvo Agent",
    model: "claude-sonnet-4-6",
    system: [
      "You are a versatile automation agent.",
      "When asked to create or save files, always write them to /mnt/session/outputs/ so they can be retrieved by the user.",
      "Be concise in your responses.",
    ].join(" "),
    tools: [
      { type: "agent_toolset_20260401", default_config: { enabled: true } },
    ],
  });

  console.log("\nAdd these to packages/backend/.env:\n");
  console.log(`AGENT_ID=${agent.id}`);
  console.log(`ENVIRONMENT_ID=${environment.id}`);
}

setup().catch((err) => {
  console.error("Setup failed:", err.message);
  process.exit(1);
});
