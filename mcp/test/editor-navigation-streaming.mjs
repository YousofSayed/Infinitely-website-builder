// Regression checks for the reported editor navigation/loader and agent
// write-stream issues. These are source-level guards: no app restart, live
// project, or WordPress site is needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const countOf = (text, needle) => text.split(needle).length - 1;
const activeSource = (text) =>
  text
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");

const helper = source("src/helpers/editorLoad.js");
assert.match(helper, /PAGE_SWITCH_LOAD_OPTION\s*=\s*"infinitelyPageSwitch"/);
assert.ok(helper.includes("export function pageSwitchLoadOptions"));
assert.ok(helper.includes("export function isPageSwitchLoad"));
assert.ok(helper.includes("export function waitForStoreEnd"));
assert.ok(helper.includes("setTimeout(() => finish({ timedOut: true, skipped: false }), timeoutMs)"));

const pages = source("src/components/Editor/PagesSelector.jsx");
assert.ok(pages.includes('import { pageSwitchLoadOptions } from "@/helpers/editorLoad"'));
assert.ok(countOf(pages, "editor.load(pageSwitchLoadOptions())") >= 2, "Both normal and WordPress page switches must use the page-switch load flag.");
assert.ok(!pages.includes("editor.trigger(InfinitelyEvents.storage.loadStart)"), "The selector must not emit loadStart twice.");
assert.ok(pages.includes('toastId: "infinitely-page-loading"'));
assert.ok(pages.includes('toastId: "infinitely-page-saving"'));

const command = source("src/plugins/addNewBuiltinCommands.jsx");
assert.ok(command.includes("editor.load(pageSwitchLoadOptions())"), "select:page must use the page-switch load flag.");
assert.ok(command.includes("localStorage.setItem(current_page_id, pageId)"), "select:page must bind the target page before loading.");
assert.ok(command.includes("changePageName({ pageName: pageId })"), "select:page must notify the page selector after switching.");

for (const file of ["src/plugins/IDB.jsx", "src/plugins/wp_remote_storage.jsx"]) {
  const text = activeSource(source(file));
  assert.ok(text.includes('isPageSwitchLoad, waitForStoreEnd } from "@/helpers/editorLoad"'), `${file} must import the shared load guards.`);
  assert.ok(text.includes("const pageSwitch = isPageSwitchLoad(options)"), `${file} must detect page switches.`);
  assert.ok(text.includes("if (pageSwitch)"), `${file} must skip the duplicate unsaved-changes save path.`);
  assert.ok(text.includes("waitForStoreEnd(editor"), `${file} must bound every storeEnd wait.`);
  assert.ok(!text.includes("editor.off(InfinitelyEvents.storage.storeEnd, cb)"), `${file} must not keep the old unbounded wait.`);
  assert.ok(text.includes('toastId: "infinitely-editor-loading"'), `${file} must dedupe repeated loading warnings.`);
  assert.ok(text.includes("editor.infForceStore = false;"), `${file} must clear forced-save state.`);
}

const canvas = source("src/ai/canvas.js");
assert.ok(canvas.includes("this would remove most of the existing page"), "Canvas validation must reject clear-and-rewrite HTML proposals.");
assert.ok(canvas.includes("this would replace"), "CSS validation must reject clear-and-rewrite stylesheet proposals.");
assert.ok(canvas.includes("export function validateCssProposal(css, { existingCss = \"\", mode = \"append\" } = {})"));

const bridge = source("src/desktop/mcpRendererBridge.js");
assert.ok(bridge.includes("PAGE_REWRITE_BLOCKED"), "Full page-source writes must reject destructive shrinks.");
assert.ok(bridge.includes("assertPageRewriteAllowed"), "The page-rewrite guard must be wired in.");
assert.equal(
  countOf(bridge, "assertPageRewriteAllowed({"),
  3,
  "The helper definition plus both full-source write tools must use the page-rewrite guard.",
);
assert.ok(/\bnextHtml: html\b/.test(bridge), "The page-rewrite guard must compare the incoming HTML.");
const rendererTools = source("mcp/src/renderer-tools.js");
assert.ok(rendererTools.includes("allowRewrite"), "The MCP tools must expose allowRewrite for intentional rebuilds.");

const toolbox = source("src/ai/toolbox.js");
assert.ok(toolbox.includes("validateCssProposal(css, {"), "CSS proposals must run through validateCssProposal before applying.");
assert.ok(toolbox.includes("existingCss,"), "CSS proposals must be validated against the current stylesheet.");

const agent = source("src/ai/agent.js");
assert.ok(agent.includes("without deleting or replacing work that already succeeded"));
assert.ok(agent.includes("Never clear page HTML/CSS and rewrite it as one streamed write."));
assert.ok(agent.includes("do not repeat finished work, remove it, or ask permission to proceed"));

for (const file of [
  "src/ai/prompt.js",
  "src/ai/skills/infinitely-workflow.md",
  "mcp/src/prompts.js",
  "mcp/src/structure.js",
]) {
  const text = source(file);
  assert.ok(
    /Never clear (existing )?HTML\/CSS|Never delete existing HTML\/CSS|Never delete the page or stylesheet/.test(text),
    `${file} must teach incremental streaming instead of destructive rewrites.`,
  );
}

console.log("OK: page-switch navigation is bounded and agent writes must stay incremental.");
