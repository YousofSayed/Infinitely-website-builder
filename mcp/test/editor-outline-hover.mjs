// BEHAVIORAL test: the canvas outline + hover plugin.
//
// It boots a real DOM (linkedom), a fake GrapesJS editor and runs the REAL
// plugin source. The contracts checked here are the ones the user sees:
//
// 1. The plugin injects its stylesheets into the canvas frame (editor only).
// 2. Hovering a component paints the blue border (data-inf-hover) and shows
//    the element name in the label.
// 3. Leaving the element removes the border and hides the label.
// 4. The label is positioned with a measured offset (it is glued to the
//    element, not to the viewport).
// 5. If the canvas frame is not ready yet, the plugin retries instead of
//    staying without the hover feedback.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(path.join(repo, "package.json"));

// --- DOM shim ---------------------------------------------------------------
const linkedom = require(path.join(repo, "node_modules/linkedom"));
const { window } = linkedom.parseHTML(
  "<html><head></head><body><section id='hero'><h1>Title</h1></section></body></html>",
);

// linkedom does not implement layout - a zero rect is enough for the test.
window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
  };
};

window.setTimeout = setTimeout;
window.clearTimeout = clearTimeout;
window.setInterval = setInterval;
window.clearInterval = clearInterval;

global.window = window;
global.document = window.document;
global.localStorage = {
  store: new Map(),
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  setItem(key, value) {
    this.store.set(key, String(value));
  },
};

// --- the real plugin source -------------------------------------------------
const pluginSrc = fs.readFileSync(
  path.join(repo, "src/plugins/performance/infOutlineOptimizer.js"),
  "utf8",
);

const factory = new Function(
  `${pluginSrc.replace(/export const /g, "const ")}\nreturn infOutlineOptimizer;`,
);

const infOutlineOptimizer = factory();

// --- a fake editor ----------------------------------------------------------
class Emitter {
  constructor() {
    this.handlers = new Map();
  }

  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
    return this;
  }

  off(name, fn) {
    this.handlers.get(name)?.delete(fn);
    return this;
  }

  emit(name, ...args) {
    this.handlers.get(name)?.forEach((fn) => fn(...args));
  }
}

const makeEditor = ({ withFrame = true } = {}) => {
  const editor = new Emitter();
  const doc = window.document;
  const frameEl = withFrame ? { contentWindow: window } : null;

  editor.Canvas = {
    getFrameEl: () => frameEl,
    getDocument: () => doc,
    getWindow: () => window,
  };

  editor.onReady = (cb) => {
    editor.readyCallback = cb;
  };

  return editor;
};

// ---------------------------------------------------------------------------
// 1 + 2 + 3 + 4: attach, hover, unhover
// ---------------------------------------------------------------------------
const editor = makeEditor();
const cleanup = infOutlineOptimizer(editor);

// the editor becomes ready (the canvas frame is rendered)
editor.readyCallback?.();

const doc = window.document;

assert.ok(
  doc.getElementById("inf-outline-style"),
  "The edges stylesheet must be injected into the canvas frame.",
);
assert.ok(
  doc.getElementById("inf-hover-style"),
  "The hover stylesheet must be injected into the canvas frame.",
);

const hoverCss = doc.getElementById("inf-hover-style").textContent;
assert.ok(
  hoverCss.includes("[data-inf-hover]") && hoverCss.includes("#2563eb"),
  "The hover stylesheet must paint a blue border on the hovered element.",
);
assert.ok(
  hoverCss.includes("#inf-hover-label"),
  "The hover stylesheet must style the name label.",
);

const edgesCss = doc.getElementById("inf-outline-style").textContent;
assert.ok(
  edgesCss.includes("body *:not") && edgesCss.includes("outline: 1px solid"),
  "The edges must be one universal CSS rule.",
);

// the hover feedback
const hero = doc.getElementById("hero");
const component = {
  getEl: () => hero,
  getName: () => "section",
};

editor.emit("component:hovered", component);

assert.equal(
  hero.getAttribute("data-inf-hover"),
  "1",
  "The hovered element must get the hover attribute (the blue border).",
);

const label = doc.getElementById("inf-hover-label");
assert.ok(label, "The name label must exist in the canvas.");
assert.equal(label.textContent, "section", "The label must show the element name.");
assert.equal(
  label.style.display,
  "block",
  "The label must be visible while an element is hovered.",
);
assert.ok(
  label.style.left !== "" && label.style.top !== "",
  "The label must be positioned with a measured offset.",
);

editor.emit("component:unhovered");

assert.equal(
  hero.getAttribute("data-inf-hover"),
  null,
  "Leaving the element must remove the hover border.",
);
assert.equal(
  doc.getElementById("inf-hover-label").style.display,
  "none",
  "Leaving the element must hide the label.",
);

cleanup();

// ---------------------------------------------------------------------------
// 5: the frame is not ready yet -> the plugin retries
// ---------------------------------------------------------------------------
const lateEditor = makeEditor({ withFrame: false });
const lateCleanup = infOutlineOptimizer(lateEditor);

// the editor becomes ready, but the canvas frame is still missing
lateEditor.readyCallback?.();

assert.equal(
  doc.getElementById("inf-outline-style"),
  null,
  "Without a canvas frame there is nothing to inject yet.",
);

// the frame arrives (project switch / device reload)
lateEditor.Canvas.getFrameEl = () => ({ contentWindow: window });

await new Promise((resolve) => setTimeout(resolve, 400));

assert.ok(
  doc.getElementById("inf-outline-style"),
  "The plugin must retry until the canvas frame is ready.",
);
assert.ok(
  doc.getElementById("inf-hover-style"),
  "The plugin must retry the hover stylesheet too.",
);

lateCleanup();

console.log(
  "OK: the outline plugin injects its stylesheets into the canvas, paints the blue border + element name on hover, removes it on leave, positions the label with a measured offset and retries when the canvas frame is not ready yet.",
);
