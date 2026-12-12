# Editor smoothness / select / zoom / device / GSAP fixes

Date: 2026-12-08 (local session)

This note documents the code changes made to fix the reported editor lag/jank
issues. It replaces the earlier draft/follow-up sections that described
intermediate (and now superseded) implementations.

---

## 1) "Choose media" select arrow opened then immediately closed

**Symptom:** pressing the arrow on the media-type (and other) select opened
the menu and it disappeared at the same time.

**Cause (race):** the arrow toggled the menu on `mousedown`, while the input,
the container click handler and the popover outside-click handler also ran
around the same interaction and closed the freshly opened menu.

**Fix (option selection behavior unchanged):**
- `src/components/Editor/Protos/Select.jsx`
  - The arrow is the single toggle authority: `onMouseDown` +
    `preventDefault` + functional `setMenu((prev) => !prev)`.
  - Input/container handlers are open-only, never "toggle closed".
  - `suppressOpenUntilRef` blocks the blur/click sequence from reopening the
    menu during the same gesture.
- `src/components/Editor/Popover.jsx`
  - Outside-click ignores clicks inside the select `targetRef` (not only the
    popover content) and honors `data-ignore-popover`.

**Files:** `src/components/Editor/Protos/Select.jsx`,
`src/components/Editor/Popover.jsx`

---

## 2) Zoom input: typing, live apply, invalid values

**Symptoms:** typing `1` showed `1.00`; zoom only applied on blur/change;
`0` / negative values stayed visible; after typing a zoom, clearing the field
left the canvas on that zoom forever; after typing a zoom, resizing a panel
never re-fitted the canvas.

**Fix — `src/components/Editor/EditorHeader.jsx`:**
- `formatZoom()` rounds to max 2 decimals without forcing trailing zeros
  (`1` -> `1`, `1.5` -> `1.5`, `33.33` -> `33.33`).
- The input is marked `data-zoom-input="true"`; `zoomCallback` ignores
  container zoom updates while the input is focused, so it never overwrites
  what the user is typing.
- **Live zoom:** `onInput` keeps the raw typed text and schedules the zoom
  apply with a 300 ms settle + one `requestAnimationFrame`. The apply is
  deliberately *not* synchronous: every apply re-lays out the canvas, so
  applying on every keystroke (typing `150` would zoom to 1% and 15% first)
  is exactly what made the canvas stutter.
- **Invalid values:** if the typed value is `0`, negative or not a finite
  number, the field is set to `""` (empty string) and the canvas is left
  untouched.
- **Empty field = back to the main zoom:** `restoreMainZoom()` releases the
  manual zoom (`devices.update_zoom` with `{ value: false }`), which makes
  `addDevices` recompute the automatic zoom-to-fit. The canvas returns to the
  main zoom and the input shows that value again (the restored text is
  selected, so the next keystroke replaces it instead of appending).
- `onBlur` / `Enter` cancels the pending apply, commits the value
  immediately, and normalizes the displayed value with `formatZoom()`.
- Initial/sync zoom values with no real value render as `""` instead of `0`.
- A manual zoom is clamped to `1 .. 300` %.

**Manual zoom session — `src/plugins/addDevices.js`:**
- `manuallyZoomed` is a *session*, not a permanent switch:
  - a typed zoom starts the session (`manualZoomBaseWidth` remembers the
    canvas width at that moment),
  - a **real** panel resize ends the session and the automatic zoom-to-fit
    takes over again (the canvas zoom changes again when a panel is
    resized),
  - a resize event caused by our own zoom change is ignored
    (`causedByOurOwnZoom` + a short guard window), so the typed zoom stays,
  - a device switch also ends the session and re-fits the canvas,
  - clearing the input ends the session and re-fits the canvas.

**Related — `src/components/Editor/Protos/IframeControllers.jsx`:**
- The zoom `+` / `-` buttons now reuse the same manual-zoom flag, clamp the
  result to `0.1 .. 3`, and emit a numeric factor (they previously could
  compute negative zoom from an empty `style.zoom`).

**Also:** `mcpRendererBridge.js` zoom setters still write `style.zoom`; they
were left unchanged to avoid changing the MCP contract.

---

## 3) Device switch lag

**Symptom:** switching desktop/tablet/mobile lagged and the canvas felt stuck
until the resize finished.

**Causes and fixes:**

1. **`reorderCss` ran on every device switch** (`EditorHeader.changeDeviceCallback`).
   It serializes the whole stylesheet, runs `csso.minify`, re-parses every
   rule with the GrapesJS CSS parser, `JSON.stringify`s each rule and resets
   the `CssComposer` — synchronously, before paint. Switching a device does
   not change the CSS content.
   - `src/helpers/functions.jsx`: added a cache keyed by the serialized CSS
     (plus the `restructure` flag). When the CSS has not changed, the
     expensive minify/parse/reset work is skipped.
   - Removed `console.log(rules, "rulesCp")`, which printed the entire
     parsed rules array on every call (very expensive with DevTools open).

2. **Motion restart killed every motion on every device switch, even when no
   animation was running.** `addDevices` fetched project data and dispatched
   `killAllGsapMotions` before `restartGSAPMotions`, which then returned
   early because `editor.gsapRunning` was false.
   - `src/plugins/addDevices.js`: the deferred restart now just calls
     `restartGSAPMotions(editor)` (a cheap no-op unless animations are
     running); the redundant project read and kill pass are gone.
   - A device switch resets `manuallyZoomed = false` so the automatic
     zoom-to-fit resumes after a manual zoom.

3. **Hot logs** in the device path were removed
   (`console.log("currentDeviceName", ...)` and `console.log(editor.getDevice())`).

4. **The iframe was made non-interactive for one frame** on every resize/zoom
   (`iframe.style.pointerEvents = "none"`), which blanked the hover outline /
   element badge for that frame: a visible "cut" on every device switch and
   every zoom change.
   - `src/plugins/addDevices.js`: the pointer-events toggle (and the
     useless `will-change: zoom, width`) were removed - the canvas stays
     interactive, and the hover feedback owned by `infOutlineOptimizer` is
     never interrupted. `contain` is back to the original `layout paint`.

**Unchanged:** the zoom-to-fit width/zoom calculation, observer
disconnect/reconnect, startup guard, stale-run guard and desktop-width
handling. The resized width/zoom is still applied immediately on a device
switch; panel resizes stay rAF-throttled and do not kill/restart motions.

**Files:** `src/components/Editor/EditorHeader.jsx`,
`src/helpers/functions.jsx`, `src/plugins/addDevices.js`

---

## 4) "Run All Motions" / "Kill All Motions" lag and frame drops

**Symptom:** pressing Run All / Kill All froze the editor for a moment and
then dropped frames; at one point Run All appeared to do nothing.

**Cause (the freeze was mostly the click path, not GSAP):**
`IframeControllers` Run/Kill handlers synchronously ran `getProjectData()`
and `cleanMotions(...)` including `editor.getWrapper().getInnerHTML(...)`.
`cleanMotions` in `src/helpers/bridge.js` re-parsed **every page's full HTML
for every motion** and `cloneDeep`d all motions **inside** the motion loop.

**Fixes (motion execution logic unchanged):**
- `src/helpers/bridge.js` — `cleanMotions` parses each page **once** into a
  document and reuses it for all motions; the per-motion `cloneDeep` is gone.
- `src/components/Editor/Protos/IframeControllers.jsx` — Run/Kill prep is
  deferred with `requestAnimationFrame` + `setTimeout`, so the click, hover
  and outline paint first.
- `src/plugins/addNewBuiltinCommands.jsx` — `gsap:run-all` / `gsap:kill-all`
  commands are deferred the same way.
- `public/scripts/gsapRuner.dev.js` — restored the proven event flow:
  - `gsapRunAll` dispatches `gsap:run` per motion and the nested
    `gsap:all:run` for its instances, then yields (`requestAnimationFrame`
    + `setTimeout`) before the next motion; the first motion is deferred so
    the click paints first.
  - `gsapKillAll` does the same with `gsap:all:kill` and performs a single
    `ScrollTrigger.refresh(true)` at the end.
  - `gsap:all:run` / `gsap:all:kill` listeners use named wrappers
    (`onAllRun` / `onAllKill`) that defer once, and `clearScript` removes the
    exact wrappers (it previously could not remove them).
  - Interaction guard (`window.parent.gsapRunner`) and `previousMotion`
    behavior are preserved.
- `src/helpers/customEvents.js` dispatch stays synchronous: ordering
  (kill -> run) must not be broken by offloading it.

**File:** `public/scripts/gsapRuner.dev.js` (mirrored to `dist/scripts/`),
`src/helpers/bridge.js`, `src/components/Editor/Protos/IframeControllers.jsx`,
`src/plugins/addNewBuiltinCommands.jsx`

---

## Verification

- `npx vite build --logLevel error` -> exit 0.
- `node --check public/scripts/gsapRuner.dev.js` -> OK.
- `mcp` test `test:editor-select-switch` -> passes.
- `mcp` test `test:editor-zoom` (new: `mcp/test/editor-zoom-contracts.mjs`) ->
  passes. It locks the zoom/device contracts at the source level:
  live-but-coalesced zoom apply, empty string for `0`/negative, clearing the
  field restores the main zoom, a panel resize ends the manual zoom session,
  device switches do not reorder the stylesheet nor kill motions, and the
  GSAP run/kill event flow is intact (a previous pass broke "Run All" by
  replacing it with a direct call).
- The device/GSAP behavior is perceptual; a manual check after a canvas
  reload is still recommended.

## Known limitation (zoom smoothness)

Canvas zoom still uses `container.style.zoom`, which is a **layout**
property: every value change (device fit or manual zoom) forces the canvas
/iframe to re-lay out. The changes above remove the avoidable work
(coalesced typing, no redundant header emits, no redundant CSS reorder /
motion kill), but the remaining per-zoom reflow is inherent to `style.zoom`.

A fully composited zoom requires switching to GrapesJS' native canvas zoom
(`editor.Canvas.setZoom()`, which applies `transform: scale()` and keeps
GrapesJS pointer math correct). That changes how zoom is stored/read across
the header, `addDevices`, the `IframeControllers` buttons and the MCP bridge,
so it was not done silently.

## Notes

- Unrelated worktree changes were not touched; nothing was committed or
  pushed.
- No zoom-to-fit calculation logic and no GSAP motion/timeline logic was
  changed.
