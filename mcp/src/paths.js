// Path confinement helpers for local file tools. All tool paths are relative;
// absolute paths and '..' traversal are rejected before any filesystem access.
import { promises as fs } from "node:fs";
import path from "node:path";

export function normalizeRelativePath(input, label = "path") {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error(`${label} must be a non-empty relative path.`);
  }

  let value = input.trim().replace(/\\/g, "/");
  value = value.replace(/\/+$/, "");

  if (!value || value.includes("\0")) {
    throw new Error(`${label} is empty or contains an invalid character.`);
  }
  if (value.startsWith("/") || value.startsWith("//") || /^[A-Za-z]:/.test(value)) {
    throw new Error(`${label} must be relative; absolute paths are not allowed.`);
  }
  if (value.startsWith("~")) {
    throw new Error(`${label} must be relative; '~' is not expanded.`);
  }

  const parts = value.split("/");
  if (parts.some((part) => part === "..")) {
    throw new Error(`${label} must not contain '..'.`);
  }
  if (parts.some((part) => part === "" || part === ".")) {
    throw new Error(`${label} must use clean relative segments.`);
  }

  return parts.join("/");
}

export function resolveInside(root, relativePath, label = "path") {
  const normalized = normalizeRelativePath(relativePath, label);
  const absolute = path.resolve(root, ...normalized.split("/"));
  const relativeBack = path.relative(root, absolute);
  if (relativeBack.startsWith("..") || path.isAbsolute(relativeBack)) {
    throw new Error(`${label} escapes the workspace root.`);
  }
  return absolute;
}

/**
 * Reject symlinks anywhere below root. This prevents a file inside the
 * workspace from redirecting reads/writes outside it.
 */
export async function assertNoSymlinkEscape(root, absolute) {
  const relativeBack = path.relative(root, absolute);
  if (relativeBack.startsWith("..") || path.isAbsolute(relativeBack)) {
    throw new Error("Resolved path escapes the workspace root.");
  }

  let current = path.resolve(root);
  for (const part of relativeBack.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    let stat;
    try {
      stat = await fs.lstat(current);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    if (stat.isSymbolicLink()) {
      throw new Error("Symlinked paths are not allowed by infinitely-mcp.");
    }
  }
  return absolute;
}

export async function safeResolve(root, relativePath, label = "path") {
  const absolute = resolveInside(root, relativePath, label);
  return assertNoSymlinkEscape(root, absolute);
}

export function relativeDisplay(root, absolute) {
  const rel = path.relative(root, absolute);
  return rel.split(path.sep).join("/");
}
