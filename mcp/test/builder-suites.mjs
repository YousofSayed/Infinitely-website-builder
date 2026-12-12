// Checks the complete builder suite table and its two MCP tools.
// No renderer, app, WordPress site, or live project is required.
import assert from "node:assert/strict";

import {
  BUILDER_GAPS,
  builderGapsDoc,
  listBuilderSuites,
  validateGapCatalog,
  validateSuiteCatalog,
} from "../src/builder-suites.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";
import { STRUCTURE_DOCUMENT } from "../src/structure.js";

const count = validateSuiteCatalog();
const suites = listBuilderSuites();
assert.ok(count > 100, "The suite catalog must cover the whole builder surface.");
assert.equal(new Set(suites.map((suite) => suite.id)).size, count, "Suite ids must be unique.");

const requiredSuites = [
  "editor.inspect",
  "editor.page.architecture",
  "config.features",
  "config.font.catalog",
  "wordpress.queries.open",
  "wordpress.conditions.open",
  "page.manager.open",
  "page.create",
  "settings.open",
  "deploy.open",
  "files.manager.open",
  "library.installer.open",
  "fonts.installer.open",
  "ui.header.save",
  "ui.nav.mcpServer",
  "build.page",
  "app.reload",
];
const ids = new Set(suites.map((suite) => suite.id));
for (const id of requiredSuites) {
  assert.ok(ids.has(id), `Missing builder suite: ${id}`);
}

const gapCount = validateGapCatalog();
const gaps = BUILDER_GAPS.map((gap) => gap.id);
assert.equal(new Set(gaps).size, gapCount, "Gap ids must be unique.");
for (const id of [
  "component.toolbar",
  "traits.commands",
  "layers.blocks",
  "symbols.templates",
  "keyframes",
  "interactions.motion.lifecycle",
  "console.device.zoom",
  "wp.tokens",
  "wp.traits",
  "wp.media",
  "wp.rest.models",
  "wp.pages.lifecycle",
  "wp.settings",
  "wp.global.regenerate",
  "wp.plugin.snippets.security",
  "wp.woocommerce.cart",
]) {
  assert.ok(gaps.includes(id), `Missing builder gap: ${id}`);
}

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const handlers = stub.handlers;
assert.ok(handlers.has("inf_builder_suites"), "Missing suite discovery tool.");
assert.ok(handlers.has("inf_builder_suite_run"), "Missing suite runner tool.");

const listed = await handlers.get("inf_builder_suites").handler({
  includeTable: false,
});
assert.equal(listed.isError, undefined, "Suite discovery must be read-only.");
const listedJson = JSON.parse(listed.content[0].text);
assert.equal(listedJson.count, count);
assert.equal(listedJson.gapCount, gapCount);
assert.equal(listedJson.gaps.length, gapCount);

const doc = STRUCTURE_DOCUMENT["builder/suites"];
assert.match(doc, /builder feature suite table/i);
assert.match(doc, /How the builder persists it/);
for (const suite of suites) {
  assert.ok(doc.includes(`\`${suite.id}\``), `Suite missing from resource table: ${suite.id}`);
}

const gapsDoc = STRUCTURE_DOCUMENT["builder/gaps"];
assert.equal(gapsDoc, builderGapsDoc());
assert.match(gapsDoc, /builder coverage gaps/i);
for (const gap of BUILDER_GAPS) {
  assert.ok(gapsDoc.includes(`\`${gap.id}\``), `Gap missing from resource table: ${gap.id}`);
}

const resultOf = async (args) => {
  const result = await handlers.get("inf_builder_suite_run").handler(args);
  return {
    failed: result?.isError === true,
    text: result?.content?.[0]?.text || "",
  };
};

const plan = await resultOf({
  suite: "editor.inspect",
  inputs: {},
  dryRun: true,
});
assert.equal(plan.failed, false, `Read suite dry run failed: ${plan.text}`);
assert.match(plan.text, /Plan only; no renderer operation was called/);
assert.match(plan.text, /inf_builder_status/);

const unknown = await resultOf({ suite: "not.a.suite", dryRun: true });
assert.equal(unknown.failed, true, "Unknown suite ids must be rejected.");

const unknownCommand = await resultOf({
  suite: "editor.command",
  inputs: { command: "arbitrary:command" },
  dryRun: true,
});
assert.equal(unknownCommand.failed, true, "Suite steps must validate stable ids before any renderer call.");

const write = await resultOf({ suite: "ui.header.save", inputs: {} });
assert.equal(write.failed, true, "Write suites must require confirm:true.");
assert.match(write.text, /confirm:\s*true/);

const share = await resultOf({
  suite: "project.share",
  inputs: {},
  confirm: true,
});
assert.equal(share.failed, true, "External suites must require fresh live approval.");
assert.match(share.text, /PUBLISH NOW/);

const wrongApproval = await resultOf({
  suite: "project.share",
  inputs: {},
  confirm: true,
  liveApproval: "publish now",
});
assert.equal(wrongApproval.failed, true, "Live approval phrase must be exact.");

console.log(
  `OK: ${count} builder suites, ${gapCount} audited gaps, 2 suite tools, stable-id validation, and confirm/live gates verified.`,
);
