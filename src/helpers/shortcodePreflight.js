import { getCanvasAssetKey, inlineScriptKey } from "@/helpers/canvasAssets";

/**
 * Shared handshake between the shortcode renderer and the canvas footer pass.
 *
 * The complete WordPress response contains the exact asset set and order for
 * the rendered shortcode. The footer endpoint is only a partial copy, so the
 * footer pass defers every asset that also exists in the complete response and
 * lets the renderer run that response in its original order. Nothing here is
 * tied to a particular plugin, script handle, or framework.
 */

const PREFLIGHT_PROMISE = "infShortcodePreflightReady";
const PREFLIGHT_RESOLVE = "infShortcodePreflightResolve";
const SCRIPTS_DONE_PROMISE = "infShortcodeScriptsDone";
const SCRIPTS_DONE_RESOLVE = "infShortcodeScriptsDoneResolve";
const SHORTCODE_SCRIPT_KEYS = "infShortcodeScriptKeys";

export function resetShortcodePreflight(editor) {
  if (!editor) return;

  delete editor[PREFLIGHT_PROMISE];
  delete editor[PREFLIGHT_RESOLVE];
  delete editor[SCRIPTS_DONE_PROMISE];
  delete editor[SCRIPTS_DONE_RESOLVE];
  editor[SHORTCODE_SCRIPT_KEYS] = new Set();
}

export function ensureShortcodePreflight(editor) {
  if (!editor || editor[PREFLIGHT_PROMISE]) return;

  let resolve;
  let scriptsDone;

  editor[PREFLIGHT_PROMISE] = new Promise((done) => {
    resolve = done;
  });
  editor[PREFLIGHT_RESOLVE] = resolve;

  editor[SCRIPTS_DONE_PROMISE] = new Promise((done) => {
    scriptsDone = done;
  });
  editor[SCRIPTS_DONE_RESOLVE] = scriptsDone;

  if (!(editor[SHORTCODE_SCRIPT_KEYS] instanceof Set)) {
    editor[SHORTCODE_SCRIPT_KEYS] = new Set();
  }
}

/**
 * Publish every script from the complete render so the footer pass can defer
 * its partial copies. URL-based keys ignore `ver=` cache busters, which lets
 * the two passes recognize the same asset.
 */
export function recordShortcodeScripts(editor, sourceDoc) {
  if (!editor) return;

  ensureShortcodePreflight(editor);

  const keys = editor[SHORTCODE_SCRIPT_KEYS];

  sourceDoc?.querySelectorAll?.("script")?.forEach((script) => {
    const src = script.getAttribute?.("src");
    const key = src
      ? getCanvasAssetKey("scripts", script)
      : inlineScriptKey(script.textContent || "");

    if (key) keys.add(key);
  });
}

export function finishShortcodePreflight(editor) {
  const resolve = editor?.[PREFLIGHT_RESOLVE];

  if (typeof resolve !== "function") return;

  editor[PREFLIGHT_RESOLVE] = null;
  resolve();
}

/**
 * Signal that the complete shortcode script set has finished executing. The
 * footer pass waits for this before appending scripts that only exist in the
 * header/footer response, so dependent plugins (for example jQuery UI modules)
 * never run before their core library.
 */
export function finishShortcodeScripts(editor) {
  const resolve = editor?.[SCRIPTS_DONE_RESOLVE];

  if (typeof resolve !== "function") return;

  editor[SCRIPTS_DONE_RESOLVE] = null;
  resolve();
}

export async function waitForShortcodeScripts(editor, timeout = 120000) {
  const ready = editor?.[SCRIPTS_DONE_PROMISE];

  if (!ready) return false;

  await Promise.race([
    ready,
    new Promise((resolve) => setTimeout(resolve, timeout)),
  ]);

  return true;
}

/**
 * Wait until a shortcode renderer has created its handshake. The footer pass
 * can start before the renderer mounts, so this closes that race without
 * hard-coding any third-party asset.
 */
export async function waitForShortcodePreflightStart(editor, timeout = 120000) {
  if (!editor) return false;

  const startedAt = Date.now();

  while (Date.now() - startedAt < timeout) {
    if (editor[PREFLIGHT_PROMISE]) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return false;
}

/**
 * Wait briefly for a shortcode response to publish its asset set. Returns
 * false immediately when no shortcode is present, so ordinary pages are never
 * delayed.
 */
export async function waitForShortcodePreflight(editor, timeout = 120000) {
  const ready = editor?.[PREFLIGHT_PROMISE];

  if (!ready) return false;

  await Promise.race([
    ready,
    new Promise((resolve) => setTimeout(resolve, timeout)),
  ]);

  return true;
}

export function getShortcodeScriptKeys(editor) {
  return editor?.[SHORTCODE_SCRIPT_KEYS] || new Set();
}
