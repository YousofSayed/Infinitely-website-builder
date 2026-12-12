// Regression: editor performance contracts (selection, scroll, hover, toolbar).
//
// These are SOURCE-level contracts. They exist because the editor regressed
// several times in the same way: a "performance" helper hid the editor
// feedback (blue border + element name), a stylesheet serialized the whole
// stylesheet once per property input, and the canvas scroll path did per
// frame work that could be skipped.
//
// 1. HOVER FEEDBACK: the editor must show a blue border + the element name
//    when an element is hovered, and NOTHING may hide the GrapesJS
//    highlighter / badge / toolbar (the old "hide the tools while scrolling"
//    trick removed the feedback the user needs).
// 2. OUTLINES: the element edges must stay a single CSS rule (no per frame
//    JavaScript), and they must never override the editor's own borders.
// 3. SELECTION: the style panel must not serialize + parse the whole
//    stylesheet once per property input, and the header must not stringify
//    the selected component on every keystroke.
// 4. SCROLL: the canvas must not hide off-screen elements with inline
//    `visibility` (thousands of style writes per scroll frame) and the GSAP
//    ticker must be throttled while scrolling.
// 5. ONE WRITER: the `cmpRules` recoil atom must have a single writer. Two
//    writers with different contents (selected element vs. selected element
//    + descendants) made the atom flip back and forth on every selection -
//    that is the blue "notifier" dot that appeared and disappeared on the
//    desktop device icon.
// 6. CACHE: the rules of a component must be cached (the stylesheet is
//    serialized + parsed once, not once per property input), and the writes
//    must keep the previous array when the content did not change.
// 7. TOOLBAR: the toolbar must be rendered immediately with the base tools,
//    the extra tools are added in a second pass.
// 8. LEAVE: leaving a big project must not rasterize the page (project
//    thumbnail) and the workspace must not re-read every project record on
//    every write.
// 9. SELECTION SWITCH (with the Classes accordion open): switching the
//    selection must not walk the whole subtree of the selected component,
//    must not drop the rules cache, must not write a new recoil object for
//    every subscriber, and must not rebuild the toolbar from scratch.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

// Comments are stripped before the "must not contain" checks, so a comment
// that explains WHY a call was removed can never fail the test.
const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const outline = source("src/plugins/performance/infOutlineOptimizer.js");
const scrollPerf = source("src/plugins/performance/infCanvasScrollPerf.js");
const indexCss = source("src/index.css");
const devCss = source("public/styles/dev.css");
const optimizeOutlines = source("public/scripts/optimizeOutlines.js");
const gsapRunner = source("public/scripts/gsapRuner.dev.js");
const useUpdateInputValue = source("src/hooks/useUpdateInputValue.js");
const editorHeader = source("src/components/Editor/EditorHeader.jsx");
const rulesCache = source("src/helpers/rulesCache.js");
const functionsFile = source("src/helpers/functions.jsx");
const gjEditor = source("src/components/Editor/GJEditor.jsx");
const choices = source("src/components/Editor/Protos/Choices.jsx");
const setClassHook = source("src/hooks/useSetclassForCurrentEl.jsx");
const removeMediaHook = source("src/hooks/useRemoveCurrentMedia.js");
const thumbnail = source("src/plugins/updateProjectThumbnail.jsx");
const editorNav = source("src/components/Editor/EditorNav.jsx");
const workspaceProjects = source("src/components/Workspace/Projects.jsx");
const useNotifiers = source("src/hooks/useNotifiers.js");
const styleAside = source("src/components/Editor/StyleAside.jsx");

const useUpdateInputValueCode = stripComments(useUpdateInputValue);
const editorHeaderCode = stripComments(editorHeader);
const optimizeOutlinesCode = stripComments(optimizeOutlines);
const scrollPerfCode = stripComments(scrollPerf);
const outlineCode = stripComments(outline);
const rulesCacheCode = stripComments(rulesCache);
const functionsCode = stripComments(functionsFile);
const gjEditorCode = stripComments(gjEditor);
const choicesCode = stripComments(choices);
const thumbnailCode = stripComments(thumbnail);
const workspaceProjectsCode = stripComments(workspaceProjects);
const useNotifiersCode = stripComments(useNotifiers);
const styleAsideCode = stripComments(styleAside);

// ---------------------------------------------------------------------------
// 1. Hover feedback (blue border + element name) must exist and must survive
// ---------------------------------------------------------------------------
assert.match(
  outline,
  /data-inf-hover/,
  "The outline plugin must paint the hover border on the hovered element.",
);
assert.match(
  outline,
  /component:hovered/,
  "The outline plugin must react to the canvas hover event.",
);
assert.match(
  outline,
  /inf-hover-label/,
  "The outline plugin must render the element name label.",
);
assert.match(
  outline,
  /label\.textContent\s*=\s*String\(name\)/,
  "The hover label must show the element name.",
);

// The edges rule must never apply to the hovered element or to the label.
assert.match(
  outline,
  /:not\(\[data-inf-hover\]\)/,
  "The element edges rule must exclude the hovered element.",
);
assert.match(
  outline,
  /:not\(\[class\*="gjs-"\]\)/,
  "The element edges rule must exclude the GrapesJS chrome.",
);

// Nothing may hide the editor feedback any more.
assert.doesNotMatch(
  indexCss,
  /\.inf-bulk-scroll \.gjs-highlighter\s*\{[^}]*display\s*:\s*none/,
  "The highlighter (blue border) must never be hidden during scroll.",
);
assert.doesNotMatch(
  indexCss,
  /\.gjs-canvas\.scrolling[^{]*\.gjs-(highlighter|toolbar)[^{]*\{[^}]*visibility\s*:\s*hidden/,
  "The editor toolbar/highlighter must never be hidden during scroll.",
);
assert.doesNotMatch(
  devCss,
  /\.preventWhenScroll[^{]*\{[^}]*outline\s*:\s*none/,
  "preventWhenScroll must not erase the editor borders.",
);
assert.doesNotMatch(
  scrollPerfCode,
  /gjs-highlighter|gjs-badge|gjs-toolbar/,
  "The scroll performance plugin must not touch the editor chrome.",
);

// ---------------------------------------------------------------------------
// 2. Outlines stay a single CSS rule (no per frame JavaScript)
// ---------------------------------------------------------------------------
assert.match(
  outline,
  /body \*:not\(\[class\*="gjs-"\]\)/,
  "The element edges must be one universal CSS rule.",
);
assert.doesNotMatch(
  outlineCode,
  /requestAnimationFrame\s*\(/,
  "The outline plugin must not run a per frame loop.",
);
assert.doesNotMatch(
  outlineCode,
  /MutationObserver/,
  "The outline plugin must not install observers.",
);

// ---------------------------------------------------------------------------
// 3. Selection path must not serialize the whole stylesheet per property
// ---------------------------------------------------------------------------
assert.match(
  useUpdateInputValue,
  /getCachedComponentRules\(/,
  "The property inputs must use the cached component rules.",
);
assert.doesNotMatch(
  useUpdateInputValueCode,
  /\bgetComponentRules\(\s*\{/,
  "The property inputs must not call getComponentRules() (full stylesheet parse).",
);
assert.doesNotMatch(
  editorHeaderCode,
  /JSON\.stringify\(editor\.getSelected\(\)\)/,
  "The header must not stringify the selected component on every keystroke.",
);
assert.doesNotMatch(
  editorHeaderCode,
  /currentEl:\s*editor\.getSelected\(\)\.getEl\(\)/,
  "The header must not store a live DOM element in the recoil state.",
);

// ---------------------------------------------------------------------------
// 4. Scroll path
// ---------------------------------------------------------------------------
assert.doesNotMatch(
  optimizeOutlinesCode,
  /IntersectionObserver/,
  "The canvas must not observe every element to hide the off-screen ones.",
);
assert.doesNotMatch(
  optimizeOutlinesCode,
  /\.style\.visibility\s*=/,
  "The canvas must not toggle inline visibility on scroll.",
);
assert.match(
  gsapRunner,
  /gsap\.ticker\.fps\(/,
  "The GSAP ticker must be throttled while scrolling.",
);
assert.match(
  scrollPerf,
  /refreshSpots/,
  "The scroll performance plugin must skip the spot refresh while scrolling.",
);
assert.match(
  gjEditor,
  /infCanvasScrollPerf/,
  "The scroll performance plugin must be installed in the editor.",
);

// ---------------------------------------------------------------------------
// 5. ONE WRITER for the cmpRules atom (kills the notifier dot flicker)
// ---------------------------------------------------------------------------
assert.doesNotMatch(
  choicesCode,
  /setCmpRules\(/,
  "Choices must not write the global cmpRules atom (it fought with GJEditor).",
);
assert.match(
  gjEditor,
  /writeCmpRules\(setCmpRules/,
  "GJEditor must write the cmpRules atom through the stable writer.",
);
assert.match(
  setClassHook,
  /writeCmpRules\(setCmpRules/,
  "The class setter must write the cmpRules atom through the stable writer.",
);
assert.match(
  removeMediaHook,
  /writeCmpRules\(setCmpRules/,
  "The media remover must write the cmpRules atom through the stable writer.",
);
assert.match(
  rulesCache,
  /export const writeCmpRules/,
  "The stable cmpRules writer must exist.",
);
assert.match(
  rulesCache,
  /rulesSignature/,
  "The stable cmpRules writer must compare the CONTENT of the rules.",
);

// ---------------------------------------------------------------------------
// 6. The rules cache
// ---------------------------------------------------------------------------
assert.match(
  rulesCache,
  /getCssRuleIndex/,
  "The rules cache must reuse the parsed stylesheet index.",
);
assert.match(
  rulesCache,
  /MAX_COMPONENT_ENTRIES/,
  "The rules cache must keep several components (not a single slot).",
);
assert.match(
  rulesCache,
  /new Map\(\)/,
  "The rules cache must use a Map for the component entries.",
);
assert.match(
  rulesCache,
  /INVALIDATION_EVENTS/,
  "The rules cache must be invalidated when the stylesheet changes.",
);
assert.match(
  functionsFile,
  /export function getCssRuleIndex/,
  "The parsed stylesheet index must be cached by css text.",
);
assert.match(
  functionsFile,
  /export function buildCssRuleIndex/,
  "The stylesheet must be indexed in a single pass.",
);

// ---------------------------------------------------------------------------
// 7. The toolbar must appear immediately
// ---------------------------------------------------------------------------
const initToolbarIndex = functionsFile.indexOf("export function initToolbar");
const initToolbarCode =
  initToolbarIndex >= 0
    ? functionsFile.slice(initToolbarIndex, initToolbarIndex + 6000)
    : "";

assert.ok(
  initToolbarCode,
  "initToolbar must exist in src/helpers/functions.jsx",
);
assert.match(
  initToolbarCode,
  /renderToolbar\(editor\)/,
  "initToolbar must render the toolbar.",
);
const firstRenderIndex = initToolbarCode.indexOf("renderToolbar(editor)");
const chunkIndex = initToolbarCode.indexOf("requestAnimationFrame(runChunk)");
assert.ok(
  firstRenderIndex >= 0 && chunkIndex > firstRenderIndex,
  "The toolbar must be rendered BEFORE the chunked extra tools are built.",
);

// ---------------------------------------------------------------------------
// 8. Leaving a big project
// ---------------------------------------------------------------------------
assert.match(
  thumbnailCode,
  /editor\?\.leaving/,
  "The project thumbnail must not be taken while the user is leaving.",
);
assert.match(
  editorNav,
  /markEditorLeaving\(/,
  "The leave action must notify the plugins before navigating.",
);
assert.match(
  source("src/helpers/editorLeave.js"),
  /inf:leaving/,
  "The leave helper must trigger the leaving event.",
);
assert.match(
  workspaceProjectsCode,
  /refreshTimer/,
  "The workspace must debounce its project list refresh.",
);

// ---------------------------------------------------------------------------
// 9. Switching the selection (with the Classes accordion open)
// ---------------------------------------------------------------------------

// The Classes panel must NOT ask for the rules of the whole subtree: one map
// lookup per class name is enough.
assert.match(
  rulesCache,
  /export const getCachedClassRules/,
  "The rules cache must expose the class lookup.",
);
assert.match(
  choices,
  /getCachedClassRules\(/,
  "The Choices panel must use the class lookup.",
);
assert.doesNotMatch(
  choicesCode,
  /nested:\s*true/,
  "The Choices panel must not walk the whole subtree of the selected element.",
);

// The component rules must not parse a selector for every attribute of every
// descendant any more.
assert.match(
  functionsFile,
  /const addAttributeRules = \(name, value\)/,
  "The component rules must build the attribute target directly.",
);
assert.doesNotMatch(
  functionsCode,
  /addRules\(`\[\$\{key\}/,
  "The component rules must not turn every attribute into a parsed selector.",
);

// The notifier flags must NOT be reset when the effect is cleaned up: that
// made the blue dot on the desktop device icon disappear and re-appear.
assert.doesNotMatch(
  useNotifiersCode,
  /setNotify\(\s*\(old\)\s*=>\s*Object\.fromEntries/,
  "The notifier flags must not be reset to false when the selection changes.",
);
assert.match(
  useNotifiers,
  /notifierSignature/,
  "The notifier state must only be replaced when a flag really changed.",
);
assert.doesNotMatch(
  useNotifiersCode,
  /console\.log\(/,
  "The notifier hook must not log on the selection path.",
);

// The editor header must keep the previous detected media object.
assert.match(
  editorHeader,
  /detectedMediaSignature/,
  "The header must keep the previous detected media object when it did not change.",
);

// The rule state is read by every property input: it must be written
// STABLY on the selection path.
assert.match(
  gjEditor,
  /setRule\(\s*\(prev\)\s*=>/,
  "The rule state must be written with a stable updater on selection.",
);

// The toolbar is an editor UI property: writing it must not fire
// "component:update" (that event dropped the whole rules cache on every
// selection and re-ran the notifier checks).
assert.match(
  initToolbarCode,
  /originalSet\.call\(sle,\s*\{\s*toolbar:\s*\[\.\.\.finalTools\]\s*\},\s*\{\s*silent:\s*true\s*\}\)/,
  "The final toolbar write must be silent.",
);
assert.match(
  functionsFile,
  /builtToolbars/,
  "The toolbar of a component must be reused instead of rebuilt on every selection.",
);

// The selection path must not log.
assert.doesNotMatch(
  styleAsideCode,
  /console\.log\(`From settingGlobalRuleTitle`/,
  "The style panel must not log the rule title on the selection path.",
);
assert.doesNotMatch(
  functionsCode,
  /console\.log\("toolbar items:"/,
  "The toolbar must not log its items on the selection path.",
);

console.log(
  "OK: editor performance contracts verified - hover feedback (blue border + name) is never hidden, outlines stay a single CSS rule, the selection path uses cached rules, the cmpRules atom has a single writer, the toolbar renders immediately, the scroll path does no per-element visibility work and leaving a project does not rasterize the page.",
);
