// Pure validation helpers for the AI device tools.
// No Electron or file-system access here so these rules can be verified in Node.

const path = require("path");

const MAX_ARGS = 64;
const MAX_ARG_LENGTH = 4096;

const ALLOWED_COMMANDS = new Set([
  "node",
  "npm",
  "npx",
  "pnpm",
  "yarn",
  "bun",
  "python",
  "python3",
  "py",
  "php",
  "composer",
  "git",
  "ls",
  "cat",
  "pwd",
  "echo",
]);

const DANGEROUS_TOKEN =
  /\b(rm|rmdir|del|erase|format|shutdown|reboot|taskkill|diskpart|sudo|chmod|chown|chgrp|curl|wget|powershell|pwsh|cmd|bash|sh|zsh|eval)\b/i;

/** Split a single command without a shell. Quotes group words; escapes are literal. */
function tokenizeCommand(input) {
  const text = String(input ?? "").trim();
  if (!text) throw new Error("Enter a command.");
  if (/[\0\r\n]/.test(text)) throw new Error("Commands cannot contain newlines or null bytes.");

  const tokens = [];
  let current = "";
  let quote = null;
  let hasToken = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === "\\") {
      if (index + 1 >= text.length) throw new Error("A command cannot end with an escape character.");
      current += text[index + 1];
      hasToken = true;
      index += 1;
      continue;
    }

    if (char === '"' || char === "'") {
      if (quote === null) {
        quote = char;
        hasToken = true;
      } else if (quote === char) {
        quote = null;
      } else {
        current += char;
      }
      continue;
    }

    if (/\s/.test(char)) {
      if (quote) current += " ";
      else if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
      continue;
    }

    // No shell means these characters have no useful meaning. Reject them so a
    // future refactor can never accidentally turn them into command separators.
    if (/[;&|<>()`$!%^*?\[\]{}]/.test(char)) {
      throw new Error(`Shell operator "${char}" is not allowed. Use one command with plain arguments.`);
    }

    current += char;
    hasToken = true;
  }

  if (quote) throw new Error("Unclosed quote in command.");
  if (hasToken) tokens.push(current);
  return tokens;
}

function validateCommand(input) {
  const argv = tokenizeCommand(input);
  const rawCommand = argv[0];
  const command = String(rawCommand)
    .split(/[\\/]/)
    .pop()
    .replace(/\.(cmd|bat|exe)$/i, "")
    .toLowerCase();

  if (!ALLOWED_COMMANDS.has(command)) {
    throw new Error(
      `"${rawCommand}" is not allowed. Allowed: ${[...ALLOWED_COMMANDS].join(", ")}.`,
    );
  }

  const args = argv.slice(1);
  if (args.length > MAX_ARGS) throw new Error(`Too many arguments (max ${MAX_ARGS}).`);

  const lowered = argv.join(" ").toLowerCase();
  for (const arg of args) {
    if (arg.length > MAX_ARG_LENGTH) throw new Error("An argument is too long.");
    if (/^[a-zA-Z]:/.test(arg) || arg.startsWith("//") || (/[\\/]/.test(arg) && arg.startsWith("/"))) {
      throw new Error("Absolute paths in commands are not allowed. Use a path inside the device workspace.");
    }
    if (arg.split(/[\\/]+/).includes("..")) throw new Error("Command paths cannot contain '..'.");
    if (DANGEROUS_TOKEN.test(arg)) throw new Error(`Potentially destructive argument blocked: ${arg}`);
  }

  if (/\bgit\b[\s\S]*\b(push\b[\s\S]*--force|--force\b[\s\S]*\bpush|reset\b[\s\S]*--hard|clean\b[\s\S]*-[a-z]*f)/.test(lowered)) {
    throw new Error("Force-push, hard reset and forced git clean are blocked.");
  }
  if (/\b(?:npm|pnpm|yarn)\b[\s\S]*\b(?:publish|unpublish)\b/.test(lowered)) {
    throw new Error("Publishing packages from an AI command is blocked.");
  }

  return { command, args, argv, display: argv.join(" ") };
}

/** Relative paths only; the main process resolves them under the workspace root. */
function safeRelativePath(input, label = "path") {
  const value = String(input ?? "").trim();
  if (!value || value === ".") return ".";
  if (/[\0]/.test(value)) throw new Error(`${label} contains an invalid character.`);

  const normalized = value.replace(/\\/g, "/").replace(/\/+/g, "/");
  if (/^[a-zA-Z]:/.test(normalized) || normalized.startsWith("//")) {
    throw new Error(`${label} must be relative to the device workspace.`);
  }
  const parts = normalized.replace(/^\/+/, "").replace(/\/+$/, "").split("/").filter(Boolean);
  if (!parts.length) return ".";
  if (parts.includes("..")) throw new Error(`${label} cannot contain '..'.`);
  return parts.join("/");
}

function isInside(root, target) {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function safeJoin(root, relative, label = "path") {
  const safe = safeRelativePath(relative, label);
  const target = safe === "." ? path.resolve(root) : path.resolve(root, ...safe.split("/"));
  if (!isInside(root, target)) throw new Error(`${label} must stay inside the device workspace.`);
  return target;
}

module.exports = {
  ALLOWED_COMMANDS,
  tokenizeCommand,
  validateCommand,
  safeRelativePath,
  safeJoin,
  isInside,
};
