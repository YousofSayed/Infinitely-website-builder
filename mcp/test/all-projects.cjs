"use strict";

// Regression check for in-app starts: the local MCP runtime must start for any
// builder project, not only WordPress projects. Saved WordPress credentials are
// optional and session-scoped; switching projects must clear the old session.

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..", "..");
const modulePath = path.join(projectRoot, "desktop", "utils", "mcp.cjs");

const savedEnv = new Map(
  Object.entries(process.env).filter(([key]) => /^INFINITY_/i.test(key)),
);
for (const key of savedEnv.keys()) delete process.env[key];
process.env.MCP_TUNNEL_SKIP_READY_CHECK = "1";
process.env.MCP_FIXED_LINK_DISABLED = "1";

const tempUserData = path.join(__dirname, ".tmp-userdata");
const staleSessionPath = path.join(tempUserData, "mcp-session.json");
fs.mkdirSync(tempUserData, { recursive: true });
fs.writeFileSync(
  staleSessionPath,
  `${JSON.stringify({ url: "http://127.0.0.1:1/mcp?token=stale" })}\n`,
);
let copiedText = "";
let spawnedTunnel = null;
let tunnelKilled = false;

function fakeSpawn(command, args, options) {
  spawnedTunnel = { command, args, options };
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.kill = () => {
    process.nextTick(() => child.emit("exit", 0, null));
    tunnelKilled = true;
    return true;
  };
  process.nextTick(() => {
    child.stderr.emit(
      "data",
      Buffer.from(
        '{"level":"info","message":"Your quick Tunnel has been created! Visit it at: https://test-tunnel.trycloudflare.com"}',
      ),
    );
  });
  return child;
}

const fakeElectron = {
  app: {
    isPackaged: false,
    getPath: (name) =>
      name === "userData" ? tempUserData : path.join(__dirname, ".tmp-documents"),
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

let mcp;
try {
  mcp = require(modulePath);
} finally {
  Module._load = originalLoad;
}

assert.equal(
  fs.existsSync(staleSessionPath),
  false,
  "A stale MCP session file was not removed at startup",
);

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      /^INFINITY_/i.test(key) ||
      key === "MCP_TUNNEL_SKIP_READY_CHECK" ||
      key === "MCP_FIXED_LINK_DISABLED"
    ) {
      delete process.env[key];
    }
  }
  for (const [key, value] of savedEnv) process.env[key] = value;
}

async function main() {
  const normalProject = {
    id: 42,
    name: "Normal project",
    app_type: "normal",
    postType: "page",
    currentPageId: "index",
    wp_meta: {},
  };

  try {
    const started = await mcp.start(normalProject);
    assert.equal(started.running, true, "MCP did not start for a non-WordPress project");
    assert.equal(started.activeProject.id, 42, "Active project id was not reported");
    assert.equal(started.token, "", "Status leaked the MCP token");
    assert.match(started.url, /token=REDACTED/, "Status URL did not mask the MCP token");
    assert.equal(started.linkAvailable, true, "Status did not report a copyable MCP link");
    assert.equal(started.tunnelStatus, "running", "Public HTTPS tunnel did not start");
    assert.equal(started.quickTunnelStatus, "running", "Cloudflare quick tunnel did not start");
    assert.equal(started.publicProvider, "cloudflare-quick-tunnel");
    assert.equal(started.publicLinkAvailable, true, "Status did not report an HTTPS link");
    assert.equal(
      started.publicUrl,
      "https://test-tunnel.trycloudflare.com/mcp?token=REDACTED",
      "Status did not mask the public HTTPS link",
    );
    assert.equal(
      started.localHttpsLinkAvailable,
      true,
      "Status did not report a copyable local HTTPS link",
    );
    assert.match(
      started.localHttpsUrl || "",
      /^https:\/\/localhost:\d+\/mcp\?token=REDACTED$/,
      "Status did not mask the local HTTPS link",
    );
    assert.equal(
      spawnedTunnel?.args.includes("--http-host-header"),
      true,
      "Tunnel did not force a loopback Host header",
    );
    assert.equal(
      spawnedTunnel?.args.includes(`http://127.0.0.1:${started.port}`),
      true,
      "Tunnel did not forward directly to the MCP origin",
    );

    copiedText = "";
    await mcp.copyPublicLink();
    assert.match(
      copiedText,
      /^https:\/\/test-tunnel\.trycloudflare\.com\/mcp\?token=[0-9a-f]{48}$/,
      "Copy public link did not write the full HTTPS URL",
    );

    await mcp.copyLink();
    assert.match(
      copiedText,
      /^http:\/\/127\.0\.0\.1:\d+\/mcp\?token=[0-9a-f]{48}$/,
      "Copy link did not write the full private loopback URL",
    );

    copiedText = "";
    await mcp.copyLocalHttpsLink();
    assert.match(
      copiedText,
      /^https:\/\/localhost:\d+\/mcp\?token=[0-9a-f]{48}$/,
      "Copy local HTTPS link did not write the full loopback TLS URL",
    );

    copiedText = "";
    await mcp.copyLocalHttpsCertificate();
    assert.match(
      copiedText,
      /^-----BEGIN CERTIFICATE-----/,
      "Copy certificate did not write the local TLS certificate",
    );
    assert.equal(
      fs.existsSync(staleSessionPath),
      false,
      "Starting MCP recreated a session file",
    );
    assert.equal(
      started.activeProject.wordpressConfigured,
      false,
      "A project without saved credentials must not report WordPress as configured",
    );
    assert.equal(process.env.INFINITY_WP_URL, undefined, "Stale WP URL leaked into the session");
    assert.equal(
      process.env.INFINITY_WP_USERNAME,
      undefined,
      "Stale WP username leaked into the session",
    );
    assert.equal(
      process.env.INFINITY_WP_APP_PASSWORD,
      undefined,
      "Stale WP password leaked into the session",
    );
    assert.equal(
      process.env.INFINITY_MCP_IGNORE_FILE_CONFIG,
      "1",
      "On-disk config fallback was not disabled for the app session",
    );
    assert.match(
      process.env.INFINITY_MCP_PROJECT_CONTEXT || "",
      /"app_type":"normal"/,
      "Active project context was not injected",
    );

    const wpProject = {
      ...normalProject,
      id: 43,
      name: "WordPress project",
      app_type: "wordpress",
      wp_meta: {
        website_url: "https://example.test/",
        username: "mockuser",
        app_password: "mockpass",
      },
    };
    const wpStarted = await mcp.start(wpProject);
    assert.equal(
      wpStarted.activeProject.wordpressConfigured,
      true,
      "Saved WordPress connection was not detected",
    );
    assert.equal(process.env.INFINITY_WP_URL, "https://example.test", "WP URL env was not set");
    assert.equal(process.env.INFINITY_WP_USERNAME, "mockuser", "WP username env was not set");
    assert.equal(process.env.INFINITY_WP_APP_PASSWORD, "mockpass", "WP password env was not set");

    const switched = await mcp.start(normalProject);
    assert.equal(switched.running, true, "The server stopped during a project switch");
    assert.equal(switched.activeProject.id, 42, "The server did not switch to the current project");
    assert.equal(
      switched.activeProject.wordpressConfigured,
      false,
      "Old WordPress credentials persisted after switching projects",
    );
    assert.equal(process.env.INFINITY_WP_URL, undefined, "Old WP URL persisted after the switch");
    assert.equal(
      process.env.INFINITY_WP_USERNAME,
      undefined,
      "Old WP username persisted after the switch",
    );
    assert.equal(
      process.env.INFINITY_WP_APP_PASSWORD,
      undefined,
      "Old WP password persisted after the switch",
    );

    const stopped = await mcp.stop();
    assert.equal(stopped.running, false, "The MCP server did not stop");
    assert.equal(stopped.publicLinkAvailable, false, "Public HTTPS link survived stop");
    assert.equal(stopped.localHttpsLinkAvailable, false, "Local HTTPS link survived stop");
    assert.equal(tunnelKilled, true, "Public HTTPS tunnel process was not terminated");
    assert.equal(
      process.env.INFINITY_MCP_IGNORE_FILE_CONFIG,
      undefined,
      "The session config flag was not cleared",
    );
    assert.equal(
      process.env.INFINITY_MCP_PROJECT_CONTEXT,
      undefined,
      "The project context was not cleared",
    );
  } finally {
    await mcp.stop();
    restoreEnv();
  }

  console.log(
    "OK: MCP starts in any project with local and public HTTPS links; credentials are session-scoped and cleared on switch/stop.",
  );
}

main().catch((error) => {
  restoreEnv();
  console.error(`MCP ALL-PROJECTS TEST FAILED: ${error.message}`);
  process.exitCode = 1;
});
