import { waitForStoreEnd } from "@/helpers/editorLoad";

/**
 * Leaving a big project must be INSTANT.
 *
 * The editor teardown (GrapesJS `destroy()`) is O(page): it detaches every
 * component view and empties the canvas container. When it runs in the same
 * task as the navigation it delays the first paint of the workspace, and the
 * delay grows with the size of the page.
 *
 * This module keeps that heavy work off the critical path:
 *  - `markEditorLeaving()` flags the editor so the plugins skip their
 *    background work (thumbnail rasterization, motion re-runs, ...) and
 *    captures the project/page the pending save has to target.
 *  - `installLeaveSafeDestroy()` patches `editor.destroy()` so the real
 *    teardown waits until the browser painted the next route.
 *  - The teardown is preceded by a deferred save of the unsaved changes.
 *    The save is bound to the project captured before the navigation, so it
 *    can never write into the project that is opened next.
 */

/**
 * @typedef {Object} LeaveState
 * @property {number|null} projectId
 * @property {string|null} pageName
 * @property {Promise<any>|null} savePromise
 * @property {boolean} destroyed
 * @property {((...args:any[]) => any)|null} originalDestroy
 * @property {any[]} destroyArgs
 */

/** @type {WeakMap<any, LeaveState>} */
const leaveStates = new WeakMap();

/**
 * Project the live editor is bound to. It is refreshed every time an editor
 * is created, so a deferred save can detect that another project took over.
 * @type {number|null}
 */
let activeProjectId = null;

/**
 * @param {number|string|null|undefined} projectId
 */
export function setActiveEditorProjectId(projectId) {
  activeProjectId = projectId ? +projectId : null;
}

/**
 * @returns {number|null}
 */
export function getActiveEditorProjectId() {
  return activeProjectId;
}

/**
 * @param {any} editor
 * @returns {LeaveState}
 */
const getLeaveState = (editor) => {
  let state = leaveStates.get(editor);

  if (!state) {
    state = {
      projectId: null,
      pageName: null,
      savePromise: null,
      destroyed: false,
      originalDestroy: null,
      destroyArgs: [],
    };
    leaveStates.set(editor, state);
  }

  return state;
};

/**
 * Runs the callback once the browser had the chance to paint the next route.
 *
 * The requestAnimationFrame callback runs right BEFORE the paint, the
 * setTimeout task runs in a later task - so the new route is on screen
 * before any heavy work starts.
 *
 * @param {() => void} callback
 */
export function scheduleAfterPaint(callback) {
  const run = () => setTimeout(callback, 0);

  if (typeof window !== "undefined" && window.requestAnimationFrame) {
    window.requestAnimationFrame(run);
    return;
  }

  setTimeout(callback, 0);
}

/**
 * Flags the editor as "leaving" and captures the target of the deferred save.
 *
 * @param {any} editor
 * @param {{projectId?:number|null, pageName?:string|null}} [target]
 * @returns {LeaveState|null}
 */
export function markEditorLeaving(editor, target = {}) {
  if (!editor) return null;

  const state = getLeaveState(editor);

  state.projectId = target.projectId ?? editor.infProjectId ?? null;
  state.pageName = target.pageName ?? editor.infPageName ?? null;

  // The storage plugins read these to save into the project we are leaving
  // and not into the project that is opened next.
  editor.infLeaveProjectId = state.projectId;
  editor.infLeavePageName = state.pageName;
  editor.infLeaveSave = true;

  editor.leaving = true;
  editor.trigger?.("inf:leaving");

  // Safety net: if the editor is never unmounted (the route did not change),
  // the pending changes are still saved - just later, in the background.
  setTimeout(() => {
    void finalizeEditorLeave(editor);
  }, 3000);

  return state;
}

/**
 * Patches `editor.destroy()` so the O(page) GrapesJS teardown does not block
 * the navigation. The real teardown runs after the next route was painted
 * and after the pending save was written.
 *
 * @param {any} editor
 */
export function installLeaveSafeDestroy(editor) {
  if (!editor || editor.__infLeaveSafeDestroy) return;
  editor.__infLeaveSafeDestroy = true;

  const originalDestroy = editor.destroy.bind(editor);

  editor.destroy = (...args) => {
    if (!editor.leaving) return originalDestroy(...args);

    const state = getLeaveState(editor);
    state.originalDestroy = originalDestroy;
    state.destroyArgs = args;

    scheduleAfterPaint(() => {
      void finalizeEditorLeave(editor);
    });

    return undefined;
  };
}

/**
 * @param {any} editor
 */
async function finalizeEditorLeave(editor) {
  const state = getLeaveState(editor);

  await runLeaveSave(editor);

  if (state.destroyed || !state.originalDestroy) return;
  state.destroyed = true;

  try {
    state.originalDestroy(...state.destroyArgs);
  } catch (error) {
    console.error("[Infinitely] editor teardown failed", error);
  } finally {
    editor.__infLeaveDestroyed = true;
  }
}

/**
 * Saves the changes that are still pending when the user leaves. It runs
 * AFTER the navigation, it never blocks the UI and it is bound to the
 * project captured before the navigation.
 *
 * @param {any} editor
 * @returns {Promise<any>}
 */
function runLeaveSave(editor) {
  const state = getLeaveState(editor);

  if (!state.savePromise) {
    state.savePromise = doLeaveSave(editor, state).catch((error) => {
      console.error("[Infinitely] deferred leave save failed", error);
    });
  }

  return state.savePromise;
}

/**
 * @param {any} editor
 * @param {LeaveState} state
 */
async function doLeaveSave(editor, state) {
  // A destroyed editor has no canvas left: saving it would write an empty
  // page over the project.
  if (editor.__infLeaveDestroyed || editor.getModel?.()?.destroyed) return;

  const projectId = state.projectId;
  const active = getActiveEditorProjectId();

  // Another project is already open: writing now would corrupt ITS data.
  if (projectId && active && active !== projectId) {
    console.warn(
      `[Infinitely] deferred save skipped: project ${projectId} is not the active project (${active})`,
    );
    return;
  }

  const dirty = (editor.getDirtyCount?.() || 0) > 0;
  const running = editor.infStoreRunning === true;

  if (!dirty && !running && !editor.infStore) return;

  // A save that is already running must not be started twice.
  if (running) {
    await waitForStoreEnd(editor, { timeoutMs: 20000 });
    return;
  }

  // Take over the pending (debounced) save: calling store() again clears the
  // scheduled timeout and writes the current canvas state right away.
  editor.infLeaveStoreActive = true;
  const previousForceStore = editor.infForceStore;
  editor.infForceStore = true;

  try {
    await editor.store();

    if (!editor.infStore) {
      // The store was skipped by a transient guard (loading / wrapper class
      // update): give it a tick and try once more.
      await new Promise((resolve) => setTimeout(resolve, 60));
      await editor.store();
    }

    await waitForStoreEnd(editor, { timeoutMs: 20000 });
  } finally {
    editor.infLeaveStoreActive = false;
    editor.infForceStore = previousForceStore;
  }
}
