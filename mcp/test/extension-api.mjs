// Self-service extensions are declarative, scaffolded, gated, and discovered
// only from reviewed local source files.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  jsonSchemaToZod,
  validateExtensionSpec,
} from "../src/extension-schema.js";
import { registerExtensionTools } from "../src/extension-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const textOf = (result) => result.content[0].text;

const toolRegistry = createToolRegistry();
registerExtensionTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
const list = registered.get("inf_extension_list");
const scaffold = registered.get("inf_extension_scaffold");
assert.ok(list && scaffold, "Extension discovery and scaffold tools must be registered.");

const dry = await scaffold.handler({
  kind: "both",
  name: "test_extension_api",
  description: "A reviewable test extension scaffold for the extension API.",
  risk: "write",
  dryRun: true,
});
assert.equal(dry.isError, undefined);
const dryResult = JSON.parse(textOf(dry));
assert.equal(dryResult.dryRun, true);
assert.deepEqual(
  dryResult.files.map((file) => file.path),
  [
    "mcp/extensions/test_extension_api.mjs",
    "src/ai/extensions/test_extension_api.js",
    "src/ai/extensions/skills/test-extension-api.md",
  ],
);
const mcpPreview = dryResult.files[0].preview;
assert.match(mcpPreview, /export const spec/);
assert.match(mcpPreview, /risk: "write"/);
assert.match(mcpPreview, /confirm: true/);
assert.match(mcpPreview, /liveApproval: false/);
const aiPreview = dryResult.files[1].preview;
assert.match(aiPreview, /ctx\.createProposal/);
assert.match(aiPreview, /apply: async/);
assert.match(aiPreview, /undo: async/);

const missingConfirm = await scaffold.handler({
  kind: "mcp",
  name: "test_extension_api",
  description: "A reviewable test extension scaffold for the extension API.",
  dryRun: false,
});
assert.equal(missingConfirm.isError, true);
assert.match(textOf(missingConfirm), /confirm:\s*true/);

const collision = await scaffold.handler({
  kind: "mcp",
  name: "inf_status",
  description: "Trying to shadow a built-in tool must fail.",
  dryRun: true,
});
assert.equal(collision.isError, true);
assert.match(textOf(collision), /already a registered tool name/);

const listResult = await list.handler({});
assert.equal(listResult.isError, undefined);
assert.match(textOf(listResult), /"mcp"/);
assert.match(textOf(listResult), /"ai"/);

const baseSpec = {
  name: "sample_tool",
  description: "Return the provided value to the caller.",
  risk: "read",
  gates: { dryRun: false, confirm: false, liveApproval: false },
  inputSchema: {
    type: "object",
    properties: { value: { type: "string", minLength: 1, maxLength: 40 } },
    required: ["value"],
  },
  run: async (args) => args,
};
assert.equal(validateExtensionSpec(baseSpec).name, "sample_tool");
assert.throws(
  () => validateExtensionSpec({ ...baseSpec, inputSchema: { type: "object", properties: { token: { type: "string" } } } }),
  /looks like a secret argument/,
);
assert.throws(
  () => validateExtensionSpec({ ...baseSpec, name: "inf_status", sourceName: "inf_status" }, { reserved: new Set(["inf_status"]) }),
  /already a registered tool name/,
);
assert.throws(
  () => validateExtensionSpec({ ...baseSpec, risk: "live" }),
  /gates\.confirm:true/,
);
assert.throws(
  () => validateExtensionSpec({ ...baseSpec, risk: "live", gates: { confirm: true, liveApproval: false } }),
  /gates\.liveApproval:true/,
);
assert.throws(
  () => validateExtensionSpec({ ...baseSpec, name: "other" }, { sourceName: "sample_tool" }),
  /must match the file name/,
);

const zod = jsonSchemaToZod(baseSpec.inputSchema);
assert.equal(zod.safeParse({ value: "ok" }).success, true);
assert.equal(zod.safeParse({ value: "" }).success, false);
assert.equal(zod.safeParse({ value: "ok", token: "secret" }).success, false);

assert.match(source("mcp/src/server.js"), /await loadMcpExtensions\(\)/);
assert.match(source("mcp/src/server.js"), /requireLiveApproval\(args, true, `MCP extension/);
assert.match(source("mcp/src/index.js"), /await createServer\(\)/);
assert.match(source("mcp/src/http.js"), /await createServer\(\)/);
assert.match(source("src/main.jsx"), /import "@\/ai\/extensions"/);
assert.match(source("src/ai/extensions.js"), /import\.meta\.glob\("\.\/extensions\/\*\.js"/);
assert.match(source("src/ai/extensions.js"), /extensions\/skills\/\*\.md/);
// The server wires extension tools into the shared registry (tool names now
// live in mcp/src/extension-tools.js, not in a hand-maintained tools.js list).
assert.match(source("mcp/src/server.js"), /registerExtensionTools\(toolRegistry\)/);
assert.match(source("mcp/src/structure.js"), /infinitely:\/\/docs\/builder\/extensions/);
assert.match(source("mcp/src/prompts.js"), /inf_extension_scaffold with dryRun:true/);
assert.equal(existsSync(path.join(repo, "public/docs/builder/extensions.md")), true);

console.log("OK: declarative MCP/AI/skill extensions scaffold safely, reject secret args and built-in collisions, and load only from reviewed local source after restart.");
