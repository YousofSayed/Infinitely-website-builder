// MCP agent testing environment.
//
// Many MCP clients (Claude Desktop, Codex, headless agent runners, ...) have
// no integrated browser, so an agent that just built a page had no way to
// verify that the generated site actually runs. This module gives the agent
// its own Electron window that loads the BUILT page output (the exact files a
// visitor gets - served by the same service worker/origin the preview uses),
// and reports what a real browser would report:
//
//   - console messages and page errors (ring buffer, pull based)
//   - failed loads (missing css/js/images, bad urls)
//   - bounded DOM queries (exists? visible? text? rect? attributes?)
//   - JavaScript evaluation inside the page
//   - screenshots (bounded base64, like the editor screenshot tool)
//   - viewport resize (device testing)
//
// Security and scope:
//   - the window has NO preload, NO node integration, sandbox on, and it
//     shares the app partition only so the project's service worker can serve
//     the generated pages;
//   - it renders generated site pages / live page URLs. It is NOT the editor
//     and it does NOT expose license/activation state, premium features or
//     builder credentials. Activation cannot be bypassed from here and this
//     tool never forces it: it is a plain viewer for what was already built;
//   - every channel is registered through secureHandle (trusted sender only);
//   - windows are capped, buffers are capped, and every read is bounded.

const { app, BrowserWindow } = require("electron");

const MAX_WINDOWS = 4;
const MAX_LOGS = 500;
const MAX_FAILED_LOADS = 200;
const MAX_EVAL_MS = 15000;
const MAX_EVAL_OUTPUT_CHARS = 100_000;
const MAX_SCREENSHOT_BYTES = 8 * 1024 * 1024;
const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 800;

let counter = 0;
/** @type {Map<string, {
 *   id: string, win: BrowserWindow, url: string,
 *   logs: Array<object>, failedLoads: Array<object>,
 *   createdAt: number, lastError: string|null,
 * }>} */
const windows = new Map();

const safeUrl = (value) => {
  let url;
  try {
    url = new URL(String(value || ""));
  } catch {
    throw new Error("url must be an absolute http(s) URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http(s) URLs can be opened in a test window.");
  }
  if (url.username || url.password) {
    throw new Error("Test window URLs cannot contain credentials.");
  }
  return url.href;
};

const clip = (value, max = 4000) => {
  const text = String(value ?? "");
  return text.length > max ? `${text.slice(0, max)}…[+${text.length - max}]` : text;
};

const describe = (entry) => ({
  id: entry.id,
  url: entry.url,
  title: entry.win.isDestroyed() ? null : entry.win.webContents.getURL(),
  width: entry.win.isDestroyed() ? null : entry.win.getBounds().width,
  height: entry.win.isDestroyed() ? null : entry.win.getBounds().height,
  logs: entry.logs.length,
  failedLoads: entry.failedLoads.length,
  lastError: entry.lastError,
  createdAt: entry.createdAt,
});

function liveEntry(id) {
  const entry = windows.get(String(id ?? ""));
  if (!entry || entry.win.isDestroyed()) {
    throw new Error(`Test window "${id}" is not open. Use test:window:open or test:window:list.`);
  }
  return entry;
}

function attachWindow(entry) {
  const { win } = entry;

  win.webContents.on("console-message", (_event, levelOrDetails, message, line, sourceId) => {
    // Electron >= 32 passes a single details object; older builds pass the
    // classic (level, message, line, sourceId) arguments.
    const details =
      typeof levelOrDetails === "object" && levelOrDetails !== null
        ? levelOrDetails
        : { level: levelOrDetails, message, lineNumber: line, sourceId };
    const levelName = ["debug", "info", "warning", "error"][Number(details.level)] || "info";
    entry.logs.push({
      level: levelName,
      message: clip(details.message ?? message ?? "", 2000),
      line: details.lineNumber ?? line ?? null,
      source: clip(details.sourceId ?? sourceId ?? "", 300),
      at: Date.now(),
    });
    if (entry.logs.length > MAX_LOGS) entry.logs.splice(0, entry.logs.length - MAX_LOGS);
    if (levelName === "error") entry.lastError = clip(details.message ?? message ?? "", 500);
  });

  win.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    entry.failedLoads.push({
      code,
      description: clip(description, 300),
      url: clip(url, 500),
      isMainFrame: Boolean(isMainFrame),
      at: Date.now(),
    });
    if (entry.failedLoads.length > MAX_FAILED_LOADS) {
      entry.failedLoads.splice(0, entry.failedLoads.length - MAX_FAILED_LOADS);
    }
    if (isMainFrame) entry.lastError = `did-fail-load ${code}: ${description}`;
  });

  win.webContents.on("render-process-gone", (_event, details) => {
    entry.lastError = `render-process-gone: ${details?.reason || "unknown"}`;
  });

  win.on("closed", () => {
    windows.delete(entry.id);
  });
}

async function openTestWindow(_event, payload = {}) {
  if (windows.size >= MAX_WINDOWS) {
    throw new Error(
      `At most ${MAX_WINDOWS} test windows can be open. Close one with test:window:close first.`,
    );
  }
  const url = safeUrl(payload.url);
  const width = Math.max(200, Math.min(Number(payload.width) || DEFAULT_WIDTH, 7680));
  const height = Math.max(200, Math.min(Number(payload.height) || DEFAULT_HEIGHT, 4320));
  const show = payload.show !== false;

  counter += 1;
  const id = `tw-${counter}`;
  const win = new BrowserWindow({
    width,
    height,
    show,
    title: `Infinitely test - ${id}`,
    backgroundColor: "#ffffff",
    webPreferences: {
      // Deliberately minimal: a plain viewer with no app bridge at all.
      preload: undefined,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webviewTag: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      partition: "persist:infinitely",
    },
  });

  const entry = {
    id,
    win,
    url,
    logs: [],
    failedLoads: [],
    createdAt: Date.now(),
    lastError: null,
  };
  windows.set(id, entry);
  attachWindow(entry);

  try {
    await win.loadURL(url);
  } catch (error) {
    entry.lastError = clip(error?.message || error, 300);
    if (!show) {
      // A hidden window that failed to load is useless: surface the failure.
      win.destroy();
      windows.delete(id);
      throw new Error(`Test window failed to load ${url}: ${entry.lastError}`);
    }
  }
  if (payload.devtools === true) {
    win.webContents.openDevTools({ mode: "detach" });
  }
  if (!win.isDestroyed() && !win.isVisible() && show) win.show();

  return {
    ...describe(entry),
    ok: !entry.lastError,
  };
}

async function evalInTestWindow(_event, payload = {}) {
  const entry = liveEntry(payload.id);
  const code = String(payload.code ?? "");
  if (!code.trim()) throw new Error("code is required.");
  const timeoutMs = Math.max(500, Math.min(Number(payload.timeoutMs) || MAX_EVAL_MS, MAX_EVAL_MS));

  // The page script returns a STRING so arbitrary objects cannot break IPC
  // serialization, and the output is capped before it reaches the agent.
  const wrapped = `(() => new Promise((resolve) => {
    const done = (value) => {
      try {
        let text = JSON.stringify(value, null, 0);
        if (text === undefined) text = "undefined";
        if (text && text.length > ${MAX_EVAL_OUTPUT_CHARS}) {
          text = text.slice(0, ${MAX_EVAL_OUTPUT_CHARS}) + "…[truncated]";
        }
        resolve({ ok: true, text });
      } catch (error) {
        resolve({ ok: false, text: String(error && error.message ? error.message : error) });
      }
    };
    try {
      const result = eval(${JSON.stringify(code)});
      Promise.resolve(result).then(done, (error) => done({ ok: false, error: String(error && error.message ? error.message : error) }));
    } catch (error) {
      done({ ok: false, error: String(error && error.message ? error.message : error) });
    }
  }))()`;

  const raced = await Promise.race([
    entry.win.webContents.executeJavaScript(wrapped, true).catch((error) => ({
      ok: false,
      text: "",
      error: clip(error?.message || error, 500),
    })),
    new Promise((resolve) =>
      setTimeout(() => resolve({ ok: false, timeout: true, text: "" }), timeoutMs),
    ),
  ]);

  if (raced?.timeout) {
    throw new Error(
      `Evaluation timed out after ${timeoutMs}ms in ${entry.id}. Avoid long-running code (timers, awaits that never settle).`,
    );
  }
  let parsed = null;
  try {
    parsed = raced?.text ? JSON.parse(raced.text) : null;
  } catch {
    parsed = raced?.text ?? null;
  }
  if (raced && raced.ok === false && raced.error) {
    throw new Error(`Evaluation failed in ${entry.id}: ${raced.error}`);
  }
  return {
    id: entry.id,
    url: entry.win.isDestroyed() ? null : entry.win.webContents.getURL(),
    result: parsed,
  };
}

async function domInTestWindow(_event, payload = {}) {
  const entry = liveEntry(payload.id);
  const selector = String(payload.selector || "body").slice(0, 500);
  const limit = Math.max(1, Math.min(Number(payload.limit) || 25, 200));
  const withText = payload.withText !== false;
  const withRect = payload.withRect !== false;
  const withAttrs = payload.withAttrs === true;

  const script = `(() => {
    try {
      const selector = ${JSON.stringify(selector)};
      const limit = ${limit};
      const nodes = selector === "body"
        ? [document.body]
        : Array.from(document.querySelectorAll(selector)).slice(0, limit);
      const data = nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        const info = {
          tag: String(node.tagName || "").toLowerCase(),
          id: node.id || null,
          classes: node.classList ? Array.from(node.classList).slice(0, 8) : [],
          visible: Boolean(node.offsetWidth || node.offsetHeight || node.getClientRects().length),
          rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
        };
        if (${withText ? "true" : "false"}) info.text = (node.textContent || "").trim().slice(0, 160);
        if (${withAttrs ? "true" : "false"}) {
          info.attributes = Object.fromEntries(Array.from(node.attributes || []).slice(0, 12).map((a) => [a.name, String(a.value).slice(0, 160)]));
        }
        return info;
      });
      const total = selector === "body" ? 1 : document.querySelectorAll(selector).length;
      return JSON.stringify({ total, returned: data.length, nodes: data });
    } catch (error) {
      return JSON.stringify({ error: String(error && error.message ? error.message : error) });
    }
  })()`;

  const text = await entry.win.webContents
    .executeJavaScript(script, false)
    .catch((error) => JSON.stringify({ error: clip(error?.message || error, 300) }));
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { error: "Unparseable DOM response", raw: clip(text, 500) };
  }
  return { id: entry.id, url: entry.win.isDestroyed() ? null : entry.win.webContents.getURL(), ...parsed };
}

async function consoleFromTestWindow(_event, payload = {}) {
  const entry = liveEntry(payload.id);
  const level = String(payload.level || "").toLowerCase();
  const search = String(payload.search || "").toLowerCase();
  const limit = Math.max(1, Math.min(Number(payload.limit) || 100, MAX_LOGS));
  let logs = entry.logs;
  if (level) logs = logs.filter((item) => item.level === level);
  if (search) logs = logs.filter((item) => item.message.toLowerCase().includes(search));
  return {
    id: entry.id,
    total: entry.logs.length,
    failedLoads: entry.failedLoads,
    lastError: entry.lastError,
    logs: logs.slice(-limit),
  };
}

async function screenshotTestWindow(_event, payload = {}) {
  const entry = liveEntry(payload.id);
  const maxBytes = Math.max(50_000, Math.min(Number(payload.maxBytes) || MAX_SCREENSHOT_BYTES, MAX_SCREENSHOT_BYTES));
  const format = String(payload.format || "png").toLowerCase() === "jpeg" ? "jpeg" : "png";
  const image = await entry.win.webContents.capturePage();
  let bytes = format === "jpeg" ? image.toJPEG(Number(payload.quality) || 85) : image.toPNG();
  let quality = Number(payload.quality) || 85;
  while (format === "jpeg" && bytes.byteLength > maxBytes && quality > 30) {
    quality -= 15;
    bytes = image.toJPEG(quality);
  }
  if (bytes.byteLength > maxBytes) {
    throw new Error(
      `Test window screenshot is ${bytes.byteLength} bytes, over the ${maxBytes} budget. Resize the window or use format:"jpeg".`,
    );
  }
  return {
    id: entry.id,
    mimeType: format === "jpeg" ? "image/jpeg" : "image/png",
    base64: bytes.toString("base64"),
    bytes: bytes.byteLength,
    width: image.getSize().width,
    height: image.getSize().height,
  };
}

async function resizeTestWindow(_event, payload = {}) {
  const entry = liveEntry(payload.id);
  const bounds = entry.win.getBounds();
  const width = Math.max(200, Math.min(Number(payload.width) || bounds.width, 7680));
  const height = Math.max(200, Math.min(Number(payload.height) || bounds.height, 4320));
  entry.win.setContentBounds({ x: bounds.x, y: bounds.y, width, height });
  return { id: entry.id, width, height };
}

// Close every test window from the main process. The AI bridge calls this when a
// chat run ends, so a window the agent opened cannot stay on screen with nothing
// left to control it.
function closeAllTestWindows() {
  let closed = 0;
  for (const entry of windows.values()) {
    if (!entry.win.isDestroyed()) {
      entry.win.destroy();
      closed += 1;
    }
  }
  windows.clear();
  return closed;
}

async function closeTestWindow(_event, payload = {}) {
  const id = String(payload.id ?? "");
  if (id === "all") {
    closeAllTestWindows();
    return { closed: "all" };
  }
  const entry = liveEntry(id);
  entry.win.destroy();
  windows.delete(id);
  return { closed: id };
}

function listTestWindows() {
  for (const [id, entry] of [...windows.entries()]) {
    if (entry.win.isDestroyed()) windows.delete(id);
  }
  return { windows: [...windows.values()].map(describe), max: MAX_WINDOWS };
}

function registerTestWindowIpc({ secureHandle }) {
  secureHandle("test:window:open", openTestWindow);
  secureHandle("test:window:list", () => listTestWindows());
  secureHandle("test:window:console", consoleFromTestWindow);
  secureHandle("test:window:eval", evalInTestWindow);
  secureHandle("test:window:dom", domInTestWindow);
  secureHandle("test:window:screenshot", screenshotTestWindow);
  secureHandle("test:window:resize", resizeTestWindow);
  secureHandle("test:window:close", closeTestWindow);
}

module.exports = { registerTestWindowIpc, closeAllTestWindows };
