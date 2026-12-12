import { prepareHtml } from "@/ai/html";
import { analyzePetiteVue, usesPetiteVue } from "@/ai/petiteVue";
import { lintTailwind } from "@/ai/tailwind";
import { clip } from "@/ai/text";
import { analyzeHtml, validateCss } from "@/ai/validators";

// Everything here works on a GrapesJS editor instance that is passed in, so it can be
// tested headlessly. Lookups use tree traversal (not wrapper.find) because find() depends on
// the canvas DOM.

export const WRAPPER_IDS = ["wrapper", "body", "root"];
const MAX_OPS = 40;
const MAX_HTML = 60000;
const NOTABLE_ATTRS = ["href", "src", "alt", "type", "name", "placeholder", "role", "aria-label", "title", "for", "value"];

const escapeHtml = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function walk(component, visit, depth = 0) {
  if (visit(component, depth) === false) return;
  component.components().forEach((child) => walk(child, visit, depth + 1));
}

export function isWrapper(editor, component) {
  return Boolean(component) && component === editor.getWrapper();
}

export function findById(editor, id) {
  if (id == null) return null;
  const key = String(id);
  if (WRAPPER_IDS.includes(key.toLowerCase())) return editor.getWrapper();
  let found = editor.Components?.getById?.(key) || null;
  if (found) return found;
  walk(editor.getWrapper(), (component) => {
    if (component.getId?.() === key || component.getAttributes?.().id === key) {
      found = component;
      return false;
    }
  });
  return found;
}

const tagOf = (component) => component.get("tagName") || component.get("type") || "div";
const classesOf = (component) => (component.getClasses?.() || []).map(String);

export function ownText(component) {
  const parts = [];
  component.components().forEach((child) => {
    if (child.is?.("textnode") || child.get("type") === "textnode") parts.push(child.get("content") || "");
  });
  if (!parts.length && typeof component.get("content") === "string") parts.push(component.get("content"));
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function label(component, editor) {
  if (editor && isWrapper(editor, component)) return "wrapper (the page body)";
  const classes = classesOf(component);
  return `<${tagOf(component)}${classes.length ? "." + classes.slice(0, 3).join(".") : ""}>#${component.getId()}`;
}

function describeLine(component, depth) {
  const attrs = component.getAttributes?.() || {};
  const notable = NOTABLE_ATTRS.filter((name) => attrs[name]).map((name) => `${name}=${JSON.stringify(String(attrs[name]).slice(0, 40))}`);
  const classes = classesOf(component);
  const text = ownText(component);
  const childElements = component.components().filter((child) => !child.is?.("textnode") && child.get("type") !== "textnode").length;
  return (
    `${"  ".repeat(depth)}[${component.getId()}] <${tagOf(component)}${classes.length ? "." + classes.join(".") : ""}>` +
    (text ? ` ${JSON.stringify(text.slice(0, 60))}` : "") +
    (notable.length ? ` {${notable.join(" ")}}` : "") +
    (childElements ? ` (${childElements} children)` : "")
  );
}

export function outline(editor, { rootId = "wrapper", maxDepth = 6, maxNodes = 250 } = {}) {
  const root = findById(editor, rootId);
  if (!root) return { error: `Component "${rootId}" not found.` };
  const lines = [];
  let count = 0;
  let truncated = false;
  const rootDepth = 0;
  const visit = (component, depth) => {
    if (component.is?.("textnode") || component.get("type") === "textnode") return;
    if (count >= maxNodes) {
      truncated = true;
      return false;
    }
    count++;
    lines.push(describeLine(component, depth - rootDepth));
    if (depth - rootDepth >= maxDepth) {
      const hidden = component.components().filter((child) => child.get("type") !== "textnode").length;
      if (hidden) lines.push(`${"  ".repeat(depth - rootDepth + 1)}... ${hidden} more (increase depth or call get_component)`);
      return false;
    }
  };
  walk(root, visit);
  if (isWrapper(editor, root)) lines[0] = `[wrapper] <body> the page wrapper (id "wrapper")`;
  return { text: lines.join("\n"), nodes: count, truncated };
}

export function componentInfo(editor, id, { maxHtml = 5000 } = {}) {
  const component = findById(editor, id);
  if (!component) return { error: `Component "${id}" not found. Call get_page_outline to see valid ids.` };
  const attributes = { ...(component.getAttributes?.() || {}) };
  const wrapperFlag = isWrapper(editor, component);
  const classes = classesOf(component);
  let html = "";
  try {
    html = component.toHTML();
  } catch {}
  return {
    id: component.getId(),
    is_wrapper: wrapperFlag,
    tag: tagOf(component),
    type: component.get("type"),
    classes,
    attributes,
    text: ownText(component),
    parent_id: component.parent?.()?.getId?.() ?? null,
    child_count: component.components().length,
    removable: component.get("removable") !== false,
    droppable: component.get("droppable") !== false,
    children: component
      .components()
      .filter((child) => child.get("type") !== "textnode")
      .map((child) => describeLine(child, 0)),
    html: clip(html, maxHtml),
  };
}

export function findComponents(editor, { text, tag, className, attribute, value } = {}, limit = 30) {
  const results = [];
  let total = 0;
  const needle = text ? String(text).toLowerCase() : "";
  walk(editor.getWrapper(), (component) => {
    if (component.get("type") === "textnode") return;
    if (tag && String(tagOf(component)).toLowerCase() !== String(tag).toLowerCase()) return;
    if (className && !classesOf(component).includes(className)) return;
    if (attribute) {
      const attrs = component.getAttributes?.() || {};
      if (!(attribute in attrs)) return;
      if (value != null && String(attrs[attribute]) !== String(value)) return;
    }
    if (needle && !ownText(component).toLowerCase().includes(needle)) return;
    total++;
    if (results.length < limit) results.push(describeLine(component, 0));
  });
  return { matches: results, total, truncated: total > results.length };
}

export function cssRules(editor, { selector = "", limit = 60, maxChars = 12000 } = {}) {
  const rules = editor.Css.getAll().models || editor.Css.getAll();
  const out = [];
  let chars = 0;
  let total = 0;
  for (const rule of rules) {
    const css = rule.toCSS?.() || "";
    if (!css) continue;
    if (selector && !css.includes(selector)) continue;
    total++;
    if (out.length >= limit || chars + css.length > maxChars) continue;
    chars += css.length;
    out.push(css);
  }
  return { css: out.join("\n"), total, shown: out.length, truncated: total > out.length };
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

const OP_FIELDS = {
  update_attributes: ["id", "attributes"],
  update_classes: ["id"],
  update_text: ["id", "text"],
  replace: ["id", "html"],
  insert: ["parent_id", "html"],
  set_children: ["id", "html"],
  remove: ["id"],
  move: ["id", "parent_id"],
};

export const OP_NAMES = Object.keys(OP_FIELDS);

// NOTE: validation also PREPARES every html string (see html.js) and writes the prepared HTML back into
// the operation, so what the user previews and applies is exactly what the builder understands.
export function validateOps(editor, ops, { reservedAttributes = [], tailwind } = {}) {
  const errors = [];
  const warnings = [];
  const notes = [];
  let petiteVue = false;
  if (!Array.isArray(ops) || ops.length === 0) return { errors: [{ index: -1, message: "operations must be a non-empty array." }], warnings, notes, usesPetiteVue: false };
  if (ops.length > MAX_OPS) errors.push({ index: -1, message: `Too many operations (${ops.length}). Send at most ${MAX_OPS} per proposal; split larger changes.` });

  const removed = new Set();
  const declared = new Set();
  const reserved = new Set(reservedAttributes.map((name) => String(name).toLowerCase()));
  const exists = (id) => {
    const key = String(id ?? "");
    if (removed.has(key)) return false;
    return declared.has(key) || Boolean(findById(editor, key));
  };
  const trackIds = (html) => [...String(html).matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].forEach((m) => declared.add(m[1]));

  ops.forEach((op, index) => {
    const fail = (message) => errors.push({ index, message: `Operation ${index + 1} (${op?.op}): ${message}` });
    if (!op || typeof op !== "object" || !OP_FIELDS[op.op]) return fail(`unknown op. Use one of: ${OP_NAMES.join(", ")}.`);
    for (const field of OP_FIELDS[op.op]) if (op[field] == null || op[field] === "") return fail(`missing "${field}".`);

    const checkHtml = () => {
      if (typeof op.html !== "string") return fail('"html" must be a string.');
      if (op.html.length > MAX_HTML) return fail(`html is too long (${op.html.length} chars). Split it into smaller operations.`);
      const prepared = prepareHtml(op.html);
      if (prepared.changed) {
        op.html = prepared.html;
        prepared.notes.forEach((message) => notes.push(`Operation ${index + 1}: ${message}`));
      }
      const result = analyzeHtml(op.html);
      result.errors.forEach(fail);
      result.warnings.forEach((message) => warnings.push(`Operation ${index + 1}: ${message}`));
      const vue = analyzePetiteVue(op.html);
      vue.errors.forEach((message) => fail(message));
      vue.warnings.forEach((message) => warnings.push(`Operation ${index + 1}: ${message}`));
      if (tailwind !== false) {
        const lint = lintTailwind(op.html);
        lint.errors.forEach((message) => fail(message));
        lint.warnings.forEach((message) => warnings.push(`Operation ${index + 1}: ${message}`));
      }
      if (usesPetiteVue(op.html)) petiteVue = true;
      trackIds(op.html);
    };
    const need = (id, what = "id") => {
      if (!exists(id)) {
        fail(`${what} "${id}" was not found. Only use ids returned by get_page_outline / find_components / get_component.`);
        return null;
      }
      return findById(editor, id) || { virtual: true };
    };

    if (op.op === "update_attributes") {
      const target = need(op.id);
      if (typeof op.attributes !== "object" || Array.isArray(op.attributes)) return fail('"attributes" must be an object of name -> string|null.');
      for (const [name, value] of Object.entries(op.attributes)) {
        const lower = name.toLowerCase();
        if (/^on[a-z]+$/.test(lower)) fail(`attribute "${name}" is an inline event handler. Use apply_interaction.`);
        else if (lower.startsWith("v-") || lower.startsWith("@") || lower.startsWith(":") || reserved.has(lower)) fail(`attribute "${name}" is managed by builder features (interactions/motions). Use apply_interaction or apply_motion.`);
        else if (lower === "srcdoc") fail('attribute "srcdoc" is not allowed.');
        else if (value != null && /^\s*javascript:/i.test(String(value))) fail(`attribute "${name}" has a javascript: URL.`);
        else if (value != null && typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") fail(`attribute "${name}" must be a string or null (null removes it).`);
      }
      if (target && op.attributes && "id" in op.attributes && target.virtual !== true) warnings.push(`Operation ${index + 1}: changing an id attribute can break CSS that targets it.`);
    } else if (op.op === "update_classes") {
      need(op.id);
      const names = [...(op.add || []), ...(op.remove || [])];
      if (!names.length) fail('provide "add" and/or "remove" arrays.');
      if (names.some((name) => typeof name !== "string" || !/^[^\s"'<>]+$/.test(name))) fail("class names must be non-empty strings without spaces or quotes.");
    } else if (op.op === "update_text") {
      const target = need(op.id);
      if (target && !target.virtual) {
        const hasElements = target.components().some((child) => child.get("type") !== "textnode");
        if (hasElements) fail(`component "${op.id}" contains child elements. Use set_children or replace instead.`);
      }
    } else if (op.op === "replace") {
      const target = need(op.id);
      if (target && !target.virtual) {
        if (isWrapper(editor, target)) fail('the wrapper cannot be replaced. Use "set_children" to change everything inside it.');
        else if (target.get("removable") === false) fail(`component "${op.id}" is locked and cannot be replaced.`);
      }
      checkHtml();
      if (target && !isWrapper(editor, target)) removed.add(String(op.id));
    } else if (op.op === "insert") {
      const parent = need(op.parent_id, "parent_id");
      if (parent && !parent.virtual && parent.get("droppable") === false) fail(`component "${op.parent_id}" does not accept children.`);
      if (op.index != null && (!Number.isInteger(op.index) || op.index < 0)) fail('"index" must be a non-negative integer.');
      checkHtml();
    } else if (op.op === "set_children") {
      const target = need(op.id);
      if (target && !target.virtual && target.get("droppable") === false) fail(`component "${op.id}" does not accept children.`);
      checkHtml();
      // A truncated "rewrite everything" proposal used to delete the page
      // first and then stream a shorter replacement. Keep the existing page
      // intact: patch in place or send several validated proposals instead.
      if (target && !target.virtual && isWrapper(editor, target)) {
        let existing = "";
        try { existing = target.toHTML(); } catch {}
        const next = String(op.html || "");
        if (existing.length > 2000 && next.length < existing.length * 0.6) {
          fail(`this would remove most of the existing page (${existing.length} -> ${next.length} chars). Do not clear the page and rewrite it in one proposal; keep existing children and use insert / update_text / update_classes, or split the rebuild into ordered validated proposals.`);
        }
      }
    } else if (op.op === "remove") {
      const target = need(op.id);
      if (target && !target.virtual) {
        if (isWrapper(editor, target)) fail('the wrapper cannot be removed. Use "set_children" with empty html to clear it.');
        else if (target.get("removable") === false) fail(`component "${op.id}" is locked and cannot be removed.`);
      }
      if (target && !isWrapper(editor, target)) removed.add(String(op.id));
    } else if (op.op === "move") {
      const target = need(op.id);
      const parent = need(op.parent_id, "parent_id");
      if (target && !target.virtual && isWrapper(editor, target)) fail("the wrapper cannot be moved.");
      if (target && parent && !target.virtual && !parent.virtual) {
        let node = parent;
        while (node) {
          if (node === target) {
            fail("cannot move a component into itself or one of its descendants.");
            break;
          }
          node = node.parent?.();
        }
      }
    }
  });
  return { errors, warnings, notes, usesPetiteVue: petiteVue };
}

export function describeOps(editor, ops) {
  return ops.map((op, index) => {
    const target = op.id != null ? findById(editor, op.id) : null;
    const parent = op.parent_id != null ? findById(editor, op.parent_id) : null;
    const name = target ? label(target, editor) : op.id != null ? `#${op.id}` : "";
    const where = parent ? label(parent, editor) : op.parent_id != null ? `#${op.parent_id}` : "";
    let summary = "";
    switch (op.op) {
      case "update_attributes": summary = `Set attributes on ${name}: ${Object.entries(op.attributes || {}).map(([k, v]) => (v == null ? `remove ${k}` : `${k}="${String(v).slice(0, 60)}"`)).join(", ")}`; break;
      case "update_classes": summary = `Classes on ${name}: ${[...(op.add || []).map((c) => `+${c}`), ...(op.remove || []).map((c) => `-${c}`)].join(" ")}`; break;
      case "update_text": summary = `Change text of ${name} to ${JSON.stringify(String(op.text).slice(0, 80))}`; break;
      case "replace": summary = `Replace ${name}`; break;
      case "insert": summary = `Insert into ${where}${op.index != null ? ` at position ${op.index}` : " (at the end)"}`; break;
      case "set_children": summary = `Replace everything inside ${name}`; break;
      case "remove": summary = `Remove ${name}`; break;
      case "move": summary = `Move ${name} into ${where}${op.index != null ? ` at position ${op.index}` : ""}`; break;
      default: summary = String(op.op);
    }
    let before = "";
    if (target && ["replace", "set_children", "remove"].includes(op.op)) {
      try { before = clip(target.toHTML(), 3000); } catch {}
    }
    return { index, op: op.op, summary, before, after: ["replace", "insert", "set_children"].includes(op.op) ? clip(op.html, 6000) : "" };
  });
}

// Position in the undo history. GrapesJS fuses changes made in the same tick, so counting stack
// entries is NOT the number of undo steps; the pointer is the reliable measure.
export function undoPosition(editor) {
  const stack = editor.UndoManager?.getStack?.();
  if (!stack) return 0;
  return typeof stack.pointer === "number" ? stack.pointer : stack.length - 1;
}

// HTML -> components the way the builder's own Code Manager does it: prepared HTML, then the editor's
// parser (your config enables scripts/unsafe attributes for directives), then normalizeComponentsTree.
export function toComponents(editor, html, normalizeTree) {
  const prepared = prepareHtml(html).html;
  if (!editor.Parser?.parseHtml) return prepared;
  const parsed = editor.Parser.parseHtml(prepared, { allowScripts: true });
  if (parsed?.html == null) return prepared;
  const list = Array.isArray(parsed.html) ? parsed.html : [parsed.html];
  return typeof normalizeTree === "function" ? normalizeTree(list) : list;
}

export function applyOps(editor, ops, { normalizeTree } = {}) {
  const um = editor.UndoManager;
  const stackBefore = undoPosition(editor);
  const results = [];
  for (const [index, op] of ops.entries()) {
    const target = op.id != null ? findById(editor, op.id) : null;
    const parent = op.parent_id != null ? findById(editor, op.parent_id) : null;
    try {
      switch (op.op) {
        case "update_attributes": {
          const set = {};
          const remove = [];
          for (const [name, value] of Object.entries(op.attributes)) (value == null ? remove.push(name) : (set[name] = String(value)));
          if (Object.keys(set).length) target.addAttributes(set);
          if (remove.length) target.removeAttributes(remove);
          break;
        }
        case "update_classes":
          (op.remove || []).forEach((name) => target.removeClass(name));
          (op.add || []).forEach((name) => target.addClass(name));
          break;
        case "update_text":
          target.components(escapeHtml(op.text));
          break;
        case "replace":
          target.replaceWith(toComponents(editor, op.html, normalizeTree));
          break;
        case "insert":
          parent.components().add(toComponents(editor, op.html, normalizeTree), op.index != null ? { at: op.index } : undefined);
          break;
        case "set_children":
          target.components(toComponents(editor, op.html, normalizeTree));
          break;
        case "remove":
          target.remove();
          break;
        case "move":
          target.move(parent, op.index != null ? { at: op.index } : undefined);
          break;
        default:
          throw new Error(`Unknown op ${op.op}`);
      }
      results.push({ index, ok: true });
    } catch (error) {
      results.push({ index, ok: false, error: String(error?.message || error) });
      break; // stop at the first failure so the user can undo a partial change
    }
  }
  const stackAfter = undoPosition(editor);
  return { stackBefore, stackAfter, results, ok: results.every((item) => item.ok) && results.length === ops.length };
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

export function validateCssProposal(css, { existingCss = "", mode = "append" } = {}) {
  const text = String(css ?? "");
  if (!text.trim()) return { errors: ["css is empty."], warnings: [] };
  if (text.length > 80000) return { errors: ["css is too long. Split it into smaller proposals."], warnings: [] };
  const result = validateCss(text);
  const before = String(existingCss ?? "");
  // "replace" only removes matching selectors, but a truncated rewrite can
  // still leave the stylesheet much smaller than what was there before.
  if (mode === "replace" && before.length > 1000 && text.length < before.length * 0.6) {
    result.errors.push(
      `this would replace ${before.length} chars of existing CSS with ${text.length} chars. Do not clear the stylesheet and rewrite it in one proposal; keep existing rules and use append mode or split the work into ordered validated proposals.`,
    );
  }
  return result;
}

const ruleKey = (selector, media, state) => `${selector}|${media || ""}|${state || ""}`;

export function applyCss(editor, css, mode = "append") {
  const stackBefore = undoPosition(editor);
  let replaced = 0;
  if (mode === "replace") {
    // Remove existing rules with the same selector + media query + state as a rule in the new CSS.
    const incoming = editor.Parser?.parseCss ? editor.Parser.parseCss(css) : [];
    const wanted = new Set(
      incoming.map((rule) => {
        const selector = (rule.selectors || []).length ? rule.selectors.map((name) => `.${typeof name === "string" ? name : name.name}`).join("") : rule.selectorsAdd || "";
        return ruleKey(selector, rule.mediaText, rule.state);
      }),
    );
    const remove = [];
    for (const rule of editor.Css.getAll().models || []) {
      const selector = rule.selectorsToString ? rule.selectorsToString({ skipState: true }) : "";
      if (wanted.has(ruleKey(selector, rule.get("mediaText"), rule.get("state")))) remove.push(rule);
    }
    remove.forEach((rule) => editor.Css.remove(rule));
    replaced = remove.length;
  }
  const added = editor.Css.addRules(css);
  const stackAfter = undoPosition(editor);
  return { stackBefore, stackAfter, rules: Array.isArray(added) ? added.length : 0, replaced, ok: true };
}

// ---------------------------------------------------------------------------
// Undo: only valid while nothing else changed after the proposal was applied.
// ---------------------------------------------------------------------------

export function canUndo(editor, record) {
  return undoPosition(editor) === record.stackAfter && record.stackAfter > record.stackBefore;
}

