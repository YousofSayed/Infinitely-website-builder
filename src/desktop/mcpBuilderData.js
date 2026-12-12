// Bounded reads of builder-owned project records and CssComposer-backed style
// rule edits. Nothing here writes generated files or invents CSS selectors.

// Dependency-free id helpers shaped like the builder's own (the vite-aliased
// cocktail helper and lodash cannot be imported here - MCP tests load this
// module in Node).
let infClassCounter = 0;
const nextInfClassName = () => {
  infClassCounter += 1;
  const entropy = `${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
  return `infcls-${entropy}-${Math.floor(Math.random() * 9899) + 100}-${infClassCounter}`;
};

const MAX_RECORDS = 200;
const MAX_FIELD = 8000;
const SENSITIVE = /(token|secret|password|authorization|api[-_]?key|cookie|live_value|wp_meta|^body$|^response$|^headers$)/i;

export const BUILDER_DATA_KEYS = Object.freeze([
  "restAPIModels",
  "interactions",
  "motions",
  "blocks",
  "symbols",
  "dynamicTemplates",
]);

function recordError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

function clip(value, limit = MAX_FIELD) {
  const text = String(value ?? "");
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function redact(value, depth = 0) {
  if (depth > 6) return "[truncated]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return typeof value === "string" ? clip(value) : value;
  }
  if (Array.isArray(value)) return value.slice(0, MAX_RECORDS).map((item) => redact(item, depth + 1));
  if (typeof value !== "object") return clip(value);
  const out = {};
  for (const [key, item] of Object.entries(value).slice(0, 100)) {
    out[key] = SENSITIVE.test(key) ? "[redacted]" : redact(item, depth + 1);
  }
  return out;
}

export function readBuilderData(key, projectData) {
  if (!BUILDER_DATA_KEYS.includes(key)) {
    throw recordError("UNSUPPORTED_DATA_KEY", `Builder data key "${clip(key, 80)}" is not exposed.`, {
      available: BUILDER_DATA_KEYS,
    });
  }
  const raw = projectData?.[key];
  if (raw === undefined || raw === null) return { key, records: [], count: 0 };
  const entries = Array.isArray(raw)
    ? raw.map((item, index) => ({ index, value: item }))
    : Object.entries(raw).map(([id, value]) => ({ id, value }));
  const records = entries.slice(0, MAX_RECORDS).map((entry) => ({ ...entry, value: redact(entry.value) }));
  return {
    key,
    records,
    count: records.length,
    total: entries.length,
    truncated: entries.length > MAX_RECORDS,
    note: "Read-only builder context. Values are clipped and secret-looking fields are redacted.",
  };
}

function componentById(editor, id) {
  const direct = editor?.Components?.getById?.(String(id || ""));
  if (direct) return direct;
  const component = editor?.getSelected?.();
  if (!component) return null;
  return String(component.getId?.() || "") === String(id || "") ? component : null;
}

function selectorFor(editor, params) {
  if (params.selector) {
    const selector = String(params.selector);
    if (!/^[.#[a-zA-Z][^\s{}<>"]{0,200}$/.test(selector)) {
      throw recordError("INVALID_SELECTOR", "Only a single simple builder selector is accepted.");
    }
    return selector;
  }
  const component = componentById(editor, params.targetId) || editor.getSelected?.();
  if (!component) throw recordError("NO_SELECTION", "Select a component or pass a discovered target id.");
  let className = component.getAttributes?.()?.["inf-class-name"] || "";
  if (!/^[A-Za-z0-9_-]+$/.test(String(className))) {
    // Mirror the builder's own useSetClassForCurrentEl hook: an element
    // without a style class gets a fresh infcls-* class, it is stamped as the
    // component's inf-class-name, and styles land on THAT class in the
    // CssComposer - never as inline styles.
    className = nextInfClassName();
    component.addClass?.(className);
    component.addAttributes?.({ "inf-class-name": className });
    if (!(component.getClasses?.() || []).includes(className)) {
      throw recordError(
        "NO_SELECTOR",
        "Could not attach a style class to this component. Style it from the builder Styles panel first.",
      );
    }
  }
  return `.${className}`;
}

function mediaFor(params) {
  if (!params.media) return {};
  const media = params.media;
  if (!["media", "supports"].includes(String(media.atRuleType))) {
    throw recordError("INVALID_MEDIA", "media.atRuleType must be media or supports.");
  }
  return {
    atRuleType: media.atRuleType,
    atRuleParams: clip(media.atRuleParams, 200),
  };
}

function styleMap(styles) {
  if (!styles || typeof styles !== "object" || Array.isArray(styles)) {
    throw recordError("INVALID_STYLES", "styles must be an object of CSS property/value pairs.");
  }
  const out = {};
  for (const [key, value] of Object.entries(styles)) {
    if (!/^-?[a-zA-Z][a-zA-Z0-9-]*$/.test(key)) throw recordError("INVALID_STYLES", `Invalid CSS property: ${clip(key, 80)}`);
    const text = String(value ?? "");
    if (text.length > 1000 || /[{}<>]/.test(text) || /url\s*\(/i.test(text)) {
      throw recordError("INVALID_STYLES", `Unsafe CSS value for ${clip(key, 80)}.`);
    }
    out[key] = text;
  }
  if (Object.keys(out).length === 0) throw recordError("INVALID_STYLES", "At least one CSS property is required.");
  return out;
}

export function stylesRuleAction(editor, params) {
  if (!editor?.CssComposer) {
    throw recordError("CSS_COMPOSER_UNAVAILABLE", "The builder style composer is not ready.");
  }
  const selector = selectorFor(editor, params);
  const media = mediaFor(params);
  const action = String(params.action || "");
  if (action === "get") {
    const rule = editor.CssComposer.getRule(selector.trim(), { ...media });
    return {
      action,
      selector,
      media,
      exists: Boolean(rule),
      styles: rule ? redact(rule.get?.() || {}) : {},
    };
  }
  if (action === "set") {
    const styles = styleMap(params.styles);
    editor.CssComposer.setRule(selector.trim(), styles, {
      ...media,
      addStyles: true,
      validate: false,
      addStyle: true,
    });
    editor.trigger?.("inf:rules:update");
    return { action, selector, media, styles, updated: true };
  }
  if (action === "remove") {
    const rule = editor.CssComposer.getRule(selector.trim(), { ...media });
    if (!rule) return { action, selector, media, removed: false };
    editor.CssComposer.remove(rule);
    editor.trigger?.("inf:rules:update");
    return { action, selector, media, removed: true };
  }
  throw recordError("UNSUPPORTED_ACTION", `Unknown style rule action: ${clip(action, 80)}`, {
    available: ["get", "set", "remove"],
  });
}
