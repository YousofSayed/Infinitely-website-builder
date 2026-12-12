"use strict";

// Stable loopback ports for the in-app MCP listeners. The preferred ports are
// fixed; if one is already taken, the app picks the next free port once and
// remembers it in userData so copied local links keep working after restarts.

const fs = require("node:fs");
const path = require("node:path");

const DEFAULTS = Object.freeze({ http: 54606, https: 54607 });
const FALLBACK_SPAN = 20;
const PORT_FILE = "mcp-local-ports.json";
const MIN_PORT = 1024;
const MAX_PORT = 65535;

function statePath(directory) {
  return path.join(directory, PORT_FILE);
}

function normalizePort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port >= MIN_PORT && port <= MAX_PORT ? port : null;
}

function read(directory) {
  const result = { ...DEFAULTS };
  try {
    const data = JSON.parse(fs.readFileSync(statePath(directory), "utf8"));
    for (const key of Object.keys(DEFAULTS)) {
      const port = normalizePort(data?.[key]);
      if (port) result[key] = port;
    }
  } catch {
    // Missing or corrupt state simply means use the fixed preferred ports.
  }
  return result;
}

function remember(directory, key, port) {
  if (!(key in DEFAULTS)) throw new Error(`Unknown local MCP port key: ${key}`);
  const normalized = normalizePort(port);
  if (!normalized) throw new Error(`Invalid local MCP port: ${port}`);
  const next = read(directory);
  next[key] = normalized;
  try {
    fs.writeFileSync(statePath(directory), `${JSON.stringify(next, null, 2)}\n`, "utf8");
  } catch (error) {
    console.warn("[MCP] Could not save the fixed local port:", error?.message);
  }
  return next;
}

function buildCandidates({ savedPort = null, preferredPort = null, reservedPorts = [], fallbackSpan = FALLBACK_SPAN } = {}) {
  const reserved = new Set(reservedPorts.map(normalizePort).filter(Boolean));
  const preferred = normalizePort(preferredPort);
  const saved = normalizePort(savedPort);
  const candidates = [saved, preferred];

  if (preferred) {
    for (let offset = 1; offset <= fallbackSpan; offset += 1) {
      candidates.push(preferred + offset);
      candidates.push(preferred - offset);
    }
  }

  const unique = [];
  for (const candidate of candidates) {
    const port = normalizePort(candidate);
    if (!port || reserved.has(port) || unique.includes(port)) continue;
    unique.push(port);
  }
  return unique;
}

function isPortInUse(error) {
  return Boolean(
    error &&
      (error.code === "EADDRINUSE" || /address already in use/i.test(String(error.message || ""))),
  );
}

async function startWithFixedPort({
  start,
  directory,
  key,
  preferredPort = DEFAULTS[key],
  options = {},
  reservedPorts = [],
  fallbackSpan = FALLBACK_SPAN,
} = {}) {
  if (typeof start !== "function") throw new Error("A listener start function is required.");
  if (!directory) throw new Error("A userData directory is required for fixed local ports.");
  if (!(key in DEFAULTS)) throw new Error(`Unknown local MCP port key: ${key}`);

  const savedPort = read(directory)[key];
  const candidates = buildCandidates({ savedPort, preferredPort, reservedPorts, fallbackSpan });
  let lastError = null;

  for (const port of candidates) {
    try {
      const started = await start({ ...options, port });
      if (!started || normalizePort(started.port) === null) {
        throw new Error(`The ${key} listener did not report a valid port.`);
      }
      remember(directory, key, started.port);
      return started;
    } catch (error) {
      if (!isPortInUse(error)) throw error;
      lastError = error;
    }
  }

  const error = new Error(`No free local MCP port is available for ${key}.`);
  error.code = "MCP_PORT_UNAVAILABLE";
  error.cause = lastError;
  throw error;
}

module.exports = {
  DEFAULTS,
  FALLBACK_SPAN,
  PORT_FILE,
  buildCandidates,
  isPortInUse,
  normalizePort,
  read,
  remember,
  startWithFixedPort,
  statePath,
};
