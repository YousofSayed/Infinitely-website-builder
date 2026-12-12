"use strict";

// The public MCP link must survive app restarts. The hostname is fixed by the
// free tunnel token; the URL token must be encrypted locally, never exposed,
// and rotatable on demand.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..", "..");
const tempRoot = path.join(__dirname, ".tmp-link-identity");
const userData = path.join(tempRoot, "userData");
fs.rmSync(tempRoot, { recursive: true, force: true });
fs.mkdirSync(userData, { recursive: true });

const identityPath = path.join(projectRoot, "desktop", "utils", "mcp-link-identity.cjs");
const mcpPath = path.join(projectRoot, "desktop", "utils", "mcp.cjs");

const fakeElectron = {
  app: {
    isPackaged: false,
    getPath: (name) => (name === "userData" ? userData : tempRoot),
  },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (value) => Buffer.from(`v1:${value}`),
    decryptString: (value) => String(value).replace(/^v1:/, ""),
  },
  clipboard: { writeText: async () => {} },
};

function loadFreshIdentity() {
  delete require.cache[identityPath];
  delete require.cache[mcpPath];
  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === "electron") return fakeElectron;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    return require(identityPath);
  } finally {
    Module._load = originalLoad;
  }
}

function main() {
  const first = loadFreshIdentity();
  const token = first.getToken();
  assert.match(token, /^[0-9a-f]{48}$/, "The saved link token is not a strong MCP token.");

  const second = loadFreshIdentity();
  assert.equal(
    second.getToken(),
    token,
    "The MCP URL token changed between app restarts.",
  );

  const status = second.status();
  assert.equal(status.persistent, true, "The link token was not reported as persistent.");
  assert.equal(status.encrypted, true, "The link token was not reported as encrypted.");
  assert.equal(
    JSON.stringify(status).includes(token),
    false,
    "Link-token status leaked the token.",
  );

  const rotated = second.rotateToken();
  assert.equal(rotated.persistent, true, "Rotation did not keep the token persistent.");
  const afterRotation = loadFreshIdentity().getToken();
  assert.notEqual(afterRotation, token, "Rotation did not change the MCP URL token.");

  const mcpSource = fs.readFileSync(mcpPath, "utf8");
  for (const marker of ["linkIdentity.getToken()", "linkIdentity.status()", "rotateLinkToken"]) {
    assert.ok(mcpSource.includes(marker), `MCP runtime is missing ${marker}.`);
  }
  const mainSource = fs.readFileSync(
    path.join(projectRoot, "desktop", "main-process.cjs"),
    "utf8",
  );
  assert.ok(mainSource.includes("mcp:link-token-rotate"), "Main process is missing token rotation.");
  const preloadSource = fs.readFileSync(path.join(projectRoot, "desktop", "preload.cjs"), "utf8");
  assert.ok(preloadSource.includes("rotateLinkToken"), "Preload is missing token rotation.");
  const dialogSource = fs.readFileSync(
    path.join(projectRoot, "src", "components", "McpServerDialog.jsx"),
    "utf8",
  );
  assert.match(dialogSource, /Rotate MCP link token/);
  assert.match(dialogSource, /stays the same across app runs/);
  assert.match(dialogSource, /MCP link token rotated\. The server restarted/);

  console.log("OK: MCP URL token is persistent, encrypted, redacted, and rotatable.");
}

try {
  main();
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
