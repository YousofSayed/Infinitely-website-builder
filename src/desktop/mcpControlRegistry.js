// Generic, allowlisted DOM control bridge for MCP.
//
// Agents never supply CSS selectors, JavaScript, atom names, or command names.
// They discover stable ids from inf_ui_control_list, then act on those ids only.
// The scan is bounded and redacts secret-like values.

import {
  LIVE_APPROVAL_PHRASE,
  uiControlNeedsLiveApproval,
} from "../../mcp/src/approval.js";
import {
  inf_tokens_container,
  inf_tokens_ignore,
} from "../constants/shared.js";

const MAX_CONTROLS = 400;
const MAX_TREE_NODES = 500;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const LABEL_LIMIT = 80;
const ID_LIMIT = 140;

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "textarea",
  "select",
  "[role='button']",
  "[role='tab']",
  "[role='switch']",
  "[role='checkbox']",
  "[role='combobox']",
  "[role='menuitem']",
  "[data-mcp-control]",
  "[data-mcp-option]",
  "[contenteditable='true']",
].join(",");

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "PATH"]);
const MODIFIABLE_ACTIONS = new Set([
  "click",
  "toggle",
  "fill",
  "fillToken",
  "select",
  "selectOption",
  "check",
  "uncheck",
  "key",
  "upload",
]);

const SENSITIVE_NAME = /(pass|password|secret|token|authorization|api[_-]?key|cookie|nonce)/i;
const CONFIRM_RISK = /(delete|remove|publish|deploy|reset|clear|discard|overwrite|confirm|approve|restore|recover|force|upgrade|purchase|pay|save|store|submit|apply|connect|import|install|sign out|log out)/i;
const ALLOWED_KEYS = new Set(["Enter", "Escape", "Space", "ArrowDown", "ArrowUp", "Tab"]);
const ALLOWED_WAIT_STATES = new Set(["visible", "enabled", "value", "text"]);

const controlIndex = new Map();
const elementIndex = new WeakMap();
let scanRevision = 0;

function controlError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

function cleanText(value, limit = LABEL_LIMIT) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function kindOf(element) {
  const tag = String(element.tagName || "").toLowerCase();
  if (tag === "input") {
    const type = String(element.type || "text").toLowerCase();
    if (type === "checkbox" || type === "radio") return type;
    if (type === "file") return "file";
    if (type === "button" || type === "submit") return "button";
    return "input";
  }
  if (tag === "textarea") return "textarea";
  if (tag === "select") return "select";
  if (tag === "a") return "link";
  if (element.isContentEditable) return "editor";
  return String(element.getAttribute("role") || tag || "control").toLowerCase();
}

function labelFor(element) {
  const explicit = cleanText(element.getAttribute("data-mcp-label"));
  if (explicit) return explicit;
  const labelledBy = cleanText(element.getAttribute("aria-labelledby"));
  if (labelledBy) {
    for (const id of labelledBy.split(/\s+/)) {
      const text = cleanText(element.ownerDocument?.getElementById(id)?.textContent);
      if (text) return text;
    }
  }
  const aria = cleanText(element.getAttribute("aria-label"));
  if (aria) return aria;
  const title = cleanText(element.getAttribute("title"));
  if (title) return title;
  const text = cleanText(element.innerText || element.textContent || "");
  if (text) return text;
  const placeholder = cleanText(element.getAttribute("placeholder"));
  if (placeholder) return placeholder;
  const optionValue = cleanText(element.getAttribute("data-mcp-value"));
  if (optionValue) return optionValue;
  const name = cleanText(element.getAttribute("name") || element.id);
  return name || kindOf(element);
}

function isUploadInput(element) {
  return (
    String(element.tagName || "").toLowerCase() === "input" &&
    String(element.type || "").toLowerCase() === "file"
  );
}

function isSensitive(element) {
  if (element.hasAttribute("data-mcp-sensitive")) return true;
  if (String(element.type || "").toLowerCase() === "password") return true;
  const names = [
    element.getAttribute("name"),
    element.id,
    element.getAttribute("aria-label"),
    element.getAttribute("aria-labelledby"),
    element.getAttribute("title"),
    element.getAttribute("placeholder"),
  ];
  return names.some((value) => SENSITIVE_NAME.test(String(value || "")));
}

function scopeFor(element) {
  const explicit = cleanText(element.closest("[data-mcp-scope]")?.getAttribute("data-mcp-scope"));
  if (explicit) return explicit;
  const dialog = element.closest("[role='dialog']");
  if (dialog) {
    return cleanText(dialog.getAttribute("aria-labelledby") || "dialog") || "dialog";
  }
  const region = element.closest("header, nav, aside, [role='toolbar']");
  if (region) {
    return cleanText(region.getAttribute("aria-label") || region.getAttribute("data-mcp-scope") || "toolbar");
  }
  return "editor";
}

function isVisible(element) {
  if (!element.isConnected) return false;
  if (element.getClientRects().length === 0) return false;
  const style = element.ownerDocument?.defaultView?.getComputedStyle(element);
  if (!style) return true;
  return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity || "1") > 0;
}

function valueFor(element) {
  if (element.isContentEditable) return cleanText(element.textContent);
  const tag = String(element.tagName || "").toLowerCase();
  if (tag !== "input" && tag !== "textarea" && tag !== "select") return "";
  if (element.type === "checkbox" || element.type === "radio") {
    return element.checked ? "checked" : "unchecked";
  }
  return String(element.value ?? "").slice(0, LABEL_LIMIT);
}

function optionsFor(element) {
  if (String(element.tagName || "").toLowerCase() !== "select") return undefined;
  return [...element.options]
    .map((option) => ({ value: String(option.value ?? ""), label: cleanText(option.textContent) }))
    .slice(0, 100);
}

function riskFor(entry) {
  if (uiControlNeedsLiveApproval({ action: "click", label: entry.label, scope: entry.scope })) {
    return "live";
  }
  if (CONFIRM_RISK.test(`${entry.label} ${entry.scope}`)) return "confirm";
  return "ui";
}

function makeId(element, kind, label, scope, used) {
  const explicit = cleanText(element.getAttribute("data-mcp-control"));
  const base = `${explicit ? `id:${explicit}` : `${kind}:${scope}:${label}`}`
    .replace(/[^A-Za-z0-9:_-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, ID_LIMIT);
  let id = base || "control";
  let suffix = 2;
  while (used.has(id)) {
    id = `${base.slice(0, ID_LIMIT - 8)}_${suffix++}`;
  }
  used.add(id);
  return id;
}

export function scanUiControls() {
  controlIndex.clear();
  scanRevision += 1;
  const used = new Set();
  const controls = [];

  for (const element of document.querySelectorAll(INTERACTIVE_SELECTOR)) {
    if (controls.length >= MAX_CONTROLS) break;
    if (!isVisible(element) && !isUploadInput(element)) continue;
    if (element.closest("[data-mcp-ignore]")) continue;
    if (isSensitive(element)) continue;
    const kind = kindOf(element);
    const label = labelFor(element);
    const scope = scopeFor(element);
    const id = makeId(element, kind, label, scope, used);
    const entry = {
      id,
      kind,
      label,
      scope,
      disabled: Boolean(element.disabled || element.getAttribute("aria-disabled") === "true"),
      visible: isVisible(element),
      value: valueFor(element),
      risk: "ui",
    };
    const options = optionsFor(element);
    if (options) entry.options = options;
    entry.risk = riskFor(entry);
    controlIndex.set(id, { element, entry });
    elementIndex.set(element, entry);
    controls.push(entry);
  }

  return {
    controls,
    total: controls.length,
    revision: scanRevision,
    truncated: controls.length >= MAX_CONTROLS,
    note: "Use only these ids with inf_ui_control_run. No selectors, scripts, or arbitrary commands are accepted. Password, token, and other secret fields are hidden.",
  };
}

function rootFor(rootName) {
  if (rootName === "document" || !rootName) return document.body;
  if (rootName === "activeModal") {
    return (
      document.querySelector("[data-mcp-active-modal]") ||
      document.querySelector("[role='dialog'][data-mcp-scope]") ||
      document.body
    );
  }
  if (rootName === "activeDialog") {
    return document.querySelector("[data-mcp-active-dialog]") || document.body;
  }
  if (rootName === "canvasIframe") {
    const frame = document.querySelector(
      "iframe[data-mcp-canvas], iframe[title*='canvas' i]",
    );
    if (!frame) return null;
    try {
      return frame.contentDocument?.body || null;
    } catch {
      return null;
    }
  }
  throw controlError("UNSUPPORTED_TREE_ROOT", `Unsupported UI tree root: ${rootName}.`, {
    root: rootName,
  });
}

function treeNode(element, options, state, path = "n0") {
  if (state.count >= options.maxNodes) return null;
  state.count += 1;
  const entry = elementIndex.get(element);
  const tag = String(element.tagName || "").toLowerCase();
  const node = {
    id: path,
    controlId: entry?.id || null,
    frameId: options.frameId || null,
    tag,
    role: cleanText(element.getAttribute("role")),
    label: entry?.label || labelFor(element),
    scope: entry?.scope || scopeFor(element),
    disabled: Boolean(element.disabled || element.getAttribute("aria-disabled") === "true"),
    visible: isVisible(element),
    children: [],
  };
  if (options.includeText && node.visible && !isSensitive(element)) {
    const text = cleanText(element.innerText || element.textContent || "");
    if (text) node.text = text;
  }
  if (entry?.kind === "select" && options.includeOptions) {
    node.options = optionsFor(element);
  }
  for (const [index, child] of [...element.children].entries()) {
    if (state.count >= options.maxNodes) {
      state.truncated = true;
      break;
    }
    if (SKIP_TAGS.has(String(child.tagName || "").toUpperCase())) continue;
    if (child.closest("[data-mcp-ignore]") || isSensitive(child)) continue;
    const childNode = treeNode(child, options, state, `${path}_${index}`);
    if (childNode) node.children.push(childNode);
  }
  return node;
}

export function scanUiTree(options = {}) {
  const controls = scanUiControls();
  const root = rootFor(options.root || "document");
  if (!root) {
    return {
      nodes: [],
      total: 0,
      truncated: false,
      revision: controls.revision,
      note: "The requested UI tree root is not available.",
    };
  }
  const settings = {
    root: options.root || "document",
    frameId: options.frameId || null,
    maxNodes: Math.min(Math.max(Number(options.maxNodes) || 200, 1), MAX_TREE_NODES),
    includeText: options.includeText !== false,
    includeOptions: options.includeOptions !== false,
  };
  const state = { count: 0, truncated: false };
  const nodes = [];
  for (const [index, child] of [...root.children].entries()) {
    if (state.count >= settings.maxNodes) {
      state.truncated = true;
      break;
    }
    if (SKIP_TAGS.has(String(child.tagName || "").toUpperCase())) continue;
    if (child.closest("[data-mcp-ignore]") || isSensitive(child)) continue;
    const node = treeNode(child, settings, state, `n${index + 1}`);
    if (node) nodes.push(node);
  }
  return {
    nodes,
    total: state.count,
    truncated: state.truncated || controls.truncated,
    revision: controls.revision,
    note: "Read-only UI hierarchy. Use controlId values with inf_ui_control_run; no selectors or scripts are accepted.",
  };
}

function resolve(id, options = {}) {
  const normalized = String(id || "");
  let found = controlIndex.get(normalized);
  if (!found) {
    scanUiControls();
    found = controlIndex.get(normalized);
  }
  if (!found) {
    throw controlError("CONTROL_NOT_FOUND", `Control "${normalized}" was not found.`, { id: normalized });
  }
  const available = (entry) =>
    Boolean(
      entry &&
        entry.element.isConnected &&
        (options.allowHidden === true || isVisible(entry.element)),
    );
  if (!available(found)) {
    controlIndex.delete(normalized);
    scanUiControls();
    found = controlIndex.get(normalized);
  }
  if (!available(found)) {
    throw controlError("CONTROL_UNAVAILABLE", `Control "${normalized}" is no longer visible.`, { id: normalized });
  }
  if (found.entry.disabled) {
    throw controlError("CONTROL_DISABLED", `Control "${normalized}" is disabled.`, { id: normalized });
  }
  return found;
}

function setNativeValue(element, value) {
  const prototype =
    element.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (setter) setter.call(element, String(value ?? ""));
  else element.value = String(value ?? "");
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

// Token insertion is an id-based editor action, not a selector or script path.
// It follows the same field rules as the app's TokenPicker: only supported
// inputs inside inf-tokens-container, never inf-tokens-ignore or Monaco.
function isTokenField(element) {
  const tag = String(element.tagName || "").toLowerCase();
  if (tag !== "input" && tag !== "textarea") return false;
  if (element.disabled || element.readOnly) return false;
  if (element.closest(".monaco-editor")) return false;
  if (tag === "input" && ["hidden", "checkbox", "radio", "button", "submit", "reset", "file", "range", "color"].includes(String(element.type || "text").toLowerCase())) return false;
  if (element.hasAttribute(inf_tokens_ignore)) return false;
  return Boolean(
    element.parentElement?.closest(`[${inf_tokens_container}]`) ||
      element.closest(`[${inf_tokens_container}]`),
  );
}

function normalizeTokenKey(raw) {
  let key = String(raw ?? "").trim();
  const wrapped = key.match(/^\{\{\s*([\s\S]+?)\s*\}\}$/);
  if (wrapped) key = wrapped[1].trim();
  if (!key || key.length > 200 || /[{}<>[\]\r\n]/.test(key)) {
    throw controlError("INVALID_TOKEN_KEY", "A bounded WordPress token key is required.", {
      length: key.length,
    });
  }
  return key;
}

function fillToken(element, options = {}) {
  if (!isTokenField(element)) {
    throw controlError("TOKEN_FIELD_UNSUPPORTED", "This control is not a supported WordPress token field.");
  }
  const tokenKey = normalizeTokenKey(options.tokenKey ?? options.value);
  const current = String(element.value ?? "");
  const requested = Number(options.caret);
  const caret =
    Number.isInteger(requested) && requested >= 0 && requested <= current.length
      ? requested
      : Number.isInteger(element.selectionStart)
        ? element.selectionStart
        : current.length;
  const before = current.slice(0, caret);
  const open = before.lastIndexOf("{{");
  let start = caret;
  let end = caret;

  if (open >= 0 && !/[\s}]/.test(before.slice(open + 2))) {
    start = open;
    const close = current.indexOf("}}", caret);
    end = close >= 0 && close - caret <= 200 ? close + 2 : caret;
  }

  const inserted = `{{${tokenKey}}}`;
  const nextValue = current.slice(0, start) + inserted + current.slice(end);
  const nextCaret = start + inserted.length;

  element.focus?.();
  setNativeValue(element, nextValue);
  element.setSelectionRange?.(nextCaret, nextCaret);
  return { tokenKey, inserted, caret: nextCaret };
}

function setChecked(element, checked) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
  if (setter) setter.call(element, Boolean(checked));
  else element.checked = Boolean(checked);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function pressKey(element, key, modifiers = [], repeat = 1) {
  const normalized = key === " " || key === "Spacebar" ? "Space" : key;
  if (!ALLOWED_KEYS.has(normalized)) {
    throw controlError("UNSUPPORTED_KEY", `Key "${key}" is not allowed.`, {
      key,
      allowed: [...ALLOWED_KEYS],
    });
  }
  const allowedModifiers = new Set(["Alt", "Control", "Meta", "Shift"]);
  for (const modifier of modifiers) {
    if (!allowedModifiers.has(modifier)) {
      throw controlError("UNSUPPORTED_MODIFIER", `Modifier "${modifier}" is not allowed.`, {
        modifier,
        allowed: [...allowedModifiers],
      });
    }
  }
  const times = Math.min(Math.max(Number(repeat) || 1, 1), 20);
  const init = {
    key: normalized === "Space" ? " " : normalized,
    bubbles: true,
    cancelable: true,
    altKey: modifiers.includes("Alt"),
    ctrlKey: modifiers.includes("Control"),
    metaKey: modifiers.includes("Meta"),
    shiftKey: modifiers.includes("Shift"),
  };
  for (let index = 0; index < times; index += 1) {
    element.dispatchEvent(new KeyboardEvent("keydown", init));
    element.dispatchEvent(new KeyboardEvent("keyup", init));
  }
  if (normalized === "Enter" && typeof element.click === "function") element.click();
}

function hoverElement(element) {
  for (const type of ["mouseover", "mouseenter", "mousemove"]) {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
  }
}

function selectOption(element, options = {}) {
  const wantedValue = String(options.optionValue ?? options.value ?? "");
  const wantedLabel = cleanText(options.optionLabel);
  if (String(element.tagName || "").toLowerCase() === "select") {
    const option = [...element.options].find((item) => {
      const value = String(item.value ?? "");
      const label = cleanText(item.textContent);
      return (
        (wantedValue && value === wantedValue) ||
        (wantedLabel && label.toLowerCase() === wantedLabel.toLowerCase())
      );
    });
    if (!option) {
      throw controlError("OPTION_NOT_FOUND", "Select has no matching option.", {
        value: wantedValue,
        label: wantedLabel,
        options: optionsFor(element),
      });
    }
    setNativeValue(element, String(option.value ?? ""));
    return option;
  }

  const match = [...document.querySelectorAll("[data-mcp-option]")].find((item) => {
    const value = cleanText(item.getAttribute("data-mcp-value"));
    const label = cleanText(item.getAttribute("data-mcp-label") || item.textContent);
    return (
      (wantedValue && value === wantedValue) ||
      (wantedLabel && label.toLowerCase() === wantedLabel.toLowerCase())
    );
  });
  if (!match || !isVisible(match)) {
    throw controlError("OPTION_NOT_FOUND", "No visible menu option matches the requested value or label.", {
      value: wantedValue,
      label: wantedLabel,
    });
  }
  if (typeof match.click === "function") match.click();
  return match;
}

export async function waitForControl(id, state = "visible", options = {}) {
  const normalized = String(id || "");
  const normalizedState = String(state || "visible").toLowerCase();
  if (!ALLOWED_WAIT_STATES.has(normalizedState)) {
    throw controlError("UNSUPPORTED_WAIT_STATE", `Wait state "${state}" is not allowed.`, {
      state,
      allowed: [...ALLOWED_WAIT_STATES],
    });
  }
  const timeoutMs = Math.min(Math.max(Number(options.timeoutMs) || 5000, 100), 30000);
  const pollMs = Math.min(Math.max(Number(options.pollMs) || 100, 25), 1000);
  const wanted = String(options.value ?? "");
  const deadline = Date.now() + timeoutMs;

  while (true) {
    let found = controlIndex.get(normalized);
    if (!found || !found.element.isConnected) {
      scanUiControls();
      found = controlIndex.get(normalized);
    }
    if (found && found.element.isConnected) {
      const visible = isVisible(found.element);
      const enabled = !found.entry.disabled;
      const value = valueFor(found.element);
      const text = cleanText(
        found.element.innerText || found.element.textContent || "",
        5000,
      );
      const matched =
        normalizedState === "visible"
          ? visible
          : normalizedState === "enabled"
            ? enabled
            : normalizedState === "value"
              ? value === wanted
              : text.includes(wanted);
      if (matched) {
        return {
          id: normalized,
          state: normalizedState,
          matched: true,
          label: found.entry.label,
          kind: found.entry.kind,
          visible,
          enabled,
          value,
          text,
          revision: scanRevision,
        };
      }
    }
    if (Date.now() >= deadline) {
      throw controlError("CONTROL_WAIT_TIMEOUT", `Control "${normalized}" did not reach ${normalizedState}.`, {
        id: normalized,
        state: normalizedState,
        timeoutMs,
      });
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, pollMs));
  }
}

function uploadFile(element, upload = {}) {
  if (!isUploadInput(element)) {
    throw controlError("CONTROL_NOT_UPLOADABLE", "This control is not a file input.");
  }
  const base64 = String(upload.base64 ?? "");
  if (!base64) {
    throw controlError("UPLOAD_REQUIRED", "A bounded base64 payload is required for upload.");
  }
  let binary;
  try {
    binary = atob(base64);
  } catch {
    throw controlError("INVALID_UPLOAD", "The upload payload is not valid base64.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw controlError("UPLOAD_TOO_LARGE", "The upload exceeds the bounded size limit.", {
      bytes: bytes.byteLength,
      limit: MAX_UPLOAD_BYTES,
    });
  }
  const name = cleanText(upload.name, 300) || "upload";
  const type = cleanText(upload.mimeType, 120) || "application/octet-stream";
  const file = new File([bytes], name, { type, lastModified: Date.now() });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  element.files = transfer.files;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return { name, bytes: bytes.byteLength, type };
}

export function runUiControl(id, action, options = {}) {
  const normalizedAction = String(action || "").toLowerCase();
  let tokenResult;
  const { element, entry } = resolve(id, {
    allowHidden: normalizedAction === "upload",
  });
  if (
    entry.risk === "live" &&
    MODIFIABLE_ACTIONS.has(normalizedAction) &&
    options.liveApproval !== LIVE_APPROVAL_PHRASE
  ) {
    throw controlError(
      "LIVE_APPROVAL_REQUIRED",
      `Control "${id}" changes live/publish state; pass liveApproval:"${LIVE_APPROVAL_PHRASE}".`,
      { id, label: entry.label, risk: entry.risk },
    );
  }
  if (
    entry.risk === "confirm" &&
    MODIFIABLE_ACTIONS.has(normalizedAction) &&
    options.confirm !== true
  ) {
    throw controlError(
      "CONFIRM_REQUIRED",
      `Control "${id}" is marked ${entry.risk}; pass confirm:true.`,
      { id, label: entry.label, risk: entry.risk },
    );
  }

  if (normalizedAction === "click" || normalizedAction === "toggle") {
    if (typeof element.click !== "function") {
      throw controlError("CONTROL_NOT_CLICKABLE", `Control "${id}" cannot be clicked.`, { id });
    }
    element.click();
  } else if (normalizedAction === "upload") {
    const upload = uploadFile(element, options.upload || {});
    scanUiControls();
    return {
      id,
      action: normalizedAction,
      label: entry.label,
      kind: entry.kind,
      upload,
      value: "",
      options: optionsFor(element),
      risk: entry.risk,
      revision: scanRevision,
    };
  } else if (normalizedAction === "fill") {
    if (element.isContentEditable) {
      element.textContent = String(options.value ?? "");
      element.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (["input", "textarea"].includes(entry.kind)) {
      setNativeValue(element, options.value ?? "");
    } else {
      throw controlError("CONTROL_NOT_FILLABLE", `Control "${id}" does not accept text.`, { id });
    }
  } else if (normalizedAction === "filltoken") {
    tokenResult = fillToken(element, options);
  } else if (normalizedAction === "select") {
    selectOption(element, options);
  } else if (normalizedAction === "selectOption") {
    selectOption(element, options);
  } else if (normalizedAction === "check" || normalizedAction === "uncheck") {
    if (!["checkbox", "radio"].includes(entry.kind)) {
      throw controlError("CONTROL_NOT_CHECKABLE", `Control "${id}" is not a checkbox or radio.`, { id });
    }
    setChecked(element, normalizedAction === "check");
  } else if (normalizedAction === "focus") {
    element.focus?.();
  } else if (normalizedAction === "hover") {
    hoverElement(element);
  } else if (normalizedAction === "scrollintoview") {
    if (typeof element.scrollIntoView !== "function") {
      throw controlError("CONTROL_NOT_SCROLLABLE", `Control "${id}" cannot be scrolled into view.`, { id });
    }
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
  } else if (normalizedAction === "key") {
    pressKey(element, options.key, options.modifiers || [], options.repeat || 1);
  } else if (normalizedAction === "read") {
    // State was already resolved; no mutation.
  } else {
    throw controlError("UNSUPPORTED_CONTROL_ACTION", `Action "${action}" is not supported.`, {
      action,
      allowed: [
        "click",
        "toggle",
        "fill",
        "fillToken",
        "select",
        "selectOption",
        "check",
        "uncheck",
        "focus",
        "hover",
        "scrollIntoView",
        "key",
        "upload",
        "read",
      ],
    });
  }

  scanUiControls();
  return {
    id,
    action: normalizedAction,
    label: entry.label,
    kind: entry.kind,
    value: valueFor(element),
    options: optionsFor(element),
    risk: entry.risk,
    revision: scanRevision,
    ...(tokenResult ? { token: tokenResult } : {}),
  };
}
