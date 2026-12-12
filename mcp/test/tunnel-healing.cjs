"use strict";

// Regression: a fixed/quick tunnel that fails right after a restart, or dies
// after it was already ready, must be cleared and restarted by the supervisor
// without the user pressing anything. App quit must also kill the children
// synchronously so the free dev domain is released before the next launch.

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..", "..");
const tempRoot = path.join(__dirname, ".tmp-tunnel-healing");
const userData = path.join(tempRoot, "userData");
fs.rmSync(tempRoot, { recursive: true, force: true });
fs.mkdirSync(userData, { recursive: true });

const savedEnv = new Map(
  Object.entries(process.env).filter(([key]) => /^INFINITY_|^MCP_/i.test(key)),
);
for (const key of savedEnv.keys()) delete process.env[key];
process.env.MCP_TUNNEL_SKIP_READY_CHECK = "1";
process.env.MCP_FIXED_LINK_SKIP_DISCOVERY = "1";
process.env.MCP_TUNNEL_HEAL_INTERVAL_MS = "40";

const ngrokToken = "ngrok_tunnel_healing_test_token_1234567890";
const fixedHost = "healing-test.ngrok-free.app";
const quickHost = "healing-quick.trycloudflare.com";
// Number of upcoming ngrok spawns that should fail before producing a URL.
let failNgrok = 1;
const spawned = [];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fakeSpawn(command, args, options) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.killed = false;
  child.exitedFlag = false;
  child.kill = () => {
    child.killed = true;
    child.exitedFlag = true;
    process.nextTick(() => child.emit("exit", 0, null));
    return true;
  };

  const isNgrok = /ngrok/i.test(String(command));
  const entry = { command, args, options, child, isNgrok };
  spawned.push(entry);

  process.nextTick(() => {
    if (isNgrok && failNgrok > 0) {
      failNgrok -= 1;
      child.exitedFlag = true;
      child.emit("exit", 1, null);
      return;
    }
    const url = isNgrok ? fixedHost : quickHost;
    const payload = isNgrok
      ? `${JSON.stringify({ level: "info", msg: "started tunnel", url: `https://${url}` })}\n`
      : `${JSON.stringify({
          level: "info",
          message: `Your quick Tunnel has been created! Visit it at: https://${url}`,
        })}\n`;
    child[isNgrok ? "stdout" : "stderr"].emit("data", Buffer.from(payload));
  });
  return child;
}

const fakeElectron = {
  app: {
    isPackaged: false,
    getPath: (name) => (name === "userData" ? userData : path.join(tempRoot, String(name))),
  },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (value) => Buffer.from(`v1:${value}`),
    decryptString: (value) => String(value).replace(/^v1:/, ""),
  },
  clipboard: { writeText: async () => {} },
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === "electron") return fakeElectron;
  if (request === "node:child_process") {
    return { ...originalLoad.call(this, request, parent, isMain), spawn: fakeSpawn };
  }
  return originalLoad.call(this, request, parent, isMain);
};

let mcp;
let fixedLink;
try {
  fixedLink = require(path.join(projectRoot, "desktop", "utils", "mcp-fixed-link.cjs"));
  fixedLink.setToken(ngrokToken);
  mcp = require(path.join(projectRoot, "desktop", "utils", "mcp.cjs"));
} finally {
  Module._load = originalLoad;
}

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (/^INFINITY_|^MCP_/i.test(key)) delete process.env[key];
  }
  for (const [key, value] of savedEnv) process.env[key] = value;
}

function ngrokEntries() {
  return spawned.filter((item) => item.isNgrok);
}

async function main() {
  const project = {
    id: 92,
    name: "Tunnel healing project",
    app_type: "normal",
    postType: "page",
    currentPageId: "index",
    wp_meta: {},
  };

  try {
    const first = await mcp.start(project);
    assert.equal(first.fixedTunnelStatus, "error", "The first ngrok start was expected to fail.");
    assert.equal(ngrokEntries().length, 1);

    // The supervisor should retry on its own with no explicit start call.
    await sleep(400);
    const healed = mcp.status();
    assert.equal(healed.fixedTunnelStatus, "running", "The failed fixed tunnel was not healed.");
    assert.equal(healed.publicLinkFixed, true);
    assert.ok(ngrokEntries().length >= 2, "The supervisor did not spawn a replacement tunnel.");

    // A tunnel that dies after it was ready must be cleared and replaced too.
    const active = ngrokEntries().at(-1);
    const beforeExit = ngrokEntries().length;
    active.child.exitedFlag = true;
    active.child.emit("exit", 1, null);
    await sleep(400);
    const afterDeath = mcp.status();
    assert.equal(afterDeath.fixedTunnelStatus, "running", "A dead ready tunnel was not replaced.");
    assert.ok(
      ngrokEntries().length > beforeExit,
      "A tunnel that exited after becoming ready was not restarted.",
    );

    // App quit must kill the tunnel children synchronously and never throw.
    mcp.shutdownNow();
    const activeNow = ngrokEntries().at(-1);
    assert.equal(activeNow.child.killed, true, "shutdownNow did not kill the active tunnel.");
    const runningAfterKill = ngrokEntries().filter((item) => !item.child.exitedFlag);
    assert.equal(runningAfterKill.length, 0, "A tunnel child survived shutdownNow.");

    await mcp.stop();
    const stopped = mcp.status();
    assert.equal(stopped.fixedTunnelStatus, "stopped");
    assert.equal(stopped.quickTunnelStatus, "stopped");
    assert.equal(JSON.stringify(stopped).includes(ngrokToken), false);

    console.log(
      "OK: failed and unexpectedly dead tunnels self-heal, and shutdownNow kills the children so the dev domain is released.",
    );
  } finally {
    restoreEnv();
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
});
