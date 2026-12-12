// Config-first MCP surface: generated CSS is blocked; builder features own config.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  generatedBuilderAssetPathGuide,
  globalAssetPathGuide,
  isGeneratedBuilderAssetPath,
  isGlobalAssetPath,
} from "../src/editor-paths.js";
import { INSTRUCTIONS } from "../src/structure.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const require = createRequire(import.meta.url);
const mainBridge = require(path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"));
const read = (relative) => fs.readFile(path.join(PROJECT_ROOT, relative), "utf8");

function collectHandlers() {
  const toolRegistry = createToolRegistry();
  registerRendererTools(toolRegistry);
  const stub = recordingServer();
  toolRegistry.materialize(stub, {
    wrap: (handler) => (args) => withToolErrors(handler, args),
  });
  return stub.handlers;
}

const handlers = collectHandlers();
for (const name of [
  "inf_builder_features",
  "inf_builder_feature_get",
  "inf_builder_feature_validate",
  "inf_builder_feature_apply",
]) {
  assert.ok(handlers.has(name), `Missing builder feature tool: ${name}`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(mainBridge.OP_ALIASES[name]), `${name} is not bridged to main.`);
}

const apply = handlers.get("inf_builder_feature_apply").handler;
for (const [args, expected] of [
  [{ feature: "theme", args: { operations: [] } }, /dryRun:false/],
  [{ feature: "theme", args: { operations: [] }, dryRun: false }, /confirm:\s*true/],
  [{ feature: "theme", args: { operations: [] }, dryRun: false, confirm: true }, /PUBLISH NOW/],
]) {
  const result = await apply(args);
  assert.equal(result?.isError, true, `Apply accepted unsafe args: ${JSON.stringify(args)}`);
  assert.match(result?.content?.[0]?.text || "", expected);
}

for (const target of [
  "css/infinitely-themes.css",
  "css/fonts.css",
  "css/inf-all-styles.css",
  "inf-all-header-scripts.js",
  "js/inf-all-footer-scripts.js",
  "local.js",
  "css\\fonts.css",
]) {
  assert.equal(isGeneratedBuilderAssetPath(target), true, `Generated builder asset was not blocked: ${target}`);
  assert.match(generatedBuilderAssetPathGuide(target), /inf_builder_feature_apply/);
}
for (const target of ["global/global.css", "global/global.js", "global\\global.css"]) {
  assert.equal(isGlobalAssetPath(target), true, `Global asset path was not recognized: ${target}`);
  assert.equal(isGeneratedBuilderAssetPath(target), false, `Global asset path was incorrectly treated as generated: ${target}`);
  assert.match(globalAssetPathGuide(target), /inf_global_asset_write/);
}
for (const target of ["css/site.css", "css/index.css", "js/index.js", "editor/pages/index.html"]) {
  assert.equal(isGeneratedBuilderAssetPath(target), false, `Safe path was blocked: ${target}`);
}

assert.match(INSTRUCTIONS, /Builder config is the source of truth/);
assert.match(INSTRUCTIONS, /inf_builder_feature_apply/);
for (const file of ["mcp/src/prompts.js", "mcp/README.md", "src/desktop/mcpRendererBridge.js"]) {
  const text = await read(file);
  assert.match(text, /inf_builder_feature_apply/, `${file} is missing the config-first tool.`);
  assert.match(text, /css\/fonts\.css|fonts\.css/, `${file} is missing the generated-font rule.`);
}

const featuresSource = await read("src/ai/features.js");
assert.match(featuresSource, /export const fontFeature/, "Builder AI features have no font config feature.");
assert.match(featuresSource, /font: fontFeature/, "fontFeature is not registered in FEATURES.");
assert.match(featuresSource, /buildFontsCss/, "Font saves do not regenerate fonts.css through the builder helper.");

// Interaction and motion lifecycles must stay inside the same restricted
// FEATURES validators/appliers; no selector or raw generated-file path.
for (const fragment of [
  /INTERACTION_OPERATIONS = new Set\(\["create", "update", "delete", "clone", "copy", "instance", "unlink_instance"\]\)/,
  /MOTION_OPERATIONS = new Set\(\["create", "update", "delete", "clone", "instance", "unlink_instance"\]\)/,
  /function operationOf\(args, allowed\)/,
  /function componentsByRecordId\(editor, constants, mainId, kind\)/,
  /function buildCatalogActions\(raw, ctx, errors, warnings\)/,
  /function buildMotionAnimations\(raw, errors, warnings\)/,
  /removeAttributesInAllPages/,
  /deleteAllMotionsById/,
  /buildGsapMotionsScript/,
]) {
  assert.match(featuresSource, fragment, `features.js is missing lifecycle guard: ${fragment}`);
}
const envSource = await read("src/ai/env.js");
assert.match(envSource, /removeAttributesInAllPages,/, "AI env does not expose the builder's cross-page attribute cleanup.");
const rendererSource = await read("src/desktop/mcpRendererBridge.js");
assert.match(rendererSource, /operations: create, update, delete, clone\/copy, instance, unlink_instance/);
assert.match(rendererSource, /operations: create, update, delete, clone, instance, unlink_instance/);
assert.match(handlers.get("inf_builder_feature_get").metadata.description, /stable main\/event\/instance ids/);
assert.match(handlers.get("inf_builder_feature_validate").metadata.description, /lifecycle changes/);

console.log("OK: generated builder CSS is blocked and config-first feature tools are bridged and documented.");
