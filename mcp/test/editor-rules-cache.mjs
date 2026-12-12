// BEHAVIORAL test (not source-level): the component rules cache.
//
// It boots a REAL headless GrapesJS editor, fills it with 300+ CSS rules and
// checks the contracts that the editor depends on:
//
// 1. The rules of a component are returned from the CACHE: the same array
//    instance is returned while the stylesheet did not change (this is what
//    lets Recoil bail out and stops the notifier dot from flickering).
// 2. A stylesheet change (even one that does NOT fire the editor "update"
//    event) invalidates the cache: the rules are recomputed.
// 3. The cached path is dramatically faster than the old implementation (the
//    old one parsed the whole stylesheet once per selector).
// 4. `writeCmpRules` keeps the previous array when the content is equal.
//
// The modules are loaded from their real source (the same source the app
// ships) and evaluated with the real css-tree parser.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(path.join(repo, "package.json"));

// --- DOM shim (the repo ships linkedom) ------------------------------------
const linkedom = require(path.join(repo, "node_modules/linkedom"));
const { window } = linkedom.parseHTML("<html><body></body></html>");

global.window = window;
global.document = window.document;
Object.defineProperty(global, "navigator", {
  value: window.navigator,
  configurable: true,
  writable: true,
});
global.HTMLElement = window.HTMLElement;
global.Element = window.Element;
global.Node = window.Node;
global.DOMParser = window.DOMParser;
global.getComputedStyle = window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 16);
global.cancelAnimationFrame = (id) => clearTimeout(id);

const csstree = require(path.join(repo, "node_modules/css-tree"));

// --- load the real modules from their source -------------------------------
const functionsSrc = fs.readFileSync(
  path.join(repo, "src/helpers/functions.jsx"),
  "utf8",
);
const cacheSrc = fs.readFileSync(
  path.join(repo, "src/helpers/rulesCache.js"),
  "utf8",
);

const functionsStart = functionsSrc.indexOf("const getAttributeName = (node) =>");
const functionsExport = functionsSrc.indexOf(
  "export function getComponentRules",
  functionsStart,
);
// rulesCache.js also calls getCssRuleIndex, which is defined after
// getComponentRules in functions.jsx - include it in the sandbox slice.
const cssRuleIndexExport = functionsSrc.indexOf(
  "export function getCssRuleIndex",
  functionsExport + 10,
);
const functionsEnd = cssRuleIndexExport > 0
  ? functionsSrc.indexOf("\nexport function", cssRuleIndexExport + 10)
  : functionsSrc.indexOf("\nexport function", functionsExport + 10);

assert.ok(functionsStart > 0 && functionsExport > 0 && functionsEnd > 0);

const functionsCode = functionsSrc
  .slice(functionsStart, functionsEnd)
  .replace(/export function/g, "function");

const cacheCode = cacheSrc
  .replace(/^import[\s\S]*?from\s+"[^"]+";\s*$/gm, "")
  .replace(/export const/g, "const");

const factory = new Function(
  "csstree",
  "uniqueID",
  "random",
  `${functionsCode}\n${cacheCode}\nreturn { getComponentRules, getCachedComponentRules, writeCmpRules, invalidateRulesCache };`,
);

const {
  getComponentRules,
  getCachedComponentRules,
  writeCmpRules,
  invalidateRulesCache,
} = factory(
  csstree,
  () => "id",
  () => 0,
);

// --- the OLD implementation (still in the source, used as the baseline) ----
const oldStart = functionsSrc.indexOf("function extractRulesFromAst(ast, selector) {");
const oldEnd = functionsSrc.indexOf(
  "export function extractRulesByIdWithDetails",
  oldStart,
);

assert.ok(oldStart > 0 && oldEnd > oldStart);

const extractRulesFromAst = new Function(
  "csstree",
  "uniqueID",
  "random",
  functionsSrc.slice(oldStart, oldEnd) + "\nreturn extractRulesFromAst;",
)(csstree, () => "id", () => 0);

function oldGetComponentRules({ cmp, cssCode, nested = false }) {
  const resultRules = new Set();
  const resultStrings = new Set();
  const seenSelectors = new Set();

  if (!cmp || !cssCode?.trim()) return { rules: [], stringRules: "" };

  const ast = csstree.parse(cssCode);
  const stack = [cmp];

  function addRules(selector) {
    if (seenSelectors.has(selector)) return;
    seenSelectors.add(selector);

    for (const rule of extractRulesFromAst(ast, selector)) {
      if (!rule) continue;
      resultRules.add(rule);
      resultStrings.add(rule.fullRule || rule.rule);
    }
  }

  while (stack.length) {
    const currentCmp = stack.pop();
    if (!currentCmp) continue;

    for (const cls of currentCmp.getClasses?.() || []) addRules(`.${cls}`);

    const id = currentCmp.getId?.() || "";
    if (id) addRules(`#${id}`);

    for (const [key, value] of Object.entries(
      currentCmp.getAttributes?.() || {},
    )) {
      addRules(`[${key}${value ? `="${value}"` : ""}]`);
    }

    if (nested) {
      const children = currentCmp.components?.()?.models || [];
      stack.push(...children);
    }
  }

  return { rules: [...resultRules], stringRules: [...resultStrings].join("\n") };
}

// --- a real editor ---------------------------------------------------------
const grapesjs = require(path.join(repo, "node_modules/grapesjs"));
const editor = grapesjs.init({ headless: true, storageManager: false });

const RULE_COUNT = 300;

for (let i = 0; i < RULE_COUNT; i++) {
  editor.Css.addRules(
    `.c${i} { color: rgb(${i % 255}, 20, 30); padding: ${i % 20}px; }`,
  );

  if (i % 5 === 0) editor.Css.addRules(`.c${i}:hover { color: blue; }`);
  if (i % 7 === 0) editor.Css.addRules(`.c${i} .child${i} { margin: 0 auto; }`);
}

const selected = editor.getWrapper();
selected.addClass("c10 c20 c30");

// ---------------------------------------------------------------------------
// 1. the cache returns the SAME array while nothing changed
// ---------------------------------------------------------------------------
const first = getCachedComponentRules({ editor, cmp: selected, nested: false });
const second = getCachedComponentRules({ editor, cmp: selected, nested: false });

assert.ok(first.rules.length > 0, "The rules of the component must be found.");
assert.equal(
  first.rules,
  second.rules,
  "The cached rules must be the SAME array instance (stable reference).",
);
assert.equal(
  first,
  second,
  "The cached result object must be the SAME instance.",
);

// ---------------------------------------------------------------------------
// 2. a stylesheet change invalidates the cache
// ---------------------------------------------------------------------------
const before = first.rules.length;

editor.Css.addRules(".c10 { letter-spacing: 2px; }");

const third = getCachedComponentRules({ editor, cmp: selected, nested: false });

assert.notEqual(
  third.rules,
  first.rules,
  "A stylesheet change must produce a new rules array.",
);
assert.ok(
  third.rules.length >= before,
  "The rules after the change must still contain the previous ones.",
);
assert.ok(
  third.rules.some((rule) => String(rule.rule).includes("letter-spacing")),
  "The new rule must be part of the result.",
);

// A change that does NOT fire the editor "update" event must be detected too
// (GrapesJS skips that event for writes with avoidStore / partial / noCount).
editor.Css.addRules(".c20 { word-spacing: 4px; }", { avoidStore: true });

const fourth = getCachedComponentRules({ editor, cmp: selected, nested: false });

assert.ok(
  fourth.rules.some((rule) => String(rule.rule).includes("word-spacing")),
  "A stylesheet change without an update event must invalidate the cache.",
);

// ---------------------------------------------------------------------------
// 3. the cached path is much faster than the old implementation
// ---------------------------------------------------------------------------
const measure = (fn, iterations) => {
  const t0 = process.hrtime.bigint();

  for (let i = 0; i < iterations; i++) fn();

  return Number(process.hrtime.bigint() - t0) / 1e6 / iterations;
};

// warmup
for (let i = 0; i < 5; i++) {
  getCachedComponentRules({ editor, cmp: selected, nested: false });
}

const cachedMs = measure(
  () => getCachedComponentRules({ editor, cmp: selected, nested: false }),
  50,
);

const cssText = editor.getCss({ keepUnusedStyles: true, avoidProtected: true });

const oldMs = measure(
  () => oldGetComponentRules({ cmp: selected, cssCode: cssText, nested: false }),
  20,
);

console.log(
  `   cached: ${cachedMs.toFixed(3)} ms/call | old implementation: ${oldMs.toFixed(3)} ms/call`,
);

assert.ok(
  cachedMs * 5 < oldMs,
  `The cached path must be at least 5x faster than the old one (cached ${cachedMs.toFixed(3)}ms, old ${oldMs.toFixed(3)}ms).`,
);

// ---------------------------------------------------------------------------
// 4. writeCmpRules keeps the previous array when the content is equal
// ---------------------------------------------------------------------------
let state = [];
let writes = 0;

const setter = (updater) => {
  writes += 1;
  state = typeof updater === "function" ? updater(state) : updater;
};

const rulesA = [{ rule: ".a { color: red; }", states: null }];
const rulesB = [
  { rule: ".a { color: red; }", states: null, id: "different-id" },
];

writeCmpRules(setter, rulesA);
const afterFirst = state;

writeCmpRules(setter, rulesB);
assert.equal(
  state,
  afterFirst,
  "An equivalent rule list must keep the previous array (no re-render).",
);

writeCmpRules(setter, [{ rule: ".b { color: blue; }", states: null }]);
assert.notEqual(
  state,
  afterFirst,
  "A different rule list must replace the array.",
);
assert.ok(writes >= 3, "The setter must be called for every write.");

// invalidateRulesCache must force a recompute
invalidateRulesCache();
const afterInvalidate = getCachedComponentRules({
  editor,
  cmp: selected,
  nested: false,
});
assert.notEqual(
  afterInvalidate.rules,
  fourth.rules,
  "invalidateRulesCache() must drop the cached rules.",
);

console.log(
  "OK: the component rules cache returns stable references, detects stylesheet changes (with and without update events), is at least 5x faster than the old implementation, and the stable writer keeps the previous array when the content did not change.",
);
