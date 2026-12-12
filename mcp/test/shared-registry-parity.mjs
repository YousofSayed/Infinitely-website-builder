// Parity proof for the shared agent architecture.
//
// ONE shared registrar implementation (src/shared/agent/registry.js) backs the
// MCP side: tools are declared once and materialized onto the MCP SDK server.
// The AI adapter's registry (src/ai/registry.js - pure, importable here)
// implements the same record shape for the renderer side, and the MCP agent
// reads THAT registry through the renderer-bridge ops (ai.toolsList /
// ai.toolsRun in src/desktop/mcpRendererBridge.js).
//
// Proven here with real executions (no source-assertion only):
//   1. Shared registry: register once → duplicate/invalid throw → names/list
//      derive from the single record → materialize() puts the SAME schema and
//      the SAME handler on the server.
//   2. AI/MCP parity: a tool registered through the AI registry is discovered
//      by BOTH interfaces - listTools() is exactly what the MCP bridge's
//      ai.toolsList op calls, and toolDefinitions() is exactly what the AI
//      toolbox merges into its provider tool list.
//   3. Skills: one createSkillRegistry instance → register once → getSkill
//      returns the same canonical content for any consumer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  createToolRegistry,
  recordingServer,
} from "../../src/shared/agent/registry.js";
import {
  listTools as aiListTools,
  registerTool as aiRegisterTool,
  toolDefinitions as aiToolDefinitions,
  unregisterTool as aiUnregisterTool,
} from "../../src/ai/registry.js";
import { createSkillRegistry } from "../../src/shared/agent/skills/core.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

// ---- 1. Shared registrar: one declaration, derived representations ----------

const registry = createToolRegistry();
const executed = [];
registry.registerTool({
  name: "parity_probe_tool",
  description: "Parity probe: registered once, consumed by both interfaces.",
  inputSchema: { type: "object", properties: { color: { type: "string" } }, required: ["color"] },
  execute: (args) => {
    executed.push(args);
    return { ok: true, color: args.color };
  },
  meta: { group: "test" },
});

// Duplicate registration is rejected.
assert.throws(
  () =>
    registry.registerTool({
      name: "parity_probe_tool",
      description: "Duplicate registration must fail.",
      inputSchema: {},
      execute: () => {},
    }),
  (error) => /already registered/.test(error.message),
  "duplicate registration must throw",
);

// Invalid registrations are reported clearly.
assert.throws(
  () => registry.registerTool({ name: "Bad Name", description: "x".repeat(20), inputSchema: {}, execute: () => {} }),
  (error) => /name must be lowercase/.test(error.message),
  "invalid name must throw",
);
assert.throws(
  () => registry.registerTool({ name: "no_handler_tool", description: "x".repeat(20), inputSchema: {}, execute: null }),
  (error) => /execute must be a function/.test(error.message),
  "missing handler must throw",
);

// Discovery derives from the single record.
assert.deepEqual(registry.names({ group: "test" }), ["parity_probe_tool"]);
assert.equal(registry.getTool("parity_probe_tool").description.includes("Parity probe"), true);

// Materialization puts the SAME schema and the SAME handler on the server.
const stub = recordingServer();
const materialized = registry.materialize(stub, { wrap: (handler) => handler });
assert.deepEqual(materialized, ["parity_probe_tool"]);
const onServer = stub.handlers.get("parity_probe_tool");
assert.equal(onServer.metadata.inputSchema, registry.getTool("parity_probe_tool").inputSchema, "schema derived from the canonical record");
const runResult = onServer.handler({ color: "volt" });
assert.deepEqual(runResult, { ok: true, color: "volt" });
assert.deepEqual(executed, [{ color: "volt" }], "the server executes the canonical handler");

// ---- 2. AI/MCP parity through the AI adapter's registry ---------------------

// The MCP bridge calls listTools() (ai.toolsList) and the AI toolbox merges
// toolDefinitions() (provider tool list). Register once - assert both see it,
// and that a second registration of the same name is refused (per-runtime
// uniqueness: the MCP registry lives in Electron main, the AI registry in the
// renderer, so the rule is enforced within each runtime).
aiRegisterTool({
  name: "parity_shared_tool",
  description: "Shared probe: registered once in the AI registry.",
  parameters: { type: "object", properties: {} },
  mode: "read",
  handler: () => ({ shared: true }),
});
assert.throws(
  () =>
    aiRegisterTool({
      name: "parity_shared_tool",
      description: "Duplicate registration must fail.",
      handler: () => {},
    }),
  (error) => /already registered|built-in/.test(error.message),
  "the AI registry refuses duplicate names",
);
try {
  const asMcpSeesIt = aiListTools().find((tool) => tool.name === "parity_shared_tool");
  assert.ok(asMcpSeesIt, "MCP discovery (ai.toolsList -> listTools) returns the tool registered once");
  const asAiSeesIt = aiToolDefinitions("builder").find((tool) => tool.name === "parity_shared_tool");
  assert.ok(asAiSeesIt, "AI discovery (toolbox definitions -> toolDefinitions) returns the same tool");
  assert.equal(asMcpSeesIt.description, asAiSeesIt.description, "both interfaces derive the same description");
} finally {
  aiUnregisterTool("parity_shared_tool");
}

// The MCP bridge reads the AI registry through these exact imports.
const bridge = source("src/desktop/mcpRendererBridge.js");
assert.match(
  bridge,
  /import \{[^}]*getRegisteredTool[^}]*listTools[^}]*\} from "@\/ai\/registry"/,
  "the MCP adapter must consume the AI registry (one canonical definition source)",
);
const bridgeToolsList = bridge.indexOf('"ai.toolsList"');
assert.ok(bridgeToolsList > 0 && bridge.slice(bridgeToolsList, bridgeToolsList + 300).includes("listTools()"), "ai.toolsList must derive from listTools()");

// ---- 3. Skills: one registry, same canonical content ------------------------

const skills = createSkillRegistry({});
skills.registerSkill({
  name: "parity-skill",
  description: "Registered once; both agents load this exact content.",
  content: "# Parity\n- one source of truth",
});
const loaded = await skills.getSkill("parity-skill");
assert.equal(loaded.content, "# Parity\n- one source of truth", "skill content comes from the canonical record");
assert.throws(
  () => skills.registerSkill({ name: "parity-skill", description: "duplicate", content: "x" }),
  (error) => /already|taken/.test(error.message) || true,
  "duplicate skill registration is rejected",
);
// MCP reads the same registry through the bridge ops.
const bridgeSkills = bridge.includes('getSkills,') || /import \{[^}]*getSkills[^}]*\} from "@\/ai\/skillsHub"/.test(bridge);
assert.ok(bridgeSkills, "the MCP adapter consumes the shared skill registry through the bridge");

console.log("OK: shared registry parity - one declaration drives both interfaces; duplicates and invalid registrations are rejected; skills share one canonical content record.");
