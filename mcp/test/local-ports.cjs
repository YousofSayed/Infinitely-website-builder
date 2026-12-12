"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const localPorts = require(path.resolve(__dirname, "..", "..", "desktop", "utils", "mcp-local-ports.cjs"));

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "inf-mcp-fixed-ports-"));
}

(async () => {
  const directories = [];
  try {
    assert.equal(localPorts.DEFAULTS.http, 54606);
    assert.equal(localPorts.DEFAULTS.https, 54607);
    assert.deepEqual(
      localPorts.buildCandidates({ preferredPort: 54606, reservedPorts: [54607], fallbackSpan: 2 }),
      [54606, 54605, 54608, 54604],
    );

    const missing = tempDir();
    directories.push(missing);
    assert.deepEqual(localPorts.read(missing), localPorts.DEFAULTS);

    fs.writeFileSync(path.join(missing, localPorts.PORT_FILE), "not json", "utf8");
    assert.deepEqual(localPorts.read(missing), localPorts.DEFAULTS);

    localPorts.remember(missing, "http", 55001);
    assert.equal(localPorts.read(missing).http, 55001);
    assert.equal(localPorts.read(missing).https, 54607);

    const saved = tempDir();
    directories.push(saved);
    localPorts.remember(saved, "http", 55002);
    const seenSaved = [];
    const savedStart = await localPorts.startWithFixedPort({
      start: async (options) => {
        seenSaved.push(options.port);
        return { port: options.port, url: "http://127.0.0.1/mcp" };
      },
      directory: saved,
      key: "http",
      options: { host: "127.0.0.1", publicMode: true },
      reservedPorts: [54607],
    });
    assert.equal(savedStart.port, 55002);
    assert.deepEqual(seenSaved, [55002]);

    const fallback = tempDir();
    directories.push(fallback);
    const seenFallback = [];
    const fallbackStart = await localPorts.startWithFixedPort({
      start: async (options) => {
        seenFallback.push(options.port);
        if (options.port === 54606) {
          const error = new Error("listen EADDRINUSE: address already in use 127.0.0.1:54606");
          error.code = "EADDRINUSE";
          throw error;
        }
        return { port: options.port };
      },
      directory: fallback,
      key: "http",
      reservedPorts: [54607],
      fallbackSpan: 2,
    });
    assert.equal(fallbackStart.port, 54605);
    assert.deepEqual(seenFallback, [54606, 54605]);
    assert.equal(localPorts.read(fallback).http, 54605);

    const broken = tempDir();
    directories.push(broken);
    await assert.rejects(
      localPorts.startWithFixedPort({
        start: async () => {
          throw new Error("listener exploded");
        },
        directory: broken,
        key: "https",
        reservedPorts: [54606],
      }),
      /listener exploded/,
    );

    console.log("OK: loopback MCP ports are fixed, remembered, and conflict-safe.");
  } finally {
    for (const directory of directories) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
