// Fast page health scan: pure scan logic, aggregation bounds, and the MCP tool
// surface. No app, renderer, or live WordPress is required.
import assert from "node:assert/strict";
import { parse as parseAcorn } from "acorn";
import { parse as parseCssTree } from "css-tree";

import {
  aggregatePageHealth,
  checkJsSyntax,
  createCssSyntaxParser,
  createJsSyntaxParser,
  scanPageHealth,
} from "../src/page-health.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const parseJs = createJsSyntaxParser(parseAcorn);
const parseCss = createCssSyntaxParser(parseCssTree);

// 1. Module-style page JS must NOT be flagged as a syntax error.
const moduleJs = `export function inc(state) {\n  state.count = (state.count || 0) + 1;\n}`;
const healthy = scanPageHealth({
  page: "index",
  current: true,
  html: `<div v-scope="Counter()" class="p-2">\n  <span v-text="count"></span>\n</div>`,
  css: `.p-2 {\n  padding: 0.5rem;\n}`,
  js: moduleJs,
  parseJs,
  parseCss,
});
assert.equal(healthy.ok, true, "healthy page must pass");
assert.equal(healthy.syntax.js, "ok");
assert.equal(healthy.syntax.css, "ok");
assert.deepEqual(healthy.counts, { errors: 0, warnings: 0 });

// 2. Guard codes are preserved.
const dirty = scanPageHealth({
  page: "about",
  html: `<body onload="boom()">\n  <script>1</script>\n  <div id="out"></div>\n</body>`,
  css: `.shop-page .site-header { color: #fff; }`,
  js: `window.parent.location = "x";`,
  helmet: { customMetaTags: `<script src="x"></script>` },
  parseJs,
  parseCss,
});
assert.equal(dirty.ok, false);
const codes = new Set(dirty.errors.map((issue) => issue.code));
for (const code of [
  "INLINE_SCRIPT",
  "INLINE_EVENT_HANDLER",
  "DOCUMENT_WRAPPER",
  "EMPTY_DYNAMIC_PLACEHOLDER",
  "LEGACY_CSS_SELECTOR",
  "PARENT_FRAME_ACCESS",
  "SCRIPT_IN_HELMET",
]) {
  assert.ok(codes.has(code), `expected guard code ${code}, got: ${[...codes].join(",")}`);
}

// 3. Real syntax errors are detected through the injected parsers.
const badJs = scanPageHealth({ page: "x", html: "<div></div>", js: "function () {", parseJs, parseCss });
assert.equal(badJs.ok, false);
assert.ok(
  badJs.errors.some((issue) => issue.code === "JS_SYNTAX" && issue.surface === "js"),
  "JS_SYNTAX issue missing",
);

const badCss = scanPageHealth({
  page: "x",
  html: "<div></div>",
  css: ".a { color: ",
  parseJs,
  parseCss,
});
// Unclosed blocks that tolerant parsers accept must still fail.
assert.equal(parseCss(".a { color: ").ok, false);
assert.equal(parseCss(".a { color: red; }\n.a {").ok, false);
assert.equal(badCss.ok, false);
assert.ok(badCss.errors.some((issue) => issue.code === "CSS_SYNTAX"), "CSS_SYNTAX issue missing");

// 4. Syntax helpers skip empty content and unknown parsers.
assert.equal(checkJsSyntax("", parseJs).ok, true);
assert.equal(checkJsSyntax("const a = 1;", null).skipped, true);

// 5. Aggregation: deterministic order, current page first, clean-page filter,
//    issue caps and bounded output.
const pages = [];
for (let index = 0; index < 100; index += 1) {
  const page = index === 7 ? "index" : `page-${String(index).padStart(3, "0")}`;
  pages.push(
    scanPageHealth({
      page,
      current: page === "index",
      html: index % 10 === 0 ? `<script>1</script>` : `<div class="p-2">x</div>`,
      css: ".p-2 { padding: 0.5rem; }",
      js: "",
      parseJs,
      parseCss,
    }),
  );
}
const readFailure = {
  page: "broken",
  current: false,
  ok: false,
  counts: { errors: 1, warnings: 0 },
  surfaces: { html: 1, css: 0, js: 0, helmet: 0 },
  syntax: { js: "unknown", css: "unknown" },
  bytes: { html: 0, css: 0, js: 0 },
  sha256: null,
  errors: [{ surface: "html", code: "READ_FAILED", severity: "error", line: null, message: "boom" }],
  warnings: [],
};

const summary = aggregatePageHealth({ pages: [...pages, readFailure], projectId: 3, currentPageId: "index" });
assert.equal(summary.pageCount, 101, "one broken page must not abort the scan");
assert.ok(summary.pages[0].current, "current page must be listed first");
assert.equal(summary.pages[0].page, "index");
// Each <script>...</script> matches the guard twice (open + close tag), so
// 10 inline-script pages produce 20 errors; the read failure adds one.
assert.equal(summary.errorCount, 21, "expected 10 inline-script pages + 1 read failure");
assert.equal(summary.ok, false);
const serialized = JSON.stringify(summary);
assert.ok(serialized.length < 64 * 1024, `summary too large for the transport: ${serialized.length}`);
assert.ok(!serialized.includes("<script>1</script>"), "page source must never be included");

const issues = aggregatePageHealth({ pages, detail: "issues", maxTotalIssues: 3, maxIssuesPerPage: 2 });
assert.equal(issues.truncated, true);
assert.equal(issues.omitted.issues > 0, true, "omitted issues must be reported");
const issuePages = issues.pages.filter((entry) => entry.errors?.length || entry.warnings?.length);
for (const entry of issuePages) {
  assert.ok((entry.errors?.length || 0) + (entry.warnings?.length || 0) <= 2, "per-page issue cap violated");
}

const onlyDirty = aggregatePageHealth({ pages, includeCleanPages: false, detail: "issues" });
assert.ok(onlyDirty.pages.every((entry) => !entry.ok || entry.errors?.length), "clean pages must be filtered");

// 6. MCP surface: the tool is registered, read-only, and passes a mocked bridge.
const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
for (const name of ["inf_page_health_scan", "inf_assets_install", "inf_css_audit", "inf_css_tailwind_migrate", "inf_css_legacy_scan"]) {
  assert.ok(registered.has(name), `missing tool: ${name}`);
}
const auditSchema = registered.get("inf_css_audit").metadata.inputSchema;
assert.equal(auditSchema.confirm, undefined, "inf_css_audit must be read-only");
assert.equal(auditSchema.includeMigration.safeParse(true).success, true);
const healthSchema = registered.get("inf_page_health_scan").metadata.inputSchema;
assert.equal(healthSchema.confirm, undefined, "inf_page_health_scan must be read-only");
assert.equal(healthSchema.detail.safeParse("summary").success, true);
assert.equal(healthSchema.maxTotalIssues.safeParse(500).success, false);

const assetHandler = registered.get("inf_assets_install").handler;
const unconfirmed = await assetHandler({ name: "logo.png", content: "aGk=", dryRun: false });
assert.equal(unconfirmed.isError, true);
assert.match(unconfirmed.content[0].text, /confirm:\s*true/);

// 7. Capability budget stays under the bridge hard cap.
const { readFileSync } = await import("node:fs");
const { fileURLToPath } = await import("node:url");
const path = await import("node:path");
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const renderer = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const capabilitiesJson = JSON.parse(readFileSync(path.join(repo, "mcp/src/editor-capabilities.json"), "utf8"));
const totalCapabilities = new Set([...fixedCapabilities, ...Object.keys(capabilitiesJson.ops)]).size;
assert.ok(totalCapabilities <= 120, `renderer capabilities exceeded the cap: ${totalCapabilities}`);
assert.equal(capabilitiesJson.ops.inf_page_health_scan, "page.healthScan");
assert.equal(capabilitiesJson.ops.inf_assets_install, "project.assetInstall");
assert.equal(capabilitiesJson.ops.inf_css_audit, "page.cssAudit");
assert.ok(capabilitiesJson.readOnlyOps.includes("page.healthScan"), "health scan must be registered read-only");
assert.ok(capabilitiesJson.mutatingOps.includes("project.assetInstall"), "asset install must be registered as mutating");

console.log(
  `OK: page health scan (guard codes, JS/CSS syntax, aggregation bounds, 100-page fixture), MCP tool surface, ${totalCapabilities} renderer capabilities.`,
);
