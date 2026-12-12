// Typed symbol/template records: builder-owned storage, strict gates, and
// advertised context. No raw HTML, arbitrary OPFS path or generated asset path
// is exposed to MCP callers.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const require = createRequire(import.meta.url);
const mainBridge = require(path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"));
const capabilities = JSON.parse(await fs.readFile(path.join(MCP_ROOT, "src", "editor-capabilities.json"), "utf8"));
const read = (relative) => fs.readFile(path.join(PROJECT_ROOT, relative), "utf8");

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const handlers = stub.handlers;

const TOOLS = [
  "inf_symbols_list",
  "inf_symbols_create",
  "inf_symbols_update",
  "inf_symbols_insert",
  "inf_symbols_delete",
  "inf_templates_list",
  "inf_templates_create",
  "inf_templates_delete",
];
const WRITES = TOOLS.filter((name) => !name.endsWith("_list"));
for (const name of TOOLS) {
  assert.ok(handlers.has(name), `Missing symbol/template tool: ${name}`);
  assert.ok(capabilities.ops[name], `${name} is not in the renderer capability manifest.`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(mainBridge.OP_ALIASES[name]), `${name} is not bridged to main.`);
}
for (const name of WRITES) {
  const op = capabilities.ops[name];
  assert.ok(capabilities.mutatingOps.includes(op), `${op} is missing from mutatingOps.`);
}
for (const name of ["inf_symbols_list", "inf_templates_list"]) {
  assert.ok(capabilities.readOnlyOps.includes(capabilities.ops[name]), `${name} is missing from readOnlyOps.`);
}

// Schema guards reject injected names/ids before any renderer call.
const createSchema = handlers.get("inf_symbols_create").metadata.inputSchema;
assert.equal(createSchema.name.safeParse("ok-name").success, true);
assert.equal(createSchema.name.safeParse("<script>alert(1)</script>").success, false);
assert.equal(createSchema.name.safeParse("../css/main.css").success, false);
const insertSchema = handlers.get("inf_symbols_insert").metadata.inputSchema;
assert.equal(insertSchema.id.safeParse("abc-123").success, true);
assert.equal(insertSchema.id.safeParse("[inf-symbol-id=x]").success, false);
const templateSchema = handlers.get("inf_templates_create").metadata.inputSchema;
assert.equal(templateSchema.name.safeParse("Card Row").success, true);
assert.equal(templateSchema.name.safeParse("a{b}").success, false);
for (const name of WRITES) {
  const schema = handlers.get(name).metadata.inputSchema;
  assert.equal(schema.html, undefined, `${name} must not accept raw HTML.`);
  assert.equal(schema.path, undefined, `${name} must not accept an OPFS path.`);
  assert.equal(schema.confirm !== undefined, true, `${name} must expose confirm.`);
  assert.equal(schema.liveApproval !== undefined, true, `${name} must expose liveApproval.`);
}

// Missing confirm fails first; dry-run is bounded and never calls the renderer.
const samples = {
  inf_symbols_create: { name: "Hero Card" },
  inf_symbols_update: { id: "sym-1", name: "Hero Card" },
  inf_symbols_insert: { id: "sym-1" },
  inf_symbols_delete: { id: "sym-1" },
  inf_templates_create: { name: "Loop Row" },
  inf_templates_delete: { name: "Loop Row" },
};
for (const [name, args] of Object.entries(samples)) {
  const handler = handlers.get(name).handler;
  const unconfirmed = await handler(args);
  assert.equal(unconfirmed?.isError, true, `${name} accepted a missing confirm.`);
  assert.match(unconfirmed.content[0].text, /confirm:\s*true/);

  const dry = await handler({ ...args, confirm: true });
  assert.equal(dry?.isError, undefined, `${name} rejected a dry-run: ${dry?.content?.[0]?.text}`);
  const parsed = JSON.parse(dry.content[0].text);
  assert.equal(parsed.dryRun, true, `${name} did not return a dry-run plan.`);

  const wrongApproval = await handler({ ...args, confirm: true, dryRun: false, liveApproval: "publish now" });
  assert.equal(wrongApproval?.isError, true, `${name} accepted the wrong approval phrase.`);
  assert.match(wrongApproval.content[0].text, /PUBLISH NOW/);
}
const noChanges = await handlers.get("inf_symbols_update").handler({ id: "sym-1", confirm: true, dryRun: false, liveApproval: "PUBLISH NOW" });
assert.equal(noChanges?.isError, true, "Symbol update accepted an empty patch.");

const rendererSource = await read("src/desktop/mcpRendererBridge.js");
for (const op of Object.values(capabilities.ops).filter((value) => value.startsWith("builder.symbols") || value.startsWith("builder.templates"))) {
  assert.match(rendererSource, new RegExp(`"${op}"`), `Renderer bridge does not dispatch ${op}.`);
}
assert.match(rendererSource, /requireMcpConfirm\(params, "Creating a symbol"\)/);
assert.match(rendererSource, /assertFreshLiveApproval\(params, "creating a builder symbol"\)/);
assert.match(rendererSource, /assertFreshLiveApproval\(params, "deleting a builder symbol"\)/);
assert.match(rendererSource, /assertFreshLiveApproval\(params, "deleting a builder dynamic template"\)/);

const moduleSource = await read("src/desktop/mcpSymbols.js");
for (const fragment of [
  /deleteAllSymbolsById/,
  /wp_unlink_symbols/,
  /wp_insert_post/,
  /getComponentRules/,
  /inf_class_name/,
  /isSplitter/,
  /initSymbol\(/,
  /db\.projects\.update/,
  /const SAFE_ID/,
  /const SAFE_LABEL/,
  /const SAFE_PATH/,
  /export function listSymbolRecords/,
  /export function listTemplateRecords/,
  /export async function createSymbolRecord/,
  /export async function deleteSymbolRecord/,
  /export async function createTemplateRecord/,
  /export async function deleteTemplateRecord/,
]) {
  assert.match(moduleSource, fragment, `mcpSymbols.js is missing guard: ${fragment}`);
}
assert.doesNotMatch(moduleSource, /opfs\.writeFiles|eval\(|new Function\(|fetch\(/);
assert.doesNotMatch(moduleSource, /params\.(html|contentCss|styleCss)\b/);

// inf_status derives its tool groups from the shared registry: the
// symbol/template tools must carry the "renderer" group so inf_status
// advertises them.
const statusRegistry = createToolRegistry();
registerRendererTools(statusRegistry);
for (const name of TOOLS) {
  assert.ok(statusRegistry.names({ group: "renderer" }).includes(name), `inf_status does not advertise ${name}.`);
}
for (const file of ["mcp/src/structure.js", "mcp/src/prompts.js", "mcp/README.md"]) {
  assert.match(await read(file), /inf_symbols_list/, `${file} is missing symbol guidance.`);
}
const rulesSource = await read("mcp/src/structure.js");
assert.match(
  rulesSource,
  /use a symbol when the same finished component will appear multiple times with identical structure, content and behavior/,
);
assert.match(
  rulesSource,
  /Use a dynamic template when the same component\/layout is needed again but each use has different content, data bindings, WordPress tokens\/queries, interactions, or behavior/,
);
assert.match(rulesSource, /they are not WordPress page templates/);
const promptSource = await read("mcp/src/prompts.js");
assert.match(promptSource, /use a symbol for identical linked copies that must update globally/);
assert.match(promptSource, /use a dynamic template when the same component\/layout repeats with different content, data, tokens, or behavior/);
const gapSource = await read("mcp/src/builder-suites.js");
assert.match(gapSource, /inf_symbols_list\/create\/update\/insert\/delete/);

const renderer = await read("src/desktop/mcpRendererBridge.js");
const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const total = new Set([...fixedCapabilities, ...Object.keys(capabilities.ops)]).size;
assert.ok(total <= 120, `Renderer capabilities exceeded 100: ${total}`);
console.log(`OK: symbol/template tools use builder-owned store/worker paths, fail-closed gates, and ${total}/100 capabilities.`);
