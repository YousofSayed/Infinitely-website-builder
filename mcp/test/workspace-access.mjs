// Regression checks for zero-input MCP startup and workspace agent access.
// No app, WordPress site, or live project is required.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const read = (relative) => fs.readFile(path.join(PROJECT_ROOT, relative), "utf8");

const [
  header,
  app,
  editorNav,
  autoStart,
  mcpProject,
  projectCard,
  mainProcess,
  mcpDialog,
  recoveryPanel,
  createProjectModal,
  planLimitDialog,
  activateLicenseDialog,
  updateDialog,
  indexCss,
] = await Promise.all([
  read("src/components/Workspace/Header.jsx"),
  read("src/App.jsx"),
  read("src/components/Editor/EditorNav.jsx"),
  read("src/hooks/useMcpAutoStart.js"),
  read("src/helpers/mcpProject.js"),
  read("src/components/Workspace/Project.jsx"),
  read("desktop/main-process.cjs"),
  read("src/components/McpServerDialog.jsx"),
  read("src/components/Workspace/RecoveryPanel.jsx"),
  read("src/components/Workspace/CreateProjectModal.jsx"),
  read("src/components/PlanLimitDialog.jsx"),
  read("src/components/ActivateLicenseDialog.jsx"),
  read("src/components/UpdateDialog.jsx"),
  read("src/index.css"),
]);

// 1. Workspace has a desktop-only MCP entry that opens the shared dialog.
assert.match(header, /useMcpDialog/, "Workspace header must use the MCP dialog hook.");
assert.match(header, /showMcpDialog/, "Workspace header must expose showMcpDialog.");
assert.match(header, /electronApi\?\.isDesktop/, "Workspace MCP entry must be desktop-only.");
assert.match(header, /Open MCP server panel/, "Workspace MCP entry must be labelled.");
const loadSiteIndex = header.indexOf("Load site");
const mcpButtonIndex = header.indexOf("Open MCP server panel");
assert.ok(
  loadSiteIndex > -1 && mcpButtonIndex > loadSiteIndex,
  "MCP button must sit beside the other workspace header action buttons.",
);

// 2. The MCP icon/entry must be gone from the project (editor) view.
assert.doesNotMatch(editorNav, /Run MCP server/, "Editor nav still has the MCP entry.");
assert.doesNotMatch(editorNav, /useMcpDialog/, "Editor nav still imports the MCP dialog hook.");
assert.doesNotMatch(editorNav, /Icons\.mcp/, "Editor nav still renders the MCP icon.");

// 3. MCP starts on app load and rebinds when an active project exists.
assert.match(app, /useMcpAutoStart\(\)/, "App must start MCP on load.");
assert.match(autoStart, /db\.projects\.get\(/, "Auto-start must read the active Dexie project.");
assert.match(autoStart, /syncMcpProject/, "Auto-start must bind the active project.");
assert.match(mcpProject, /electronApi\.mcp\.start/, "Binding must use the in-app MCP start IPC.");
assert.match(mcpProject, /describeProjectIntegrations/, "MCP payload helper must expose generic integration discovery.");
assert.match(projectCard, /syncMcpProject\(project\)/, "Switching projects must rebind MCP.");
assert.match(mainProcess, /before-quit[\s\S]*mcpServer\.shutdown\(\)/, "MCP must shut down on quit.");

// 4. Every created dialog uses the same backdrop as the original Create Project modal.
for (const [name, source] of [
  ["MCP dialog", mcpDialog],
  ["recovery panel", recoveryPanel],
  ["plan limit dialog", planLimitDialog],
  ["license dialog", activateLicenseDialog],
  ["update dialog", updateDialog],
]) {
  assert.match(source, /bg-blue-950\/40/, `${name} must use the original modal backdrop.`);
}
assert.match(createProjectModal, /bg-blue-950\/40/, "Original modal backdrop changed.");
assert.doesNotMatch(mcpDialog, /bg-surface-main\/80/, "MCP dialog still has the old backdrop.");
assert.doesNotMatch(recoveryPanel, /bg-slate-950\/80/, "Recovery panel still has the old backdrop.");

// 5. The MCP dialog scrolls without painting a scrollbar.
assert.match(mcpDialog, /hideScrollBar[\s\S]*overflow-y-auto/, "MCP dialog scroll area must hide its scrollbar.");
assert.match(indexCss, /\.hideScrollBar::-webkit-scrollbar\s*\{[^}]*display:\s*none/, "hideScrollBar must hide WebKit scrollbars.");
assert.match(mcpDialog, /Infinitely Studio MCP/, "MCP dialog should suggest the professional connector name.");
assert.match(mcpDialog, /named tunnel/, "MCP dialog should explain how to get a branded fixed hostname.");

// 6. The modal is integration-agnostic and uses the latest copy.
assert.doesNotMatch(
  mcpDialog,
  /This project has no saved WordPress connection/,
  "MCP dialog still shows the outdated WordPress-only warning.",
);
assert.match(mcpDialog, /describeProjectIntegrations/, "MCP dialog must use generic integration discovery.");
assert.match(mcpDialog, /Integration tools become available/, "MCP dialog needs the generic integrations note.");
assert.match(mcpDialog, /Start server/, "MCP dialog should use the updated control labels.");
assert.match(mcpDialog, /Infinitely Studio MCP/, "MCP dialog must show the professional product name.");
assert.match(mcpDialog, /Fixed loopback ports: HTTP/, "MCP dialog must expose the fixed local ports.");

console.log("OK: workspace MCP entry, zero-input startup, project rebinding, editor-icon cleanup, and dialog styling are wired.");
