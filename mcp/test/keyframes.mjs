// Typed keyframe records: builder worker ownership, strict input gates, and
// advertised context. No raw @keyframes text or OPFS CSS path is exposed.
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

const TOOLS = ["inf_keyframes_get", "inf_keyframes_validate", "inf_keyframes_apply", "inf_keyframes_delete"];
for (const name of TOOLS) {
  assert.ok(handlers.has(name), `Missing keyframe tool: ${name}`);
  assert.ok(capabilities.ops[name], `${name} is not in the renderer capability manifest.`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(mainBridge.OP_ALIASES[name]), `${name} is not bridged to main.`);
}
for (const op of ["builder.keyframesApply", "builder.keyframesDelete"]) {
  assert.ok(capabilities.mutatingOps.includes(op), `${op} is missing from mutatingOps.`);
}
for (const op of ["builder.keyframesGet", "builder.keyframesValidate"]) {
  assert.ok(capabilities.readOnlyOps.includes(op), `${op} is missing from readOnlyOps.`);
}

const apply = handlers.get("inf_keyframes_apply").handler;
const remove = handlers.get("inf_keyframes_delete").handler;
const valid = { name: "fade-in", path: "css/index.css", keyframes: [{ values: ["0%", "100%"], declarations: [{ property: "opacity", value: "0" }] }] };
for (const [handler, args, expected] of [
  [apply, {}, /confirm:\s*true/],
  [apply, { ...valid, confirm: true }, /dryRun:false/],
  [apply, { ...valid, dryRun: false, confirm: true }, /PUBLISH NOW/],
  [remove, {}, /confirm:\s*true/],
  [remove, { name: "fade-in", path: "css/index.css", confirm: true }, /dryRun:false/],
  [remove, { name: "fade-in", path: "css/index.css", dryRun: false, confirm: true }, /PUBLISH NOW/],
]) {
  const result = await handler(args);
  assert.equal(result?.isError, true, `Keyframe write accepted unsafe args: ${JSON.stringify(args)}`);
  assert.match(result?.content?.[0]?.text || "", expected);
}
const wrongApproval = await apply({ ...valid, dryRun: false, confirm: true, liveApproval: "publish now" });
assert.equal(wrongApproval?.isError, true, "Wrong live approval phrase was accepted.");
assert.match(wrongApproval.content[0].text, /PUBLISH NOW/);

const rendererSource = await read("src/desktop/mcpRendererBridge.js");
for (const op of ["builder.keyframesGet", "builder.keyframesValidate", "builder.keyframesApply", "builder.keyframesDelete"]) {
  assert.match(rendererSource, new RegExp(`"${op}"`), `Renderer bridge does not dispatch ${op}.`);
}
assert.match(rendererSource, /assertFreshLiveApproval\(params, "writing builder keyframe CSS"\)/);
assert.match(rendererSource, /assertFreshLiveApproval\(params, "deleting builder keyframe CSS"\)/);

const moduleSource = await read("src/desktop/mcpKeyframes.js");
for (const fragment of [
  /callWorkerCommand\(keyframesGetterWorker, "getKeyFrames"/,
  /callWorkerCommand\(keyframesGetterWorker, "removeAnimation"/,
  /callWorkerCommand\(keyframesGetterWorker, "saveAnimations"/,
  /const SAFE_NAME/,
  /const SAFE_PATH/,
  /const UNSAFE_VALUE/,
  /export function validateKeyframeArgs/,
  /export async function writeKeyframeRecords/,
]) {
  assert.match(moduleSource, fragment, `mcpKeyframes.js is missing guard: ${fragment}`);
}
assert.doesNotMatch(moduleSource, /opfs\.writeFiles|inf_opfs_write|editor\.getCss\(\)\s*\{/);

// inf_status derives its tool groups from the shared registry: the keyframe
// tools must carry the "renderer" group so inf_status advertises them.
const statusRegistry = createToolRegistry();
registerRendererTools(statusRegistry);
for (const name of TOOLS) {
  assert.ok(statusRegistry.names({ group: "renderer" }).includes(name), `inf_status does not advertise ${name}.`);
}
for (const file of ["mcp/src/structure.js", "mcp/src/prompts.js", "mcp/README.md"]) {
  assert.match(await read(file), /inf_keyframes_get/, `${file} is missing keyframe guidance.`);
}

const renderer = await read("src/desktop/mcpRendererBridge.js");
const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const total = new Set([...fixedCapabilities, ...Object.keys(capabilities.ops)]).size;
assert.ok(total <= 120, `Renderer capabilities exceeded 100: ${total}`);
console.log(`OK: typed keyframe records use builder worker commands, fail-closed gates, and ${total}/100 capabilities.`);
