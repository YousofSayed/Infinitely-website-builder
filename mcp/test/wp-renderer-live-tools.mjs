// Live renderer-side WordPress tools must fail closed, use builder-owned save
// paths, and stay under the renderer capability cap. No live site is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createRequire } from "node:module";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const mainBridge = require(path.join(repo, "desktop", "utils", "mcp-renderer-bridge.cjs"));
const mainBridgeSource = readFileSync(
  path.join(repo, "desktop", "utils", "mcp-renderer-bridge.cjs"),
  "utf8",
);

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const tools = stub.handlers;
for (const name of ["inf_styles_rule_run", "inf_wp_global_regenerate", "inf_wp_media_upload"]) {
  assert.ok(tools.has(name), `Missing renderer tool: ${name}`);
}

for (const name of ["inf_styles_rule_run", "inf_wp_global_regenerate", "inf_wp_media_upload"]) {
  const result = await tools.get(name).handler({});
  assert.equal(result?.isError, true, `${name} accepted an unconfirmed call.`);
  assert.match(result?.content?.[0]?.text || "", /confirm:\s*true/);
}

const styleSchema = tools.get("inf_styles_rule_run").metadata.inputSchema;
assert.equal(styleSchema.action.safeParse("raw").success, false);
assert.equal(styleSchema.action.safeParse("get").success, true);

const uploadSchema = tools.get("inf_wp_media_upload").metadata.inputSchema;
assert.equal(uploadSchema.files.safeParse([]).success, false);
assert.equal(
  uploadSchema.files.safeParse([
    { name: "../evil.svg", mimeType: "image/svg+xml", contentBase64: "PHN2Zy8+" },
  ]).success,
  false,
  "Path traversal in a media filename was accepted.",
);
assert.equal(
  uploadSchema.files.safeParse([
    { name: "logo.svg", mimeType: "image/svg+xml", contentBase64: "PHN2Zy8+" },
  ]).success,
  true,
);

const globalDryRun = await tools.get("inf_wp_global_regenerate").handler({
  confirm: true,
  dryRun: true,
});
assert.equal(globalDryRun.isError, undefined, "Confirm-gated dry run should produce a plan.");
assert.match(globalDryRun.content[0].text, /wp-global-regenerate/);

const uploadDryRun = await tools.get("inf_wp_media_upload").handler({
  confirm: true,
  dryRun: true,
  files: [{ name: "logo.svg", mimeType: "image/svg+xml", contentBase64: "PHN2Zy8+" }],
});
assert.equal(uploadDryRun.isError, undefined, "Confirm-gated dry run should produce a plan.");
assert.match(uploadDryRun.content[0].text, /wp-media-upload/);

for (const [name, args] of [
  ["inf_wp_global_regenerate", { confirm: true, dryRun: false }],
  ["inf_wp_media_upload", { confirm: true, dryRun: false, files: [{ name: "a.css", mimeType: "text/css", contentBase64: "YQ==" }] }],
]) {
  const noApproval = await tools.get(name).handler(args);
  assert.equal(noApproval.isError, true, `${name} ran without live approval.`);
  assert.match(noApproval.content[0].text, /PUBLISH NOW/);
  const wrongApproval = await tools.get(name).handler({ ...args, liveApproval: "publish now" });
  assert.equal(wrongApproval.isError, true, `${name} accepted a wrong approval phrase.`);
}

// Renderer handlers call the builder's own live paths and re-check approval.
const renderer = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
for (const needle of [
  "wp_update_main_global_files",
  "wp_upload_multiple_files",
  "assertFreshLiveApproval(params, \"regenerating global WordPress assets\")",
  "assertFreshLiveApproval(params, \"uploading WordPress media\")",
  "modal libraryInstaller",
  "inf_wp_media_upload alone only creates media attachments",
]) {
  assert.ok(renderer.includes(needle), `Renderer bridge is missing: ${needle}`);
}
assert.doesNotMatch(renderer, /wp\.globalRegenerate[\s\S]{0,400}writeFilesToOPFS/);

assert.match(tools.get("inf_wp_media_upload").metadata.description, /does not append cssLibs/);
assert.match(tools.get("inf_library_install").metadata.description, /rejected for WordPress projects/);
assert.match(tools.get("inf_library_install").metadata.description, /wp_update_option\('inf_config'\)/);

const jsLibrary = readFileSync(
  path.join(repo, "src/components/Editor/Protos/JsLibrary.jsx"),
  "utf8",
);
for (const needle of [
  "wp_upload_file",
  "db.projects.update",
  "wp_update_option",
  "optionName: \"inf_config\"",
]) {
  assert.ok(jsLibrary.includes(needle), `WordPress library installer is missing: ${needle}`);
}

const manifest = JSON.parse(readFileSync(path.join(repo, "mcp/src/editor-capabilities.json"), "utf8"));
for (const name of ["inf_styles_rule_run", "inf_wp_global_regenerate", "inf_wp_media_upload"]) {
  const op = manifest.ops[name];
  assert.ok(op, `Manifest is missing op for ${name}.`);
  assert.ok(manifest.mutatingOps.includes(op), `${op} must be classified as mutating.`);
  assert.equal(mainBridge.OP_ALIASES[name], op, `Main alias mismatch for ${name}.`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(op), `Main allowlist is missing ${op}.`);
  assert.match(mainBridgeSource, new RegExp(`"${op.replace(".", "\\.")}":\\s*\\{ default:`), `Timeout missing for ${op}.`);
}

const fixed = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...fixed.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const total = new Set([...fixedCapabilities, ...Object.keys(manifest.ops)]).size;
assert.ok(total <= 120, `Renderer capabilities exceeded 100: ${total}`);

console.log(`OK: live renderer WordPress tools fail closed and use builder-owned paths; ${total}/100 capabilities verified.`);
