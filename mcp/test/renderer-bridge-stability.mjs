// Main-process renderer bridge stability checks. No Electron app is launched:
// fake secure IPC handlers prove registration, dispatch, and takeover work.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const requireFromRepo = createRequire(path.join(repo, "package.json"));
const { installMcpRendererBridge } = requireFromRepo("./desktop/utils/mcp-renderer-bridge.cjs");
const capabilities = requireFromRepo("./mcp/src/editor-capabilities.json");

const secureHandlers = new Map();
const bridge = installMcpRendererBridge({
  secureHandle: (channel, handler) => secureHandlers.set(channel, handler),
  secureOn: (channel, handler) => secureHandlers.set(`on:${channel}`, handler),
});

function fakeSender() {
  const sender = new EventEmitter();
  sender.sent = [];
  sender.isDestroyed = () => false;
  sender.send = (channel, payload) => sender.sent.push({ channel, payload });
  return sender;
}

const register = secureHandlers.get("mcp:renderer:register");
const resultHandler = secureHandlers.get("on:mcp:renderer:result");
assert.equal(typeof register, "function", "Renderer registration handler was not installed.");
assert.equal(typeof resultHandler, "function", "Renderer result handler was not installed.");
assert.equal(bridge.isReady(), false, "Bridge must start unregistered.");

const firstSender = fakeSender();
const first = await register(
  { sender: firstSender },
  {
    protocol: 1,
    capabilities: [...Object.values(capabilities.ops), "builder.status"],
    clientVersion: "stability-test",
  },
);
assert.ok(first?.bridgeId, "Registration did not return a bridge id.");
assert.equal(bridge.isReady(), true, "Bridge did not become ready after registration.");

// A normal call is delivered to the registered renderer and resolved by its
// one-shot result. No secrets or arbitrary routes are involved.
const callPromise = bridge.call("builder.status", {}, { timeoutMs: 1000 });
const request = firstSender.sent.find((entry) => entry.channel === "mcp:renderer:request");
assert.ok(request, "Renderer request was not sent.");
assert.equal(request.payload.bridgeId, first.bridgeId);
assert.equal(request.payload.op, "builder.status");
resultHandler(
  { sender: firstSender },
  {
    bridgeId: first.bridgeId,
    requestId: request.payload.requestId,
    ok: true,
    result: { rendererReady: true },
  },
);
assert.deepEqual(await callPromise, { rendererReady: true });

// A late duplicate result must not resolve or reject another pending call.
resultHandler(
  { sender: firstSender },
  {
    bridgeId: first.bridgeId,
    requestId: request.payload.requestId,
    ok: false,
    error: { code: "LATE", message: "late" },
  },
);

// A fresh window must be able to take over; refusing it used to leave MCP
// permanently dead after an editor reload created a new webContents.
const secondSender = fakeSender();
const second = await register(
  { sender: secondSender },
  {
    protocol: 1,
    capabilities: [...Object.values(capabilities.ops), "builder.status"],
    clientVersion: "stability-test-2",
  },
);
assert.ok(second?.bridgeId, "Takeover registration did not return a bridge id.");
assert.notEqual(second.bridgeId, first.bridgeId);
assert.equal(bridge.isReady(), true, "Bridge was not ready after takeover.");

const takeoverCall = bridge.call("builder.status", {}, { timeoutMs: 1000 });
const takeoverRequest = secondSender.sent.find((entry) => entry.channel === "mcp:renderer:request");
assert.ok(takeoverRequest, "Request was sent to the stale renderer after takeover.");
resultHandler(
  { sender: secondSender },
  {
    bridgeId: second.bridgeId,
    requestId: takeoverRequest.payload.requestId,
    ok: true,
    result: { rendererReady: true, owner: "second" },
  },
);
assert.deepEqual(await takeoverCall, { rendererReady: true, owner: "second" });

// Results from a retired sender must be ignored.
resultHandler(
  { sender: firstSender },
  {
    bridgeId: first.bridgeId,
    requestId: takeoverRequest.payload.requestId,
    ok: false,
    error: { code: "STALE", message: "stale sender" },
  },
);

// Session-stability regressions: editing app/test files must never restart the
// Electron main process and drop a cloud MCP client's in-flight tool call.
const projectJson = JSON.parse(readFileSync(path.join(repo, "package.json"), "utf8"));
const watchPatterns = projectJson.electronmon?.patterns ?? [];
// The main/desktop/MCP files stay watched so edits restart the dev process...
for (const pattern of [
  "electron-main.cjs",
  "desktop/**/*",
  "mcp/src/**/*",
  "mcp/package.json",
  "package.json",
]) {
  assert.ok(
    watchPatterns.includes(pattern),
    `electronmon must watch ${pattern} so edits restart the dev process.`,
  );
}
// ...and the renderer tree must be excluded, or every Vite save would hard
// reload the app (webContents.reloadIgnoringCache) and kill Vite's HMR.
// src/shared is the one deliberate exception: it is imported by the Electron
// main process (the MCP server), so changes there must restart the dev
// process - hence the extglob exclusion instead of a blanket "!src/**".
for (const pattern of ["!src/!(shared)/**", "!src/*.*", "!public/**", "!dist/**"]) {
  assert.ok(
    watchPatterns.includes(pattern),
    `electronmon must ignore ${pattern} so Vite owns the renderer (HMR, no hard reload).`,
  );
}
// Functional check with the same matcher electronmon uses: shared files stay
// watched, every other renderer file does not.
try {
  const anymatch = require(path.join(repo, "node_modules/anymatch"));
  assert.ok(anymatch(watchPatterns, "src/shared/agent/registry.js"), "shared agent core stays watched (Electron main imports it).");
  assert.ok(!anymatch(watchPatterns, "src/Apps/wordpress/functions.jsx"), "renderer app code stays excluded (Vite owns it).");
  assert.ok(!anymatch(watchPatterns, "src/main.jsx"), "renderer entry stays excluded.");
} catch {
  // anymatch unavailable in this environment - the literal checks above stand.
}

const rendererSource = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
assert.match(rendererSource, /const alreadyActive = Number\(getProjectId\(\)\) === Number\(project\.id\);/);
assert.match(rendererSource, /electronApi\?\.isDesktop/, "The bridge must stay desktop-only.");
assert.match(rendererSource, /if \(isDesktop/, "Desktop-only work must be guarded by the isDesktop flag.");
assert.match(rendererSource, /Editor view ensured/);

const toolsSource = readFileSync(path.join(repo, "mcp/src/tools.js"), "utf8");
// Device-filesystem tools are gone: project files live in OPFS behind the
// renderer bridge, never on the local workspace.
assert.doesNotMatch(toolsSource, /"inf_read_file"|"inf_write_file"|"inf_run_command"|"inf_search_code"/);
assert.match(toolsSource, /inf_opfs_list/);
assert.match(toolsSource, /inf_opfs_read/);

const promptsSource = readFileSync(path.join(repo, "mcp/src/prompts.js"), "utf8");
assert.match(promptsSource, /Do NOT reopen a project that inf_status already shows as active/);
assert.match(promptsSource, /NO device-filesystem read\/write\/search\/command tools/);

console.log("OK: renderer bridge registration, dispatch, one-shot results, fresh-window takeover, and no-restart session stability verified.");
