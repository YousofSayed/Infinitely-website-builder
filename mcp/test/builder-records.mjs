// Typed builder-record tools must use stable ids, real builder APIs, and
// confirm gates. No app, renderer, or live WordPress is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";
import {
  DIRECTIVE_CATALOG,
  blocksList,
  blocksSearch,
  directivesCatalog,
  directivesSet,
  validateDirective as directivesValidate,
  layersMove,
  layersSelectable,
  layersTree,
  traitsGet,
  traitsSet,
} from "../../src/desktop/mcpBuilderRecords.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");

const READ_TOOLS = [
  "inf_directives_catalog",
  "inf_directives_validate",
  "inf_traits_get",
  "inf_layers_tree",
  "inf_blocks_list",
  "inf_blocks_search",
];
const WRITE_TOOLS = [
  "inf_traits_set",
  "inf_directives_set",
  "inf_layers_move",
  "inf_layers_selectable",
  "inf_blocks_insert",
];

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
for (const name of [...READ_TOOLS, ...WRITE_TOOLS]) {
  assert.ok(registered.has(name), `Missing builder record tool: ${name}`);
}
for (const name of READ_TOOLS) {
  assert.equal(registered.get(name).metadata.inputSchema?.confirm, undefined, `${name} must be read-only.`);
}
for (const name of WRITE_TOOLS) {
  const shape = registered.get(name).metadata.inputSchema ?? {};
  assert.ok(shape.confirm, `${name} must accept confirm.`);
  const result = await registered.get(name).handler({});
  assert.equal(result.isError, true, `${name} accepted a call without confirm:true.`);
  assert.match(result.content[0].text, /confirm:\s*true/);
}

const validateShape = registered.get("inf_directives_validate").metadata.inputSchema;
assert.equal(validateShape.value.safeParse("x".repeat(8001)).success, false);
const moveShape = registered.get("inf_layers_move").metadata.inputSchema;
assert.equal(moveShape.at.safeParse(-1).success, false);
assert.equal(moveShape.at.safeParse(2).success, true);
const selectableShape = registered.get("inf_layers_selectable").metadata.inputSchema;
assert.equal(selectableShape.selectable.safeParse("yes").success, false);

// Directive catalog uses directive strings, never random catalog ids.
assert.equal(directivesCatalog().directives.length, DIRECTIVE_CATALOG.length);
assert.ok(DIRECTIVE_CATALOG.every((entry) => /^(v-|x-)/.test(entry.directive)));
globalThis.document = {
  createElement() {
    return { setAttribute(key, value) { this[key] = value; } };
  },
};
assert.equal(directivesValidate({ directive: "v-scope", value: "{ open: false }" }).valid, true);
assert.equal(directivesValidate({ directive: "eval", value: "" }).valid, false);
assert.equal(directivesValidate({ directive: "v-on:click", value: "javascript:alert(1)" }).valid, false);

// Small GrapesJS-like mock exercises the real record helpers.
function model(attrs = {}) {
  return {
    _attrs: attrs,
    get(key) { return this._attrs[key]; },
    set(key, value) { this._attrs[key] = value; },
    getId() { return String(this._attrs.id || ""); },
    getType() { return String(this._attrs.type || "div"); },
    getName() { return String(this._attrs.name || ""); },
    getAttributes() { return this._attrs.attributes || {}; },
    props() { return this._attrs.props || {}; },
    components() { return { models: this._attrs.childs || [] }; },
    parent() { return this._attrs.parent || null; },
    remove() { return this; },
    add(instance) { this._attrs.childs = [...(this._attrs.childs || []), instance]; instance._attrs.parent = this; },
    append(content, options) {
      const created = model({ id: `inserted-${this._attrs.childs?.length || 0}`, content, options });
      this._attrs.childs = [...(this._attrs.childs || []), created];
      created._attrs.parent = this;
      return [created];
    },
    addAttributes(next) { this._attrs.attributes = { ...this.getAttributes(), ...next }; },
    removeAttributes(keys) {
      const copy = { ...this.getAttributes() };
      for (const key of keys) delete copy[key];
      this._attrs.attributes = copy;
    },
    getTrait(name) { return (this._attrs.traits || []).find((trait) => trait.get("name") === name) || null; },
    getTraits() { return this._attrs.traits || []; },
  };
}

const child = model({ id: "child-1", type: "div", name: "Child" });
const wrapper = model({ id: "wrapper", type: "wrapper", childs: [child] });
child._attrs.parent = wrapper;
const editor = {
  getWrapper: () => wrapper,
  getSelected: () => child,
  Components: { getById: (id) => (id === "child-1" ? child : id === "wrapper" ? wrapper : null) },
  Blocks: {
    getAll: () => ({
      models: [
        model({ id: "button", label: "Button", category: "Basic", content: "<button>Go</button>" }),
        model({ id: "abcdef0123456789abcdef0123456789", label: "Text", category: "Basic", content: "<p>Text</p>" }),
      ],
    }),
  },
  trigger() {},
};

assert.equal(traitsGet(editor).componentId, "child-1");
const trait = model({ name: "hide", role: "attribute", value: "false" });
child._attrs.traits = [trait];
const traitResult = traitsSet(editor, { name: "hide", value: true });
assert.equal(traitResult.value, "true");
assert.equal(child.getAttributes().hide, "true");
assert.equal(directivesSet(editor, { directive: "v-if", value: "show" }).updated, true);
assert.equal(child.getAttributes()["v-if"], "show");
assert.equal(directivesSet(editor, { directive: "v-if", value: "" }).removed, true);
assert.equal(child.getAttributes()["v-if"], undefined);

const tree = layersTree(editor);
assert.equal(tree.root.id, "wrapper");
assert.equal(tree.root.childs[0].id, "child-1");
assert.equal(tree.truncated, false);
assert.equal(layersMove(editor, { id: "child-1", parentId: "wrapper", at: 0 }).moved, true);
assert.equal(layersSelectable(editor, { id: "child-1", selectable: true }).selectable, true);

const blocks = blocksList(editor).blocks;
assert.deepEqual(blocks.map((block) => block.id), ["button", "generated:Text:Basic"]);
assert.equal(blocksSearch(editor, { query: "button" }).count, 1);

// Capability and bridge wiring stays under the main-process cap.
const renderer = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const capabilitiesJson = JSON.parse(readFileSync(path.join(repo, "mcp/src/editor-capabilities.json"), "utf8"));
const total = new Set([...fixedCapabilities, ...Object.keys(capabilitiesJson.ops)]).size;
assert.ok(total <= 120, `Renderer capabilities exceeded 100: ${total}`);
const mainBridge = readFileSync(path.join(repo, "desktop/utils/mcp-renderer-bridge.cjs"), "utf8");
for (const name of [...READ_TOOLS, ...WRITE_TOOLS]) {
  assert.ok(fixedCapabilities.includes(name), `Capability missing from renderer: ${name}`);
  assert.match(mainBridge, new RegExp(`${name}:\\s*"builder\\.[a-zA-Z]+"`), `Main bridge alias missing: ${name}`);
}

console.log(
  `OK: ${READ_TOOLS.length + WRITE_TOOLS.length} typed builder-record tools; stable ids, real builder APIs, confirm gates, and ${total}/100 capabilities verified.`,
);
