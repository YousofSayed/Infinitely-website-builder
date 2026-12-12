// Behavior checks for the global editor/page/UI MCP surface.
// No app, WordPress site, or live project is required.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  editorPagePath,
  generatedPagePathGuide,
  isGeneratedPagePath,
  isPageCssPath,
  otherPageWriteGuide,
  pageCssPathGuide,
  previewPagePath,
} from "../src/editor-paths.js";
import { assertActiveProject } from "../src/project-scope.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ROOT = path.resolve(MCP_ROOT, "..");
const manifest = JSON.parse(
  await fs.readFile(path.join(MCP_ROOT, "src", "editor-capabilities.json"), "utf8"),
);
const require = createRequire(import.meta.url);
const mainBridge = require(path.join(PROJECT_ROOT, "desktop", "utils", "mcp-renderer-bridge.cjs"));

function collectHandlers() {
  const toolRegistry = createToolRegistry();
  registerRendererTools(toolRegistry);
  const stub = recordingServer();
  toolRegistry.materialize(stub, {
    wrap: (handler) => (args) => withToolErrors(handler, args),
  });
  return stub.handlers;
}

const handlers = collectHandlers();
const ops = Object.entries(manifest.ops);
const internalOps = Object.values(manifest.ops);

// One shared manifest: tool name -> main-process op -> renderer handler.
assert.equal(new Set(ops.map(([name]) => name)).size, ops.length, "Duplicate tool names in manifest.");
assert.equal(new Set(internalOps).size, internalOps.length, "Duplicate internal ops in manifest.");
for (const [name, op] of ops) {
  assert.ok(handlers.has(name), `Missing MCP tool: ${name}`);
  assert.equal(mainBridge.OP_ALIASES[name], op, `Main alias mismatch for ${name}.`);
  assert.ok(mainBridge.PUBLIC_OPS.includes(op), `Main allowlist missing op: ${op}.`);
}
for (const op of internalOps) {
  assert.ok(
    manifest.mutatingOps.includes(op) || manifest.readOnlyOps.includes(op),
    `Operation has no risk classification: ${op}`,
  );
}
assert.equal(
  manifest.mutatingOps.length + manifest.readOnlyOps.length,
  internalOps.length,
  "Risk lists must cover each editor op exactly once.",
);

// Every mutating editor tool must fail closed without confirm:true, before any
// renderer call is attempted.
for (const [name, op] of ops) {
  if (!manifest.mutatingOps.includes(op)) continue;
  const result = await handlers.get(name).handler({});
  assert.equal(result?.isError, true, `${name} accepted a call without confirmation.`);
  const text = result?.content?.[0]?.text || "";
  assert.match(text, /confirm:\s*true/, `${name} did not explain the confirm gate.`);
}

// Generated preview paths are never valid edit targets.
for (const target of [
  "index.html",
  "pages/about.html",
  "html/about.html",
  "editor/pages/about.html",
  "pages\\about.html",
]) {
  assert.equal(isGeneratedPagePath(target), true, `Generated path was not blocked: ${target}`);
  assert.match(generatedPagePathGuide(target), /inf_editor_page_source_set/);
}
for (const target of ["css/site.css", "js/site.js", "src/App.jsx", "docs/guide.md"]) {
  assert.equal(isGeneratedPagePath(target), false, `Safe path was blocked: ${target}`);
}
for (const target of ["css/index.css", "css/site.css", "css\\site.css"]) {
  assert.equal(isPageCssPath(target), true, `Page CSS path was not blocked: ${target}`);
  assert.match(pageCssPathGuide(target), /inf_editor_apply_changes/);
  assert.match(pageCssPathGuide(target), /libs\/css/);
}
for (const target of ["libs/css/site.css", "css/site.js", "js/site.js", "libs/js/footer/site.js"]) {
  assert.equal(isPageCssPath(target), false, `Safe path was blocked: ${target}`);
}
assert.equal(editorPagePath("about"), "editor/pages/about.html");
assert.equal(previewPagePath("about"), "pages/about.html");
assert.equal(editorPagePath("index"), "editor/pages/index.html");
assert.equal(previewPagePath("index"), "index.html");
assert.throws(() => editorPagePath("../secret"), /Invalid page name/);
const pageAssets = handlers.get("inf_page_assets_write");
assert.equal(
  pageAssets.metadata.inputSchema.css.safeParse("a { color: red; }").success,
  true,
  "Non-open page CSS must be accepted by inf_page_assets_write.",
);
const architectureApply = handlers.get("inf_page_architecture_apply");
assert.equal(
  architectureApply.metadata.inputSchema.css.safeParse("a { color: red; }").success,
  true,
  "Non-open page CSS must be accepted by inf_page_architecture_apply.",
);
const bridgeSource = await fs.readFile(
  path.join(PROJECT_ROOT, "src", "desktop", "mcpRendererBridge.js"),
  "utf8",
);
assert.match(bridgeSource, /CURRENT_PAGE_CSS_PATH/);
assert.match(bridgeSource, /currentPageCssPathGuide/);
assert.match(bridgeSource, /allowPageCss: true/);
assert.match(bridgeSource, /non-open page/);

// Current-page scope lock: non-open page writes must be explicit, so the agent
// cannot write the open page's content by targeting a different page.
assert.match(otherPageWriteGuide("about", "index"), /allowOtherPage:true/);
assert.match(otherPageWriteGuide("about", "index"), /only for pages the user explicitly named/);
assert.match(otherPageWriteGuide("about", "index"), /bypass canvas/);
assert.match(bridgeSource, /OTHER_PAGE_WRITE_REQUIRES_ALLOW/);
assert.match(bridgeSource, /otherPageWriteGuide/);
assert.match(bridgeSource, /params\.allowOtherPage !== true/);
for (const name of [
  "inf_page_assets_write",
  "inf_page_architecture_apply",
  "inf_editor_page_source_set",
]) {
  const schema = handlers.get(name).metadata.inputSchema;
  assert.ok(schema.allowOtherPage, `${name} must expose allowOtherPage.`);
  assert.equal(
    schema.allowOtherPage.safeParse(true).success,
    true,
    `${name} allowOtherPage must accept a boolean.`,
  );
}
// Creating a builder page must be deliberate, never a workaround for an SPA view.
const pageCreate = handlers.get("inf_editor_page_create");
assert.ok(pageCreate.metadata.inputSchema.reason, "inf_editor_page_create must require a reason field.");
assert.match(pageCreate.metadata.description, /Do NOT create pages for SPA routes\/views/);
const refusedPageCreate = await pageCreate.handler({
  page: "single-product",
  html: '<div class="no-drop">x</div>',
  confirm: true,
});
assert.match(
  refusedPageCreate?.content?.[0]?.text || "",
  /needs a reason/,
  "Creating a page without a stated reason must be refused.",
);

// A named project must be the one open in Studio; omitted ids use the active one.
assert.equal(assertActiveProject(undefined, 42), 42);
assert.equal(assertActiveProject("42", 42), 42);
assert.throws(() => assertActiveProject(7, 42), (error) => {
  assert.equal(error.code, "PROJECT_NOT_ACTIVE");
  assert.deepEqual(error.details, { requested: 7, active: 42 });
  return true;
});

console.log(
  `OK: ${ops.length} editor ops, ${manifest.mutatingOps.length} confirm-gated, ${manifest.readOnlyOps.length} read-only; preview paths blocked.`,
);
