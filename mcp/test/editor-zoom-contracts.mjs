// Regression: canvas zoom / device switch contracts.
//
// These are SOURCE-level contracts. The editor regressed in these ways:
//
// 1. ZOOM INPUT: the typed value was overwritten by the container zoom sync,
//    `0` / negative values were shown as numbers, the zoom was only applied
//    on blur, and clearing the field left the canvas on the manual zoom
//    forever (the automatic zoom-to-fit never came back).
// 2. ZOOM COST: every apply re-lays out the canvas, so applying on every
//    keystroke (typing "150" -> 1% -> 15% -> 150%) made the canvas stutter.
//    The apply must be coalesced into one frame.
// 3. DEVICE SWITCH: the whole stylesheet was serialized + minified + parsed
//    + reset on every device selection, the parsed rules were logged, and
//    every motion was killed (plus a project read) even when no animation
//    was running.
// 4. GSAP RUN/KILL: a previous pass replaced the original event flow with a
//    direct call, which made "Run All" do nothing. The original dispatch
//    semantics must stay.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const editorHeader = source("src/components/Editor/EditorHeader.jsx");
const addDevices = source("src/plugins/addDevices.js");
const functionsFile = source("src/helpers/functions.jsx");
const gsapRunner = source("public/scripts/gsapRuner.dev.js");

const editorHeaderCode = stripComments(editorHeader);
const addDevicesCode = stripComments(addDevices);
const functionsCode = stripComments(functionsFile);
const gsapRunnerCode = stripComments(gsapRunner);

// Extract the block that starts at `marker` (first `{` after it) using
// brace matching, so a check can look at one handler in isolation.
const blockAfter = (code, marker, after = 0) => {
  const index = code.indexOf(marker, after);
  assert.ok(index >= 0, `marker not found: ${marker}`);
  const start = code.indexOf("{", index);
  assert.ok(start >= 0, `no block after: ${marker}`);
  let depth = 0;
  for (let i = start; i < code.length; i += 1) {
    const char = code[i];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return code.slice(index, i + 1);
    }
  }
  throw new Error(`unbalanced block: ${marker}`);
};

// ---------------------------------------------------------------------------
// 1. Zoom input behaviour
// ---------------------------------------------------------------------------
// The JSX marker is the last occurrence (the helper query is the first one).
const zoomInputMarkerIndex = editorHeaderCode.lastIndexOf('data-zoom-input="true"');
assert.ok(
  zoomInputMarkerIndex >= 0,
  "The zoom input must be marked with data-zoom-input.",
);
const zoomInputHandler = blockAfter(
  editorHeaderCode,
  "onInput={(ev) => {",
  zoomInputMarkerIndex,
);
const zoomBlurHandler = blockAfter(
  editorHeaderCode,
  "onBlur={(ev) => {",
  zoomInputMarkerIndex,
);
const formatZoomBlock = blockAfter(editorHeaderCode, "const formatZoom = (value) => {");
// The marker must not depend on the exact function shape (the helper may be
// a plain function or a `useCallback`), only on its name.
const applyZoomBlock = blockAfter(editorHeaderCode, "const applyZoomValue = ");
const scheduleZoomBlock = blockAfter(editorHeaderCode, "const scheduleZoomApply = (raw) => {");
const restoreZoomBlock = blockAfter(editorHeaderCode, "const restoreMainZoom = () => {");

// The typed value must not be rewritten while the field has focus.
assert.match(
  editorHeader,
  /data-zoom-input="true"/,
  "The zoom input must be marked so the container zoom sync cannot overwrite it.",
);
assert.match(
  editorHeaderCode,
  /activeElement\?\.dataset\?\.zoomInput\s*===\s*"true"/,
  "The zoom sync must be ignored while the zoom input is focused.",
);

// `1` must stay `1` (no forced trailing zeros).
assert.doesNotMatch(
  formatZoomBlock,
  /toFixed/,
  "The zoom display must not force trailing zeros.",
);

// 0 / negative / not a number -> empty string, canvas untouched.
assert.match(
  zoomInputHandler,
  /num\s*<=\s*0/,
  "The zoom input must treat 0 and negative values as invalid.",
);
assert.match(
  zoomInputHandler,
  /setZoomValue\(""\)/,
  "The zoom input must show an empty string for an invalid value.",
);

// The zoom must be applied live, but coalesced (never once per keystroke).
assert.match(
  zoomInputHandler,
  /scheduleZoomApply\(raw\)/,
  "The zoom input must apply the typed value live.",
);
assert.doesNotMatch(
  zoomInputHandler,
  /applyZoomValue\(/,
  "The zoom input must not apply the zoom synchronously on every keystroke.",
);
assert.match(
  scheduleZoomBlock,
  /setTimeout\(/,
  "The live zoom apply must be debounced.",
);
assert.match(
  scheduleZoomBlock,
  /requestAnimationFrame\(/,
  "The live zoom apply must run on a frame.",
);

// Clearing the field must restore the automatic zoom (canvas + input).
assert.match(
  restoreZoomBlock,
  /devices\.update_zoom/,
  "Clearing the zoom must ask the zoom-to-fit owner to restore the main zoom.",
);
assert.match(
  restoreZoomBlock,
  /value:\s*false/,
  "Clearing the zoom must release the manual zoom.",
);
assert.match(
  zoomInputHandler,
  /if\s*\(\s*!raw\s*\)/,
  "An emptied zoom field must be handled explicitly.",
);
assert.match(
  zoomInputHandler,
  /restoreMainZoom\(\)/,
  "An emptied zoom field must restore the main zoom.",
);
assert.match(
  zoomBlurHandler,
  /restoreMainZoom\(\)/,
  "Leaving an empty zoom field must restore the main zoom.",
);

// A manual zoom must be clamped and must be marked as manual.
assert.match(
  applyZoomBlock,
  /devices\.update_zoom/,
  "A manual zoom must be marked so the zoom-to-fit does not fight it.",
);
assert.match(
  applyZoomBlock,
  /Math\.min\(\s*300/,
  "A manual zoom must be clamped to a sane range.",
);

// ---------------------------------------------------------------------------
// 2. The zoom-to-fit owner (addDevices)
// ---------------------------------------------------------------------------
assert.match(
  addDevicesCode,
  /devices\.update_zoom/,
  "The zoom-to-fit must listen to the manual zoom flag.",
);
assert.match(
  addDevicesCode,
  /manuallyZoomed\s*=\s*false/,
  "The manual zoom must be released when the automatic zoom takes over.",
);
assert.match(
  addDevicesCode,
  /zoomToFit\(\)/,
  "Releasing the manual zoom must recompute the zoom-to-fit.",
);

// A panel resize must end the manual zoom session (the canvas goes back to
// the automatic zoom), but a resize caused by our own zoom must not.
const observerBlock = blockAfter(
  addDevicesCode,
  "editorObserver = new ResizeObserver((entries) => {",
);
assert.match(
  observerBlock,
  /manuallyZoomed\s*=\s*false/,
  "A real panel resize must release the manual zoom.",
);
assert.match(
  observerBlock,
  /causedByOurOwnZoom/,
  "The resize observer must ignore the resize caused by our own zoom.",
);

// The device switch must not kill every motion (and read the project) when
// no animation is running: `restartGSAPMotions` is a no-op in that case.
assert.doesNotMatch(
  addDevicesCode,
  /killAllGsapMotions/,
  "The zoom-to-fit must not dispatch a kill pass on device switch / resize.",
);
assert.doesNotMatch(
  addDevicesCode,
  /getProjectData\(/,
  "The zoom-to-fit must not read the project data on device switch / resize.",
);
assert.match(
  addDevicesCode,
  /restartGSAPMotions\(editor\)/,
  "The zoom-to-fit must still restart the motions on a device switch.",
);

// ---------------------------------------------------------------------------
// 3. Stylesheet reorder (device switch)
// ---------------------------------------------------------------------------
const reorderCssBlock = blockAfter(functionsCode, "export function reorderCss(");
assert.match(
  reorderCssBlock,
  /__lastReorderCssKey/,
  "reorderCss must be cached: switching a device does not change the CSS.",
);
assert.doesNotMatch(
  functionsCode,
  /console\.log\(rules/,
  "reorderCss must not log the parsed rules.",
);
assert.doesNotMatch(
  functionsCode,
  /console\.log\(\s*"parsed anim state/,
  "The motion restart must not log on the device switch path.",
);

// The header must not reorder the stylesheet when the device is selected.
const changeDeviceBlock = blockAfter(
  editorHeaderCode,
  "const changeDeviceCallback = () => {",
);
assert.doesNotMatch(
  changeDeviceBlock,
  /reorderCss\(/,
  "Selecting a device must not serialize + minify + parse the whole stylesheet.",
);
assert.match(
  editorHeaderCode,
  /devicesChangedCallback/,
  "The stylesheet reorder must run when the device list changes, not on every switch.",
);

// ---------------------------------------------------------------------------
// 4. GSAP run / kill semantics (a previous pass broke "Run All")
// ---------------------------------------------------------------------------
const runAllBlock = blockAfter(gsapRunnerCode, "async function gsapRunAll(ev) {");
const killAllBlock = blockAfter(gsapRunnerCode, "async function gsapKillAll(ev) {");

assert.match(
  runAllBlock,
  /"gsap:run"/,
  "Run All must dispatch the per-motion run event.",
);
assert.match(
  runAllBlock,
  /"gsap:all:run"/,
  "Run All must dispatch the instance motions.",
);
assert.match(
  killAllBlock,
  /"gsap:all:kill"/,
  "Kill All must dispatch the instance motions.",
);
assert.match(
  killAllBlock,
  /ScrollTrigger\.refresh\(true\)/,
  "Kill All must refresh ScrollTrigger once at the end.",
);
assert.equal(
  (killAllBlock.match(/ScrollTrigger\.refresh\(true\)/g) || []).length,
  1,
  "Kill All must not refresh ScrollTrigger per motion.",
);
assert.match(
  gsapRunnerCode,
  /requestAnimationFrame/,
  "The runner must yield between motions so the editor can paint.",
);

console.log(
  "OK: zoom/device contracts verified - the zoom input is live but coalesced, 0/negative shows an empty string, clearing it restores the main zoom, a panel resize ends the manual zoom, device switches do not reorder the stylesheet or kill motions, and the GSAP run/kill event flow is intact.",
);
