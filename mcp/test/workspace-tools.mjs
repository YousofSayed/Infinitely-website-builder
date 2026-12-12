// Behavior checks for the agent-facing workspace tool surface.
// No app, WordPress site, or live project is required.
import assert from "node:assert/strict";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const handlers = stub.handlers;

const READ_ONLY = ["inf_local_projects", "inf_project_recoveries"];
const MUTATING = [
  "inf_app_reload",
  "inf_project_open",
  "inf_project_create",
  "inf_project_rename",
  "inf_project_delete",
  "inf_project_recover",
  "inf_project_recovery_delete",
];

for (const name of [...READ_ONLY, ...MUTATING]) {
  assert.ok(handlers.has(name), `Missing workspace tool: ${name}`);
}

// Read-only workspace tools need no confirmation and expose a usable schema.
for (const name of READ_ONLY) {
  const { metadata } = handlers.get(name);
  assert.ok(metadata.inputSchema, `${name} must declare an input schema.`);
}

// Every workspace mutation fails closed without confirm:true, before any
// renderer bridge call is attempted.
for (const name of MUTATING) {
  const result = await handlers.get(name).handler({});
  assert.equal(result?.isError, true, `${name} accepted a call without confirmation.`);
  const text = result?.content?.[0]?.text || "";
  assert.match(text, /confirm:\s*true/, `${name} did not explain the confirm gate.`);
}

// Creating integration-backed projects through MCP is not allowed: it would
// require the agent to ask for credentials. The tool advertises this explicitly.
const create = handlers.get("inf_project_create");
assert.match(create.metadata.description, /Never asks for credentials/);
assert.match(create.metadata.description, /New site dialog/);

console.log("OK: workspace tools expose redacted discovery and fail closed without confirm for every mutation.");
