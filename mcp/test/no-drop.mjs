// The external MCP agent must follow the same empty-element rule as Infinitely AI.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { INSTRUCTIONS } from "../src/structure.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const read = (relative) => fs.readFile(path.join(PROJECT_ROOT, relative), "utf8");

assert.match(INSTRUCTIONS, /no-drop/, "MCP instructions are missing the empty-element rule.");
assert.match(INSTRUCTIONS, /Drop Here/, "MCP instructions do not explain why no-drop matters.");

for (const file of ["mcp/src/prompts.js", "mcp/README.md", "src/ai/prompt.js"]) {
  assert.match(await read(file), /no-drop/, `${file} is missing the no-drop rule.`);
}

// The renderer normalizer is the backstop; verify it is still enabled by default.
assert.match(await read("src/ai/html.js"), /noDrop: true/, "Renderer no-drop normalization is disabled.");
assert.match(
  await read("src/ai/canvas.js"),
  /prepareHtml\(html\)/,
  "Canvas component conversion no longer normalizes HTML.",
);

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const handlers = new Map([...stub.handlers].map(([name, entry]) => [name, entry.metadata]));
for (const name of [
  "inf_editor_propose_changes",
  "inf_editor_apply_changes",
  "inf_editor_page_source_set",
]) {
  assert.match(
    handlers.get(name)?.description || "",
    /no-drop/,
    `${name} does not tell the agent about empty elements.`,
  );
}

console.log("OK: MCP agents are told to add no-drop to empty elements and the renderer backstop is enabled.");
