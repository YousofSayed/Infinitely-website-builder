// Regression: every GSAP animation must be created through the builder's
// Motion handler (inf_builder_feature_apply feature:'motion'), and that rule
// must be ENFORCED by the MCP server - not left to prompt advice.
//
// The gate lives in the server (mcp/src/motion-guard.js) and is applied:
//   - to every renderer write (mcp/src/renderer-tools.js -> writeOp),
//   - to the WordPress save-code payload (mcp/src/tools.js).
//
// No app, browser or live project is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  MOTION_HANDLER_ERROR,
  assertMotionHandlerOnly,
  assertMotionHandlerOnlyInParams,
  assertMotionHandlerOnlyInWordPressPayload,
  findRawGsapUsage,
} from "../src/motion-guard.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

// ---------------------------------------------------------------------------
// 1. Detection
// ---------------------------------------------------------------------------
const blocked = [
  ["gsap.to", "gsap.to('.hero', { opacity: 1 });"],
  ["gsap.fromTo", "gsap.fromTo(el, { y: 40 }, { y: 0, duration: 0.8 });"],
  ["gsap.timeline", "const tl = gsap.timeline({ repeat: -1 });"],
  ["gsap.set", "gsap.set('.box', { opacity: 0 });"],
  ["gsap.registerPlugin", "gsap.registerPlugin(ScrollTrigger);"],
  ["gsap.utils", "const items = gsap.utils.toArray('.item');"],
  ["gsap core", "new gsap.core.Timeline();"],
  ["ScrollTrigger.create", "ScrollTrigger.create({ trigger: '.hero' });"],
  ["SplitText.create", "SplitText.create('.title');"],
  ["legacy TweenMax", "TweenMax.to('.box', { x: 100 });"],
  ["legacy TimelineMax", "TimelineMax.add('box', 1);"],
  ["script tag", '<script src="https://cdn.jsdelivr.net/npm/gsap/dist/gsap.min.js"></script>'],
  ["cdn url", "const url = 'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js';"],
  ["import", 'import { gsap } from "gsap";'],
  ["require", 'const gsap = require("gsap");'],
];
for (const [label, code] of blocked) {
  const findings = findRawGsapUsage(code);
  assert.ok(findings.length > 0, `Raw GSAP must be detected: ${label}`);
  assert.throws(
    () => assertMotionHandlerOnly(code, { where: "test" }),
    (error) => {
      assert.equal(error.code, MOTION_HANDLER_ERROR, `Wrong error code for ${label}`);
      assert.match(error.message, /MOTION_HANDLER_REQUIRED/);
      assert.match(error.message, /inf_builder_feature_apply/);
      assert.match(error.message, /feature:'motion'/);
      return true;
    },
    `Raw GSAP must be rejected: ${label}`,
  );
}

const allowed = [
  ["plain js", "document.querySelectorAll('.card').forEach((card) => card.classList.add('ready'));"],
  ["plain css", ".p-2 { padding: 0.5rem; }"],
  ["v-gsap directive", '<div class="hero" v-gsap="fade"></div>'],
  ["motion attributes", '<div class="hero" motion-id="mt123" main-motion-id="mt456"></div>'],
  ["plain mention", "// animations are handled by the builder motion records"],
  ["gsap file name only", 'const file = "gsap.min.js";'],
  ["tailwind classes", '<section class="flex items-center gap-2 p-4"></section>'],
  ["motion json payload", '{"from":{"opacity":0},"to":{"opacity":1},"options":{"duration":0.6}}'],
];
for (const [label, code] of allowed) {
  assert.equal(
    findRawGsapUsage(code).length,
    0,
    `Legitimate content must NOT be flagged: ${label}`,
  );
}

// ---------------------------------------------------------------------------
// 2. Parameter level gate
// ---------------------------------------------------------------------------
assert.throws(
  () => assertMotionHandlerOnlyInParams("inf_opfs_write", { path: "js/index.js", content: "gsap.to('.x', {});" }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () => assertMotionHandlerOnlyInParams("inf_page_assets_write", { page: "index", js: "gsap.to('.x', {});" }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () => assertMotionHandlerOnlyInParams("inf_global_asset_write", { kind: "js", content: "gsap.timeline();" }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () => assertMotionHandlerOnlyInParams("inf_code_editor_set", { editor: "page-js", value: "gsap.set('.x', {});" }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () =>
    assertMotionHandlerOnlyInParams("inf_editor_apply_changes", {
      changes: { kind: "js", data: { js: "gsap.fromTo('.x', {}, {});" } },
    }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () =>
    assertMotionHandlerOnlyInParams("inf_editor_page_source_set", {
      html: '<div class="hero" v-gsap="fade"></div><script src="gsap.min.js"></script>',
    }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
// Library / asset installs are dependencies, not animation source.
assert.doesNotThrow(() =>
  assertMotionHandlerOnlyInParams("inf_library_install", { content: "gsap.to('.x', {});" }),
);
// The motion feature payload itself is never blocked.
assert.doesNotThrow(() =>
  assertMotionHandlerOnlyInParams("inf_builder_feature_apply", {
    feature: "motion",
    args: { animations: [{ to_json: '{"opacity":1}' }] },
  }),
);
// Ordinary writes pass.
assert.doesNotThrow(() =>
  assertMotionHandlerOnlyInParams("inf_opfs_write", { path: "js/index.js", content: "console.log(1);" }),
);

// WordPress save-code payload.
assert.throws(
  () => assertMotionHandlerOnlyInWordPressPayload({ js: "gsap.to('.x', {});" }, {}),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.throws(
  () => assertMotionHandlerOnlyInWordPressPayload({}, { js: "gsap.timeline();" }),
  (error) => error.code === MOTION_HANDLER_ERROR,
);
assert.doesNotThrow(() => assertMotionHandlerOnlyInWordPressPayload({ js: "console.log(1);" }, {}));

// The generic WordPress gateway can also reach save-code: it must be guarded.
const serverToolsSource = source("mcp/src/tools.js");
assert.ok(
  serverToolsSource.includes("checked.endpoint === WP_ROUTES.pages.saveCode"),
  "inf_wp_rest must guard the save-code endpoint with the motion gate.",
);
assert.ok(
  serverToolsSource.includes(
    "assertMotionHandlerOnlyInWordPressPayload(payload.meta, payload.global)",
  ),
  "inf_wp_rest must run the motion gate on the save-code payload.",
);

// Builder suite steps must not bypass the gate either.
const toolsSource = source("mcp/src/renderer-tools.js");
assert.ok(
  toolsSource.includes("assertMotionHandlerOnlyInParams(step.op, step.params)"),
  "Builder suite steps must run the motion gate.",
);

// ---------------------------------------------------------------------------
// 3. The gate runs BEFORE the renderer is touched
// ---------------------------------------------------------------------------
const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = new Map([...stub.handlers].map(([name, entry]) => [name, entry.handler]));
assert.ok(registered.has("inf_opfs_write"), "inf_opfs_write must be registered.");
assert.ok(registered.has("inf_page_assets_write"), "inf_page_assets_write must be registered.");

let rendererCalls = 0;
globalThis.__INFINITY_MCP_RENDERER_BRIDGE__ = {
  isReady: () => true,
  capabilities: () => [],
  call: async () => {
    rendererCalls += 1;
    return { done: true };
  },
};

const blockedResult = await registered.get("inf_opfs_write")({
  path: "js/index.js",
  content: "gsap.to('.hero', { opacity: 1 });",
  confirm: true,
});
assert.ok(blockedResult?.isError, "A raw GSAP write must be reported as an error.");
assert.match(
  blockedResult.content?.[0]?.text || "",
  /MOTION_HANDLER_REQUIRED/,
  "The error must name the rejection code.",
);
assert.equal(rendererCalls, 0, "The renderer must NOT be called for raw GSAP content.");

const allowedResult = await registered.get("inf_opfs_write")({
  path: "js/index.js",
  content: "console.log('ok');",
  confirm: true,
});
assert.ok(!allowedResult?.isError, "A normal write must still work.");
assert.equal(rendererCalls, 1, "A normal write must reach the renderer.");

delete globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;

// ---------------------------------------------------------------------------
// 4. Source level contract
// ---------------------------------------------------------------------------
const tools = source("mcp/src/renderer-tools.js");
const serverTools = source("mcp/src/tools.js");
const rules = source("mcp/src/structure.js");

assert.ok(
  tools.includes("assertMotionHandlerOnlyInParams(op, params)"),
  "Every renderer write must run the motion handler gate.",
);
const writeOpStart = tools.indexOf("async function writeOp(op, params = {}) {");
assert.ok(writeOpStart >= 0, "writeOp was not found.");
const writeOpBody = tools.slice(writeOpStart, writeOpStart + 700);
assert.ok(
  writeOpBody.indexOf("assertMotionHandlerOnlyInParams") < writeOpBody.indexOf("callRenderer(op, params)"),
  "The motion gate must run before the renderer call.",
);
assert.ok(
  serverTools.includes("assertMotionHandlerOnlyInWordPressPayload(meta, global)"),
  "The WordPress save-code path must run the motion handler gate.",
);
assert.ok(
  rules.includes("MOTION_HANDLER_REQUIRED"),
  "The agent rules must name the rejection code.",
);
assert.ok(
  rules.includes("Motion handler is ENFORCED by this server"),
  "The agent rules must state that the motion handler is enforced server side.",
);
assert.ok(
  tools.includes("GSAP animations are NOT allowed"),
  "Write tool descriptions must state the hard contract.",
);

console.log(
  "OK: GSAP animations are forced through the builder Motion handler (inf_builder_feature_apply feature:'motion'); raw GSAP writes are rejected server side with MOTION_HANDLER_REQUIRED before the renderer is called.",
);
