"use strict";

// Main-process half of the MCP <-> renderer capability bridge.
//
// MCP tools run in Electron main. GrapesJS, OPFS, Dexie and html2canvas-pro all live
// in the renderer, so tools ask this module for renderer-backed operations. Nothing
// here evaluates code from IPC: every op is from a fixed allowlist and every payload
// is reduced to plain data before it crosses the boundary.

const crypto = require("node:crypto");

const PROTOCOL = 1;
const EDITOR_CAPABILITIES = require("../../mcp/src/editor-capabilities.json");

// Public operations are the only ones MCP tools may call by name. "Internal"
// operations are fixed names used by main to finish an operation (for example,
// marking a captured window screenshot as the project thumbnail). They are never
// accepted from the public call() API.
const PUBLIC_OPS = Object.freeze([
  "app.reload",
  "builder.status",
  "builder.features",
  "builder.featureGet",
  "builder.featureValidate",
  "builder.featureApply",
  "integration.list",
  "project.list",
  "project.open",
  "wordpress.openProject",
  "project.create",
  "project.rename",
  "project.delete",
  "project.recoveryList",
  "project.recoveryRestore",
  "project.recoveryDelete",
  "screenshot.capture",
  "editor.getPage",
  "editor.getSelection",
  "editor.proposeChanges",
  "editor.applyChanges",
  "editor.deviceCustomSet",
  "editor.zoomSet",
  "componentToolbar.run",
  "codeEditor.get",
  "codeEditor.save",
  "console.read",
  "console.clear",
  "page.architectureGet",
  "page.architectureApply",
  "page.helmetGet",
  "page.helmetSet",
  "page.assetsWrite",
  "library.list",
  "library.install",
  "project.settingsGet",
  "project.settingsPatch",
  "build.page",
  "opfs.list",
  "opfs.read",
  "opfs.write",
  "opfs.delete",
  "project.getState",
  "project.store",
  "project.export",
  "project.load",
  ...Object.values(EDITOR_CAPABILITIES.ops),
]);
const PUBLIC_OP_SET = new Set(PUBLIC_OPS);

// The bundled MCP tools currently publish inf_* tool names. These are fixed
// aliases to the canonical dot-names above; nothing dynamic is accepted.
const OP_ALIASES = Object.freeze({
  inf_app_reload: "app.reload",
  inf_builder_status: "builder.status",
  inf_builder_features: "builder.features",
  inf_builder_feature_get: "builder.featureGet",
  inf_builder_feature_validate: "builder.featureValidate",
  inf_builder_feature_apply: "builder.featureApply",
  inf_integrations: "integration.list",
  inf_local_projects: "project.list",
  inf_project_open: "project.open",
  inf_open_wordpress_project: "wordpress.openProject",
  inf_project_create: "project.create",
  inf_project_rename: "project.rename",
  inf_project_delete: "project.delete",
  inf_project_recoveries: "project.recoveryList",
  inf_project_recover: "project.recoveryRestore",
  inf_project_recovery_delete: "project.recoveryDelete",
  inf_capture_screenshot: "screenshot.capture",
  inf_editor_get_page: "editor.getPage",
  inf_editor_get_selection: "editor.getSelection",
  inf_editor_propose_changes: "editor.proposeChanges",
  inf_editor_apply_changes: "editor.applyChanges",
  inf_editor_device_custom_set: "editor.deviceCustomSet",
  inf_editor_zoom_set: "editor.zoomSet",
  inf_component_toolbar_run: "componentToolbar.run",
  inf_code_editor_get: "codeEditor.get",
  inf_code_editor_save: "codeEditor.save",
  inf_directives_catalog: "builder.directivesCatalog",
  inf_directives_validate: "builder.directivesValidate",
  inf_traits_get: "builder.traitsGet",
  inf_traits_set: "builder.traitsSet",
  inf_directives_set: "builder.directivesSet",
  inf_component_classes_set: "builder.componentClassesSet",
  inf_component_attributes_set: "builder.componentAttributesSet",
  inf_layers_tree: "builder.layersTree",
  inf_layers_move: "builder.layersMove",
  inf_layers_selectable: "builder.layersSelectable",
  inf_blocks_list: "builder.blocksList",
  inf_blocks_search: "builder.blocksSearch",
  inf_blocks_insert: "builder.blocksInsert",
  inf_builder_data_get: "builder.dataGet",
  inf_styles_rule_run: "builder.stylesRuleRun",
  inf_wp_global_regenerate: "wp.globalRegenerate",
  inf_wp_media_upload: "wp.mediaUpload",
  inf_console_read: "console.read",
  inf_console_clear: "console.clear",
  inf_page_architecture_get: "page.architectureGet",
  inf_page_architecture_apply: "page.architectureApply",
  inf_page_helmet_get: "page.helmetGet",
  inf_page_helmet_set: "page.helmetSet",
  inf_page_assets_write: "page.assetsWrite",
  inf_global_asset_write: "page.globalAssetWrite",
  inf_libraries_list: "library.list",
  inf_library_install: "library.install",
  inf_project_settings_get: "project.settingsGet",
  inf_project_settings_patch: "project.settingsPatch",
  inf_build_page: "build.page",
  inf_opfs_list: "opfs.list",
  inf_opfs_read: "opfs.read",
  inf_opfs_write: "opfs.write",
  inf_opfs_delete: "opfs.delete",
  inf_project_get_state: "project.getState",
  inf_project_store: "project.store",
  inf_project_export: "project.export",
  inf_project_load: "project.load",
  ...EDITOR_CAPABILITIES.ops,
});
const INTERNAL_OPS = Object.freeze(["screenshot.markThumbnail"]);

// The public vocabulary advertised to MCP tools is the inf_* op list. Dot names
// remain the internal wire format; OP_ALIASES is the only bridge between them.
const PUBLIC_INF_OPS = Object.freeze(Object.keys(OP_ALIASES));

// Default / maximum timeouts, in milliseconds. The renderer deadline is always
// clamped here, never trusted from an IPC message.
const BASE_TIMEOUTS = Object.freeze({
  "app.reload": { default: 10_000, max: 30_000 },
  "builder.status": { default: 5_000, max: 15_000 },
  "builder.features": { default: 5_000, max: 15_000 },
  "builder.featureGet": { default: 10_000, max: 30_000 },
  "builder.featureValidate": { default: 15_000, max: 60_000 },
  "builder.featureApply": { default: 60_000, max: 180_000 },
  "integration.list": { default: 5_000, max: 15_000 },
  "project.list": { default: 5_000, max: 15_000 },
  "project.open": { default: 15_000, max: 60_000 },
  "project.create": { default: 30_000, max: 120_000 },
  "project.rename": { default: 10_000, max: 30_000 },
  "project.delete": { default: 30_000, max: 120_000 },
  "project.recoveryList": { default: 10_000, max: 30_000 },
  "project.recoveryRestore": { default: 60_000, max: 180_000 },
  "project.recoveryDelete": { default: 10_000, max: 30_000 },
  "opfs.list": { default: 5_000, max: 15_000 },
  "opfs.read": { default: 5_000, max: 15_000 },
  "editor.getPage": { default: 10_000, max: 30_000 },
  "editor.getSelection": { default: 5_000, max: 15_000 },
  "editor.deviceCustomSet": { default: 15_000, max: 60_000 },
  "editor.zoomSet": { default: 10_000, max: 30_000 },
  "componentToolbar.run": { default: 15_000, max: 60_000 },
  "codeEditor.get": { default: 10_000, max: 30_000 },
  "codeEditor.save": { default: 60_000, max: 180_000 },
  "builder.directivesCatalog": { default: 5_000, max: 15_000 },
  "builder.directivesValidate": { default: 5_000, max: 15_000 },
  "builder.traitsGet": { default: 10_000, max: 30_000 },
  "builder.traitsSet": { default: 60_000, max: 180_000 },
  "builder.directivesSet": { default: 60_000, max: 180_000 },
  "builder.componentClassesSet": { default: 60_000, max: 180_000 },
  "builder.componentAttributesSet": { default: 60_000, max: 180_000 },
  "builder.layersTree": { default: 10_000, max: 30_000 },
  "builder.layersMove": { default: 60_000, max: 180_000 },
  "builder.layersSelectable": { default: 30_000, max: 120_000 },
  "builder.blocksList": { default: 10_000, max: 30_000 },
  "builder.blocksSearch": { default: 10_000, max: 30_000 },
  "builder.blocksInsert": { default: 60_000, max: 180_000 },
  "builder.dataGet": { default: 10_000, max: 30_000 },
  "builder.stylesRuleRun": { default: 60_000, max: 180_000 },
  "wp.globalRegenerate": { default: 180_000, max: 600_000 },
  "wp.mediaUpload": { default: 180_000, max: 600_000 },
  "console.read": { default: 5_000, max: 15_000 },
  "console.clear": { default: 5_000, max: 15_000 },
  "editor.proposeChanges": { default: 10_000, max: 30_000 },
  "opfs.write": { default: 15_000, max: 60_000 },
  "opfs.delete": { default: 15_000, max: 60_000 },
  "build.page": { default: 30_000, max: 120_000 },
  "screenshot.capture": { default: 20_000, max: 60_000 },
  "editor.applyChanges": { default: 30_000, max: 120_000 },
  "page.architectureGet": { default: 10_000, max: 30_000 },
  "page.architectureApply": { default: 60_000, max: 180_000 },
  "page.helmetGet": { default: 5_000, max: 15_000 },
  "page.helmetSet": { default: 30_000, max: 120_000 },
  "page.assetsWrite": { default: 30_000, max: 120_000 },
  "page.globalAssetWrite": { default: 60_000, max: 180_000 },
  "library.list": { default: 5_000, max: 15_000 },
  "library.install": { default: 60_000, max: 180_000 },
  "project.settingsGet": { default: 5_000, max: 15_000 },
  "project.settingsPatch": { default: 30_000, max: 120_000 },
  "project.getState": { default: 5_000, max: 15_000 },
  "project.store": { default: 60_000, max: 180_000 },
  "project.export": { default: 60_000, max: 180_000 },
  "project.load": { default: 120_000, max: 300_000 },
  "screenshot.markThumbnail": { default: 5_000, max: 15_000 },
});

const TIMEOUTS = Object.freeze({
  ...BASE_TIMEOUTS,
  ...Object.fromEntries(
    Object.values(EDITOR_CAPABILITIES.ops).map((op) => [
      op,
      { default: 15_000, max: 60_000 },
    ]),
  ),
});

const MAX_STRING = 20 * 1024 * 1024;
const MAX_OBJECT_KEYS = 400;
const MAX_ARRAY_ITEMS = 2000;
const MAX_DEPTH = 8;
const MAX_SCREENSHOT_BYTES = 12 * 1024 * 1024;
const DEFAULT_SCREENSHOT_BYTES = 8 * 1024 * 1024;

let registration = null;
let requestSeq = 0;
let installed = false;
const pending = new Map();

function structuredError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details && typeof details === "object" ? details : {};
  return error;
}

function errorFromPayload(payload) {
  if (payload && typeof payload === "object") {
    const code = String(payload.code || "RENDERER_ERROR");
    const message = String(payload.message || "Renderer operation failed.");
    const error = new Error(message);
    error.code = code;
    error.details =
      payload.details && typeof payload.details === "object"
        ? payload.details
        : {};
    return error;
  }
  return structuredError(
    "RENDERER_ERROR",
    String(payload || "Renderer operation failed."),
  );
}

// Keep IPC payloads plain and bounded. Functions, symbols, class instances and
// oversized strings are rejected rather than silently forwarded.
function sanitize(value, depth = 0, label = "params") {
  if (value === null || value === undefined) return null;
  if (depth > MAX_DEPTH) {
    throw structuredError("PAYLOAD_TOO_DEEP", `${label} is too deeply nested.`);
  }
  if (typeof value === "boolean" || typeof value === "number") {
    if (typeof value === "number" && !Number.isFinite(value)) return null;
    return value;
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw structuredError(
        "PAYLOAD_TOO_LARGE",
        `${label} contains a string longer than ${MAX_STRING} characters.`,
      );
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      throw structuredError(
        "PAYLOAD_TOO_LARGE",
        `${label} contains too many array items.`,
      );
    }
    return value.map((item, index) =>
      sanitize(item, depth + 1, `${label}[${index}]`),
    );
  }
  if (typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw structuredError(
        "UNSUPPORTED_PAYLOAD",
        `${label} must contain only plain objects and arrays.`,
      );
    }
    const entries = Object.entries(value);
    if (entries.length > MAX_OBJECT_KEYS) {
      throw structuredError(
        "PAYLOAD_TOO_LARGE",
        `${label} contains too many properties.`,
      );
    }
    const out = {};
    for (const [key, item] of entries) {
      if (key === "__proto__" || key === "constructor") continue;
      out[key] = sanitize(item, depth + 1, `${label}.${key}`);
    }
    return out;
  }
  throw structuredError(
    "UNSUPPORTED_PAYLOAD",
    `${label} contains an unsupported value.`,
  );
}

function clampTimeout(op, options) {
  const spec = TIMEOUTS[op] || { default: 15_000, max: 60_000 };
  const requested = Number(options?.timeoutMs);
  const value =
    Number.isFinite(requested) && requested > 0 ? requested : spec.default;
  return Math.min(Math.max(Math.floor(value), 1000), spec.max);
}

function isReady() {
  if (!registration) return false;
  if (registration.webContents?.isDestroyed?.()) {
    releaseRegistration("Renderer webContents was destroyed.");
    return false;
  }
  return true;
}

function capabilities() {
  return registration ? [...registration.capabilities] : [];
}

// A renderer reload/HMR can drop its registration while MCP stays up. Ask all
// windows to re-register and wait briefly so a normal tool call can recover
// instead of immediately reporting a dead connector.
const RECONNECT_WAIT_MS = 1500;
let reconnecting = null;

function broadcastReconnect() {
  try {
    // Lazy require keeps this module loadable in non-Electron test processes.
    const { BrowserWindow } = require("electron");
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed?.()) {
        window.webContents.send("mcp:renderer:reconnect");
      }
    }
  } catch (error) {
    console.warn("[MCP] Could not request renderer reconnect:", error?.message || error);
  }
}

async function ensureBridge() {
  if (isReady()) return true;
  if (reconnecting) return reconnecting;

  const attempt = (async () => {
    broadcastReconnect();
    const deadline = Date.now() + RECONNECT_WAIT_MS;
    while (!isReady() && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return isReady();
  })();
  reconnecting = attempt;
  attempt.finally(() => {
    if (reconnecting === attempt) reconnecting = null;
  });
  return attempt;
}

function sendCancel(requestId, reason) {
  if (!registration || registration.webContents?.isDestroyed?.()) return;
  try {
    registration.webContents.send("mcp:renderer:cancel", {
      bridgeId: registration.bridgeId,
      requestId,
      reason: String(reason || "cancelled").slice(0, 80),
    });
  } catch (error) {
    console.warn("[MCP] Could not send renderer cancel:", error?.message);
  }
}

function rejectAllPending(reason) {
  for (const [requestId, entry] of pending.entries()) {
    pending.delete(requestId);
    clearTimeout(entry.timer);
    sendCancel(requestId, "replaced");
    entry.reject(
      structuredError("RENDERER_NOT_READY", reason, {
        op: entry.op,
        requestId,
      }),
    );
  }
}

function releaseRegistration(reason) {
  if (!registration) return;
  const current = registration;
  registration = null;
  if (current.cleanup) {
    try {
      current.sender.off("destroyed", current.cleanup);
    } catch {}
  }
  rejectAllPending(reason);
}

async function requestRenderer(op, params, options) {
  if (!isReady() && !(await ensureBridge())) {
    throw structuredError(
      "RENDERER_NOT_READY",
      "Renderer bridge is not ready. Reopen Infinitely Studio and try again; a reconnect was already requested.",
      { op },
    );
  }
  let data;
  try {
    data = sanitize(params ?? {}, 0, "params");
  } catch (error) {
    return Promise.reject(error);
  }

  const timeoutMs = clampTimeout(op, options);
  const deadlineMs = Date.now() + timeoutMs;
  const requestId = `mcp-req-${++requestSeq}-${crypto.randomBytes(4).toString("hex")}`;
  const bridgeId = registration.bridgeId;
  const webContents = registration.webContents;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!pending.has(requestId)) return;
      pending.delete(requestId);
      sendCancel(requestId, "timeout");
      reject(
        structuredError(
          "RENDERER_TIMEOUT",
          `Renderer operation "${op}" timed out after ${timeoutMs}ms.`,
          { op, requestId, timeoutMs },
        ),
      );
    }, timeoutMs);

    pending.set(requestId, { resolve, reject, timer, op, deadlineMs });
    try {
      if (webContents.isDestroyed()) throw new Error("Renderer was destroyed");
      webContents.send("mcp:renderer:request", {
        protocol: PROTOCOL,
        bridgeId,
        requestId,
        op,
        params: data,
        deadlineMs,
      });
    } catch (error) {
      pending.delete(requestId);
      clearTimeout(timer);
      reject(
        structuredError(
          "RENDERER_SEND_FAILED",
          `Could not send "${op}" to the renderer: ${error?.message || error}`,
          { op },
        ),
      );
    }
  });
}

function boundedMaxBytes(value) {
  const requested = Number(value);
  if (!Number.isFinite(requested) || requested <= 0) {
    return DEFAULT_SCREENSHOT_BYTES;
  }
  return Math.min(Math.floor(requested), MAX_SCREENSHOT_BYTES);
}

function outputTooLarge(bytes, maxBytes) {
  return structuredError(
    "OUTPUT_TOO_LARGE",
    `Screenshot output is ${bytes} bytes, above the ${maxBytes} byte limit. Reduce quality/size or save to OPFS.`,
    { bytes, maxBytes },
  );
}

// Window captures are taken in main from the registered webContents. They can
// never be delegated back to html2canvas in the renderer.
async function captureWindow(params) {
  if (!isReady() && !(await ensureBridge())) {
    throw structuredError(
      "RENDERER_NOT_READY",
      "Renderer bridge is not ready. Reopen Infinitely Studio and try again; a reconnect was already requested.",
    );
  }
  if (params.format === "webp") {
    throw structuredError(
      "UNSUPPORTED",
      'target:"window" captures PNG frames only. Use target:"editor" for webp screenshots.',
    );
  }
  if (params.fullPage === true) {
    throw structuredError(
      "UNSUPPORTED",
      'fullPage is only available for target:"editor" captures.',
    );
  }
  if (registration.webContents.isDestroyed()) {
    throw structuredError("RENDERER_NOT_READY", "Renderer webContents was destroyed.");
  }

  const image = await registration.webContents.capturePage();
  const png = image.toPNG();
  const bytes = png.length;
  const maxBytes = boundedMaxBytes(params.maxBytes);
  if (bytes > maxBytes) throw outputTooLarge(bytes, maxBytes);

  const size = image.getSize();
  return {
    mimeType: "image/png",
    base64: png.toString("base64"),
    bytes,
    sha256: crypto.createHash("sha256").update(png).digest("hex"),
    width: size?.width ?? 0,
    height: size?.height ?? 0,
  };
}

async function dispatch(op, params, options) {
  if (op === "app.reload") {
    // The renderer acknowledges through IPC first. Reloading inside the renderer
    // handler would destroy its bridge registration before the MCP result is sent.
    const webContents = registration?.sender;
    const result = await requestRenderer(op, params, options);
    setImmediate(() => {
      try {
        if (
          webContents &&
          typeof webContents.reload === "function" &&
          (!webContents.isDestroyed || !webContents.isDestroyed())
        ) {
          webContents.reload();
        }
      } catch (error) {
        console.warn("[MCP] Could not reload the renderer:", error?.message);
      }
    });
    return { ...(result || {}), reloading: true };
  }
  if (op === "screenshot.capture" && params?.target === "window") {
    if (params.updateThumbnail === true && params.save !== true) {
      throw structuredError(
        "SAVE_REQUIRED",
        'updateThumbnail requires save:true so the screenshot is persisted in OPFS first.',
        { save: params.save, updateThumbnail: params.updateThumbnail },
      );
    }
    const result = await captureWindow(params);
    if (params.save === true) {
      const path =
        typeof params.path === "string" && params.path.trim()
          ? params.path.trim()
          : "screenshot.png";
      const write = await requestRenderer(
        "opfs.write",
        {
          path,
          content: result.base64,
          encoding: "base64",
          mimeType: "image/png",
        },
        { timeoutMs: 15_000 },
      );
      result.artifact = {
        path,
        bytes: write?.bytes ?? result.bytes,
        mimeType: "image/png",
      };
      if (params.updateThumbnail === true) {
        await requestRenderer(
          "screenshot.markThumbnail",
          { path, bytes: result.bytes },
          { timeoutMs: 5_000 },
        );
        result.thumbnailUpdated = true;
      }
    }
    return result;
  }
  return requestRenderer(op, params, options);
}

async function call(op, params = {}, options = {}) {
  const requested = typeof op === "string" ? op : String(op);
  if (!isReady() && !(await ensureBridge())) {
    throw structuredError(
      "RENDERER_NOT_READY",
      "Renderer bridge is not ready. Reopen Infinitely Studio and try again; a reconnect was already requested.",
      { op: requested },
    );
  }
  const canonical = OP_ALIASES[requested] || requested;
  if (!PUBLIC_OP_SET.has(canonical)) {
    throw structuredError(
      "UNSUPPORTED_OPERATION",
      `Unsupported renderer operation: ${requested}`,
      { op: requested, accepted: PUBLIC_INF_OPS, internal: PUBLIC_OPS },
    );
  }
  return dispatch(canonical, params ?? {}, options ?? {});
}

function emitEvent(payload) {
  // Progress/log events are accepted and validated but never exposed on the
  // global bridge: its exact contract is call/isReady/capabilities.
  if (!registration || !payload || typeof payload !== "object") return;
  if (payload.bridgeId !== registration.bridgeId) return;
  const level = ["log", "info", "warn", "error"].includes(payload.level)
    ? payload.level
    : "log";
  if (
    level === "error" &&
    typeof payload.message === "string" &&
    payload.message.trim()
  ) {
    console.warn(
      "[MCP] Renderer event:",
      payload.message.slice(0, 2000),
    );
  }
}

// Exact published contract. Event subscription helpers are deliberately absent.
const bridge = Object.freeze({
  call,
  isReady,
  capabilities,
});

function installMcpRendererBridge({ secureHandle, secureOn } = {}) {
  if (installed) return bridge;
  if (typeof secureHandle !== "function" || typeof secureOn !== "function") {
    throw new Error("installMcpRendererBridge requires secureHandle and secureOn");
  }
  installed = true;

  secureHandle("mcp:renderer:register", async (event, payload) => {
    const data = payload && typeof payload === "object" ? payload : {};
    if (data.protocol !== PROTOCOL) {
      throw structuredError(
        "UNSUPPORTED_PROTOCOL",
        `Unsupported renderer bridge protocol: ${String(data.protocol)}`,
      );
    }
    const rawCapabilities = Array.isArray(data.capabilities)
      ? data.capabilities
      : [];
    if (rawCapabilities.length > 300) {
      throw structuredError(
        "INVALID_REGISTRATION",
        "Too many renderer capabilities.",
      );
    }
    const capabilitiesList = [];
    for (const item of rawCapabilities) {
      if (typeof item !== "string" || !item.trim()) continue;
      const name = item.trim().slice(0, 120);
      if (!capabilitiesList.includes(name)) capabilitiesList.push(name);
    }

    const sender = event.sender;
    const previous = registration;
    if (previous) {
      // A new app window or a fresh page load is allowed to take over. Refusing
      // a different sender left MCP permanently dead after a window restart.
      if (previous.sender !== sender) {
        console.warn("[MCP] Renderer bridge registration was taken over by a new window.");
      }
      releaseRegistration("Renderer bridge was replaced by a new registration.");
    }

    const bridgeId = crypto.randomBytes(16).toString("hex");
    const cleanup = () => {
      if (registration?.bridgeId === bridgeId) {
        releaseRegistration("Renderer webContents was destroyed.");
      }
    };
    registration = {
      bridgeId,
      sender,
      webContents: sender,
      capabilities: capabilitiesList,
      clientVersion: String(data.clientVersion || "").slice(0, 80),
      cleanup,
    };
    sender.once("destroyed", cleanup);
    return { bridgeId };
  });

  secureOn("mcp:renderer:result", (event, payload) => {
    if (!registration) return;
    if (event.sender !== registration.sender) {
      console.warn("[MCP] Rejected renderer result from a different sender.");
      return;
    }
    if (!payload || payload.bridgeId !== registration.bridgeId) return;
    const requestId = payload.requestId;
    if (!pending.has(requestId)) return; // one-shot: late results are dropped
    const entry = pending.get(requestId);
    pending.delete(requestId);
    clearTimeout(entry.timer);
    if (payload.ok === true) {
      entry.resolve(payload.result ?? null);
    } else {
      entry.reject(errorFromPayload(payload.error));
    }
  });

  secureOn("mcp:renderer:event", (event, payload) => {
    if (!registration) return;
    if (event.sender !== registration.sender) {
      console.warn("[MCP] Rejected renderer event from a different sender.");
      return;
    }
    emitEvent(payload);
  });

  globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = bridge;
  console.log("[MCP] Renderer capability bridge installed.");
  return bridge;
}

module.exports = {
  installMcpRendererBridge,
  PUBLIC_OPS,
  OP_ALIASES,
  PUBLIC_INF_OPS,
  INTERNAL_OPS,
  EDITOR_CAPABILITIES,
  bridge,
};
