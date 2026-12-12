"use strict";

const { app, safeStorage } = require("electron");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

// The MCP URL carries its access token. Keeping that token stable lets Claude
// Desktop, Qwen Desktop, and other Streamable HTTP clients reuse the exact same
// link across app restarts. The token is encrypted locally and never exposed by
// status, IPC responses, or logs.

const FILE = "mcp-link-token.enc";
const TOKEN_PATTERN = /^[0-9a-f]{48}$/;

let cachedToken = null;

function encryptionAvailable() {
  return Boolean(
    safeStorage &&
      typeof safeStorage.isEncryptionAvailable === "function" &&
      safeStorage.isEncryptionAvailable(),
  );
}

function filePath() {
  return path.join(app.getPath("userData"), FILE);
}

function readStoredToken() {
  if (!encryptionAvailable()) return "";
  try {
    if (!fs.existsSync(filePath())) return "";
    const parsed = JSON.parse(safeStorage.decryptString(fs.readFileSync(filePath())));
    const token = typeof parsed?.token === "string" ? parsed.token.trim() : "";
    return TOKEN_PATTERN.test(token) ? token : "";
  } catch (error) {
    console.warn("[MCP] Could not read the saved link token:", error?.message);
    return "";
  }
}

function writeToken(token) {
  if (!encryptionAvailable()) return false;
  try {
    fs.writeFileSync(filePath(), safeStorage.encryptString(JSON.stringify({ token })));
    return true;
  } catch (error) {
    console.warn("[MCP] Could not save the link token:", error?.message);
    return false;
  }
}

function generateToken() {
  return randomBytes(24).toString("hex");
}

function getToken() {
  if (cachedToken && TOKEN_PATTERN.test(cachedToken)) return cachedToken;

  const stored = readStoredToken();
  if (stored) {
    cachedToken = stored;
    return stored;
  }

  cachedToken = generateToken();
  writeToken(cachedToken);
  return cachedToken;
}

function rotateToken() {
  cachedToken = generateToken();
  writeToken(cachedToken);
  return status();
}

function status() {
  const stored = readStoredToken();
  return {
    persistent: Boolean(stored),
    encrypted: encryptionAvailable(),
  };
}

module.exports = {
  FILE,
  getToken,
  rotateToken,
  status,
};
