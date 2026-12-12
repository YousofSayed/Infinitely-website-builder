// Builder-owned registry for the live GrapesJS instance.
//
// @grapesjs/react creates the editor but does not publish it globally. MCP
// renderer tools need the exact live instance, so GJEditor registers it here
// when onEditor fires. GrapesJS also keeps its own editors array; that array is
// used as a fallback so an HMR reload or a stale global cannot leave writes
// blocked while a canvas is visibly open.

const EDITOR_KEY = "__GRAPES_EDITOR__";
const LIBRARY_KEY = "__GRAPESJS_LIBRARY__";
const POLL_MS = 50;

function scope() {
  return typeof window !== "undefined" ? window : globalThis;
}

function isEditorLike(value) {
  return Boolean(
    value &&
      typeof value.getHtml === "function" &&
      typeof value.getWrapper === "function" &&
      value.destroyed !== true,
  );
}

function isEditorReady(value) {
  if (!isEditorLike(value) || value.infLoading === true) return false;
  try {
    return Boolean(value.Canvas?.getBody?.());
  } catch {
    return false;
  }
}

function libraryEditors() {
  const current = scope();
  const library = current[LIBRARY_KEY] || current.grapesjs;
  const editors = library?.editors;
  return Array.isArray(editors) ? editors : [];
}

/** Register the live editor created by GJEditor. */
export function registerGrapesEditorForMcp(editor, library) {
  const current = scope();
  if (isEditorLike(editor)) current[EDITOR_KEY] = editor;
  if (library && Array.isArray(library.editors)) current[LIBRARY_KEY] = library;
  return isEditorLike(editor);
}

/** Clear only the registered editor, never an unrelated newer instance. */
export function clearGrapesEditorForMcp(editor) {
  const current = scope();
  if (!editor || current[EDITOR_KEY] === editor) current[EDITOR_KEY] = null;
}

/** Return a live editor even if its canvas is still loading (for diagnostics). */
export function getGrapesEditorCandidateForMcp() {
  const current = scope();
  const direct = current[EDITOR_KEY];
  if (isEditorLike(direct)) return direct;

  const editors = libraryEditors();
  for (let index = editors.length - 1; index >= 0; index -= 1) {
    if (isEditorLike(editors[index])) return editors[index];
  }
  return null;
}

/** Return the live editor only when its canvas is mounted and not loading. */
export function getGrapesEditorForMcp() {
  const current = scope();
  const direct = current[EDITOR_KEY];
  if (isEditorReady(direct)) return direct;

  const editors = libraryEditors();
  for (let index = editors.length - 1; index >= 0; index -= 1) {
    const candidate = editors[index];
    if (isEditorReady(candidate)) {
      if (current[EDITOR_KEY] !== candidate) current[EDITOR_KEY] = candidate;
      return candidate;
    }
  }
  return null;
}

export function isGrapesEditorReadyForMcp(editor = getGrapesEditorForMcp()) {
  return isEditorReady(editor);
}

/** Wait until the editor canvas can safely receive page-source writes. */
export async function waitForGrapesEditorForMcp(waitMs = 8000) {
  const timeout = Math.max(0, Number(waitMs) || 0);
  const started = Date.now();
  do {
    const editor = getGrapesEditorForMcp();
    if (editor) return editor;
    if (!timeout) break;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  } while (Date.now() - started < timeout);
  return null;
}
