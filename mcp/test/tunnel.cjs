"use strict";

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { parseTunnelUrl, startTunnel } = require("../../desktop/utils/mcp-tunnel.cjs");

assert.equal(
  parseTunnelUrl("| https://bright-river-clouds-dance.trycloudflare.com |"),
  "https://bright-river-clouds-dance.trycloudflare.com/mcp",
);
assert.equal(
  parseTunnelUrl("https://bright-river-clouds-dance.trycloudflare.com/other/path"),
  "https://bright-river-clouds-dance.trycloudflare.com/mcp",
);
assert.equal(parseTunnelUrl("http://127.0.0.1:1234/mcp"), null);
assert.equal(parseTunnelUrl("https://example.com"), null);

function fakeChild({ emitUrl = true, exitBeforeUrl = false } = {}) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.kill = () => {
    process.nextTick(() => child.emit("exit", 0, null));
    return true;
  };
  process.nextTick(() => {
    if (emitUrl) {
      child.stderr.emit(
        "data",
        Buffer.from("Your quick Tunnel has been created! https://unit-tunnel.trycloudflare.com"),
      );
    }
    if (exitBeforeUrl) child.emit("exit", 1, null);
  });
  return child;
}

async function main() {
  let seen = null;
  const started = await startTunnel({
    port: 4321,
    command: "cloudflared-test",
    skipReadyCheck: true,
    spawnImpl: (command, args, options) => {
      seen = { command, args, options };
      return fakeChild();
    },
  });
  await started.ready;

  assert.equal(seen.command, "cloudflared-test");
  assert.equal(seen.args[0], "tunnel");
  assert.equal(seen.args.includes("127.0.0.1:4321"), true);
  assert.equal(seen.args.includes("http://127.0.0.1:4321"), true);
  assert.equal(seen.options.windowsHide, true);
  assert.equal(
    started.url,
    "https://unit-tunnel.trycloudflare.com/mcp",
    "Tunnel URL was not normalized to the MCP path",
  );
  await started.close();

  await assert.rejects(
    startTunnel({
      port: 4321,
      command: "cloudflared-test",
      skipReadyCheck: true,
      spawnImpl: () => fakeChild({ emitUrl: false, exitBeforeUrl: true }),
    }),
    /stopped before a URL was ready/,
  );

  let probes = 0;
  const ready = await startTunnel({
    port: 4321,
    command: "cloudflared-test",
    readyTimeoutMs: 1000,
    probeImpl: async (url) => {
      probes += 1;
      return url.includes("unit-tunnel.trycloudflare.com");
    },
    spawnImpl: () => fakeChild(),
  });
  await ready.ready;
  assert.equal(probes, 1, "Reachable tunnel was not accepted by the readiness probe");
  await ready.close();

  let failedProbes = 0;
  const unreachable = await startTunnel({
    port: 4321,
    command: "cloudflared-test",
    readyTimeoutMs: 300,
    probeImpl: async () => {
      failedProbes += 1;
      return false;
    },
    spawnImpl: () => fakeChild(),
  });
  await assert.rejects(unreachable.ready, /reachable in time/);
  assert.ok(failedProbes > 0, "Unreachable tunnel was never probed");

  console.log("OK: public HTTPS tunnel URL parsing, readiness gate, and process lifecycle.");
}

main().catch((error) => {
  console.error(`TUNNEL TEST FAILED: ${error.message}`);
  process.exitCode = 1;
});
