"use strict";

const { app, safeStorage } = require("electron");
const fs = require("node:fs");
const https = require("node:https");
const path = require("node:path");
const { startTunnel } = require("./mcp-ngrok-tunnel.cjs");

// The free ngrok authtoken and the first hostname ngrok actually issued live
// only in the Electron main process. The renderer can ask whether the token is
// configured and can set/remove it, but it can never read the token back.
// Existing local ngrok installs are detected automatically so most users never
// need to enter anything.

const FILE = "mcp-fixed-link.enc";
const TOKEN_PATTERN = /^[A-Za-z0-9_.-]{20,600}$/;
const HOST_PATTERN = /^[a-z0-9-]+(?:[.-][a-z0-9-]+)*\.ngrok(?:-free)?\.(?:app|dev|io)$/i;
const CONFIG_TOKEN_PATTERN = /^\s*(?:authtoken|auth_token):\s*["']?([A-Za-z0-9_.-]{20,600})/im;
const CLAIM_URL = "https://dashboard.ngrok.com/domains";
// ngrok's free static dev domains use the `.ngrok-free.dev` suffix. Random
// auto-assigned hosts use `.ngrok-free.app`. A `.dev` host is therefore proof of
// the account's permanent dev domain and can be pinned immediately.
const DEV_DOMAIN_PATTERN = /\.ngrok-free\.dev$/i;
const API_HOST = "api.ngrok.com";
const API_PATH = "/domains";
const DISCOVERY_TIMEOUT_MS = 8000;
const MAX_DISCOVERY_BYTES = 1000000;
const AGENT_DISCOVERY_PORT = 54609;
const AGENT_DISCOVERY_NAME = "infinitely-domain-discovery";
const AGENT_DISCOVERY_TIMEOUT_MS = 15000;

// A domain that ngrok explicitly refused for this token must not be pinned again
// on every retry. The set is process-local and is cleared when the token changes.
const rejectedDevDomains = new Set();

let cache = null;
let cacheMtime = 0;

function encryptionAvailable() {
  return Boolean(safeStorage && typeof safeStorage.isEncryptionAvailable === "function" && safeStorage.isEncryptionAvailable());
}

function filePath() {
  return path.join(app.getPath("userData"), FILE);
}

// The ngrok API needs an API key, but users only save an authtoken. When the
// account lookup cannot answer, ask the bundled agent itself which hostname it
// assigns; that answer comes from the same saved authtoken and is the real dev
// domain for a free account.
function discoveryCommand() {
  const candidates = [];
  if (app.isPackaged && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, "ngrok.exe"));
    candidates.push(path.join(process.resourcesPath, "ngrok"));
  }
  const projectRoot = path.join(__dirname, "..", "..");
  candidates.push(path.join(projectRoot, "bin", "ngrok-win32-x64.exe"));
  if (process.platform === "darwin") {
    candidates.push(path.join(projectRoot, "bin", "ngrok-darwin-arm64"));
    candidates.push(path.join(projectRoot, "bin", "ngrok-darwin-amd64"));
  } else if (process.platform !== "win32") {
    candidates.push(path.join(projectRoot, "bin", "ngrok-linux-x64"));
    candidates.push(path.join(projectRoot, "bin", "ngrok-linux-arm64"));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "ngrok";
}

function fileMtime() {
  try {
    return fs.statSync(filePath()).mtimeMs;
  } catch {
    return 0;
  }
}

function load() {
  const mtime = fileMtime();
  if (cache && mtime === cacheMtime) return cache;
  cacheMtime = mtime;
  cache = { token: "", host: "", devDomain: "", hostStable: false };
  try {
    if (encryptionAvailable() && fs.existsSync(filePath())) {
      const parsed = JSON.parse(safeStorage.decryptString(fs.readFileSync(filePath())));
      if (parsed && typeof parsed.token === "string") cache.token = parsed.token.trim();
      if (parsed && typeof parsed.host === "string" && HOST_PATTERN.test(parsed.host.trim())) {
        cache.host = parsed.host.trim().toLowerCase();
      }
      if (
        parsed &&
        typeof parsed.devDomain === "string" &&
        HOST_PATTERN.test(parsed.devDomain.trim())
      ) {
        cache.devDomain = parsed.devDomain.trim().toLowerCase();
      }
      if (parsed && parsed.hostStable === true) cache.hostStable = true;
    }
  } catch (error) {
    console.warn("[MCP] Could not read the fixed-link token vault:", error?.message);
  }
  return cache;
}

function persist() {
  if (!encryptionAvailable()) return false;
  const value = cache || load();
  fs.writeFileSync(filePath(), safeStorage.encryptString(JSON.stringify(value)));
  cacheMtime = fileMtime();
  return true;
}

function validateToken(value) {
  const token = String(value ?? "").trim();
  if (!TOKEN_PATTERN.test(token)) {
    throw new Error("That is not a valid free tunnel token. Copy the authtoken from your ngrok account.");
  }
  return token;
}

function normalizeHost(value) {
  const raw = String(value ?? "").trim();
  try {
    const parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (parsed.protocol !== "https:" || !HOST_PATTERN.test(parsed.hostname)) return "";
    return parsed.hostname.toLowerCase();
  } catch {
    return "";
  }
}

function getHost() {
  return load().host || "";
}

// Read the free dev domain from the ngrok account that owns the locally stored
// authtoken. This lets an offline/retry cycle recover the permanent host without
// asking the user to claim anything again. The token is only ever sent as a
// Bearer header; it is never placed in a URL, error, log, or status payload.
function requestDomains(token) {
  return new Promise((resolve, reject) => {
    let body = "";
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      fn(value);
    };

    const request = https.request(
      {
        hostname: API_HOST,
        path: API_PATH,
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Ng-Version": "2",
          "User-Agent": "Infinitely-Studio-MCP/1.0",
        },
      },
      (response) => {
        const status = response.statusCode || 0;
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
          if (body.length > MAX_DISCOVERY_BYTES) {
            request.destroy(new Error("The ngrok domain list was too large."));
          }
        });
        response.on("end", () => {
          if (status < 200 || status >= 300) {
            finish(reject, new Error(`ngrok domain lookup returned HTTP ${status}.`));
            return;
          }
          try {
            finish(resolve, JSON.parse(body));
          } catch {
            finish(reject, new Error("ngrok domain lookup returned invalid data."));
          }
        });
      },
    );

    request.setTimeout(DISCOVERY_TIMEOUT_MS, () => {
      request.destroy(new Error("ngrok domain lookup timed out."));
    });
    request.on("error", (error) => finish(reject, error));
    request.end();
  });
}

async function probeAssignedDomain(token) {
  let tunnel = null;
  try {
    tunnel = await startTunnel({
      port: AGENT_DISCOVERY_PORT,
      command: discoveryCommand(),
      token,
      name: AGENT_DISCOVERY_NAME,
      skipReadyCheck: true,
      timeoutMs: AGENT_DISCOVERY_TIMEOUT_MS,
    });
    const host = normalizeHost(tunnel?.url);
    return host && DEV_DOMAIN_PATTERN.test(host) ? host : "";
  } catch {
    return "";
  } finally {
    if (tunnel) await tunnel.close().catch(() => {});
  }
}

function devDomainFromPayload(payload) {
  const entries = Array.isArray(payload?.domains)
    ? payload.domains
    : Array.isArray(payload)
      ? payload
      : [];
  for (const entry of entries) {
    const raw =
      typeof entry === "string"
        ? entry
        : entry?.domain || entry?.hostname || entry?.host || entry?.name;
    const host = normalizeHost(raw);
    if (host && DEV_DOMAIN_PATTERN.test(host)) return host;
  }
  return "";
}

async function discoverDevDomain(
  token,
  requestImpl = requestDomains,
  probeImpl = probeAssignedDomain,
) {
  const value = String(token ?? "").trim();
  if (!TOKEN_PATTERN.test(value)) return "";
  try {
    const fromAccount = devDomainFromPayload(await requestImpl(value));
    if (fromAccount) return fromAccount;
  } catch {
    // An authtoken is not an API key; the agent probe below still works.
  }
  // In-app discovery must fall back to the ngrok agent. Tests can inject a
  // probe without spawning a real tunnel.
  if (requestImpl === requestDomains || probeImpl !== probeAssignedDomain) {
    try {
      return await probeImpl(value);
    } catch {
      return "";
    }
  }
  return "";
}

function rememberRejectedDevDomain(value) {
  const host = normalizeHost(value);
  if (host) rejectedDevDomains.add(host);
}

function isDevDomainRejected(value) {
  const host = normalizeHost(value);
  return Boolean(host && rejectedDevDomains.has(host));
}

// Prefer a pin that already works. Only look up the account domain when there is
// no usable pin, or when the previously pinned host was explicitly rejected.
async function autoPinDevDomain(
  token,
  requestImpl = requestDomains,
  probeImpl = probeAssignedDomain,
) {
  const existing = getDevDomain();
  if (existing && !isDevDomainRejected(existing)) return existing;
  // Test seam only; in-app sessions never set this variable.
  if (process.env.MCP_FIXED_LINK_SKIP_DISCOVERY === "1") return "";
  const discovered = await discoverDevDomain(token, requestImpl, probeImpl);
  if (!discovered || isDevDomainRejected(discovered)) return "";
  setDevDomain(discovered);
  return discovered;
}

// The dev domain is the only hostname a free account may request explicitly.
// It is never inferred from a random assignment; it must be observed as stable
// across restarts or supplied by the user.
function getDevDomain() {
  return load().devDomain || "";
}

// Remember the host ngrok actually issued. Repeating the same host across runs
// is the proof that the account has a static free dev domain; a different host
// means the link is still random and the user should claim the free dev domain.
function rememberHost(value) {
  const host = normalizeHost(value);
  if (!host) return status();
  const previous = load().host;
  load().host = host;
  load().hostStable =
    DEV_DOMAIN_PATTERN.test(host) || (Boolean(previous) && previous === host);
  if (load().hostStable && !load().devDomain) {
    // A repeated automatic assignment proves this host is valid again after an
    // earlier rejection; clear any stale rejection before pinning it.
    rejectedDevDomains.delete(host);
    load().devDomain = host;
  }
  persist();
  return status();
}

function setDevDomain(value) {
  const host = normalizeHost(value);
  load().devDomain = host;
  if (host) {
    rejectedDevDomains.delete(host);
    load().host = host;
    load().hostStable = true;
  }
  persist();
  return status();
}

function clearDevDomain() {
  if (!load().devDomain) return status();
  load().devDomain = "";
  load().hostStable = false;
  persist();
  return status();
}

function clearHost() {
  if (!load().host && !load().hostStable) return status();
  load().host = "";
  load().hostStable = false;
  persist();
  return status();
}

function configCandidates() {
  const home = (() => {
    try {
      return app.getPath("home");
    } catch {
      return process.env.USERPROFILE || "";
    }
  })();
  const appData = (() => {
    try {
      return app.getPath("appData");
    } catch {
      return process.env.APPDATA || "";
    }
  })();

  const roots = [
    home && path.join(home, ".config", "ngrok", "ngrok.yml"),
    appData && path.join(appData, "ngrok", "ngrok.yml"),
    process.env.APPDATA && path.join(process.env.APPDATA, "ngrok", "ngrok.yml"),
    process.env.XDG_CONFIG_HOME && path.join(process.env.XDG_CONFIG_HOME, "ngrok", "ngrok.yml"),
  ].filter(Boolean);

  return [...new Set(roots)];
}

function tokenFromLocalConfig() {
  for (const candidate of configCandidates()) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const match = CONFIG_TOKEN_PATTERN.exec(fs.readFileSync(candidate, "utf8"));
      if (match && TOKEN_PATTERN.test(match[1])) return match[1];
    } catch (error) {
      console.warn("[MCP] Could not read a local ngrok config:", error?.message);
    }
  }
  return "";
}

function tokenFromEnvironment() {
  const token = String(process.env.NGROK_AUTHTOKEN || "").trim();
  return TOKEN_PATTERN.test(token) ? token : "";
}

function resolveToken() {
  // Test seam only. In-app sessions never set this variable.
  if (process.env.MCP_FIXED_LINK_DISABLED === "1") return null;

  const stored = load().token;
  if (stored) return { token: stored, source: "encrypted-local" };

  const envToken = tokenFromEnvironment();
  if (envToken) return { token: envToken, source: "environment" };

  const configToken = tokenFromLocalConfig();
  if (configToken) return { token: configToken, source: "ngrok-config" };

  return null;
}

function status() {
  const resolved = resolveToken();
  const current = load();
  return {
    provider: "ngrok",
    configured: Boolean(resolved),
    source: resolved?.source || "",
    stored: Boolean(current.token),
    localConfigFound: Boolean(tokenFromLocalConfig()),
    encrypted: encryptionAvailable(),
    last4: resolved ? resolved.token.slice(-4) : "",
    host: current.host || "",
    devDomain: current.devDomain || "",
    stable: Boolean(current.devDomain) || current.hostStable === true,
    claimUrl: CLAIM_URL,
  };
}

function setToken(value) {
  const token = validateToken(value);
  const previous = { token: load().token, host: load().host, devDomain: load().devDomain, hostStable: load().hostStable };
  rejectedDevDomains.clear();
  load().token = token;
  // A different ngrok account owns a different hostname. Do not carry the old
  // pin into the new account; the next successful tunnel will save its host.
  if (previous.token !== token) {
    load().host = "";
    load().devDomain = "";
    load().hostStable = false;
  }
  const persisted = persist();
  if (!persisted) {
    load().token = previous.token;
    load().host = previous.host;
    load().devDomain = previous.devDomain;
    load().hostStable = previous.hostStable;
    throw new Error("This computer does not support encrypted local storage, so the token was not saved.");
  }
  return status();
}

function clearToken() {
  rejectedDevDomains.clear();
  load().token = "";
  load().host = "";
  load().devDomain = "";
  load().hostStable = false;
  try {
    fs.unlinkSync(filePath());
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn("[MCP] Could not remove the fixed-link token vault:", error?.message);
    }
  }
  cacheMtime = 0;
  return status();
}

module.exports = {
  CLAIM_URL,
  FILE,
  autoPinDevDomain,
  clearDevDomain,
  clearHost,
  clearToken,
  discoverDevDomain,
  getDevDomain,
  getHost,
  isDevDomainRejected,
  rememberHost,
  rememberRejectedDevDomain,
  resolveToken,
  setDevDomain,
  setToken,
  startTunnel,
  status,
};
