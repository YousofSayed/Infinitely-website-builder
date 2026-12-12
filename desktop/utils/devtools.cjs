// AI device tools. Every privileged operation stays in the main process:
// commands are allow-listed and spawned without a shell, and all paths are
// confined to a user-visible device workspace.

const fs = require("fs");
const fsp = fs.promises;
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { app, dialog, BrowserWindow } = require("electron");
const spawn = require("cross-spawn");
const { secureHandle, secureOn } = require("./ipc-security.cjs");
const {
  ALLOWED_COMMANDS,
  validateCommand,
  safeRelativePath,
  safeJoin,
  isInside,
} = require("./devtoolsCore.cjs");

const MAX_FILES = 100;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_TOTAL_FILE_BYTES = 2 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 512 * 1024;
const DEFAULT_TIMEOUT_MS = 120000;
const MAX_TIMEOUT_MS = 600000;

const activeCommands = new Map();

const dataDir = () => app.getPath("userData");
const WORKSPACE_FILE = path.join(app.getPath("userData"), "devtools-workspace.json");

function readJson(file, fallback) {
  try {
    const raw = fs.readFileSync(file, "utf8");
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
}

function currentWorkspace() {
  const stored = readJson(WORKSPACE_FILE, {});
  const candidate = stored?.path && typeof stored.path === "string" ? stored.path : "";
  if (candidate) {
    try {
      fs.mkdirSync(candidate, { recursive: true });
      return path.resolve(candidate);
    } catch {
      // Fall back to the app-owned folder if a user-chosen folder disappeared.
    }
  }

  const fallback = path.join(dataDir(), "infinitely-workspace");
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function assertInside(root, target, message = "Path must stay inside the device workspace.") {
  if (!isInside(root, target)) throw new Error(message);
  return path.resolve(target);
}

// Resolve symlinks for the deepest existing ancestor so a symlink cannot
// redirect a write outside the workspace.
function assertRealPathInside(target, root) {
  const realRoot = fs.realpathSync(path.resolve(root));
  let probe = path.resolve(target);
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realProbe = fs.realpathSync(probe);
  assertInside(realRoot, realProbe);
  return path.resolve(target);
}

function redact(text) {
  return String(text)
    .replace(/(--(?:api[-_]?key|token|password|passwd|secret|bearer)[= ]+)([^\s]+)/gi, "$1[redacted]")
    .replace(/(https?:\/\/)[^\s:/@]+:[^\s@]+@/gi, "$1[redacted]@");
}

function minimalEnv() {
  return {
    PATH: process.env.PATH || "",
    SystemRoot: process.env.SystemRoot || "",
    HOME: process.env.HOME || os.homedir(),
    USERPROFILE: process.env.USERPROFILE || os.homedir(),
    TEMP: os.tmpdir(),
    TMP: os.tmpdir(),
    NO_COLOR: "1",
    FORCE_COLOR: "0",
    CI: "1",
  };
}

function validateFilesPayload(payload) {
  const files = payload?.files;
  if (!Array.isArray(files) || !files.length) throw new Error("No files were provided.");
  if (files.length > MAX_FILES) throw new Error(`Too many files (max ${MAX_FILES}).`);

  let total = 0;
  return files.map((file, index) => {
    const relative = safeRelativePath(file?.path, `file ${index + 1} path`);
    if (relative === ".") throw new Error("A file path cannot be the workspace root.");
    const content = String(file?.content ?? "");
    const bytes = Buffer.byteLength(content, "utf8");
    if (bytes > MAX_FILE_BYTES) throw new Error(`File ${relative} is larger than 512 KB.`);
    total += bytes;
    if (total > MAX_TOTAL_FILE_BYTES) throw new Error("The total write size is larger than 2 MB.");
    return { path: relative, content, bytes };
  });
}

async function writeFilesInternal({ files, root, includePrevious = true }) {
  const written = [];
  for (const file of files) {
    const target = assertInside(root, safeJoin(root, file.path, "file path"));
    assertRealPathInside(target, root);
    const stat = fs.existsSync(target) ? fs.statSync(target) : null;
    if (stat && !stat.isFile()) throw new Error(`${file.path} is not a file.`);
    await fsp.mkdir(path.dirname(target), { recursive: true });

    const previous = includePrevious && stat ? await fsp.readFile(target, "utf8") : null;
    await fsp.writeFile(target, file.content, "utf8");
    written.push({
      path: file.path,
      previous,
      created: !stat,
      bytes: Buffer.byteLength(file.content, "utf8"),
    });
  }
  return written;
}

async function deleteFilesInternal({ paths, root }) {
  const removed = [];
  for (const file of paths) {
    const relative = safeRelativePath(file, "file path");
    if (relative === ".") continue;
    const target = assertInside(root, safeJoin(root, relative, "file path"));
    assertRealPathInside(target, root);
    const stat = fs.existsSync(target) ? fs.statSync(target) : null;
    if (!stat || !stat.isFile()) continue;
    await fsp.unlink(target);
    removed.push(relative);
  }
  return removed;
}

function registerDevtoolsIpc() {
  secureHandle("devtools:status", async () => {
    return {
      ok: true,
      available: true,
      workspace: currentWorkspace(),
      allowedCommands: [...ALLOWED_COMMANDS],
    };
  });

  secureHandle("devtools:choose-workspace", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win, {
      title: "Choose a folder for AI-created files",
      buttonLabel: "Use this folder",
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || !result.filePaths?.length) return { canceled: true };

    const chosen = path.resolve(result.filePaths[0]);
    await fsp.mkdir(chosen, { recursive: true });
    writeJson(WORKSPACE_FILE, { path: chosen, updatedAt: new Date().toISOString() });
    return { canceled: false, workspace: chosen };
  });

  secureHandle("devtools:run-command", async (event, payload) => {
    const root = currentWorkspace();
    const spec = validateCommand(payload?.command);
    const cwd = assertRealPathInside(safeJoin(root, payload?.cwd || ".", "working directory"), root);
    const stat = fs.statSync(cwd);
    if (!stat.isDirectory()) throw new Error("The working directory is not a folder.");

    const requestId = String(payload?.requestId || `cmd_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`);
    if (activeCommands.has(requestId)) throw new Error("A command with this id is already running.");

    const requestedTimeout = Number(payload?.timeoutMs);
    const timeoutMs = Number.isFinite(requestedTimeout)
      ? Math.min(Math.max(requestedTimeout, 1000), MAX_TIMEOUT_MS)
      : DEFAULT_TIMEOUT_MS;

    const child = spawn(spec.command, spec.args, {
      cwd,
      env: minimalEnv(),
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    activeCommands.set(requestId, { child });

    let output = "";
    let truncated = false;
    let settled = false;
    let timedOut = false;

    const append = (stream, chunk) => {
      const text = redact(chunk.toString("utf8"));
      const room = MAX_OUTPUT_BYTES - Buffer.byteLength(output, "utf8");
      if (room <= 0) {
        truncated = true;
        return;
      }
      const buffer = Buffer.from(text, "utf8");
      const kept = buffer.subarray(0, room).toString("utf8");
      output += kept;
      if (buffer.length > room) truncated = true;
      event.sender.send("devtools:output", { requestId, stream, text: kept });
    };

    return new Promise((resolve, reject) => {
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        activeCommands.delete(requestId);
        if (error) reject(error);
      };

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGTERM");
        } catch {}
        setTimeout(() => {
          if (!settled && !child.killed) {
            try {
              child.kill("SIGKILL");
            } catch {}
          }
        }, 2000).unref();
      }, timeoutMs);

      child.stdout.on("data", (chunk) => append("stdout", chunk));
      child.stderr.on("data", (chunk) => append("stderr", chunk));
      child.on("error", (error) => finish(new Error(`Could not run ${spec.display}: ${error.message}`)));
      child.on("close", (code, signal) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        activeCommands.delete(requestId);
        if (truncated) output += "\n[output truncated]";
        resolve({
          ok: !timedOut && code === 0,
          exitCode: code,
          signal,
          timedOut,
          command: spec.display,
          cwd: path.relative(root, cwd) || ".",
          output,
        });
      });
    });
  });

  secureOn("devtools:abort", (_event, requestId) => {
    const active = activeCommands.get(String(requestId));
    if (!active) return;
    try {
      active.child.kill("SIGTERM");
    } catch {}
  });

  secureHandle("devtools:write-files", async (_event, payload) => {
    const root = currentWorkspace();
    const files = validateFilesPayload(payload);
    const written = await writeFilesInternal({ files, root });
    return {
      ok: true,
      workspace: root,
      files: written.map(({ path: filePath, bytes }) => ({ path: filePath, bytes })),
    };
  });

  secureHandle("devtools:delete-files", async (_event, payload) => {
    const root = currentWorkspace();
    const paths = Array.isArray(payload?.paths) ? payload.paths : [];
    if (!paths.length || paths.length > MAX_FILES) throw new Error("Provide between 1 and 100 file paths.");
    const removed = await deleteFilesInternal({ paths, root });
    return { ok: true, removed };
  });
}

module.exports = { registerDevtoolsIpc };
