// BEHAVIORAL test (not source-level): switching the selection while the
// Classes accordion is open.
//
// The user reported: "when the SelectClass accordion is open and the user
// switches selection between components, there is toolbar render lag +
// classes switch lag + editor lag until the selection happens".
//
// This test boots a REAL headless GrapesJS editor with a realistic page
// (500+ CSS rules, a component tree with 150 descendants, every descendant
// carrying several attributes) and checks:
//
// 1. The rules of a component are the SAME as with the old implementation
//    (the optimization must not change the output).
// 2. The old implementation parsed a CSS selector for EVERY attribute of
//    EVERY descendant. The new one does not - and is measurably faster.
// 3. The Classes panel does NOT need the rules of the whole subtree: one map
//    lookup per class name is enough, and it is orders of magnitude faster
//    than the subtree walk.
// 4. Switching the selection 20 times does NOT serialize the stylesheet 20
//    times: the cache stays warm (this is what made the editor freeze).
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
  `${functionsCode}\n${cacheCode}\nreturn { getComponentRules, getCachedComponentRules, getCachedClassRules, writeCmpRules, invalidateRulesCache, getCssRuleIndex, getRequestedTarget, attributeMatches };`,
);

const {
  getComponentRules,
  getCachedComponentRules,
  getCachedClassRules,
  writeCmpRules,
  invalidateRulesCache,
  getCssRuleIndex,
  getRequestedTarget,
  attributeMatches,
} = factory(
  csstree,
  () => "id",
  () => 0,
);

// --- the OLD implementation (the baseline of this test) --------------------
//
// This is the code that was in the source before the fix: every class / id /
// attribute of every component of the subtree was turned into a SELECTOR
// STRING and parsed with css-tree.
function oldGetComponentRules({ cmp, cssCode, index, nested = false }) {
  if (!cmp || !cssCode?.trim()) return { rules: [], stringRules: "" };

  const ruleIndex = index || getCssRuleIndex(cssCode);
  const resultRules = [];
  const resultStrings = new Set();
  const seenSelectors = new Set();
  const seenRules = new Set();
  const stack = [cmp];

  const collect = (records) => {
    for (const record of records) {
      if (seenRules.has(record.base)) continue;
      seenRules.add(record.base);

      const detail = {
        id: "id",
        rule: record.base.rule,
        fullRule: record.base.fullRule,
        styles: record.base.styles,
        states: record.states,
        statesAsArray: record.statesAsArray,
        atRuleType: record.base.atRuleType,
        atRuleParams: record.base.atRuleParams,
      };

      resultRules.push(detail);
      resultStrings.add(detail.fullRule || detail.rule);
    }
  };

  const addRules = (selector) => {
    if (seenSelectors.has(selector)) return;
    seenSelectors.add(selector);

    const target = getRequestedTarget(selector);
    if (!target) return;

    if (target.type === "class") {
      collect(ruleIndex.byClass.get(target.name) || []);
      return;
    }

    if (target.type === "id") {
      collect(ruleIndex.byId.get(target.name) || []);
      return;
    }

    const candidates = ruleIndex.byAttribute.get(target.name) || [];

    collect(
      candidates.filter((record) => attributeMatches(target, record.attribute)),
    );
  };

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

  return {
    rules: resultRules,
    stringRules: [...resultStrings].join("\n"),
  };
}

// --- a real editor ---------------------------------------------------------
const grapesjs = require(path.join(repo, "node_modules/grapesjs"));
const editor = grapesjs.init({ headless: true, storageManager: false });

const RULE_COUNT = 500;

for (let i = 0; i < RULE_COUNT; i++) {
  editor.Css.addRules(
    `.c${i} { color: rgb(${i % 255}, 20, 30); padding: ${i % 20}px; }`,
  );

  if (i % 5 === 0) editor.Css.addRules(`.c${i}:hover { color: blue; }`);
  if (i % 7 === 0) editor.Css.addRules(`.c${i} .child${i} { margin: 0 auto; }`);
  if (i % 11 === 0)
    editor.Css.addRules(`@media (max-width: 900px) { .c${i} { color: teal; } }`);
}

// A realistic tree: a few sections, each with a deep subtree. Every node
// carries several attributes - those are the selectors that the old
// implementation had to parse.
const branches = [];

for (let b = 0; b < 5; b++) {
  const branch = editor.getWrapper().components().add({
    tagName: "section",
    attributes: { id: `branch-${b}`, "data-role": `branch-${b}` },
    classes: [`c${b * 7}`],
  });

  branches.push(branch);

  for (let c = 0; c < 30; c++) {
    const child = branch.components().add({
      tagName: "div",
      attributes: {
        href: `https://example.com/${b}/${c}`,
        src: `/assets/image-${c}.png`,
        alt: `image ${c}`,
        title: `title ${c}`,
        "data-index": `${c}`,
      },
      classes: [`c${b * 7 + c}`],
    });

    const leaf = child.components().add({
      tagName: "span",
      attributes: { "data-leaf": `${b}-${c}`, role: "note" },
      classes: [`leaf${c}`],
    });

    leaf.components().add({
      tagName: "b",
      attributes: { "data-deep": `${b}-${c}` },
    });
  }
}

const selected = branches[0];

assert.ok(branches.length === 5, "The tree must be built.");
assert.ok(
  selected.components().models.length === 30,
  "The branch must have its children.",
);

// ---------------------------------------------------------------------------
// 1. the new implementation returns the SAME rules as the old one
// ---------------------------------------------------------------------------
const cssText = editor.getCss({ keepUnusedStyles: true, avoidProtected: true });
const index = getCssRuleIndex(cssText);

const oldResult = oldGetComponentRules({
  cmp: selected,
  cssCode: cssText,
  index,
  nested: true,
});

const newResult = getComponentRules({
  editor,
  cmp: selected,
  cssCode: cssText,
  index,
  nested: true,
});

const oldRules = oldResult.rules.map((rule) => rule.rule).sort();
const newRules = newResult.rules.map((rule) => rule.rule).sort();

assert.ok(oldRules.length > 0, "The baseline must find rules.");
assert.deepEqual(
  newRules,
  oldRules,
  "The optimized implementation must return exactly the same rules.",
);
assert.equal(
  newResult.stringRules,
  oldResult.stringRules,
  "The optimized implementation must return exactly the same rule text.",
);

// ---------------------------------------------------------------------------
// 2. the optimized path is much faster
// ---------------------------------------------------------------------------
const measure = (fn, iterations) => {
  const t0 = process.hrtime.bigint();

  for (let i = 0; i < iterations; i++) fn();

  return Number(process.hrtime.bigint() - t0) / 1e6 / iterations;
};

// warmup
for (let i = 0; i < 3; i++) {
  oldGetComponentRules({ cmp: selected, cssCode: cssText, index, nested: true });
  getComponentRules({ editor, cmp: selected, cssCode: cssText, index, nested: true });
}

const oldMs = measure(
  () =>
    oldGetComponentRules({ cmp: selected, cssCode: cssText, index, nested: true }),
  10,
);

const newMs = measure(
  () =>
    getComponentRules({
      editor,
      cmp: selected,
      cssCode: cssText,
      index,
      nested: true,
    }),
  10,
);

console.log(
  `   subtree rules: old ${oldMs.toFixed(3)} ms/call | new ${newMs.toFixed(
    3,
  )} ms/call`,
);

assert.ok(
  newMs * 2 < oldMs,
  `The optimized path must be at least 2x faster than the old one (new ${newMs.toFixed(
    3,
  )}ms, old ${oldMs.toFixed(3)}ms).`,
);

// ---------------------------------------------------------------------------
// 3. the Classes panel only needs one map lookup per class
// ---------------------------------------------------------------------------
const classNames = selected.getClasses();

const classRules = getCachedClassRules({ editor, classNames });

assert.ok(classRules.length > 0, "The class rules must be found.");

// The class lookup must find every rule of those classes that the old
// subtree walk found (the notifier dots depend on it).
const oldClassRules = oldResult.rules.filter((rule) =>
  classNames.some(
    (name) =>
      rule.rule.includes(`.${name}`) ||
      rule.rule.includes(`.${name}:`) ||
      rule.rule.includes(`.${name} `),
  ),
);

assert.ok(
  oldClassRules.length > 0,
  "The baseline must find rules for the class names.",
);

for (const rule of oldClassRules) {
  const found = classRules.some((bucket) =>
    bucket.rules.some((entry) => entry.rule === rule.rule),
  );

  assert.ok(
    found,
    `The class lookup must find the rule "${rule.rule}".`,
  );
}

const classMs = measure(
  () => getCachedClassRules({ editor, classNames }),
  50,
);

console.log(
  `   class lookup (the Classes panel): ${classMs.toFixed(3)} ms/call`,
);

assert.ok(
  classMs * 10 < oldMs,
  `The class lookup must be at least 10x faster than the subtree walk (class ${classMs.toFixed(
    3,
  )}ms, subtree ${oldMs.toFixed(3)}ms).`,
);

// The result must be STABLE while nothing changed (no re-render of the chips).
assert.equal(
  getCachedClassRules({ editor, classNames }),
  classRules,
  "The class rules must be the SAME array instance while nothing changed.",
);

// ---------------------------------------------------------------------------
// 4. switching the selection does NOT serialize the stylesheet every time
// ---------------------------------------------------------------------------
let getCssCalls = 0;
const realGetCss = editor.getCss.bind(editor);

editor.getCss = (...args) => {
  getCssCalls += 1;
  return realGetCss(...args);
};

const targets = branches.flatMap((branch) => branch.components().models);

// The first call fills the cache, the rest must be served from it.
getCachedClassRules({ editor, classNames: ["c0"] });

const callsBefore = getCssCalls;

for (const target of targets.slice(0, 20)) {
  getCachedClassRules({ editor, classNames: target.getClasses() });
}

const callsAfter = getCssCalls - callsBefore;

console.log(
  `   20 selection switches -> ${callsAfter} stylesheet serialization(s)`,
);

assert.ok(
  callsAfter <= 2,
  `20 selection switches must not serialize the stylesheet 20 times (got ${callsAfter}).`,
);

// The same must hold for the component rules (the style panel asks for them
// once per property input).
invalidateRulesCache();

getCachedComponentRules({ editor, cmp: selected, nested: true });

const beforeRulesCalls = getCssCalls;

for (const target of targets.slice(0, 20)) {
  // Simulate the dozens of property inputs of the style panel: they all ask
  // for the rules of the SAME component.
  for (let i = 0; i < 30; i++) {
    getCachedComponentRules({ editor, cmp: target, nested: true });
  }
}

const rulesCalls = getCssCalls - beforeRulesCalls;

console.log(
  `   20 selections x 30 property inputs -> ${rulesCalls} stylesheet serialization(s)`,
);

assert.ok(
  rulesCalls <= 4,
  `The property inputs must not serialize the stylesheet again and again (got ${rulesCalls}).`,
);

console.log(
  "OK: the selection switch returns the same rules, the subtree walk no longer parses a selector per attribute, the Classes panel only needs one map lookup per class, and switching the selection does not re-serialize the stylesheet.",
);
