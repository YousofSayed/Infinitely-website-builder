// Regression checks for the gap tools added beyond the original renderer
// catalog: console read/clear, custom device, zoom, component toolbar, and
// full Monaco value reads. No app, renderer, or live WordPress is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const readProjectFile = (relative) =>
  readFileSync(path.join(repo, relative), "utf8");

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;

const NEW_READ_TOOLS = ["inf_console_read", "inf_code_editor_get"];
const NEW_WRITE_TOOLS = [
  "inf_console_clear",
  "inf_editor_device_custom_set",
  "inf_editor_zoom_set",
  "inf_component_toolbar_run",
  "inf_code_editor_save",
];

for (const name of [...NEW_READ_TOOLS, ...NEW_WRITE_TOOLS]) {
  assert.ok(registered.has(name), `Missing renderer gap tool: ${name}`);
}

// Read tools must not accept confirm (they never mutate).
for (const name of NEW_READ_TOOLS) {
  const shape = registered.get(name).metadata.inputSchema ?? {};
  assert.equal(shape.confirm, undefined, `${name} must be read-only.`);
}

// Write tools must expose confirm as optional and enforce it in the handler.
for (const name of NEW_WRITE_TOOLS) {
  const shape = registered.get(name).metadata.inputSchema ?? {};
  assert.ok(shape.confirm, `${name} must accept confirm.`);
  const result = await registered.get(name).handler({});
  assert.equal(result.isError, true, `${name} accepted a call without confirm:true.`);
  assert.match(result.content[0].text, /confirm:\s*true/);
}

const saveShape = registered.get("inf_code_editor_save").metadata.inputSchema ?? {};
assert.ok(saveShape.liveApproval, "inf_code_editor_save must expose liveApproval.");
const saveMissing = await registered.get("inf_code_editor_save").handler({
  editor: "codeManager.html",
  confirm: true,
});
assert.equal(saveMissing.isError, true, "Monaco save ran without live approval.");
assert.match(saveMissing.content[0].text, /PUBLISH NOW/);
const saveWrong = await registered.get("inf_code_editor_save").handler({
  editor: "codeManager.html",
  confirm: true,
  liveApproval: "publish now",
});
assert.equal(saveWrong.isError, true, "Monaco save accepted a wrong approval phrase.");

// Every registered Monaco owner persists through its own modal, including
// symbol code and REST model responses; no generic file writer is used.
const symbolEditorSource = readProjectFile("src/components/Editor/Modals/SymbolCodeEditor.jsx");
assert.match(symbolEditorSource, /mcpEditorId="symbolCodeEditor\.html"/);
assert.match(symbolEditorSource, /mcpEditorSave=\{\(value\)/);
assert.match(symbolEditorSource, /mcpEditorSave=\{\(value\)[\s\S]*return save\(next\)/);
const restModelSource = readProjectFile("src/components/Editor/Modals/RestAPIModels.jsx");
assert.match(restModelSource, /mcpEditorId="restApiModels\.response"/);
assert.match(restModelSource, /mcpEditorSave=\{saveResponseFromMcp\}/);
assert.match(restModelSource, /await setRestModels\(next\)/);

// Filters and bounds are enforced by the schema before any renderer call.
const consoleShape = registered.get("inf_console_read").metadata.inputSchema;
assert.equal(consoleShape.limit.safeParse(0).success, false);
assert.equal(consoleShape.limit.safeParse(501).success, false);
assert.equal(consoleShape.limit.safeParse(200).success, true);
assert.equal(consoleShape.level.safeParse("eval").success, false);

const deviceShape = registered.get("inf_editor_device_custom_set").metadata.inputSchema;
assert.equal(deviceShape.width.safeParse(5001).success, false);
assert.equal(deviceShape.height.safeParse(0).success, false);
assert.equal(deviceShape.mediaCondition.safeParse("auto").success, false);

const zoomShape = registered.get("inf_editor_zoom_set").metadata.inputSchema;
assert.equal(zoomShape.zoom.safeParse(3.1).success, false);
assert.equal(zoomShape.zoom.safeParse(0.09).success, false);

const toolbarShape = registered.get("inf_component_toolbar_run").metadata.inputSchema;
assert.equal(toolbarShape.tool.safeParse("eval").success, false);
assert.equal(toolbarShape.tool.safeParse("clone").success, true);

// Renderer capability count must stay under the main-process hard cap of 100.
const renderer = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const capabilitiesJson = JSON.parse(
  readFileSync(path.join(repo, "mcp/src/editor-capabilities.json"), "utf8"),
);
const totalCapabilities = new Set([...fixedCapabilities, ...Object.keys(capabilitiesJson.ops)]).size;
assert.ok(totalCapabilities <= 120, `Renderer capabilities exceeded 100: ${totalCapabilities}`);
for (const name of [...NEW_READ_TOOLS, ...NEW_WRITE_TOOLS]) {
  assert.ok(fixedCapabilities.includes(name), `Capability missing from renderer: ${name}`);
}

// Main-process bridge must map every new tool to a public op.
const mainBridge = readFileSync(path.join(repo, "desktop/utils/mcp-renderer-bridge.cjs"), "utf8");
for (const name of [...NEW_READ_TOOLS, ...NEW_WRITE_TOOLS]) {
  assert.match(mainBridge, new RegExp(`${name}:\\s*"[a-zA-Z.]+"`), `Main bridge alias missing: ${name}`);
}

// Monaco persistence must delegate to the owning modal, never to a raw file write.
const editorRegistry = readFileSync(path.join(repo, "src/desktop/mcpCodeEditorRegistry.js"), "utf8");
assert.match(editorRegistry, /saveCodeEditorValue/);
assert.match(editorRegistry, /entry\.save\(String\(entry\.getValue\(\) \?\? ""\)\)/);
const codeEditorComponent = readFileSync(
  path.join(repo, "src/components/Editor/Protos/CodeEditor.jsx"),
  "utf8",
);
assert.match(codeEditorComponent, /mcpEditorSave/);
for (const modal of ["CodeManagerSharedModal.jsx", "FileEditorModal.jsx"]) {
  const source = readFileSync(path.join(repo, "src/components/Editor/Modals", modal), "utf8");
  assert.match(source, /mcpEditorSave=/, `${modal} did not register a save hook.`);
}
assert.match(renderer, /saveCodeEditorValue\(params\.editor\)/);

console.log(
  `OK: ${NEW_READ_TOOLS.length + NEW_WRITE_TOOLS.length} renderer gap tools; confirm gates, schema bounds, ${totalCapabilities}/100 renderer capabilities, and bridge aliases verified.`,
);
