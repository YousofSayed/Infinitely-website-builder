// Builder data reads, CssComposer-backed style rules, and typed REST model
// tools must stay redacted, bounded, and gated. No live app is required.
import assert from "node:assert/strict";

import { registerRendererTools } from "../src/renderer-tools.js";
import { registerBuilderRecordTools } from "../src/builder-record-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";
import { BUILDER_DATA_KEYS, readBuilderData, stylesRuleAction } from "../../src/desktop/mcpBuilderData.js";

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const rendererTools = stub.handlers;
for (const name of ["inf_builder_data_get", "inf_styles_rule_get", "inf_styles_rule_set", "inf_styles_rule_remove"]) {
  assert.ok(rendererTools.has(name), `Missing tool: ${name}`);
}
assert.equal(rendererTools.get("inf_styles_rule_get").metadata.inputSchema.confirm, undefined);
for (const name of ["inf_styles_rule_set", "inf_styles_rule_remove"]) {
  const result = await rendererTools.get(name).handler({});
  assert.equal(result.isError, true, `${name} accepted a call without confirm:true.`);
}
const dataKeySchema = rendererTools.get("inf_builder_data_get").metadata.inputSchema.key;
assert.equal(dataKeySchema.safeParse("wp_meta").success, false, "Secret project fields must not be readable through builder data.");
assert.equal(dataKeySchema.safeParse("symbols").success, true, "Symbols are read-only builder records.");

const data = readBuilderData("restAPIModels", {
  restAPIModels: [
    {
      id: "model-1",
      name: "Cart",
      url: "https://example.test/cart",
      headers: { Authorization: "Bearer secret-token" },
      body: "private body",
      response: "private response",
    },
  ],
});
assert.equal(data.count, 1);
assert.equal(data.records[0].value.headers, "[redacted]");
assert.equal(data.records[0].value.body, "[redacted]");
assert.throws(() => readBuilderData("wp_meta", {}), /not exposed/);

const calls = [];
const rule = { get: () => ({ color: "red" }) };
const editor = {
  getSelected: () => ({ getId: () => "cmp-1", getAttributes: () => ({ "inf-class-name": "infcls-built" }) }),
  Components: { getById: () => null },
  CssComposer: {
    getRule: (selector, media) => {
      calls.push(["get", selector, media]);
      return rule;
    },
    setRule: (selector, styles, options) => calls.push(["set", selector, styles, options]),
    remove: (value) => calls.push(["remove", value === rule]),
  },
  trigger: (event) => calls.push(["trigger", event]),
};
assert.equal(stylesRuleAction(editor, { action: "get" }).exists, true);
assert.equal(stylesRuleAction(editor, { action: "set", styles: { color: "blue" } }).updated, true);
assert.equal(stylesRuleAction(editor, { action: "remove" }).removed, true);
assert.deepEqual(calls[0], ["get", ".infcls-built", {}]);
assert.equal(calls[1][0], "set");
assert.equal(calls[1][2].color, "blue");
assert.equal(calls[1][3].addStyles, true);
assert.deepEqual(calls[4], ["remove", true]);
assert.throws(() => stylesRuleAction(editor, { action: "set", styles: { color: "url(http://evil)" } }), /Unsafe CSS/);
assert.throws(() => stylesRuleAction(editor, { action: "set", styles: { "background-image": "url(x)" } }), /Unsafe CSS/);

// REST model tools run against a bounded fake renderer bridge.
let stored = null;
globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = {
  isReady: () => true,
  call: async (op, params) => {
    if (op === "inf_builder_data_get") {
      return { records: [{ id: "model-1", value: { name: "Cart", url: "https://example.test/cart", method: "GET", varName: "cart", response: "old" } }] };
    }
    if (op === "inf_project_store") {
      stored = params.patch.restAPIModels;
      return { stored: true };
    }
    throw new Error(`Unexpected op: ${op}`);
  },
};
const restRegistry = createToolRegistry();
registerBuilderRecordTools(restRegistry);
const restStub = recordingServer();
restRegistry.materialize(restStub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const restTools = restStub.handlers;
assert.equal(restTools.size, 6);
const list = await restTools.get("inf_rest_model_list").handler({});
assert.match(list.content[0].text, /model-1/);
const plan = await restTools.get("inf_rest_model_create").handler({ name: "New", url: "https://example.test/new", method: "GET", varName: "newModel" });
assert.match(plan.content[0].text, /dryRun/);
assert.equal(stored, null, "Dry run must not write.");
const created = await restTools.get("inf_rest_model_create").handler({
  name: "New",
  url: "https://example.test/new",
  method: "GET",
  varName: "newModel",
  dryRun: false,
  confirm: true,
});
assert.equal(created.isError, undefined);
assert.equal(stored.length, 2);
const noConfirm = await restTools.get("inf_rest_model_delete").handler({ id: "model-1", dryRun: false });
assert.equal(noConfirm.isError, true);
const badUrl = await restTools.get("inf_rest_model_create").handler({ name: "Bad", url: "https://user:pass@example.test", method: "GET", varName: "bad", dryRun: false, confirm: true });
assert.equal(badUrl.isError, true);

console.log("OK: builder data redaction, CssComposer style bookkeeping, and typed REST model gates verified.");
