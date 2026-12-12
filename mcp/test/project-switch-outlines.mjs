// Regression: project switching, loader toasts and canvas outlines.
//
// 1. A project switch must CLOSE the current project before the new one is
//    bound and opened (otherwise the old canvas stays mounted, the new
//    project never loads, and the old page can be written into the new
//    project's OPFS binding).
// 2. The worker -> UI toast relay must live at the app root and must dismiss
//    loading toasts (react-toastify's toast.done() leaves them on screen
//    forever), so the "Init Project" loader can never get stuck.
// 3. The canvas outline must read live rects, use the DOCUMENT scroll offset
//    (not the component wrapper) and re-sync on device/zoom changes.
//
// Source-level checks: no app restart or live project is needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const bridge = source("src/desktop/mcpRendererBridge.js");
const outline = source("src/plugins/performance/infOutlineOptimizer.js");
const OUTLINES_KEY = "outlines_enabled";
const toastHook = source("src/hooks/useWorkerToast.jsx");
const app = source("src/App.jsx");
const editorView = source("src/views/Editor.jsx");
const workspaceView = source("src/views/Workspace.jsx");
const tools = source("mcp/src/renderer-tools.js");

// ---------------------------------------------------------------------------
// 1. Project switch
// ---------------------------------------------------------------------------
const openStart = bridge.indexOf("async function openProject(params, ctx) {");
assert.ok(openStart >= 0, "openProject was not found.");
const openBody = bridge.slice(openStart, openStart + 4200);

const closeIndex = openBody.indexOf('navigate("/workspace")');
const bindIndex = openBody.indexOf("activateProjectLocally(project)");
const openIndex = openBody.indexOf(".navigate(target)");
assert.ok(closeIndex > 0, "The switch must close the current project through /workspace.");
assert.ok(bindIndex > 0, "The switch must bind the new project.");
assert.ok(openIndex > 0, "The switch must open the target project.");
assert.ok(
  closeIndex < bindIndex,
  "The current project must be closed BEFORE the new project is bound (no cross-project writes).",
);
assert.ok(
  bindIndex < openIndex,
  "The new project must be bound BEFORE the editor route is opened.",
);
assert.ok(
  bridge.includes("async function waitForMountedEditor("),
  "A switch must wait for the NEW mounted editor.",
);
assert.ok(
  openBody.includes("waitForMountedEditor(20000)"),
  "The switch must use the mounted-editor wait.",
);
assert.ok(
  bridge.includes("PROJECT_CREATE_TIMEOUT"),
  "Project creation must not hang forever on a stuck worker.",
);

// Creating a project opens it (the previous project is closed).
const createStart = bridge.indexOf("async function createProjectOp(params, ctx) {");
assert.ok(createStart >= 0, "createProjectOp was not found.");
const createBody = bridge.slice(createStart, createStart + 3000);
assert.ok(
  createBody.includes("openProject({ project: created.id"),
  "inf_project_create must open the project it created.",
);
assert.ok(
  tools.includes("open: z.boolean().default(true)"),
  "inf_project_create must expose the open switch.",
);
assert.ok(
  tools.includes("the previously open project is closed and the new one becomes the active project"),
  "inf_project_create must document that it switches the active project.",
);

// ---------------------------------------------------------------------------
// 2. Loader toast
// ---------------------------------------------------------------------------
assert.ok(app.includes("useWorkerToast()"), "The toast relay must be mounted at the app root.");
assert.ok(
  !editorView.includes("useWorkerToast()"),
  "The editor route must NOT own the toast relay (it unmounts during a switch).",
);
assert.ok(
  !workspaceView.includes("useWorkerToast()"),
  "The workspace route must NOT own the toast relay.",
);
assert.ok(
  toastHook.includes('toast.dismiss(id)'),
  "A done/dismiss worker toast must be removed from the screen.",
);
assert.ok(
  toastHook.includes("isNotMessage ? parse(msg) || msg : null"),
  "The old worker convention (the message IS the toast id) must be handled.",
);

// ---------------------------------------------------------------------------
// 3. Canvas outlines (element edges)
// ---------------------------------------------------------------------------
// THE ORIGIN RULE: outlines are STUCK to their elements. The engine is ONE
// editor-only CSS rule inside the canvas frame: a CSS outline is painted by
// the browser AS PART OF the element, so it follows scroll, zoom, device
// switches, GSAP, Swiper and 3D transforms with ZERO JavaScript per frame.
assert.ok(
  outline.includes("body *:not") && outline.includes("outline: 1px solid") && outline.includes("!important"),
  "Every element must be outlined through one browser-painted CSS rule.",
);
assert.ok(
  outline.includes("STYLE_ID") && outline.includes("doc.head.appendChild"),
  "The stylesheet must be injected into the canvas frame (editor-only).",
);
assert.ok(
  outline.includes("style.disabled = !enabled"),
  "The Edges switch must toggle the stylesheet instantly.",
);
assert.ok(
  outline.includes("outlines_enabled") && outline.includes("infinitely:outlines:toggle"),
  "The outline must honor the persisted bottom-bar switch (localStorage + toggle event).",
);
assert.ok(
  !outline.includes("requestAnimationFrame") &&
    !outline.includes("MutationObserver") &&
    !outline.includes('"scroll"') &&
    !outline.includes("'scroll'"),
  "Zero per-frame JavaScript: no rAF loop, no measuring loop, no mutation observer, no scroll listener.",
);
assert.ok(
  outline.includes("component:hovered") &&
    outline.includes("getBoundingClientRect") &&
    outline.includes("data-inf-hover"),
  "The hover feedback (blue border + element name) is painted once per hover event - it must not be tied to a scroll/rAF loop.",
);
assert.ok(
  outline.includes("watchdog") &&
    outline.includes("attach();") &&
    outline.includes("retryTimer"),
  "The stylesheet must be re-injected after project/device switches (watchdog + retry when the frame is not ready yet).",
);
assert.ok(
  outline.includes("label.style.left") &&
    outline.includes("rect.left - base.left") &&
    outline.includes("targetTop - base.top"),
  "The hover label must be placed with a measured offset (it stays glued to the element in every layout).",
);

console.log(
  "OK: project switching closes the old project before binding the new one, loader toasts always dismiss, and canvas outlines are browser-painted CSS edges - stuck to every element with zero JS per frame.",
);
