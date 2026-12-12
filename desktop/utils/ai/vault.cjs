"use strict";
const { app, safeStorage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

// API keys live ONLY in this process, encrypted with safeStorage. The renderer can set,
// delete and ask "is a key stored?" (plus the last 4 characters). It can never read a key back.

const { PROVIDERS, CUSTOM_BASE_PROVIDERS, OPTIONAL_KEY_PROVIDERS } = require("./providerOptions.cjs");

const FILE = "ai-keys.enc";
const MAX_KEY_LENGTH = 600;

let cache = null;

const filePath = () => path.join(app.getPath("userData"), FILE);

function load() {
  if (cache) return cache;
  cache = { providers: {} };
  try {
    if (fs.existsSync(filePath()) && safeStorage.isEncryptionAvailable()) {
      const parsed = JSON.parse(safeStorage.decryptString(fs.readFileSync(filePath())));
      if (parsed && typeof parsed.providers === "object") cache = parsed;
    }
  } catch (error) {
    console.warn("[AI] Could not read the key vault:", error?.message);
  }
  return cache;
}

function persist() {
  if (!safeStorage.isEncryptionAvailable()) return false;
  fs.writeFileSync(filePath(), safeStorage.encryptString(JSON.stringify(cache)));
  return true;
}

function assertProvider(provider) {
  if (!PROVIDERS.includes(provider)) throw new Error(`Unknown provider: ${provider}`);
}

function cleanBaseUrl(value) {
  if (value == null || value === "") return undefined;
  let url;
  try {
    url = new URL(String(value));
  } catch {
    throw new Error("The server address is not a valid URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("The server address must be http(s) without credentials, query strings or fragments.");
  }
  // Keep the path: OpenAI-compatible servers usually serve /v1/chat/completions under /v1.
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

function status() {
  const { providers } = load();
  const result = {};
  for (const name of PROVIDERS) {
    const entry = providers[name];
    result[name] = {
      hasKey: Boolean(entry?.apiKey),
      last4: entry?.apiKey ? String(entry.apiKey).slice(-4) : "",
      baseUrl: entry?.baseUrl || "",
    };
  }
  return { providers: result, encrypted: safeStorage.isEncryptionAvailable() };
}

function set(provider, payload = {}) {
  assertProvider(provider);
  const apiKey = typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";
  if (!OPTIONAL_KEY_PROVIDERS.has(provider) && !apiKey) throw new Error("Please enter an API key.");
  if (apiKey.length > MAX_KEY_LENGTH) throw new Error("That API key is too long.");
  const customBaseUrl = CUSTOM_BASE_PROVIDERS.has(provider) ? payload.baseUrl : undefined;

  const data = load();
  const previous = data.providers[provider] || {};
  data.providers[provider] = {
    apiKey: apiKey || previous.apiKey || "",
    baseUrl: customBaseUrl ? cleanBaseUrl(customBaseUrl) : undefined,
  };
  const persisted = persist();
  return { ...status(), persisted };
}

function remove(provider) {
  assertProvider(provider);
  const data = load();
  delete data.providers[provider];
  persist();
  return status();
}

// Main process only. Never expose this over IPC.
function getCredentials(provider) {
  assertProvider(provider);
  const entry = load().providers[provider] || {};
  return { apiKey: entry.apiKey || "", baseUrl: entry.baseUrl || "" };
}

module.exports = { PROVIDERS, status, set, remove, getCredentials };
