// The ONLY place that talks to window.electron.claim().
//
// window.electron is read-only (contextBridge) and cannot be removed or set to null,
// so the preload leaves a harmless stub there { isDesktop, version, reloadApp, claim }.
// claim() hands out the full API once per page load. This module claims it at load and
// keeps it in module scope, where iframe scripts cannot reach it.
//
// Everything else must `import { electronApi } from "@/utils/electronApi"`.
// Never call window.electron.claim() anywhere else: the second caller gets null.

function claimElectronApi() {
  // Web Worker or SSR.
  if (typeof window === "undefined") return null;

  // Vite HMR can re-evaluate this module, but claim() only works once per page load.
  const hot = import.meta.hot;
  if (hot?.data?.electronApi) return hot.data.electronApi;

  const isElectron = typeof navigator !== "undefined" && /Electron\//.test(navigator.userAgent);
  const bridge = window.electron;

  if (!bridge) {
    if (isElectron) {
      console.error(
        "[electronApi] window.electron is missing. The preload did not expose it " +
          "(untrusted origin, or the desktop app was not restarted after updating preload.cjs).",
      );
    }
    return null; // plain web build
  }

  if (typeof bridge.claim !== "function") {
    console.error("[electronApi] Outdated preload: window.electron.claim is missing. Restart the desktop app.");
    return null;
  }

  let api = null;
  try {
    api = bridge.claim() ?? null;
  } catch (error) {
    console.error("[electronApi] claim() threw:", error);
  }

  if (!api) {
    console.error(
      "[electronApi] claim() returned null: the API was already claimed. " +
        "Only src/utils/electronApi.js may call window.electron.claim().",
    );
  }

  if (hot) hot.data.electronApi = api;
  return api;
}

/**
 * @type {import("@/electron").ElectronApi | null}
 */
export const electronApi = claimElectronApi();

export const hasElectronApi = () => electronApi !== null;
