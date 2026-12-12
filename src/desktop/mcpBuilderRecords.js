// Typed access to builder-owned traits, directives, layers and blocks.
//
// These helpers never invent selectors and never write generated files. They
// resolve records through GrapesJS collection APIs with stable ids, and return
// bounded plain data. Mutations are applied with avoidStore so the renderer
// bridge can persist through the normal builder store path after approval.

const MAX_TRAITS = 200;
const MAX_LAYER_NODES = 400;
const MAX_LAYER_DEPTH = 12;
const MAX_BLOCKS = 300;
const MAX_FIELD = 4000;

// Fixed directives from src/constants/cmds.jsx, src/components/Editor/Commands.jsx,
// and the Petite Vue binding rules. Catalog ids are random, so the directive
// string is the stable identity.
export const DIRECTIVE_CATALOG = Object.freeze([
  { directive: "v-scope", description: "Root Petite Vue scope expression." },
  { directive: "v-effect", description: "Reactive side effect expression." },
  { directive: "v-show", description: "Toggle visibility without removing the node." },
  { directive: "v-bind", description: "Bind an attribute or class reactively." },
  { directive: "v-on", description: "Bind a DOM or custom event handler." },
  { directive: "v-text", description: "Render reactive text content." },
  { directive: "v-html", description: "Render reactive HTML (use with trusted data only)." },
  { directive: "v-view", description: "Bind a named view expression." },
  { directive: "v-ref", description: "Expose a reactive reference." },
  { directive: "v-auto-animate", description: 'Enable automatic add/remove/reorder transitions on a container; value "true". Use inf_directives_set, not generic canvas attributes.' },
  { directive: "v-for", description: "Repeat a node from a reactive list." },
  { directive: "v-if", description: "Conditionally render a node." },
  { directive: "v-else-if", description: "Conditional branch after v-if." },
  { directive: "v-else", description: "Final branch after v-if/v-else-if." },
  { directive: "v-model", description: "Bind an input value reactively." },
  { directive: "v-once", description: "Render the element once." },
  { directive: "v-pre", description: "Skip compilation for this element." },
  { directive: "v-cloak", description: "Hide unrendered markup until mounted." },
  { directive: "v-mount", description: "Emit mount/unmount events on the element." },
  { directive: "v-gsap", description: "Run a GSAP expression with $el bound to the element." },
  { directive: "x-teleport", description: "Builder command attribute; not a petite-vue directive." },
]);

const DIRECTIVES = new Set(DIRECTIVE_CATALOG.map((entry) => entry.directive));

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

function field(target, key, fallback) {
  if (!target || typeof target !== "object") return fallback;
  if (typeof target.get === "function") {
    const value = target.get(key);
    return value === undefined ? fallback : value;
  }
  return target[key] === undefined ? fallback : target[key];
}

function nameOf(trait) {
  return clip(field(trait, "name", field(trait, "attribute", "")), 160);
}

export function directivesCatalog() {
  return { directives: DIRECTIVE_CATALOG, note: "Use the directive string as id; catalog model ids are random." };
}

export function validateDirective({ directive, value }) {
  const id = String(directive || "");
  if (!DIRECTIVES.has(id)) {
    return {
      valid: false,
      reason: `Unknown directive "${clip(id, 120)}". Use an id from directives catalog.`,
    };
  }
  const text = String(value ?? "");
  if (text.length > 8000) return { valid: false, reason: "Directive value exceeds 8000 characters." };
  if (/javascript\s*:/i.test(text)) return { valid: false, reason: "javascript: values are not allowed." };
  try {
    document.createElement("div").setAttribute(id, text);
  } catch (error) {
    return { valid: false, reason: `Builder rejected this attribute value: ${error?.message || "invalid"}` };
  }
  return { valid: true, directive: id, value: text };
}

function selectedComponent(editor) {
  const selected = editor?.getSelected?.();
  if (!selected) {
    throw recordError("NO_SELECTION", "Select a component on the canvas first.");
  }
  return selected;
}

export function traitsGet(editor) {
  const component = selectedComponent(editor);
  const list = component.getTraits?.() || field(component, "traits", []) || [];
  const attributes = component.getAttributes?.() || {};
  const traits = [];
  for (const trait of list) {
    if (traits.length >= MAX_TRAITS) break;
    const name = nameOf(trait);
    if (!name) continue;
    traits.push({
      name,
      label: clip(field(trait, "label", name), 200),
      type: clip(field(trait, "type", "text"), 60),
      role: clip(field(trait, "role", ""), 60),
      value: clip(field(trait, "value", attributes[name] ?? ""), MAX_FIELD),
      attributeValue: attributes[name] === undefined ? null : clip(attributes[name], MAX_FIELD),
    });
  }
  return {
    componentId: clip(component.getId?.() || component.attributes?.id || "", 160),
    traits,
    truncated: list.length > MAX_TRAITS,
  };
}

export function traitsSet(editor, params) {
  const component = selectedComponent(editor);
  const name = clip(params.name, 160);
  if (!name) throw recordError("INVALID_TRAIT", "A trait name is required.");
  const operation = String(params.operation || "set").toLowerCase();

  // Dynamic trait lifecycle, matching the builder's trait panel: add a new
  // trait, update an existing one, or remove one. Values stay primitive and
  // writes go through the component's own trait API so the canvas, the traits
  // panel and project data stay in sync.
  if (operation === "add") {
    if (typeof component.addTrait !== "function") {
      throw recordError("UNSUPPORTED", "This component does not support adding traits.");
    }
    const definition = {
      name,
      label: clip(params.label ?? params.title ?? name, 200),
      type: clip(params.type ?? "text", 60),
    };
    if (params.role) definition.role = clip(params.role, 60);
    if (params.placeholder) definition.placeholder = clip(params.placeholder, 200);
    if (Array.isArray(params.options) && params.options.length) {
      definition.options = params.options
        .slice(0, 60)
        .map((option) =>
          typeof option === "string"
            ? { id: option, label: option }
            : { id: clip(option?.id ?? option?.value ?? "", 200), label: clip(option?.label ?? option?.id ?? "", 200) },
        );
    }
    const trait = component.addTrait(definition, { avoidStore: true });
    if (params.value !== undefined && params.value !== null) {
      const value = params.value;
      if (typeof value === "object") {
        throw recordError("INVALID_TRAIT_VALUE", "Trait value must be a string, number, or boolean.");
      }
      trait?.set?.("value", typeof value === "string" ? value : JSON.stringify(value), { avoidStore: true });
      if (field(trait, "role", "") === "attribute") {
        component.addAttributes({ [name]: String(value) }, { avoidStore: true });
      }
    }
    editor.trigger?.("infinitely:layers:update");
    return {
      componentId: clip(component.getId?.() || "", 160),
      name,
      operation: "add",
      traits: traitsGet(editor).traits,
      updated: true,
    };
  }

  if (operation === "remove") {
    if (typeof component.removeTrait !== "function") {
      throw recordError("UNSUPPORTED", "This component does not support removing traits.");
    }
    const trait = typeof component.getTrait === "function" ? component.getTrait(name) : null;
    if (!trait) {
      throw recordError("TRAIT_NOT_FOUND", `Trait "${name}" is not registered on the selected component.`, {
        name,
        available: traitsGet(editor).traits.map((entry) => entry.name),
      });
    }
    component.removeTrait(name, { avoidStore: true });
    editor.trigger?.("infinitely:layers:update");
    return {
      componentId: clip(component.getId?.() || "", 160),
      name,
      operation: "remove",
      traits: traitsGet(editor).traits,
      updated: true,
    };
  }

  const trait = typeof component.getTrait === "function" ? component.getTrait(name) : null;
  if (!trait) {
    throw recordError("TRAIT_NOT_FOUND", `Trait "${name}" is not registered on the selected component. Add it first with operation:"add", or use inf_component_attributes_set for a plain attribute.`, {
      name,
      available: traitsGet(editor).traits.map((entry) => entry.name),
    });
  }
  const value = params.value;
  if (value === null || typeof value === "object") {
    throw recordError("INVALID_TRAIT_VALUE", "Trait value must be a string, number, or boolean.");
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text.length > MAX_FIELD) {
    throw recordError("INVALID_TRAIT_VALUE", `Trait value exceeds ${MAX_FIELD} characters.`);
  }
  trait.set("value", JSON.stringify(value), { avoidStore: true });
  if (field(trait, "role", "") === "attribute") {
    component.addAttributes({ [name]: text }, { avoidStore: true });
  }
  editor.trigger?.("infinitely:layers:update");
  // Return the post-operation trait list so the agent can verify in one call
  // that the trait exists on the element with the expected value.
  return {
    componentId: clip(component.getId?.() || "", 160),
    name,
    value: text,
    operation: "set",
    traits: traitsGet(editor).traits,
    updated: true,
  };
}

export function directivesSet(editor, params) {
  const component = selectedComponent(editor);
  const checked = validateDirective(params);
  if (!checked.valid) throw recordError("INVALID_DIRECTIVE", checked.reason, { directive: params.directive });
  if (checked.value === "") {
    if (typeof component.removeAttributes === "function") {
      component.removeAttributes([checked.directive], { avoidStore: true });
    }
  } else {
    component.addAttributes({ [checked.directive]: checked.value }, { avoidStore: true });
  }
  editor.trigger?.("infinitely:layers:update");
  return {
    componentId: clip(component.getId?.() || "", 160),
    directive: checked.directive,
    value: checked.value,
    removed: checked.value === "",
    updated: true,
  };
}

export function findComponent(editor, id) {
  const wanted = String(id || "");
  if (!wanted) return null;
  const direct = editor?.Components?.getById?.(wanted);
  if (direct) return direct;
  const root = editor?.getWrapper?.();
  if (!root) return null;
  const seen = new Set();
  const queue = [root];
  while (queue.length) {
    const current = queue.shift();
    if (seen.has(current)) continue;
    seen.add(current);
    if (seen.size > MAX_LAYER_NODES) break;
    if (String(current.getId?.() || "") === wanted || String(current.attributes?.id || "") === wanted) {
      return current;
    }
    const children = current.components?.().models || [];
    queue.push(...children);
  }
  return null;
}

export function layersTree(editor) {
  const root = editor?.getWrapper?.();
  if (!root) throw recordError("NO_CANVAS", "No canvas is available.");
  let nodes = 0;
  let truncated = false;
  const build = (component, depth) => {
    nodes += 1;
    if (nodes > MAX_LAYER_NODES || depth > MAX_LAYER_DEPTH) {
      truncated = true;
      return null;
    }
    const children = component.components?.().models || [];
    const childs = [];
    for (const child of children) {
      const node = build(child, depth + 1);
      if (!node) break;
      childs.push(node);
    }
    const attributes = component.getAttributes?.() || {};
    return {
      id: clip(component.getId?.() || attributes.id || "", 160),
      type: clip(component.getType?.() || "", 120),
      name: clip(component.getName?.() || "", 200),
      tagName: clip(component.tagName || "", 80),
      selectable: Boolean(component.props?.().selectable),
      attributes: Object.fromEntries(
        Object.entries(attributes)
          .slice(0, 30)
          .map(([key, value]) => [key, clip(value, 500)]),
      ),
      childs,
    };
  };
  const tree = build(root, 0);
  return { root: tree, nodeCount: Math.min(nodes, MAX_LAYER_NODES), truncated };
}

export function layersMove(editor, params) {
  const component = findComponent(editor, params.id);
  if (!component) throw recordError("COMPONENT_NOT_FOUND", `Component "${clip(params.id, 120)}" was not found.`);
  const parent = params.parentId ? findComponent(editor, params.parentId) : component.parent?.();
  if (!parent) throw recordError("PARENT_NOT_FOUND", "Target parent component was not found.");
  if (component === parent) throw recordError("INVALID_MOVE", "A component cannot be its own parent.");
  let cursor = parent;
  while (cursor) {
    if (cursor === component) throw recordError("INVALID_MOVE", "A component cannot be moved inside its own child.");
    cursor = cursor.parent?.();
  }
  const at = Number.isInteger(params.at) && params.at >= 0 ? params.at : undefined;
  const instance = component.remove();
  parent.add(instance, at === undefined ? {} : { at });
  editor.trigger?.("infinitely:layers:update");
  return { id: clip(component.getId?.() || "", 160), parentId: clip(parent.getId?.() || "", 160), at: at ?? null, moved: true };
}

export function layersSelectable(editor, params) {
  const component = findComponent(editor, params.id);
  if (!component) throw recordError("COMPONENT_NOT_FOUND", `Component "${clip(params.id, 120)}" was not found.`);
  const selectable = Boolean(params.selectable);
  component.set("selectable", selectable);
  editor.trigger?.("infinitely:traits:update_props");
  editor.trigger?.("infinitely:layers:update");
  return { id: clip(component.getId?.() || "", 160), selectable, updated: true };
}

const CLASS_NAME = /^[^\s"'<>]+$/;
const RESERVED_ATTRS = new Set(["id", "class", "style", "data-gjs-type", "data-gjs-name", "data-highlightable", "draggable", "contenteditable"]);

function componentRef(component) {
  return {
    id: clip(component.getId?.() || component.getAttributes?.()?.id || "", 160),
    tagName: clip(component.get?.("tagName") || component.get?.("type") || "div", 80),
    classes: (component.getClasses?.() || []).map((name) => clip(name, 120)).slice(0, 200),
  };
}

export function componentClassesSet(editor, params) {
  const component = params.id ? findComponent(editor, params.id) : selectedComponent(editor);
  if (!component) throw recordError("COMPONENT_NOT_FOUND", `Component "${clip(params.id, 120)}" was not found.`);
  const add = Array.isArray(params.add) ? params.add.map(String) : [];
  const remove = Array.isArray(params.remove) ? params.remove.map(String) : [];
  if (!add.length && !remove.length) {
    throw recordError("INVALID_INPUT", "Provide add and/or remove class arrays.");
  }
  for (const name of [...add, ...remove]) {
    if (!name || !CLASS_NAME.test(name)) throw recordError("INVALID_CLASS", `Invalid class name "${clip(name, 120)}".`);
  }
  const before = component.getClasses?.() || [];
  if (remove.length) component.removeClass?.(remove);
  if (add.length) component.addClass?.(add);
  editor.trigger?.("component:toggled");
  editor.trigger?.("infinitely:layers:update");
  return {
    ...componentRef(component),
    before: before.map((name) => clip(name, 120)).slice(0, 200),
    added: add,
    removed: remove,
    updated: true,
  };
}

export function componentAttributesSet(editor, params) {
  const component = params.id ? findComponent(editor, params.id) : selectedComponent(editor);
  if (!component) throw recordError("COMPONENT_NOT_FOUND", `Component "${clip(params.id, 120)}" was not found.`);
  const attrs = params.attributes && typeof params.attributes === "object" && !Array.isArray(params.attributes) ? params.attributes : null;
  if (!attrs || !Object.keys(attrs).length) {
    throw recordError("INVALID_INPUT", "attributes must be a non-empty object of name -> string|null.");
  }
  const applied = {};
  const removed = [];
  for (const [name, value] of Object.entries(attrs)) {
    const lower = String(name).toLowerCase();
    if (!lower || /\s/.test(lower)) throw recordError("INVALID_ATTRIBUTE", `Invalid attribute name "${clip(name, 120)}".`);
    if (/^on[a-z]+$/.test(lower)) throw recordError("UNSAFE_ATTRIBUTE", `Inline event handler "${name}" is not allowed.`);
    if (lower === "srcdoc") throw recordError("UNSAFE_ATTRIBUTE", 'Attribute "srcdoc" is not allowed.');
    if (lower.startsWith("v-") || lower.startsWith("@") || lower.startsWith(":")) {
      throw recordError("MANAGED_ATTRIBUTE", `Attribute "${name}" is managed by directives/interactions. Use inf_directives_set or interaction tools.`);
    }
    if (RESERVED_ATTRS.has(lower)) throw recordError("RESERVED_ATTRIBUTE", `Attribute "${name}" is reserved; use a dedicated tool.`);
    if (value === null || value === false) {
      component.removeAttributes?.([name], { avoidStore: true });
      removed.push(name);
      applied[name] = null;
    } else {
      const text = String(value);
      if (/^\s*javascript:/i.test(text)) throw recordError("UNSAFE_ATTRIBUTE", `javascript: URL is not allowed in "${name}".`);
      component.addAttributes({ [name]: text }, { avoidStore: true });
      applied[name] = text;
    }
  }
  editor.trigger?.("component:toggled");
  editor.trigger?.("infinitely:layers:update");
  return { ...componentRef(component), attributes: applied, removed, updated: true };
}

function stableBlockId(block) {
  const raw = clip(field(block, "id", ""), 160);
  if (/^[a-f0-9]{20,}$/i.test(raw)) {
    const label = clip(field(block, "label", "block"), 80);
    const category = clip(field(block, "category", ""), 80);
    return `generated:${label}:${category}`;
  }
  return raw;
}

function blockRecord(block) {
  return {
    id: stableBlockId(block),
    rawId: clip(field(block, "id", ""), 160),
    label: clip(field(block, "label", ""), 200),
    category: typeof field(block, "category", "") === "string" ? clip(field(block, "category", ""), 200) : "",
    contentType: typeof field(block, "content", "") === "string" ? "html" : "custom",
    contentBytes: typeof field(block, "content", "") === "string" ? String(field(block, "content", "")).length : 0,
  };
}

function allBlocks(editor) {
  const models = editor?.Blocks?.getAll?.().models || [];
  return models.slice(0, MAX_BLOCKS).map(blockRecord);
}

export function blocksList(editor) {
  const blocks = allBlocks(editor);
  return { blocks, count: blocks.length, note: "Use a returned id with blocks.insert; generated ids are normalized." };
}

export function blocksSearch(editor, params) {
  const query = String(params.query || "").toLowerCase().trim();
  if (!query) return { blocks: [], count: 0, note: "A non-empty query is required." };
  const blocks = allBlocks(editor).filter((block) =>
    [block.id, block.rawId, block.label, block.category].some((value) =>
      String(value).toLowerCase().includes(query),
    ),
  );
  return { blocks, count: blocks.length };
}

export function blocksInsert(editor, params) {
  const wanted = String(params.block || "");
  const models = editor?.Blocks?.getAll?.().models || [];
  const block = models.find((candidate) => stableBlockId(candidate) === wanted || field(candidate, "id", "") === wanted);
  if (!block) throw recordError("BLOCK_NOT_FOUND", `Block "${clip(wanted, 120)}" was not found.`);
  const content = field(block, "content", "");
  if (typeof content !== "string" || !content.trim()) {
    throw recordError("BLOCK_CONTENT_UNSUPPORTED", "This block has no static HTML content and cannot be inserted through MCP.");
  }
  const parent = params.parentId
    ? findComponent(editor, params.parentId)
    : editor.getSelected?.() || editor.getWrapper?.();
  if (!parent) throw recordError("NO_PARENT", "No selected component or canvas wrapper is available.");
  const at = Number.isInteger(params.at) && params.at >= 0 ? params.at : undefined;
  const added = parent.append(content, at === undefined ? {} : { at }) || [];
  const inserted = (Array.isArray(added) ? added : [added])
    .filter(Boolean)
    .map((component) => clip(component.getId?.() || component.attributes?.id || "", 160));
  editor.trigger?.("infinitely:layers:update");
  return { block: stableBlockId(block), parentId: clip(parent.getId?.() || "", 160), inserted, at: at ?? null, insertedCount: inserted.length };
}
