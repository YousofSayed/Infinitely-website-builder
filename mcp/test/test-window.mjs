// Regression: MCP agent testing environment (Electron test windows).
//
// Agents without an integrated browser must be able to verify the BUILT page
// output: open a sandboxed window on the generated page, read console/errors,
// query the DOM, evaluate assertions, screenshot, resize, close. The window
// is a plain viewer: no editor, no license/activation surface, nothing that
// bypasses or forces activation.
//
// Source-level + registration checks; no app or Electron run needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { findRawGsapUsage } from "../src/motion-guard.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const main = source("desktop/main-process.cjs");
const testWindow = source("desktop/utils/test-window.cjs");
const preload = source("desktop/preload.cjs");
const bridge = source("src/desktop/mcpRendererBridge.js");
const rendererModule = source("src/desktop/mcpTestWindow.js");

// ---------------------------------------------------------------------------
// 1. Main process: sandboxed viewer, bounded buffers, trusted channels
// ---------------------------------------------------------------------------
assert.ok(
  main.includes("registerTestWindowIpc({ secureHandle })"),
  "The test window IPC must be registered through the secure handler.",
);
assert.ok(
  testWindow.includes("nodeIntegration: false") &&
    testWindow.includes("sandbox: true") &&
    testWindow.includes("contextIsolation: true") &&
    testWindow.includes("webSecurity: true"),
  "Test windows must be sandboxed viewers (no node, sandbox on).",
);
assert.ok(
  testWindow.includes("preload: undefined"),
  "Test windows must have NO preload (no app bridge inside the window).",
);
assert.ok(
  testWindow.includes('partition: "persist:infinitely"'),
  "Test windows must share the app partition so the service worker serves the built pages.",
);
assert.ok(
  testWindow.includes("MAX_WINDOWS = 4") && testWindow.includes("MAX_LOGS = 500"),
  "Windows and console buffers must be capped.",
);
assert.ok(
  testWindow.includes("Only http(s) URLs can be opened in a test window."),
  "file:// and custom schemes must be rejected.",
);
assert.ok(
  testWindow.includes("cannot be bypassed from here") ||
    testWindow.includes("not activation"),
  "The activation boundary must be documented in the module.",
);
assert.ok(
  testWindow.includes('secureHandle("test:window:open"') &&
    testWindow.includes('secureHandle("test:window:console"') &&
    testWindow.includes('secureHandle("test:window:eval"') &&
    testWindow.includes('secureHandle("test:window:dom"') &&
    testWindow.includes('secureHandle("test:window:screenshot"') &&
    testWindow.includes('secureHandle("test:window:resize"') &&
    testWindow.includes('secureHandle("test:window:close"') &&
    testWindow.includes('secureHandle("test:window:list"'),
  "All eight test-window channels must be registered.",
);
assert.ok(
  testWindow.includes("MAX_EVAL_OUTPUT_CHARS") &&
    testWindow.includes("…[truncated]"),
  "Eval output must be bounded before it reaches the agent.",
);

// ---------------------------------------------------------------------------
// 2. Preload + renderer module
// ---------------------------------------------------------------------------
assert.ok(
  preload.includes("const testWindow = {") && preload.includes("testWindow,"),
  "The privileged claimed API must expose the testWindow namespace.",
);
assert.ok(
  rendererModule.includes("electronApi?.testWindow?.open") &&
    rendererModule.includes("electronApi.testWindow"),
  "The renderer module must call the claimed desktop API.",
);
assert.ok(
  rendererModule.includes("pages/") && rendererModule.includes("index.html"),
  "Normal projects must resolve the built page URL like the preview does.",
);
assert.ok(
  rendererModule.includes("WORDPRESS_PAGE_NOT_SELECTED"),
  "WordPress projects must resolve the selected live page URL.",
);
assert.ok(
  rendererModule.includes("no license or activation surface"),
  "The activation boundary must be documented for agents.",
);

// ---------------------------------------------------------------------------
// 3. Bridge wiring
// ---------------------------------------------------------------------------
for (const internal of [
  "test.window.open",
  "test.window.console",
  "test.window.eval",
  "test.window.dom",
  "test.window.screenshot",
  "test.window.resize",
  "test.window.close",
  "test.window.list",
]) {
  assert.ok(
    bridge.includes(`"${internal}"`),
    `Bridge must expose the internal op ${internal}.`,
  );
}
for (const tool of [
  "inf_test_window_open",
  "inf_test_window_console",
  "inf_test_window_eval",
  "inf_test_window_dom",
  "inf_test_window_screenshot",
  "inf_test_window_resize",
  "inf_test_window_close",
  "inf_test_window_list",
]) {
  assert.ok(
    bridge.includes(`"${tool}"`) && bridge.includes(`${tool}: "test.window.`),
    `Bridge must alias ${tool}.`,
  );
}
assert.ok(
  bridge.includes('"test.window.open"') && bridge.includes('"test.window.close"'),
  "Mutating test-window ops must be serialized with the other mutations.",
);

// ---------------------------------------------------------------------------
// 4. MCP tools + motion-guard exemption
// ---------------------------------------------------------------------------
const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub);
const registered = stub.handlers;
for (const tool of [
  "inf_test_window_open",
  "inf_test_window_console",
  "inf_test_window_eval",
  "inf_test_window_dom",
  "inf_test_window_screenshot",
  "inf_test_window_resize",
  "inf_test_window_close",
  "inf_test_window_list",
]) {
  assert.ok(registered.has(tool), `${tool} must be registered on the MCP server.`);
}
const tools = source("mcp/src/renderer-tools.js");
assert.ok(
  tools.includes("inf_test_window_open") &&
    tools.includes("Electron TEST WINDOW on the BUILT page output") &&
    tools.includes("no license/activation surface"),
  "inf_test_window_open must document the testing-environment contract.",
);

// The guard must not reject test snippets that exercise the page's GSAP.
const guard = source("mcp/src/motion-guard.js");
assert.ok(
  guard.includes('"test.window.eval"'),
  "test.window.eval must be exempt from the motion-authoring gate (testing is not authoring).",
);
assert.equal(findRawGsapUsage("gsap.to('.hero', { opacity: 1 });").length > 0, true);

console.log(
  "OK: MCP agents get a sandboxed Electron testing environment for built pages (console, DOM, eval, screenshot, resize) with no activation surface.",
);
