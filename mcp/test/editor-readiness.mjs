// Editor readiness checks. The app creates GrapesJS through @grapesjs/react,
// so MCP must discover the live editor from a builder-owned registry and wait
// for a mounted canvas before page writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const scope = globalThis;
scope.window = scope;

const registry = await import(
  pathToFileURL(path.join(repo, "src/desktop/mcpEditorRegistry.js")).href
);

function fakeEditor(label, { loading = false, body = true, destroyed = false } = {}) {
  return {
    label,
    destroyed,
    infLoading: loading,
    Canvas: { getBody: () => (body ? { label } : null) },
    getHtml: () => "<div></div>",
    getWrapper: () => ({ components() {} }),
  };
}

const loadingEditor = fakeEditor("loading", { loading: true });
assert.equal(
  registry.registerGrapesEditorForMcp(loadingEditor, { editors: [loadingEditor] }),
  true,
  "A live editor must be registerable.",
);
assert.equal(
  registry.getGrapesEditorCandidateForMcp(),
  loadingEditor,
  "A loading editor should be visible for diagnostics.",
);
assert.equal(
  registry.getGrapesEditorForMcp(),
  null,
  "A loading editor must not be reported ready.",
);

loadingEditor.infLoading = false;
assert.equal(
  registry.getGrapesEditorForMcp(),
  loadingEditor,
  "A fully loaded canvas must be reported ready.",
);

// A stale global must not block discovery from GrapesJS's own editors array.
const stale = { ...fakeEditor("stale", { destroyed: true }), destroyed: true };
const currentEditor = fakeEditor("current");
scope.__GRAPES_EDITOR__ = stale;
registry.registerGrapesEditorForMcp(currentEditor, {
  editors: [stale, currentEditor],
});
assert.equal(
  registry.getGrapesEditorForMcp(),
  currentEditor,
  "The ready editor in the GrapesJS registry must win over a stale global.",
);
assert.equal(
  scope.__GRAPES_EDITOR__,
  currentEditor,
  "The discovered editor should become the canonical global again.",
);

// Clearing an unrelated editor must not drop the newer live instance.
registry.clearGrapesEditorForMcp(fakeEditor("unrelated"));
assert.equal(registry.getGrapesEditorForMcp(), currentEditor);
registry.clearGrapesEditorForMcp(currentEditor);
scope.__GRAPESJS_LIBRARY__ = { editors: [] };
assert.equal(registry.getGrapesEditorForMcp(), null);

// Waiting must resolve as soon as infLoading ends and the canvas body exists.
const pendingEditor = fakeEditor("pending", { loading: true, body: false });
registry.registerGrapesEditorForMcp(pendingEditor, { editors: [pendingEditor] });
const wait = registry.waitForGrapesEditorForMcp(1000);
setTimeout(() => {
  pendingEditor.Canvas.getBody = () => ({ label: "pending" });
  pendingEditor.infLoading = false;
}, 30);
assert.equal(await wait, pendingEditor, "Editor wait did not observe canvas readiness.");

// Source guards keep the app and renderer wired to the same registry.
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const gjEditor = source("src/components/Editor/GJEditor.jsx");
for (const needle of [
  "registerGrapesEditorForMcp(editor, grapesjs)",
  "clearGrapesEditorForMcp(mcpEditorRef.current)",
  "onEditor={onEditor}",
]) {
  assert.ok(gjEditor.includes(needle), `GJEditor lost editor readiness wiring: ${needle}`);
}
const rendererBridge = source("src/desktop/mcpRendererBridge.js");
for (const needle of [
  'from "@/desktop/mcpEditorRegistry"',
  "const EDITOR_READY_WAIT_MS = 8000;",
  "await waitForGrapesEditorForMcp(waitMs)",
  "getGrapesEditorCandidateForMcp()",
]) {
  assert.ok(rendererBridge.includes(needle), `Renderer bridge lost editor readiness wiring: ${needle}`);
}
assert.doesNotMatch(
  rendererBridge,
  /globalThis\.__GRAPES_EDITOR__/,
  "Renderer bridge must not read the unregistered global directly.",
);
assert.doesNotMatch(rendererBridge, /requireEditor\((?:1200|1500)\)/, "Editor writes must use the full readiness wait.");
assert.match(
  source("mcp/src/structure.js"),
  /Live editor discovery uses the builder-owned GrapesJS registry/,
  "Structure docs must describe the live editor contract.",
);
const prompts = source("mcp/src/prompts.js");
assert.match(
  prompts,
  /Never tell the end user to open the canvas manually/,
  "Prompts must not push canvas readiness work back to the end user.",
);
assert.match(
  prompts,
  /ask the user once whether Tailwind CSS should be enabled/,
  "Prompts must ask about Tailwind before visual UI work.",
);
assert.match(
  prompts,
  /compact visual plan \(layout and grid breaks, type scale, palette, spacing rhythm/,
  "Prompts must include the stronger UI design checklist.",
);

const esbuild = createRequire(path.join(repo, "package.json"))("esbuild");
esbuild.transformSync(gjEditor, { loader: "jsx", jsx: "automatic" });
esbuild.transformSync(source("src/desktop/mcpEditorRegistry.js"), { loader: "js" });

console.log("OK: live editor registry, canvas readiness wait, stale-editor recovery, and wiring verified.");
