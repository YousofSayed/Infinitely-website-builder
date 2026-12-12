// Regression: every MCP tool call is blocked while no project is open, and a
// closed editor is never opened automatically (the user stays in control).
// Bootstrap tools stay available.
import assert from "node:assert/strict";
import {
  ensureProjectOpen,
  installProjectGate,
  PROJECT_GATE_BOOTSTRAP_TOOLS,
} from "../src/project-gate.js";

const originalBridge = globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
const originalConsoleError = console.error;
console.error = () => {};

function fakeServer() {
  const handlers = new Map();
  const server = {
    registerTool(name, _config, handler) {
      handlers.set(name, handler);
      return { registered: name };
    },
  };
  installProjectGate(server);
  return { server, handlers };
}

function setBridge({ projectId, editorMounted = true, onOpen } = {}) {
  const calls = [];
  let state = { projectId, editorMounted };
  globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = {
    isReady: () => true,
    capabilities: () => [],
    call: async (op, params) => {
      calls.push({ op, params });
      if (op === "inf_builder_status") {
        return { projectId: state.projectId, editorReady: Boolean(state.editorMounted), editorMounted: state.editorMounted };
      }
      if (op === "inf_project_open") {
        state = onOpen ? onOpen(params, state) : { ...state, editorMounted: true };
        return { done: true };
      }
      throw new Error(`Unexpected op ${op}`);
    },
  };
  return calls;
}

try {
  // 1. No renderer (standalone stdio): the gate stays out of the way.
  delete globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
  const standalone = await ensureProjectOpen("inf_opfs_write");
  assert.equal(standalone.skipped, true, "Gate must not block without a renderer bridge.");

  // 2. Bootstrap tools never need an open project.
  setBridge({ projectId: null });
  for (const name of PROJECT_GATE_BOOTSTRAP_TOOLS) {
    const outcome = await ensureProjectOpen(name);
    assert.equal(outcome.skipped, true, `${name} must stay available with no project open.`);
  }

  // 3. A normal tool is blocked with no project open, and its handler never runs.
  const { server, handlers } = fakeServer();
  let ran = 0;
  server.registerTool("inf_opfs_write", {}, async () => {
    ran += 1;
    return { content: [{ type: "text", text: "wrote" }] };
  });
  server.registerTool("inf_status", {}, async () => {
    ran += 1;
    return { content: [{ type: "text", text: "status" }] };
  });

  const blocked = await handlers.get("inf_opfs_write")({});
  assert.equal(blocked.isError, true, "A write with no project open must fail.");
  assert.match(blocked.content[0].text, /PROJECT_NOT_OPEN/);
  assert.match(blocked.content[0].text, /No project is open\. Do you want me to open an existing project or create a new one\?/);
  assert.equal(ran, 0, "The blocked handler must not run.");

  const statusOk = await handlers.get("inf_status")({});
  assert.notEqual(statusOk.isError, true, "inf_status must still work with no project open.");
  assert.equal(ran, 1);

  // 4. Project open + editor mounted: the tool runs, one status read.
  const openCalls = setBridge({ projectId: 7 });
  const allowed = await handlers.get("inf_opfs_write")({});
  assert.notEqual(allowed.isError, true, "A write with an open project must run.");
  assert.equal(openCalls.length, 1);
  assert.equal(openCalls[0].op, "inf_builder_status");

  // 5. Project open but the editor was closed: blocked, and the app is never
  //    navigated automatically (no inf_project_open call from the gate).
  const closedCalls = setBridge({
    projectId: 7,
    editorMounted: false,
    onOpen: (_params, state) => ({ ...state, editorMounted: true }),
  });
  await assert.rejects(
    () => ensureProjectOpen("inf_editor_apply_changes"),
    (error) =>
      error.code === "PROJECT_EDITOR_UNAVAILABLE" &&
      /Do you want me to open it, or open or create a different project\?/.test(error.message),
  );
  assert.equal(
    closedCalls.filter((call) => call.op === "inf_project_open").length,
    0,
    "The gate must never open the project or editor on its own.",
  );

  console.log("OK: project gate blocks work without an open project and never opens the editor by itself.");
} finally {
  if (originalBridge) globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = originalBridge;
  else delete globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
  console.error = originalConsoleError;
}
