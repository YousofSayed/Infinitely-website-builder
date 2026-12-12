"use strict";

// OpenCode's free models (including Big Pickle) are intentionally restricted to
// the OpenCode client. The supported way to use them is through the local CLI,
// which owns authentication and enforces OpenCode's own limits. This bridge runs
// `opencode run --format json` in the main process and parses its NDJSON events.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const spawn = require("cross-spawn");

let electron = null;
try {
  const loaded = require("electron");
  if (loaded && typeof loaded === "object") electron = loaded;
} catch {}

// IDs published as free on https://opencode.ai/docs/console/models (checked 2026-11-25).
// Everything else the CLI lists is shown too; a paid model simply needs OpenCode
// credits, and the app says so when the provider asks for payment.
const FREE_MODELS = new Set([
  "big-pickle",
  "tidepool-alpha-free",
  "iceman-free",
  "deepseek-v4.1-flash-free",
  "beam-free",
  "flint-40b-free",
  "flint-v1.1-free",
  "hy4-flash-free",
  "mimo-v2.6-flash-free",
  "muse-ember-1.1-free",
  "seaglass-alpha-free",
  "subq-savant-1.4-free",
  "nemotron-3.5-lightning-free",
  "nemotron-3.5-super-vl-free",
  "jev-1.13-free",
]);

// A model line from `opencode models`: provider/model, sometimes with an extra
// path, a `~` routing prefix, a `:variant` suffix or a `#tag`.
const MODEL_TOKEN = /^[A-Za-z0-9~][A-Za-z0-9_.:@+~/~#-]*$/;
const NON_MODEL_WORDS = new Set([
  "models",
  "model",
  "available",
  "provider",
  "providers",
  "auth",
  "login",
  "usage",
  "error",
  "warning",
]);

// The whole CLI list is returned: free ids are marked, paid ones stay selectable.
function parseModelLine(raw) {
  const line = String(raw ?? "")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/\u001b\][^\u0007]*\u0007/g, "")
    .trim();
  if (!line) return null;
  const token = line
    .split(/\s+/)[0]
    .replace(/^[-*•>\s"'`]+/, "")
    .replace(/["'`,]+$/, "");
  if (!token || token.startsWith("-") || !MODEL_TOKEN.test(token)) return null;
  if (!token.includes("/")) {
    if (/[:.\]]$/.test(token)) return null;
    if (NON_MODEL_WORDS.has(token.toLowerCase())) return null;
    // Bare header words such as "Available" are not model ids.
    if (/^[A-Z][a-z]+$/.test(token)) return null;
  }
  return token;
}

// OpenCode asks for credits with different wording; answer the user in one way.
const PAYMENT_REQUIRED =
  /(?:insufficient\s+(?:credits?|funds)|not\s+enough\s+credits|requires?\s+(?:a\s+)?paid|paid\s+(?:plan|account|subscription)|payment\s+required|billing|upgrade\s+(?:your\s+)?(?:plan|account)|subscription\s+required|purchase\s+credits|402)/i;
const PAYMENT_MESSAGE =
  "This model needs a paid OpenCode plan or credits, so it cannot run for free. Add credits at https://opencode.ai/console, or pick a model marked (free).";
const AUTH_REQUIRED = /(?:not\s+(?:logged|signed)\s+in|auth(?:entication)?\s+(?:required|failed)|unauthorized|invalid\s+(?:api\s+)?key|401)/i;
const AUTH_MESSAGE =
  "OpenCode CLI is not signed in. Run: opencode auth login, then try again.";

function mapCliError(error) {
  const text = String(error?.message || error || "");
  if (PAYMENT_REQUIRED.test(text)) return new Error(PAYMENT_MESSAGE);
  if (AUTH_REQUIRED.test(text)) return new Error(AUTH_MESSAGE);
  return error instanceof Error ? error : new Error(text || "OpenCode CLI failed.");
}

const MAX_PROMPT_CHARS = 120000;
const MAX_OUTPUT_CHARS = 400000;
const CONTEXT_OVERFLOW =
  /(?:maximum\s+(?:context\s+)?(?:length|tokens?)|context[_\s-]?length[_\s-]?exceeded|context\s+window\s+(?:is\s+)?full|prompt\s+is\s+too\s+long|input\s+token\s+count|token\s+count\s+exceeds|too\s+many\s+tokens|exceeds\s+the\s+maximum\s+number\s+of\s+tokens|reduce\s+the\s+length\s+of\s+the\s+messages)/i;
let availability = { at: 0, value: null };
const AVAILABILITY_TTL_MS = 60000;

const executable = () => process.env.OPENCODE_BIN || "opencode";

function workspaceDir() {
  const base = electron?.app?.getPath ? electron.app.getPath("userData") : path.join(os.homedir(), ".infinitely-studio");
  const dir = path.join(base, "opencode-cli-workspace");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// The CLI runs in a scratch folder, not in the user's project and not in this
// repository, so the repository's AGENTS.md and opencode.json never reach it.
// Without these files the CLI uses its own edit/write/bash tools: it edits files
// directly, never calls the Infinitely MCP tools, and never asks about design.
const WORKSPACE_RULES = `# Infinitely AI — rules for OpenCode

You are the AI chat inside the Infinitely Studio desktop app.
You build and change the user's website through the Infinitely MCP server only.

1. Use MCP tools for every change: \`inf_builder_status\`, \`inf_integrations\`,
   \`inf_builder_feature_apply\`, \`inf_editor_*\`, \`inf_page_*\`,
   \`inf_library_install\`. Never edit, write or create files, and never run
   shell commands that change files. This folder is a scratch folder, not the
   user's project.
2. Start every chat with \`inf_builder_status\` and \`inf_integrations\`.
3. Ask before you open anything. If a tool returns \`PROJECT_NOT_OPEN\` or
   \`PROJECT_EDITOR_UNAVAILABLE\`, ask the user:
   "No project is open in the editor. Do you want me to open an existing project or create a new one?"
       Wait for their answer. If they want an existing project, call \`inf_local_projects\` to list, let them choose, then \`inf_project_open\` (or \`inf_open_wordpress_project\` for WordPress) with \`confirm:true\`. For a WordPress project, opening it lands on the page selector; if design tools are needed, ask whether to mount an existing page or create a new one, then use \`inf_wp_pages_list\` + \`inf_open_wordpress_project\` (page=<id or slug>) or \`inf_wp_pages_create\` (status 'publish') + \`inf_open_wordpress_project\`. If they want a new project, call \`inf_project_create\` with \`confirm:true\`. Never open a project, an editor view or a test window on your own.
4. Ask about the design before you build. Get the user's answers for purpose,
   brand colors (primary, neutral, accent), font pairing, mood and reference
   sites. Then create the theme in one call: \`inf_builder_feature_apply\` with
   \`feature:"theme"\`, \`args.operations\` = \`add_theme\` + \`set_variables\` +
   \`set_defaults\`, \`brief:{brand, colors, fonts, mood, references}\` and
   \`userApproved:true\`. Never invent a brand, never write theme CSS by hand,
   and never leave the theme or root config empty. Pages use \`var(--name)\`.
5. Open a test window only when the user asks for one, and close it after use.
   Your reply ends the work: leave no window open, no background task and no
   preview running when you stop.
6. If no \`inf_*\` tool is available, stop. Say that the Infinitely MCP server is
   not connected to OpenCode, and ask the user to add its local link in OpenCode.
7. Reply in the user's language, short and simple.
`;

// File edits and shell commands are denied here, not asked: \`opencode run\` is
// not interactive, so a prompt can only hang. The MCP tools do all the work.
const WORKSPACE_CONFIG = {
  $schema: "https://opencode.ai/config.json",
  instructions: ["AGENTS.md"],
  permission: { edit: "deny", bash: "deny", task: "deny" },
};

function writeWorkspaceFiles(dir) {
  try {
    fs.writeFileSync(path.join(dir, "AGENTS.md"), WORKSPACE_RULES, "utf8");
    fs.writeFileSync(
      path.join(dir, "opencode.json"),
      `${JSON.stringify(WORKSPACE_CONFIG, null, 2)}\n`,
      "utf8",
    );
  } catch (error) {
    console.warn("[AI] Could not write the OpenCode workspace rules:", error?.message);
  }
}

// Kill the CLI and every process it started. On Windows `child.kill()` stops
// only the .cmd wrapper, so the real opencode/node child keeps running - and
// keeps calling MCP tools - after the app has already ended the reply. That is
// the work the user still sees after the answer. `taskkill /T /F` stops the
// whole tree, so nothing runs once the run is over.
function stopProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      return;
    }
    child.kill("SIGKILL");
  } catch {}
}

const abortError = () => {
  const error = new Error("OpenCode CLI request cancelled.");
  error.aborted = true;
  return error;
};

function runCli(args, { signal, onLine, input = "", timeoutMs = 600000 } = {}) {
  return new Promise((resolve, reject) => {
    let child;
    const cwd = workspaceDir();
    writeWorkspaceFiles(cwd);
    try {
      child = spawn(executable(), args, {
        cwd,
        env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
        shell: false,
        windowsHide: true,
        // Keep stdin available for short CLI input, but never put long prompts
        // in argv: Windows has a much smaller command-line limit than macOS/Linux.
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (error) {
      reject(new Error(`Could not start OpenCode CLI: ${error.message}`));
      return;
    }

    if (child.stdin) {
      // EPIPE only means the CLI exited before consuming stdin; the close
      // handler below turns that into the real error.
      child.stdin.on("error", () => {});
      try {
        child.stdin.end(input || "", "utf8");
      } catch (error) {
        // A closed pipe is handled by the normal completion path.
      }
    }

    let settled = false;
    let stdout = "";
    let stderr = "";
    let lineBuffer = "";
    let timer = null;

    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve(value);
    };

    const onAbort = () => {
      stopProcessTree(child);
      finish(abortError());
    };

    if (signal?.aborted) return finish(abortError());
    signal?.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => {
      stopProcessTree(child);
      finish(new Error("OpenCode CLI timed out."));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString("utf8");
      stdout += text;
      if (stdout.length > MAX_OUTPUT_CHARS) stdout = stdout.slice(-MAX_OUTPUT_CHARS);
      lineBuffer += text;
      let index;
      while ((index = lineBuffer.indexOf("\n")) >= 0) {
        const line = lineBuffer.slice(0, index).trim();
        lineBuffer = lineBuffer.slice(index + 1);
        if (line) onLine?.(line);
      }
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > MAX_OUTPUT_CHARS) stderr = stderr.slice(-MAX_OUTPUT_CHARS);
    });
    child.on("error", (error) => {
      const message = error?.code === "ENOENT"
        ? "OpenCode CLI was not found. Install it with: npm install -g @opencode/cli, then run: opencode auth login"
        : `Could not run OpenCode CLI: ${error.message}`;
      finish(new Error(message));
    });
    child.on("close", (code, signalName) => {
      if (lineBuffer.trim()) onLine?.(lineBuffer.trim());
      // The run is over, so no child of it may survive. This also covers a
      // failed run that left a helper process behind.
      if (code !== 0) stopProcessTree(child);
      if (settled) return;
      if (code === 0) finish(null, { stdout, stderr });
      else finish(new Error(stderr.trim() || `OpenCode CLI exited with ${signalName || code}.`));
    });
  });
}

async function isAvailable() {
  if (availability.value && Date.now() - availability.at < AVAILABILITY_TTL_MS)
    return availability.value;

  try {
    const { stdout } = await runCli(["--version"], { timeoutMs: 15000 });
    const value = {
      available: true,
      version: stdout.trim().split("\n")[0].slice(0, 80),
      message: "",
    };
    availability = { at: Date.now(), value };
    return value;
  } catch (error) {
    const value = {
      available: false,
      version: "",
      message: error?.message || String(error),
    };
    availability = { at: Date.now(), value };
    return value;
  }
}

const prettyName = (id) =>
  id
    .replace(/^opencode\//, "")
    .split(/[_-]/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");

async function listModels({ signal } = {}) {
  const status = await isAvailable();
  if (!status.available) throw new Error(status.message);
  let stdout;
  try {
    ({ stdout } = await runCli(["models"], { signal, timeoutMs: 30000 }));
  } catch (error) {
    throw mapCliError(error);
  }

  // `opencode models` prints ONE id per line, sometimes followed by a description.
  // Keep every id the CLI reports - free and paid - so the picker shows the
  // whole catalog. Nothing is hidden here.
  const ids = new Set();
  for (const raw of stdout.split(/\r?\n/)) {
    const token = parseModelLine(raw);
    if (!token) continue;
    ids.add(token.includes("/") ? token.replace(/^opencode\/opencode\//, "opencode/") : `opencode/${token}`);
  }

  const models = [...ids].map((id) => {
    const bare = id.replace(/^opencode\//, "").replace(/#.*$/, "");
    const free = FREE_MODELS.has(bare) || /-free$|:free\b/i.test(bare);
    return {
      model: id,
      name: `${prettyName(id)}${free ? " (free)" : ""}`,
      free,
      paid: !free,
      cli: true,
    };
  });

  if (!models.length)
    throw new Error("OpenCode CLI started, but no models were returned by `opencode models`.");
  // Free models first, then every other model alphabetically.
  return models.sort((a, b) => Number(b.free) - Number(a.free) || a.model.localeCompare(b.model));
}

const textPart = (part) => {
  if (!part) return "";
  if (typeof part === "string") return part;
  if (typeof part.text === "string") return part.text;
  if (part.type === "image") return "[image attachment]";
  if (part.type === "file") return `[file: ${part.name || "attachment"}]`;
  return "";
};

function buildPrompt(system, messages) {
  const chunks = [];
  if (system) chunks.push(`INSTRUCTIONS:\n${system}`);
  for (const message of messages || []) {
    const label = message.role === "assistant" ? "ASSISTANT" : message.role.toUpperCase();
    const content = Array.isArray(message.content)
      ? message.content.map(textPart).filter(Boolean).join("\n")
      : textPart(message.content);
    if (content) chunks.push(`${label}:\n${content}`);
    for (const call of message.toolCalls || []) {
      chunks.push(`${label} TOOL CALL ${call.name}:\n${JSON.stringify(call.args ?? {})}`);
    }
  }
  const prompt = chunks.join("\n\n").trim();
  if (!prompt) return "Reply with a short status.";
  if (prompt.length > MAX_PROMPT_CHARS)
    return `${prompt.slice(0, MAX_PROMPT_CHARS)}\n\n[Earlier history omitted to fit the CLI prompt limit.]`;
  return prompt;
}

async function streamCliChat({ model, system, messages, signal, onEvent }) {
  const chosen = String(model || "").trim();
  if (!chosen) throw new Error("Choose an OpenCode model first.");
  const fullModel = chosen.includes("/") ? chosen : `opencode/${chosen}`;

  let text = "";
  let sessionId = "";
  let runtimeError = "";
  const tokens = { input: 0, output: 0, reasoning: 0 };

  // The full prompt goes through the documented --file attachment flag. Only a
  // short message is an argv item, so long chats cannot hit the OS command-line
  // length limit on Windows. The temporary file is removed after the run.
  const prompt = buildPrompt(system, messages);
  const promptFile = path.join(
    workspaceDir(),
    `infinitely-prompt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.md`,
  );
  fs.writeFileSync(promptFile, prompt, { encoding: "utf8", mode: 0o600 });

  try {
    await runCli(
      ["run", "--archived", "--format", "json", "--model", fullModel, "--file", promptFile, "Follow the instructions and conversation in the attached file."],
      {
        signal,
        onLine: (line) => {
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            return;
          }
          if (event.sessionID) sessionId = event.sessionID;
          if (event.type === "error") {
            const detail = event.message || event.error?.data?.message || event.error?.message || JSON.stringify(event.error);
            const text = String(detail || "OpenCode CLI reported an error.");
            runtimeError = CONTEXT_OVERFLOW.test(text)
              ? "The context window is full. Retrying with a compacted conversation."
              : PAYMENT_REQUIRED.test(text)
                ? PAYMENT_MESSAGE
                : AUTH_REQUIRED.test(text)
                  ? AUTH_MESSAGE
                  : text;
            return;
          }
          const part = event.part || {};
          // The CLI runs its own tools. Report them so the app shows real work
          // ("Using inf_builder_feature_apply…") and does not mark the reply
          // finished while the CLI is still changing the project.
          if (event.type === "tool_use") {
            const toolName = String(part.tool || "tool");
            const status = String(part.state?.status || "");
            const ok = status === "completed";
            const output = part.state?.output;
            const summary = typeof output === "string" ? output.slice(0, 300) : "";
            onEvent?.({ type: "tool_start", id: String(part.callID || part.id || toolName), name: toolName, args: part.state?.input });
            onEvent?.({ type: "tool_end", id: String(part.callID || part.id || toolName), name: toolName, ok, summary });
          } else if (event.type === "step_start") {
            // A step started: the CLI is about to call the model or a tool.
            // It counts as activity, so a long build is not cut off by the
            // app's "no events for 3 minutes" watchdog.
            onEvent?.({ type: "stage", text: "Working through the task…" });
          } else if (event.type === "retry") {
            onEvent?.({ type: "stage", text: "Waiting for the model to answer again…" });
          } else if (event.type === "background_wait") {
            onEvent?.({ type: "stage", text: "Waiting for a background task to finish…" });
          } else if (event.type === "text" && !part.synthetic && !part.metadata?.compaction_continue) {
            const delta = textPart(part);
            if (delta) {
              text += delta;
              onEvent?.({ type: "text", delta });
            }
          } else if (event.type === "reasoning" && typeof part.text === "string" && part.text) {
            onEvent?.({ type: "reasoning", delta: part.text });
          } else if (event.type === "step_finish" && part.tokens) {
            // Each step reports its own token counts; accumulate them like the OpenCode CLI does.
            tokens.input += Number(part.tokens.input) || 0;
            tokens.output += Number(part.tokens.output) || 0;
            tokens.reasoning += Number(part.tokens.reasoning) || 0;
          }
        },
      },
    );
  } catch (error) {
    throw mapCliError(error);
  } finally {
    try {
      fs.rmSync(promptFile, { force: true });
    } catch {}
    // The CLI chat has ended, so nothing may keep running: close every test
    // window the run opened. Otherwise a window stays on screen after the
    // reply and looks like the AI is still working.
    try {
      require("../test-window.cjs").closeAllTestWindows();
    } catch {}
  }

  if (signal?.aborted) throw abortError();
  if (runtimeError) throw new Error(runtimeError);
  const output = tokens.output + tokens.reasoning;
  return {
    text,
    toolCalls: [],
    stopReason: "end",
    usage: tokens.input || output ? { input: tokens.input, output, total: tokens.input + output } : null,
    providerData: { provider: "opencode-cli", sessionId },
  };
}

module.exports = { isAvailable, listModels, streamCliChat, FREE_MODELS };
