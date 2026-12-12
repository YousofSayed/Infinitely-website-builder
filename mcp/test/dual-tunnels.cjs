"use strict";

// Regression: the free fixed ngrok link and the Cloudflare quick tunnel must
// both run side by side, with both copyable URLs in status, no token leak, and
// the first successful ngrok hostname pinned for reuse on later starts.

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..", "..");
const tempRoot = path.join(__dirname, ".tmp-dual-tunnels");
const userData = path.join(tempRoot, "userData");
fs.rmSync(tempRoot, { recursive: true, force: true });
fs.mkdirSync(userData, { recursive: true });

const savedEnv = new Map(
  Object.entries(process.env).filter(([key]) => /^INFINITY_|^MCP_/i.test(key)),
);
for (const key of savedEnv.keys()) delete process.env[key];
process.env.MCP_TUNNEL_SKIP_READY_CHECK = "1";
// This suite drives ngrok with fake tokens; never call the real ngrok API.
process.env.MCP_FIXED_LINK_SKIP_DISCOVERY = "1";

const ngrokToken = "ngrok_dual_tunnel_test_token_1234567890";
const fixedHost = "fixed-test.ngrok-free.app";
let copiedText = "";
// "", "reject" (ERR_NGROK_313), or "offline" (temporary failure).
let failPinnedNgrok = "";
const spawned = [];

function argValue(args, flag) {
  const index = args.indexOf(flag);
  return index === -1 ? null : args[index + 1];
}

function fakeSpawn(command, args, options) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.kill = () => {
    process.nextTick(() => child.emit("exit", 0, null));
    return true;
  };
  spawned.push({ command, args, options });

  const isNgrok = /ngrok/i.test(String(command));
  const pinnedFailure =
    isNgrok && argValue(args, "--url") !== null ? failPinnedNgrok : "";
  process.nextTick(() => {
    if (pinnedFailure) {
      if (pinnedFailure === "reject") {
        child.stderr.emit(
          "data",
          Buffer.from(
            `${JSON.stringify({
              level: "error",
              msg: "failed to start tunnel",
              err: "ERR_NGROK_313: cannot bind custom hostname on free plan",
            })}\n`,
          ),
        );
      }
      child.emit("exit", 1, null);
      return;
    }
    const payload = isNgrok
      ? `${JSON.stringify({
          level: "info",
          msg: "started tunnel",
          url: `https://${fixedHost}`,
        })}\n`
      : `${JSON.stringify({
          level: "info",
          message:
            "Your quick Tunnel has been created! Visit it at: https://quick-test.trycloudflare.com",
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
  clipboard: {
    writeText: async (text) => {
      copiedText = text;
    },
  },
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === "electron") return fakeElectron;
  if (request === "node:child_process") {
    return { ...originalLoad.call(this, request, parent, isMain), spawn: fakeSpawn };
  }
  return originalLoad.call(this, request, parent, isMain);
};

let fixedLink;
let mcp;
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

function ngrokSpawns() {
  return spawned.filter((item) => /ngrok/i.test(String(item.command)));
}

async function main() {
  const project = {
    id: 91,
    name: "Dual tunnel project",
    app_type: "normal",
    postType: "page",
    currentPageId: "index",
    wp_meta: {},
  };

  try {
    const first = await mcp.start(project);

    assert.equal(first.running, true);
    assert.equal(first.publicProvider, "ngrok");
    assert.equal(first.publicLinkFixed, true);
    assert.equal(first.fixedTunnelStatus, "running");
    assert.equal(first.quickTunnelStatus, "running");
    assert.match(first.publicUrl, /^https:\/\/fixed-test\.ngrok-free\.app\/mcp\?token=REDACTED/);
    assert.match(
      first.quickPublicUrl,
      /^https:\/\/quick-test\.trycloudflare\.com\/mcp\?token=REDACTED/,
      "The Cloudflare quick tunnel URL was not returned beside ngrok.",
    );
    assert.equal(first.quickPublicLinkAvailable, true);
    assert.equal(JSON.stringify(first).includes(ngrokToken), false);

    const firstNgrok = ngrokSpawns();
    assert.equal(firstNgrok.length, 1, "The fixed tunnel should start once on the first run.");
    assert.equal(
      firstNgrok[0].args.includes("--url"),
      false,
      "A free account must omit --url so ngrok uses its static dev domain.",
    );
    assert.equal(argValue(firstNgrok[0].args, "--name"), "infinitely-mcp");
    assert.equal(
      fixedLink.getHost(),
      fixedHost,
      "The first successful ngrok hostname was not observed.",
    );
    assert.equal(
      first.fixedLink.stable,
      false,
      "A single observation must not be reported as a stable dev domain.",
    );
    assert.equal(
      fixedLink.getDevDomain(),
      "",
      "A random host must never be pinned as a dev domain.",
    );

    copiedText = "";
    await mcp.copyQuickPublicLink();
    assert.match(
      copiedText,
      /^https:\/\/quick-test\.trycloudflare\.com\/mcp\?token=[0-9a-f]{48}$/,
      "Copying the temporary HTTPS link failed.",
    );
    assert.equal(spawned.length, 2, "Both tunnel processes should run at the same time.");
    assert.ok(
      spawned.some((item) => /cloudflared/i.test(item.command)),
      "Cloudflare tunnel was not spawned.",
    );

    const stopped = await mcp.stop();
    assert.equal(stopped.publicLinkAvailable, false);
    assert.equal(stopped.quickPublicLinkAvailable, false);
    assert.equal(stopped.fixedTunnelStatus, "stopped");
    assert.equal(stopped.quickTunnelStatus, "stopped");

    // Second run: the same hostname again proves the account has a static free
    // dev domain, so it is promoted to an explicit pin.
    spawned.length = 0;
    const second = await mcp.start(project);
    const secondNgrok = ngrokSpawns();
    assert.equal(secondNgrok.length, 1);
    assert.equal(
      secondNgrok[0].args.includes("--url"),
      false,
      "The second run must still omit --url until the host repeats.",
    );
    assert.equal(
      second.publicUrl,
      first.publicUrl,
      "The free dev domain changed between runs.",
    );
    assert.equal(
      fixedLink.getDevDomain(),
      fixedHost,
      "The repeated host was not promoted to a dev domain.",
    );
    assert.equal(second.fixedLink.stable, true);
    await mcp.stop();

    // Third run: the verified dev domain is requested explicitly.
    spawned.length = 0;
    const third = await mcp.start(project);
    const thirdNgrok = ngrokSpawns();
    assert.equal(thirdNgrok.length, 1);
    assert.equal(
      argValue(thirdNgrok[0].args, "--url"),
      `https://${fixedHost}`,
      "The verified dev domain was not pinned explicitly.",
    );
    assert.equal(third.publicUrl, first.publicUrl);
    await mcp.stop();

    // Fourth run: ngrok refuses the dev domain. The app must drop it and retry
    // once with the automatic dev domain instead of failing the whole link.
    spawned.length = 0;
    failPinnedNgrok = "reject";
    const fourth = await mcp.start(project);
    const fourthNgrok = ngrokSpawns();
    assert.equal(fourthNgrok.length, 2, "A rejected dev domain should cause one automatic retry.");
    assert.equal(argValue(fourthNgrok[0].args, "--url"), `https://${fixedHost}`);
    assert.equal(
      fourthNgrok[1].args.includes("--url"),
      false,
      "The fallback must let ngrok assign its own dev domain.",
    );
    assert.equal(
      fourth.publicUrl,
      first.publicUrl,
      "The public link changed after the dev-domain fallback.",
    );
    assert.equal(fourth.publicProvider, "ngrok");
    assert.equal(fourth.fixedTunnelStatus, "running");
    assert.equal(fourth.quickTunnelStatus, "running");
    assert.equal(fixedLink.getDevDomain(), fixedHost, "The replacement dev domain was not remembered.");
    assert.equal(JSON.stringify(fourth).includes(ngrokToken), false);

    await mcp.stop();

    // A temporary outage must not clear the pin. The next retry keeps the same
    // explicit dev domain so saved connectors never see a rotated host.
    spawned.length = 0;
    failPinnedNgrok = "offline";
    const offline = await mcp.start(project);
    const offlineNgrok = ngrokSpawns();
    assert.equal(offline.fixedTunnelStatus, "error");
    assert.equal(offlineNgrok.length, 1, "An offline failure must not spawn a random fallback.");
    assert.equal(argValue(offlineNgrok[0].args, "--url"), `https://${fixedHost}`);
    assert.equal(
      fixedLink.getDevDomain(),
      fixedHost,
      "A temporary outage must not clear the permanent dev-domain pin.",
    );
    await mcp.stop();

    spawned.length = 0;
    failPinnedNgrok = "";
    const recovered = await mcp.start(project);
    const recoveredNgrok = ngrokSpawns();
    assert.equal(recovered.fixedTunnelStatus, "running");
    assert.equal(recoveredNgrok.length, 1);
    assert.equal(argValue(recoveredNgrok[0].args, "--url"), `https://${fixedHost}`);
    assert.equal(recovered.publicUrl, first.publicUrl);
    assert.equal(recovered.fixedLink.stable, true);
    await mcp.stop();

    console.log(
      "OK: free dev domain is detected by repetition, pinned only when stable, survives an outage, falls back only on explicit rejection, and Cloudflare quick tunnel runs beside it.",
    );
  } finally {
    restoreEnv();
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
});
