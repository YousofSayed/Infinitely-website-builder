// Regression: "give me all projects" must read the workspace DB through the
// renderer bridge, not the active project's WordPress connection.
import assert from "node:assert/strict";
import { registerTools } from "../src/tools.js";
import { createToolRegistry } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const calls = [];

globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = {
  isReady: () => true,
  capabilities: () => ({}),
  call: async (op, params) => {
    calls.push({ op, params });
    assert.equal(op, "inf_local_projects", "Project listing called the wrong bridge op.");
    return {
      projects: [
        { id: 7, name: "Ecommerce Admin", appType: "normal", current: true },
        { id: 1, name: "Alsassi", appType: "wordpress" },
      ],
      activeProjectId: 7,
      count: 2,
      totalCount: 2,
    };
  },
};

const handlers = new Map();
const toolRegistry = createToolRegistry();
registerTools(toolRegistry);
toolRegistry.materialize(
  {
    registerTool(name, _options, handler) {
      handlers.set(name, handler);
    },
  },
  { wrap: (handler) => (args) => withToolErrors(handler, args) },
);

const handler = handlers.get("inf_list_projects");
assert.ok(handler, "inf_list_projects was not registered.");
const result = await handler({});
const payload = JSON.parse(result.content[0].text);

assert.equal(payload.source, "workspace", "Result did not come from the workspace context.");
assert.equal(payload.activeProjectId, 7);
assert.equal(payload.projects.length, 2);
assert.deepEqual(calls, [{ op: "inf_local_projects", params: {} }]);

console.log("OK: project listing uses workspace context without a WordPress connection.");
