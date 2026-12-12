// The MCP page boundary must reject generated/inline hacks before any writer runs.
import assert from "node:assert/strict";

import {
  assertPageArchitecture,
  inspectHelmetTags,
  inspectPageArchitecture,
  inspectPageHtml,
  inspectPageJs,
} from "../src/page-architecture-guard.js";

const goodHtml = `<section v-scope="{ count: 0, add() { this.count++ } }">
  <button v-on:click="add()">Add</button>
  <span v-text="count"></span>
</section>`;
const good = inspectPageHtml(goodHtml);
assert.equal(good.ok, true, JSON.stringify(good));

for (const [name, html, code] of [
  ["script", `<div><script>fetch("/x")</script></div>`, "INLINE_SCRIPT"],
  ["head tag", `<div><meta name="x" content="y"></div>`, "HEAD_TAG_IN_CANVAS"],
  ["document wrapper", `<html><body></body></html>`, "DOCUMENT_WRAPPER"],
  ["grapesjs internals", `<div data-gjs-type="wrapper"></div>`, "GRAPESJS_INTERNALS"],
  ["inline handler", `<button onclick="go()">Go</button>`, "INLINE_EVENT_HANDLER"],
  ["javascript url", `<a href="javascript:alert(1)">x</a>`, "JAVASCRIPT_URL"],
  ["empty no-drop", `<div class="no-drop"></div>`, "EMPTY_NO_DROP_ELEMENT"],
  ["empty id", `<div id="price"></div>`, "EMPTY_DYNAMIC_PLACEHOLDER"],
]) {
  const report = inspectPageHtml(html);
  assert.equal(report.ok, false, `${name} was accepted`);
  assert.ok(report.errors.some((issue) => issue.code === code), `${name}: expected ${code}, got ${JSON.stringify(report.errors)}`);
}

const goodJs = `export function mount() {
  return { items: [], add() { this.items.push("x"); } };
}`;
assert.equal(inspectPageJs(goodJs).ok, true);
for (const [name, js, code] of [
  ["parent frame", `window.parent.postMessage("x", "*")`, "PARENT_FRAME_ACCESS"],
  ["desktop api", `window.electron.ipcRenderer.send("x")`, "DESKTOP_API_ACCESS"],
  ["dynamic code", `eval(userValue)`, "DYNAMIC_CODE"],
  ["script tag", `<script>alert(1)</script>`, "HTML_SCRIPT_TAG"],
]) {
  const report = inspectPageJs(js);
  assert.equal(report.ok, false, `${name} JS was accepted`);
  assert.ok(report.errors.some((issue) => issue.code === code), `${name}: expected ${code}`);
}

assert.equal(inspectHelmetTags('<meta name="description" content="ok">').ok, true);
const badHelmet = inspectHelmetTags('<script>alert(1)</script>');
assert.equal(badHelmet.ok, false);
assert.ok(badHelmet.errors.some((issue) => issue.code === "SCRIPT_IN_HELMET"));

const combined = inspectPageArchitecture({ html: goodHtml, js: goodJs, helmet: { customMetaTags: '<meta property="og:title" content="ok">' } });
assert.equal(combined.ok, true);
assert.match(combined.rules.head, /helmet/);

assert.throws(
  () => assertPageArchitecture({ html: `<body><script>alert(1)</script></body>` }, "html"),
  (error) => {
    assert.equal(error.code, "PAGE_ARCHITECTURE_REJECTED");
    assert.match(error.message, /html line/);
    assert.match(error.message, /Inline <script>/);
    return true;
  },
);

console.log("OK: page architecture guard rejects inline/head/empty-placeholder hacks and accepts builder-shaped source.");
