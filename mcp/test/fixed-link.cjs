"use strict";

// Regression check for the free fixed HTTPS link. The token must stay in the
// encrypted local vault, auto-detected from an existing ngrok install when
// possible, and never exposed to the renderer or logs.

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..", "..");
const tempRoot = path.join(__dirname, ".tmp-fixed-link");
const userData = path.join(tempRoot, "userData");
const home = path.join(tempRoot, "home");
fs.rmSync(tempRoot, { recursive: true, force: true });
fs.mkdirSync(userData, { recursive: true });
fs.mkdirSync(home, { recursive: true });

for (const key of [
  "NGROK_AUTHTOKEN",
  "MCP_FIXED_LINK_DISABLED",
  "MCP_FIXED_LINK_SKIP_DISCOVERY",
]) {
  delete process.env[key];
}

let spawned = null;
function fakeSpawn(command, args, options) {
  spawned = { command, args, options };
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
    child.stdout.emit(
      "data",
      Buffer.from(
        `${JSON.stringify({
          level: "info",
          msg: "started tunnel",
          url: "https://infinitely-fixed-test.ngrok-free.app",
        })}\n`,
      ),
    );
  });
  return child;
}

const fakeElectron = {
  app: {
    isPackaged: false,
    getPath: (name) =>
      name === "userData"
        ? userData
        : name === "home"
          ? home
          : path.join(tempRoot, String(name)),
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

let fixedLink;
let ngrokTunnel;
try {
  fixedLink = require(path.join(projectRoot, "desktop", "utils", "mcp-fixed-link.cjs"));
  ngrokTunnel = require(path.join(projectRoot, "desktop", "utils", "mcp-ngrok-tunnel.cjs"));
} finally {
  Module._load = originalLoad;
}

async function main() {
  const initial = fixedLink.status();
  assert.equal(initial.configured, false, "A fixed link was detected without a token.");
  assert.equal(initial.encrypted, true, "Local token encryption was not reported.");

  const token = "ngrok_test_token_1234567890";
  const saved = fixedLink.setToken(token);
  assert.equal(saved.configured, true, "The saved fixed-link token was not detected.");
  assert.equal(saved.source, "encrypted-local");
  assert.equal(saved.last4, token.slice(-4));
  assert.equal(saved.host, "", "A hostname was pinned before the first tunnel started.");
  assert.equal(
    JSON.stringify(saved).includes(token),
    false,
    "Fixed-link status leaked the full token.",
  );

  const started = await fixedLink.startTunnel({
    port: 4319,
    command: "ngrok.exe",
    token,
    skipReadyCheck: true,
  });
  assert.equal(started.url, "https://infinitely-fixed-test.ngrok-free.app/mcp");
  assert.deepEqual(spawned.args.slice(0, 2), ["http", "4319"]);
  assert.equal(
    spawned.args.includes("--url"),
    false,
    "A free account must not send --url; ngrok would reject it with ERR_NGROK_313.",
  );
  assert.equal(
    spawned.args[spawned.args.indexOf("--name") + 1],
    "infinitely-mcp",
    "The fixed endpoint was not named for reuse in the ngrok dashboard.",
  );
  assert.equal(
    spawned.args[spawned.args.indexOf("--host-header") + 1],
    "127.0.0.1:4319",
    "The fixed tunnel did not rewrite Host to the loopback MCP origin.",
  );
  assert.equal(spawned.options.env.NGROK_AUTHTOKEN, token, "Token was not passed via environment.");
  await started.close();

  const firstSeen = fixedLink.rememberHost(started.url);
  assert.equal(firstSeen.host, "infinitely-fixed-test.ngrok-free.app");
  assert.equal(
    firstSeen.stable,
    false,
    "One observation is not proof of a static free dev domain.",
  );
  assert.equal(fixedLink.getDevDomain(), "", "A random host must never be pinned as a dev domain.");
  assert.equal(
    JSON.stringify(firstSeen).includes(token),
    false,
    "Pinned-host status leaked the full token.",
  );

  const secondSeen = fixedLink.rememberHost(started.url);
  assert.equal(secondSeen.stable, true, "A repeated hostname was not recognised as stable.");
  assert.equal(fixedLink.getDevDomain(), "infinitely-fixed-test.ngrok-free.app");

  const pinned = await fixedLink.startTunnel({
    port: 4319,
    command: "ngrok.exe",
    token,
    hostname: fixedLink.getDevDomain(),
    skipReadyCheck: true,
  });
  assert.equal(pinned.url, "https://infinitely-fixed-test.ngrok-free.app/mcp");
  assert.equal(
    spawned.args[spawned.args.indexOf("--url") + 1],
    "https://infinitely-fixed-test.ngrok-free.app",
    "A verified dev domain was not requested explicitly.",
  );
  assert.equal(spawned.args[spawned.args.indexOf("--name") + 1], "infinitely-mcp");
  await pinned.close();

  const clearedHost = fixedLink.clearDevDomain();
  assert.equal(clearedHost.devDomain, "", "Clearing the dev domain did not take effect.");
  assert.equal(fixedLink.getDevDomain(), "");

  // A `.ngrok-free.dev` host is ngrok's static dev domain and is permanent on
  // first sight; no second run is needed to prove it.
  const devSeen = fixedLink.rememberHost("https://example-dev.ngrok-free.dev");
  assert.equal(
    devSeen.stable,
    true,
    "A .ngrok-free.dev host must be treated as a permanent dev domain immediately.",
  );
  assert.equal(fixedLink.getDevDomain(), "example-dev.ngrok-free.dev");

  // The account that owns the stored authtoken is the source of truth. A saved
  // token must recover its free dev domain automatically after an outage; a
  // random reserved .app host must never be pinned as a dev domain.
  fixedLink.clearDevDomain();
  const discovered = await fixedLink.discoverDevDomain(token, async () => ({
    domains: [
      { domain: "random-reserved.ngrok-free.app" },
      { hostname: "account-dev.ngrok-free.dev" },
    ],
  }));
  assert.equal(discovered, "account-dev.ngrok-free.dev");
  assert.equal(
    await fixedLink.discoverDevDomain(token, async () => ({ domains: [] })),
    "",
    "An account without a free dev domain must not invent one.",
  );
  assert.equal(
    await fixedLink.discoverDevDomain(
      token,
      async () => {
        throw new Error("ERR_NGROK_206: authtoken is not an API key");
      },
      async () => "agent-dev.ngrok-free.dev",
    ),
    "agent-dev.ngrok-free.dev",
    "A saved authtoken must recover its dev domain from the ngrok agent when the API rejects it.",
  );
  assert.equal(
    await fixedLink.discoverDevDomain(token, async () => {
      throw new Error("offline");
    }),
    "",
    "A lookup failure must be silent and must not leak a token.",
  );

  const autoPinned = await fixedLink.autoPinDevDomain(token, async () => ({
    domains: [{ domain: "auto-dev.ngrok-free.dev" }],
  }));
  assert.equal(autoPinned, "auto-dev.ngrok-free.dev");
  assert.equal(fixedLink.getDevDomain(), "auto-dev.ngrok-free.dev");
  assert.equal(fixedLink.status().stable, true, "The discovered dev domain was not pinned.");
  assert.equal(
    JSON.stringify(fixedLink.status()).includes(token),
    false,
    "Auto-discovery leaked the full token into status.",
  );

  fixedLink.rememberRejectedDevDomain("auto-dev.ngrok-free.dev");
  fixedLink.clearDevDomain();
  const skippedRejected = await fixedLink.autoPinDevDomain(token, async () => ({
    domains: [{ domain: "auto-dev.ngrok-free.dev" }],
  }));
  assert.equal(skippedRejected, "", "A rejected domain must not be pinned again on retry.");

  const noDevDomain = await fixedLink.autoPinDevDomain(token, async () => ({
    domains: [{ domain: "only-random.ngrok-free.app" }],
  }));
  assert.equal(noDevDomain, "", "A random host must not be auto-pinned as a dev domain.");
  assert.equal(fixedLink.getDevDomain(), "");

  assert.equal(
    ngrokTunnel.failureCode("msg: ERR_NGROK_313: domain not allowed"),
    " (ERR_NGROK_313)",
    "A rejected ngrok pin must be visible in the tunnel error for fallback handling.",
  );

  assert.equal(
    ngrokTunnel.requestedUrl(""),
    "",
    "An empty hostname must omit --url so ngrok uses the free dev domain.",
  );
  assert.equal(
    ngrokTunnel.requestedUrl("https://fixed.ngrok-free.dev/mcp"),
    "https://fixed.ngrok-free.dev",
    "A saved hostname was not converted to an explicit ngrok URL.",
  );
  assert.equal(
    ngrokTunnel.requestedUrl("https://evil.example.com"),
    "",
    "A non-ngrok hostname must never be passed to ngrok.",
  );
  assert.equal(
    ngrokTunnel.parseNgrokUrl('{"url":"https://fixed.ngrok.app"}'),
    "https://fixed.ngrok.app/mcp",
  );
  assert.equal(
    ngrokTunnel.parseNgrokUrl('{"url":"https://fixed.ngrok-free.dev/"}'),
    "https://fixed.ngrok-free.dev/mcp",
  );
  assert.equal(
    ngrokTunnel.parseNgrokUrl("https://dashboard.ngrok.com/agent"),
    null,
    "A ngrok dashboard URL was mistaken for a tunnel.",
  );

  const cleared = fixedLink.clearToken();
  assert.equal(cleared.configured, false, "Clearing the token did not remove fixed-link mode.");

  const configDir = path.join(home, ".config", "ngrok");
  fs.mkdirSync(configDir, { recursive: true });
  const configToken = "ngrok_config_token_abcdefgh";
  fs.writeFileSync(
    path.join(configDir, "ngrok.yml"),
    `version: 3\nagent:\n  authtoken: ${configToken}\n`,
  );
  const detected = fixedLink.status();
  assert.equal(detected.configured, true, "An installed ngrok token was not auto-detected.");
  assert.equal(detected.source, "ngrok-config");

  const mcpSource = fs.readFileSync(path.join(projectRoot, "desktop", "utils", "mcp.cjs"), "utf8");
  assert.match(mcpSource, /fixedLink\.resolveToken\(\)/);
  assert.match(mcpSource, /async function restart\(payload\)/);
  assert.match(mcpSource, /publicProvider:/);
  assert.match(mcpSource, /publicLinkFixed:/);
  assert.match(mcpSource, /quickPublicUrl:/);
  assert.match(mcpSource, /copyQuickPublicLink/);
  assert.match(mcpSource, /async function copyPermanentLink/);
  assert.match(mcpSource, /https:\/\/\$\{state\.host\}\/mcp\?token=\$\{token\}/);
  const fixedLinkSource = fs.readFileSync(
    path.join(projectRoot, "desktop", "utils", "mcp-fixed-link.cjs"),
    "utf8",
  );
  assert.match(fixedLinkSource, /async function probeAssignedDomain/);
  assert.match(fixedLinkSource, /AGENT_DISCOVERY_NAME/);
  assert.match(mcpSource, /fixedLink\.autoPinDevDomain\(resolved\.token\)/);
  assert.match(mcpSource, /fixedLink\.rememberRejectedDevDomain/);
  assert.match(mcpSource, /PIN_REJECTION_PATTERN/);
  assert.match(mcpSource, /fixedLink\.rememberHost\(startedUrl\)/);
  const mainSource = fs.readFileSync(
    path.join(projectRoot, "desktop", "main-process.cjs"),
    "utf8",
  );
  for (const channel of [
    "mcp:fixed-link-status",
    "mcp:fixed-link-set-token",
    "mcp:fixed-link-clear-token",
    "mcp:restart",
    "mcp:copy-public-link",
    "mcp:copy-permanent-link",
    "mcp:copy-quick-public-link",
  ]) {
    assert.ok(mainSource.includes(channel), `Main process is missing ${channel}.`);
  }
  const preloadSource = fs.readFileSync(path.join(projectRoot, "desktop", "preload.cjs"), "utf8");
  for (const method of [
    "fixedLinkStatus",
    "setFixedLinkToken",
    "clearFixedLinkToken",
    "restart",
    "copyPublicLink",
    "copyPermanentLink",
    "copyQuickPublicLink",
  ]) {
    assert.ok(preloadSource.includes(method), `Preload is missing ${method}.`);
  }
  const dialogSource = fs.readFileSync(
    path.join(projectRoot, "src", "components", "McpServerDialog.jsx"),
    "utf8",
  );
  assert.match(
    dialogSource,
    /MCP link — permanent — copy this[\s\S]*Free fixed HTTPS/,
    "The copyable public link must appear above the fixed-domain claim controls.",
  );
  assert.match(dialogSource, /Free fixed HTTPS/);
  assert.match(dialogSource, /ngrok-skip-browser-warning/);
  assert.match(dialogSource, /Restart link/);
  assert.match(dialogSource, /electronApi\.openExternal/);
  assert.doesNotMatch(
    dialogSource,
    /api\?\.openExternal/,
    "The MCP namespace has no openExternal method; the claim button must use the root API.",
  );
  assert.match(dialogSource, /restartActiveProject/);
  assert.match(dialogSource, /The server restarted/);
  assert.match(dialogSource, /Temporary HTTPS \(Cloudflare\)/);
  assert.match(dialogSource, /Copy temporary link/);
  assert.match(
    dialogSource,
    /if \(next\.fixedLink\) setFixedLink\(next\.fixedLink\)/,
    "The MCP dialog must refresh the pinned-host badge while polling.",
  );
  assert.doesNotMatch(dialogSource, /value=\{fixedLink\?\.[A-Za-z]+\}/);
  assert.match(
    dialogSource,
    /https:\/\/\$\{fixedLink\.host\}\/mcp\?token=REDACTED/,
    "The dialog must display the dev-domain MCP URL with the token masked.",
  );
  assert.match(
    dialogSource,
    /copyPermanentMcpLink\(\)/,
    "The modal copy button must use the resilient shared helper.",
  );
  assert.match(dialogSource, /MCP link — permanent — copy this/);
  assert.match(dialogSource, /data-mcp-id="mcp-permanent-link-copy"/);

  const functionsSource = fs.readFileSync(
    path.join(projectRoot, "src", "helpers", "functions.jsx"),
    "utf8",
  );
  assert.match(functionsSource, /export async function copyPermanentMcpLink/);
  assert.match(functionsSource, /mcpApi\.copyPermanentLink/);
  assert.match(functionsSource, /mcpApi\.copyPublicLink/);
  assert.match(
    functionsSource,
    /No handler registered\|mcp:copy-permanent-link/,
    "A stale preload must fall back instead of showing the missing-handler IPC error.",
  );

  const editorHeaderSource = fs.readFileSync(
    path.join(projectRoot, "src", "components", "Editor", "EditorHeader.jsx"),
    "utf8",
  );
  assert.doesNotMatch(editorHeaderSource, /copyPermanentMcpLink/);

  const workspaceHeaderSource = fs.readFileSync(
    path.join(projectRoot, "src", "components", "Workspace", "Header.jsx"),
    "utf8",
  );
  assert.doesNotMatch(workspaceHeaderSource, /Copy MCP link/);
  assert.doesNotMatch(workspaceHeaderSource, /copyPermanentMcpLink/);

  const packageJson = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
  );
  assert.ok(
    packageJson.build.extraResources.some((entry) => entry.to === "ngrok.exe"),
    "The free fixed-link agent is not bundled.",
  );

  console.log(
    "OK: free fixed HTTPS link is local-token backed, auto-detected, bundled, and never exposed.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });
