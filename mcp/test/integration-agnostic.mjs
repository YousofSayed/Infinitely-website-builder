// Regression checks: MCP must be builder-first and integration-agnostic.
// No app, WordPress site, or live project is required.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { registerTools } from "../src/tools.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry } from "../../src/shared/agent/registry.js";
import { registerPrompts } from "../src/prompts.js";
import { INSTRUCTIONS, CONTEXT_WORKFLOW_DOC } from "../src/structure.js";
import { WordPressClient } from "../src/wp-client.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const require = createRequire(import.meta.url);
const mainBridge = require(path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"));

function collectTools() {
  const names = [];
  const toolRegistry = createToolRegistry();
  registerTools(toolRegistry);
  registerRendererTools(toolRegistry);
  toolRegistry.materialize({ registerTool(name) { names.push(name); } });
  return names;
}

const toolNames = collectTools();
const promptNames = [];
registerPrompts({ registerPrompt(name) { promptNames.push(name); } });

// 1. Credential-writing and Claude-only setup tools are not on the public surface.
assert.equal(toolNames.includes("inf_configure"), false, "inf_configure must not be registered.");
assert.equal(new Set(toolNames).size, toolNames.length, "Duplicate tool names.");

// 2. Generic integration discovery and editor tools exist for every project type.
for (const name of [
  "inf_status",
  "inf_builder_status",
  "inf_integrations",
  "inf_local_projects",
  "inf_app_reload",
  "inf_project_open",
  "inf_project_create",
  "inf_project_rename",
  "inf_project_delete",
  "inf_project_recoveries",
  "inf_project_recover",
  "inf_project_recovery_delete",
  "inf_editor_capabilities",
  "inf_editor_page_source_get",
  "inf_editor_page_source_set",
  "inf_project_get_state",
  "inf_opfs_read",
]) {
  assert.ok(toolNames.includes(name), `Missing always-available tool: ${name}`);
}

// Main/renderer bridge must expose the generic integration op under one alias.
assert.equal(mainBridge.OP_ALIASES.inf_integrations, "integration.list");
assert.ok(mainBridge.PUBLIC_OPS.includes("integration.list"), "Main bridge missing integration.list.");
for (const [alias, op] of Object.entries({
  inf_app_reload: "app.reload",
  inf_local_projects: "project.list",
  inf_project_open: "project.open",
  inf_project_create: "project.create",
  inf_project_rename: "project.rename",
  inf_project_delete: "project.delete",
  inf_project_recoveries: "project.recoveryList",
  inf_project_recover: "project.recoveryRestore",
  inf_project_recovery_delete: "project.recoveryDelete",
})) {
  assert.equal(mainBridge.OP_ALIASES[alias], op, `Main bridge alias ${alias} mismatch.`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(op), `Main bridge missing ${op}.`);
}

const mainBridgeSource = await fs.readFile(
  path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"),
  "utf8",
);
const desktopMcpSource = await fs.readFile(
  path.join(PROJECT_ROOT, "desktop", "utils", "mcp.cjs"),
  "utf8",
);
assert.doesNotMatch(desktopMcpSource, /port:\s*0\s*,/, "Local MCP listeners must not request an ephemeral port.");
assert.match(desktopMcpSource, /localPorts\.startWithFixedPort\(/, "Local MCP listeners must use fixed ports.");
assert.match(desktopMcpSource, /reservedPorts:\s*\[localPorts\.DEFAULTS\.https\]/, "HTTP must not steal the HTTPS fixed port.");
assert.match(mainBridgeSource, /if \(op === "app\.reload"\)/, "Main bridge lacks app.reload dispatch.");
assert.match(
  mainBridgeSource,
  /const result = await requestRenderer\(op, params, options\);[\s\S]*?webContents\.reload\(\)/,
  "Reload must be sent from main after the renderer acknowledgement, not inside the renderer handler.",
);

const rendererSource = await fs.readFile(
  path.join(PROJECT_ROOT, "src", "desktop", "mcpRendererBridge.js"),
  "utf8",
);
assert.match(rendererSource, /function describeIntegrations\(/, "Renderer lacks generic integration discovery.");
assert.match(rendererSource, /key\.endsWith\("_meta"\)/, "Discovery must scan any *_meta key.");
assert.match(rendererSource, /integrations", "connections"/, "Discovery must scan generic containers.");
assert.match(rendererSource, /"integration\.list": listIntegrations/, "Renderer handler not wired.");
for (const [op, handler] of Object.entries({
  "project.list": "listProjects",
  "project.open": "openProject",
  "project.create": "createProjectOp",
  "project.rename": "renameProject",
  "project.delete": "deleteProject",
  "project.recoveryList": "listProjectRecoveries",
  "project.recoveryRestore": "restoreProjectRecovery",
  "project.recoveryDelete": "deleteProjectRecovery",
})) {
  assert.match(rendererSource, new RegExp(`"${op.replace(".", "\\.")}": ${handler}`), `Renderer handler ${op} not wired.`);
}
assert.match(rendererSource, /"app\.reload": \(\) => \(\{ done: true, reloadRequested: true \}\)/, "Renderer reload handler not wired.");
assert.match(rendererSource, /requireUiRegistry\(\)/, "Project open must navigate app-wide from the workspace.");
assert.match(rendererSource, /\.navigate\(target\)/, "Project open must navigate app-wide from the workspace.");
assert.match(rendererSource, /navigate\("\/workspace"\)/, "A project switch must unmount the old editor through the workspace first.");
assert.match(rendererSource, /waitForLiveEditor\(\d+\)/, "Project open must wait for the live editor before returning.");
assert.match(rendererSource, /waitForMountedEditor\(\d+\)/, "A project switch must wait for the NEW mounted editor before returning.");
assert.match(rendererSource, /navigation,\s*editorReadyForWrites,/, "Project open must report navigation and editor readiness.");
assert.match(rendererSource, /function listProjects\(/, "Renderer lacks generic project discovery.");
assert.match(rendererSource, /function openProject\(/, "Renderer lacks generic project open.");
assert.match(rendererSource, /function resolveLocalProject\(/, "Renderer lacks shared project resolver.");
assert.doesNotMatch(rendererSource, /return[^\n]*(app_password|password|secret|token)[^\n]*\bmeta\b/, "Discovery must not return secret values.");

// 3. Agent-facing instructions never teach credential/env-first setup.
const publicTexts = [
  INSTRUCTIONS,
  CONTEXT_WORKFLOW_DOC,
  await fs.readFile(path.join(MCP_ROOT, "src", "prompts.js"), "utf8"),
  await fs.readFile(path.join(MCP_ROOT, "README.md"), "utf8"),
];
for (const [index, text] of publicTexts.entries()) {
  assert.match(text, /inf_app_reload/, `Public text ${index} must document the safe reload tool.`);
  assert.match(text, /inf_project_open[\s\S]{0,240}editor view/, `Public text ${index} must document workspace-to-editor navigation.`);
  assert.doesNotMatch(text, /Use inf_status, environment variables, or inf_configure/, `Credential-first hint in text ${index}.`);
  assert.doesNotMatch(text, /opencode mcp add[^\n]*INFINITY_WP_/, `Env setup command in text ${index}.`);
  assert.doesNotMatch(text, /Copy this file to \.env and fill in/, `Env-first instruction in text ${index}.`);
}
assert.match(INSTRUCTIONS, /inf_integrations/, "Instructions must point agents to integration discovery.");
assert.match(INSTRUCTIONS, /never ask the user for a site URL/i, "Instructions must forbid credential prompts.");
assert.match(CONTEXT_WORKFLOW_DOC, /normal, WordPress, and future-integration projects/, "Workflow must be integration-agnostic.");

// Prompts must expose the context-first workflow and never ask for credentials.
assert.ok(promptNames.includes("infinitely_context_first_implement"));

const wpClientSource = await fs.readFile(path.join(MCP_ROOT, "src", "wp-client.js"), "utf8");
assert.doesNotMatch(wpClientSource, /Use inf_status, environment variables, or inf_configure/);

// 4. A project without a saved WordPress connection fails with integration-agnostic guidance.
const client = new WordPressClient({});
let error;
try {
  client.assertReady();
} catch (caught) {
  error = caught;
}
assert.ok(error instanceof Error, "assertReady must fail without a saved connection.");
assert.match(error.message, /no saved WordPress connection/);
assert.match(error.message, /normal, WordPress, and future-integration projects/);
assert.match(error.message, /Do not ask the user for credentials or environment variables/);
assert.doesNotMatch(error.message, /inf_configure|INFINITY_WP_|Use inf_status/);

console.log("OK: MCP surface is integration-agnostic; generic discovery and editor tools are always available; no credential prompts.");
