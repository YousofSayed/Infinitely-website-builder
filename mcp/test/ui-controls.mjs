// Regression checks for the generic, id-based editor control bridge.
// It must expose real UI interaction without accepting selectors, scripts,
// atom names, credentials, or arbitrary commands.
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
const manifest = JSON.parse(
  await fs.readFile(path.join(MCP_ROOT, "src", "editor-capabilities.json"), "utf8"),
);
const readProjectFile = (relative) =>
  fs.readFile(path.join(PROJECT_ROOT, relative), "utf8");
const controlSource = await readProjectFile("src/desktop/mcpControlRegistry.js");
const codeEditorSource = await readProjectFile("src/desktop/mcpCodeEditorRegistry.js");
const bridgeSource = await readProjectFile("src/desktop/mcpRendererBridge.js");
const mainBridge = require(path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"));

function collectHandlers() {
  const toolRegistry = createToolRegistry();
  registerRendererTools(toolRegistry);
  const stub = recordingServer();
  toolRegistry.materialize(stub, {
    wrap: (handler) => (args) => withToolErrors(handler, args),
  });
  const handlers = new Map();
  for (const [name, entry] of stub.handlers) {
    handlers.set(name, { ...entry.metadata, handler: entry.handler });
  }
  return handlers;
}

const handlers = collectHandlers();
const listTool = handlers.get("inf_ui_control_list");
const treeTool = handlers.get("inf_ui_tree_read");
const waitTool = handlers.get("inf_ui_control_wait");
const runTool = handlers.get("inf_ui_control_run");
const activeModalTool = handlers.get("inf_modal_active_get");
const codeListTool = handlers.get("inf_code_editor_list");
const codeSetTool = handlers.get("inf_code_editor_set");

for (const [name, tool] of [
  ["inf_ui_control_list", listTool],
  ["inf_ui_tree_read", treeTool],
  ["inf_ui_control_wait", waitTool],
  ["inf_ui_control_run", runTool],
  ["inf_modal_active_get", activeModalTool],
  ["inf_code_editor_list", codeListTool],
  ["inf_code_editor_set", codeSetTool],
]) {
  assert.ok(tool, `Missing ${name} tool.`);
}

const expectedOps = {
  inf_ui_control_list: "uiControl.list",
  inf_ui_tree_read: "uiControl.tree",
  inf_ui_control_wait: "uiControl.wait",
  inf_ui_control_run: "uiControl.run",
  inf_modal_active_get: "modal.activeGet",
  inf_code_editor_list: "codeEditor.list",
  inf_code_editor_set: "codeEditor.set",
};
for (const [tool, op] of Object.entries(expectedOps)) {
  assert.equal(manifest.ops[tool], op, `${tool} must map to ${op}.`);
  assert.equal(mainBridge.PUBLIC_OPS.includes(op), true, `${op} must be allowed in main.`);
}
for (const op of ["uiControl.list", "uiControl.tree", "uiControl.wait", "modal.activeGet", "codeEditor.list"]) {
  assert.ok(manifest.readOnlyOps.includes(op), `${op} must be read-only.`);
}
for (const op of ["uiControl.run", "codeEditor.set"]) {
  assert.ok(manifest.mutatingOps.includes(op), `${op} must be mutating.`);
}
for (const handler of [
  "uiControl.list.*uiControlList",
  "uiControl.tree.*uiTreeRead",
  "uiControl.wait.*uiControlWait",
  "uiControl.run.*uiControlRun",
  "modal.activeGet.*modalActiveGet",
  "codeEditor.list.*codeEditorList",
  "codeEditor.set.*codeEditorSet",
]) {
  assert.match(bridgeSource, new RegExp(handler, "s"), `Renderer is missing ${handler}.`);
}

// Tool schemas stay id-based and confirm-gated.
const listKeys = Object.keys(listTool.inputSchema ?? {});
assert.doesNotMatch(listKeys.join(","), /selector|script|atom|command/i);
const runKeys = Object.keys(runTool.inputSchema ?? {});
for (const field of ["id", "action", "confirm"]) {
  assert.ok(runKeys.includes(field), `inf_ui_control_run must expose ${field}.`);
}
assert.doesNotMatch(runKeys.join(","), /selector|script|atom|command/i);
assert.match(runTool.description, /fillToken/);
const rendererToolsSource = await readProjectFile("mcp/src/renderer-tools.js");
assert.match(rendererToolsSource, /tokenKey: z[\s\S]*?\.regex\(/);
const codeSetKeys = Object.keys(codeSetTool.inputSchema ?? {});
for (const field of ["editor", "value", "confirm"]) {
  assert.ok(codeSetKeys.includes(field), `inf_code_editor_set must expose ${field}.`);
}
assert.doesNotMatch(codeSetKeys.join(","), /selector|script|atom|command/i);

// Mutating UI actions fail closed before touching the renderer.
for (const action of [
  "click",
  "toggle",
  "fill",
  "fillToken",
  "select",
  "selectOption",
  "check",
  "uncheck",
  "key",
  "upload",
]) {
  const result = await runTool.handler({ id: "button:editor:Save", action });
  assert.equal(result?.isError, true, `${action} accepted a call without confirm:true.`);
  assert.match(result?.content?.[0]?.text || "", /confirm:\s*true/);
}
const liveControlMissing = await runTool.handler({
  id: "button:editor:Publish",
  action: "click",
  confirm: true,
});
assert.equal(liveControlMissing?.isError, true, "A publish control ran without live approval.");
assert.match(liveControlMissing?.content?.[0]?.text || "", /PUBLISH NOW/);
const liveControlWrong = await runTool.handler({
  id: "button:editor:Publish",
  action: "click",
  confirm: true,
  liveApproval: "publish now",
});
assert.equal(liveControlWrong?.isError, true, "A publish control accepted a wrong approval phrase.");
assert.match(liveControlWrong?.content?.[0]?.text || "", /PUBLISH NOW/);

for (const action of ["focus", "read", "hover", "scrollIntoView"]) {
  const result = await runTool.handler({ id: "button:editor:Save", action });
  assert.doesNotMatch(
    result?.content?.[0]?.text || "",
    /confirm:\s*true/,
    `${action} incorrectly required confirm:true.`,
  );
}
const codeDenied = await codeSetTool.handler({ editor: "codeManager.html", value: "x" });
assert.equal(codeDenied?.isError, true, "inf_code_editor_set accepted a call without confirm:true.");
assert.match(codeDenied?.content?.[0]?.text || "", /confirm:\s*true/);
const codeAllowed = await codeSetTool.handler({
  editor: "codeManager.html",
  value: "x",
  confirm: true,
});
assert.doesNotMatch(
  codeAllowed?.content?.[0]?.text || "",
  /confirm:\s*true/,
  "inf_code_editor_set still demanded confirm after it was supplied.",
);

// Discovery is bounded, fixed-selector based, redacted, and local to the renderer.
assert.match(controlSource, /const MAX_CONTROLS = 400/);
assert.match(controlSource, /const MAX_TREE_NODES = 500/);
assert.match(controlSource, /document\.querySelectorAll\(INTERACTIVE_SELECTOR\)/);
assert.match(controlSource, /uiControlNeedsLiveApproval/);
assert.match(controlSource, /return "live"/);
assert.match(controlSource, /LIVE_APPROVAL_REQUIRED/);
assert.match(bridgeSource, /liveApproval: params\.liveApproval/);
assert.match(controlSource, /data-mcp-ignore/);
assert.match(controlSource, /isSensitive\(element\)/);
assert.match(controlSource, /secret fields are hidden/i);
assert.match(controlSource, /export function scanUiTree/);
assert.match(controlSource, /export async function waitForControl/);
assert.match(controlSource, /function uploadFile/);
assert.match(controlSource, /MAX_UPLOAD_BYTES/);
assert.match(controlSource, /from "\.\.\/constants\/shared\.js"/);
const sharedConstantsSource = await readProjectFile("src/constants/shared.js");
assert.match(sharedConstantsSource, /export const inf_tokens_container/);
assert.match(sharedConstantsSource, /export const inf_tokens_ignore/);
assert.match(controlSource, /inf_tokens_container/);
assert.match(controlSource, /inf_tokens_ignore/);
assert.match(controlSource, /function isTokenField/);
assert.match(controlSource, /function normalizeTokenKey/);
assert.match(controlSource, /function fillToken/);
assert.match(controlSource, /setSelectionRange\?\.\(nextCaret, nextCaret\)/);
assert.doesNotMatch(controlSource, /eval\s*\(|new Function|querySelector\(\s*[`'"]\$\{/);
assert.doesNotMatch(controlSource, /params\.(selector|script|code|atom)/i);

// All requested interaction kinds and actions are present.
for (const kind of [
  "button",
  "input",
  "textarea",
  "select",
  "checkbox",
  "radio",
  "contenteditable",
  "role='combobox'",
  "role='menuitem'",
  "data-mcp-option",
]) {
  assert.ok(controlSource.includes(kind), `Control discovery is missing ${kind}.`);
}
for (const action of [
  "click",
  "toggle",
  "fill",
  "fillToken",
  "select",
  "selectOption",
  "check",
  "uncheck",
  "focus",
  "hover",
  "scrollIntoView",
  "key",
  "upload",
  "read",
]) {
  assert.ok(controlSource.includes(`"${action}"`), `Control runner is missing ${action}.`);
}

// Monaco is driven through its model API, never through hidden inputs or selectors.
assert.match(codeEditorSource, /registerCodeEditor/);
assert.match(codeEditorSource, /listCodeEditors/);
assert.match(codeEditorSource, /setCodeEditorValue/);
assert.match(codeEditorSource, /getValue\(\)/);
assert.doesNotMatch(codeEditorSource, /querySelector|eval\s*\(|new Function/i);
for (const relative of [
  "src/components/Editor/Protos/CodeEditor.jsx",
  "src/components/Editor/Protos/Menu.jsx",
  "src/components/Editor/Protos/Select.jsx",
  "src/components/Protos/SwitchButton.jsx",
  "src/components/Editor/CustomModals.jsx",
]) {
  const source = await readProjectFile(relative);
  assert.match(source, /data-mcp-|aria-checked|role="switch"/, `${relative} lacks MCP annotations.`);
}

// Instructions must teach the discovery-first workflow.
const structure = await fs.readFile(path.join(MCP_ROOT, "src", "structure.js"), "utf8");
for (const marker of [
  "inf_ui_control_list",
  "inf_ui_tree_read",
  "inf_ui_control_wait",
  "inf_ui_control_run",
  "inf_modal_active_get",
  "inf_code_editor_list",
  "inf_code_editor_set",
]) {
  assert.ok(structure.includes(marker), `Instructions are missing ${marker}.`);
}
assert.match(structure, /never invent selectors/i);
const prompts = await fs.readFile(path.join(MCP_ROOT, "src", "prompts.js"), "utf8");
assert.match(prompts, /inf_ui_control_list/);
assert.match(prompts, /inf_ui_tree_read/);
assert.match(prompts, /inf_code_editor_list/);

console.log(
  `OK: ${Object.keys(manifest.ops).length} editor ops; UI controls, modal identity, and Monaco editors are id-based, confirm-gated, and selector-free.`,
);
