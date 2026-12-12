const { contextBridge, ipcRenderer } = require("electron");

const TRUSTED_ORIGINS = new Set([
  "https://infinitely.pages.dev",
  "https://localhost:5173",
  "http://localhost:5173",
]);

const isMainFrame = window.top === window.self;

// Preload runs before navigation completes, so window.location.origin can still
// be "null"/about:blank here. Origin must be checked when claim() is called,
// which is after the real app URL has committed.
function currentOriginTrusted() {
  try {
    return TRUSTED_ORIGINS.has(new URL(window.location.href).origin);
  } catch {
    return false;
  }
}

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
const send = (channel, ...args) => ipcRenderer.send(channel, ...args);

ipcRenderer.send("mcp:diag", {
  stage: "preload",
  href: window.location.href,
  origin: window.location.origin,
  isMainFrame: window.top === window.self,
});

// Electron wraps thrown IPC errors with "Error invoking remote method ...".
// Deploy errors should read like provider messages, not Electron internals.
const deployInvoke = async (channel, ...args) => {
  try {
    return await invoke(channel, ...args);
  } catch (error) {
    const raw = String(error?.message || "Deployment failed");
    const match = raw.match(
      /Error invoking remote method ['"][^'"]+['"]:\s*(?:Error:\s*)?([\s\S]*)$/,
    );
    throw new Error(match ? match[1] : raw);
  }
};

const createListener = (channel, callback, hasData = true) => {
  if (!isMainFrame) return () => {};
  const listener = hasData ? (_, data) => callback(data) : () => callback();
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

const electronUpdater = {
  check: () => invoke("update:check"),
  download: () => invoke("update:download"),
  install: () => invoke("update:install"),
  onChecking: (cb) => createListener("update:checking", cb, false),
  onAvailable: (cb) => createListener("update:available", cb),
  onNotAvailable: (cb) => createListener("update:not-available", cb),
  onProgress: (cb) => createListener("update:progress", cb),
  onDownloaded: (cb) => createListener("update:downloaded", cb),
  onError: (cb) => createListener("update:error", cb),
};

let dropboxOAuthCallback = null;

const dropbox = {
  openAuth: (authUrl) => invoke("dropbox:open-auth", authUrl),
  onOAuthCallback: (callback) => {
    if (!isMainFrame) return () => {};

    if (dropboxOAuthCallback) {
      ipcRenderer.removeListener("dropbox:oauth-callback", dropboxOAuthCallback);
      dropboxOAuthCallback = null;
    }

    dropboxOAuthCallback = (_event, callbackUrl) => callback(callbackUrl);
    ipcRenderer.on("dropbox:oauth-callback", dropboxOAuthCallback);

    return () => {
      if (dropboxOAuthCallback) {
        ipcRenderer.removeListener("dropbox:oauth-callback", dropboxOAuthCallback);
        dropboxOAuthCallback = null;
      }
    };
  },
};

// The renderer never receives the license key or the instance id.
// It can only ask the main process to act and gets back a sanitized summary.
const license = {
  status: () => invoke("license:status"),
  activate: (key) => invoke("license:activate", key),
  validate: () => invoke("license:validate"),
  deactivate: () => invoke("license:deactivate"),
};

// AI. Keys are never returned to the renderer; only set / delete / status (last 4 chars).
// chat() returns the final result as a Promise (a bare Promise return value is proxied by
// contextBridge; one nested inside an object would be dropped). Cancel with ai.abort(requestId).
const ai = {
  keys: {
    status: () => invoke("ai:keys:status"),
    set: (provider, payload) => invoke("ai:keys:set", provider, payload),
    remove: (provider) => invoke("ai:keys:delete", provider),
  },
  skills: {
    list: () => invoke("ai:skills:list"),
    get: (name) => invoke("ai:skills:get", name),
    save: (spec) => invoke("ai:skills:save", spec),
    import: (text, fileName) => invoke("ai:skills:import", text, fileName),
    remove: (name) => invoke("ai:skills:remove", name),
    setEnabled: (name, enabled) => invoke("ai:skills:enable", name, enabled),
  },
  models: {
    list: (provider) => invoke("ai:models", provider),
    available: (provider) => invoke("ai:models:available", provider),
  },
  web: {
    search: (params) => invoke("ai:web:search", params),
    fetch: (params) => invoke("ai:web:fetch", params),
  },
  chat: (params, onEvent) => {
    const requestId = params?.requestId;
    const listener = (_event, message) => {
      if (message?.requestId === requestId && typeof onEvent === "function") onEvent(message.event);
    };
    ipcRenderer.on("ai:event", listener);
    return invoke("ai:chat", params).finally(() => ipcRenderer.removeListener("ai:event", listener));
  },
  abort: (requestId) => send("ai:abort", requestId),
};

// AI device tools. Commands, file writes and the workspace boundary all stay
// in the main process; the renderer only receives sanitized results.
const devtools = {
  status: () => invoke("devtools:status"),
  chooseWorkspace: () => invoke("devtools:choose-workspace"),
  runCommand: (payload) => invoke("devtools:run-command", payload),
  writeFiles: (payload) => invoke("devtools:write-files", payload),
  deleteFiles: (payload) => invoke("devtools:delete-files", payload),
  abort: (requestId) => send("devtools:abort", requestId),
  onOutput: (cb) => createListener("devtools:output", cb),
};

// Deploy. Tokens stay encrypted in the main process and are never written to
// renderer storage. `reveal` is explicit so the setup field can show a saved token.
const deploy = {
  credentials: {
    status: () => deployInvoke("deploy:credentials:status"),
    reveal: (provider) => deployInvoke("deploy:credentials:reveal", provider),
    set: (provider, values) =>
      deployInvoke("deploy:credentials:set", provider, values),
    clear: (provider) => deployInvoke("deploy:credentials:clear", provider),
  },
  // Durable address book of deployed websites. The main process owns the file;
  // these calls only move plain, sanitized URL metadata to the renderer.
  sites: {
    list: (payload) => deployInvoke("deploy:sites:list", payload),
    add: (payload) => deployInvoke("deploy:sites:add", payload),
    sync: (payload) => deployInvoke("deploy:sites:sync", payload),
    remove: (payload) => deployInvoke("deploy:sites:remove", payload),
    clear: (payload) => deployInvoke("deploy:sites:clear", payload),
    adoptLegacy: (payload) => deployInvoke("deploy:sites:adopt-legacy", payload),
  },
  netlify: (payload) => deployInvoke("deploy:netlify", payload),
  netlifyStatus: () => deployInvoke("deploy:netlify:status"),
  cloudflare: (payload) => deployInvoke("deploy:cloudflare", payload),
  cloudflareAccounts: (payload) =>
    deployInvoke("deploy:cloudflare:accounts", payload),
  cloudflareCheck: (payload) => deployInvoke("deploy:cloudflare:check", payload),
  githubIdentity: (payload) => deployInvoke("deploy:github:identity", payload),
  githubCheck: (payload) => deployInvoke("deploy:github:check", payload),
  githubHistory: (payload) => deployInvoke("deploy:github:history", payload),
  github: (payload) => deployInvoke("deploy:github", payload),
  saveFolder: (payload) => deployInvoke("deploy:save-folder", payload),
  onProgress: (cb) => createListener("deploy:progress", cb),
};

// Local WordPress REST requests are proxied through the main process when the
// editor is served over HTTPS. The main process only accepts local dev hosts.
const wp = {
  request: (payload) => invoke("wp:fetch", payload),
};

// Renderer-backed MCP operations are only available through the claimed API.
// window.electron (the public stub) never exposes them.
const mcpRenderer = {
  registerRenderer: async (payload) => {
    try {
      const result = await invoke("mcp:renderer:register", payload);
      ipcRenderer.send("mcp:diag", { stage: "register", ok: true, result });
      return result;
    } catch (error) {
      ipcRenderer.send("mcp:diag", {
        stage: "register",
        ok: false,
        error: String(error?.message || error),
      });
      throw error;
    }
  },
  onRendererRequest: (handler) =>
    createListener(
      "mcp:renderer:request",
      typeof handler === "function" ? handler : () => {},
    ),
  onRendererCancel: (handler) =>
    createListener(
      "mcp:renderer:cancel",
      typeof handler === "function" ? handler : () => {},
    ),
  // Main asks every renderer to re-register after a reload/sleep dropped the
  // bridge registration. This channel carries no data and is never exposed on
  // the public window.electron stub.
  onReconnectRequest: (handler) =>
    createListener(
      "mcp:renderer:reconnect",
      typeof handler === "function" ? handler : () => {},
      false,
    ),
  sendRendererResult: (payload) => send("mcp:renderer:result", payload),
  sendRendererEvent: (payload) => send("mcp:renderer:event", payload),
};

const mcp = {
  status: () => invoke("mcp:status"),
  start: (activeProject) => invoke("mcp:start", activeProject),
  restart: (activeProject) => invoke("mcp:restart", activeProject),
  stop: () => invoke("mcp:stop"),
  copyLink: () => invoke("mcp:copy-link"),
  copyPublicLink: () => invoke("mcp:copy-public-link"),
  copyPermanentLink: () => invoke("mcp:copy-permanent-link"),
  copyQuickPublicLink: () => invoke("mcp:copy-quick-public-link"),
  copyLocalHttpsLink: () => invoke("mcp:copy-local-https-link"),
  copyLocalHttpsCertificate: () => invoke("mcp:copy-local-https-certificate"),
  fixedLinkStatus: () => invoke("mcp:fixed-link-status"),
  setFixedLinkToken: (token) => invoke("mcp:fixed-link-set-token", token),
  clearFixedLinkToken: () => invoke("mcp:fixed-link-clear-token"),
  rotateLinkToken: () => invoke("mcp:link-token-rotate"),
  shareStatus: () => invoke("mcp:share-status"),
  shareLink: (activeProject) => invoke("mcp:share-link", activeProject),
  shareStop: () => invoke("mcp:share-stop"),
  shareCopy: () => invoke("mcp:share-copy"),
  shareRefresh: (payload) =>
    send("mcp:share-refresh", {
      id: payload?.id ?? payload?.projectId ?? payload?.projectID ?? null,
      app_type: payload?.app_type ?? payload?.appType ?? "normal",
    }),
  renderer: mcpRenderer,
};

// MCP agent testing environment: sandboxed viewer windows for built pages.
// No preload and no node inside those windows - the agent only gets console
// logs, DOM queries, eval, screenshots and resize through these channels.
const testWindow = {
  open: (payload) => invoke("test:window:open", payload),
  list: () => invoke("test:window:list"),
  console: (payload) => invoke("test:window:console", payload),
  eval: (payload) => invoke("test:window:eval", payload),
  dom: (payload) => invoke("test:window:dom", payload),
  screenshot: (payload) => invoke("test:window:screenshot", payload),
  resize: (payload) => invoke("test:window:resize", payload),
  close: (payload) => invoke("test:window:close", payload),
};

const api = {
  isDesktop: true,
  electronUpdater,
  helloDesktop(name) {
    return `Hello ${name}`;
  },
  minimize: () => send("window:minimize"),
  maximize: () => send("window:maximize"),
  close: () => send("window:close"),
  reloadApp: () => send("reload-electron-app"),
  dropbox,
  license,
  ai,
  devtools,
  deploy,
  wp,
  mcp,
  testWindow,
  openExternal: (url) => invoke("open-external", url),
  gpu: {
    getPreference: () => invoke("gpu:get-preference"),
    getInfo: () => invoke("gpu:get-info"),
    setPreference: (mode) => invoke("gpu:set-preference", mode),
  },
  version: () => invoke("app:version"),
  openAppWindow: (url) => invoke("open-app-window", url),
};

// ---------------------------------------------------------------------------
// Claim-once capability
//
// window.electron is reachable by every same-origin iframe (parent.electron),
// so it only carries harmless members. The privileged API is returned by
// claim(), which works exactly once per page load. The app's bootstrap module
// (src/helpers/electronApi.js) calls it first thing and keeps the result in
// module scope, where iframe scripts cannot reach it. Anything that calls
// parent.electron.claim() later gets null.
// ---------------------------------------------------------------------------
let claimed = false;

const claim = () => {
  ipcRenderer.send("mcp:diag", {
    stage: "claim",
    href: window.location.href,
    origin: window.location.origin,
    isMainFrame,
    trusted: currentOriginTrusted(),
    alreadyClaimed: claimed,
    apiAvailable: Boolean(api),
  });
  if (claimed || !isMainFrame || !currentOriginTrusted()) return null;
  claimed = true;
  return api;
};

const publicApi = {
  isDesktop: true,
  version: api.version,
  reloadApp: api.reloadApp,
  openAppWindow: api.openAppWindow,
  claim,
  diag: (payload) => send("mcp:diag", payload),
};

// Expose only in the top frame of a trusted origin. If the window is ever
// navigated somewhere else, the page gets no window.electron at all.
if (isMainFrame) {
  contextBridge.exposeInMainWorld("electron", publicApi);
} else {
  console.warn("[Infinitely] window.electron is only exposed in the main frame.");
}

module.exports = { api, publicApi };


// const { contextBridge, ipcRenderer } = require("electron");

// const TRUSTED_ORIGINS = new Set([
//   "https://infinitely.pages.dev",
//   "https://localhost:5173",
//   "http://localhost:5173",
// ]);

// const isMainFrame = window.top === window.self;
// const isTrustedOrigin = TRUSTED_ORIGINS.has(window.location.origin);

// const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
// const send = (channel, ...args) => ipcRenderer.send(channel, ...args);

// const createListener = (channel, callback, hasData = true) => {
//   if (!isMainFrame) return () => {};
//   const listener = hasData ? (_, data) => callback(data) : () => callback();
//   ipcRenderer.on(channel, listener);
//   return () => ipcRenderer.removeListener(channel, listener);
// };

// const electronUpdater = {
//   check: () => invoke("update:check"),
//   download: () => invoke("update:download"),
//   install: () => invoke("update:install"),
//   onChecking: (cb) => createListener("update:checking", cb, false),
//   onAvailable: (cb) => createListener("update:available", cb),
//   onNotAvailable: (cb) => createListener("update:not-available", cb),
//   onProgress: (cb) => createListener("update:progress", cb),
//   onDownloaded: (cb) => createListener("update:downloaded", cb),
//   onError: (cb) => createListener("update:error", cb),
// };

// let dropboxOAuthCallback = null;

// const dropbox = {
//   openAuth: (authUrl) => invoke("dropbox:open-auth", authUrl),
//   onOAuthCallback: (callback) => {
//     if (!isMainFrame) return () => {};

//     if (dropboxOAuthCallback) {
//       ipcRenderer.removeListener("dropbox:oauth-callback", dropboxOAuthCallback);
//       dropboxOAuthCallback = null;
//     }

//     dropboxOAuthCallback = (_event, callbackUrl) => callback(callbackUrl);
//     ipcRenderer.on("dropbox:oauth-callback", dropboxOAuthCallback);

//     return () => {
//       if (dropboxOAuthCallback) {
//         ipcRenderer.removeListener("dropbox:oauth-callback", dropboxOAuthCallback);
//         dropboxOAuthCallback = null;
//       }
//     };
//   },
// };

// // The renderer never receives the license key or the instance id.
// // It can only ask the main process to act and gets back a sanitized summary.
// const license = {
//   status: () => invoke("license:status"),
//   activate: (key) => invoke("license:activate", key),
//   validate: () => invoke("license:validate"),
//   deactivate: () => invoke("license:deactivate"),
// };

// // AI. Keys are never returned to the renderer; only set / delete / status (last 4 chars).
// // chat() returns the final result as a Promise (a bare Promise return value is proxied by
// // contextBridge; one nested inside an object would be dropped). Cancel with ai.abort(requestId).
// const ai = {
//   keys: {
//     status: () => invoke("ai:keys:status"),
//     set: (provider, payload) => invoke("ai:keys:set", provider, payload),
//     remove: (provider) => invoke("ai:keys:delete", provider),
//   },
//   skills: {
//     list: () => invoke("ai:skills:list"),
//     get: (name) => invoke("ai:skills:get", name),
//     save: (spec) => invoke("ai:skills:save", spec),
//     import: (text, fileName) => invoke("ai:skills:import", text, fileName),
//     remove: (name) => invoke("ai:skills:remove", name),
//     setEnabled: (name, enabled) => invoke("ai:skills:enable", name, enabled),
//   },
//   models: (provider) => invoke("ai:models", provider),
//   chat: (params, onEvent) => {
//     const requestId = params?.requestId;
//     const listener = (_event, message) => {
//       if (message?.requestId === requestId && typeof onEvent === "function") onEvent(message.event);
//     };
//     ipcRenderer.on("ai:event", listener);
//     return invoke("ai:chat", params).finally(() => ipcRenderer.removeListener("ai:event", listener));
//   },
//   abort: (requestId) => send("ai:abort", requestId),
// };

// const api = {
//   isDesktop: true,
//   electronUpdater,
//   helloDesktop(name) {
//     return `Hello ${name}`;
//   },
//   minimize: () => send("window:minimize"),
//   maximize: () => send("window:maximize"),
//   close: () => send("window:close"),
//   reloadApp: () => send("reload-electron-app"),
//   dropbox,
//   license,
//   ai,
//   openExternal: (url) => invoke("open-external", url),
//   gpu: {
//     getPreference: () => invoke("gpu:get-preference"),
//     getInfo: () => invoke("gpu:get-info"),
//     setPreference: (mode) => invoke("gpu:set-preference", mode),
//   },
//   version: () => invoke("app:version"),
//   openAppWindow: (url) => invoke("open-app-window", url),
// };

// // ---------------------------------------------------------------------------
// // Claim-once capability
// //
// // window.electron is reachable by every same-origin iframe (parent.electron),
// // so it only carries harmless members. The privileged API is returned by
// // claim(), which works exactly once per page load. The app's bootstrap module
// // (src/helpers/electronApi.js) calls it first thing and keeps the result in
// // module scope, where iframe scripts cannot reach it. Anything that calls
// // parent.electron.claim() later gets null.
// // ---------------------------------------------------------------------------
// let claimed = false;

// const claim = () => {
//   if (claimed || !isMainFrame || !isTrustedOrigin) return null;
//   claimed = true;
//   return api;
// };

// const publicApi = {
//   isDesktop: true,
//   version: api.version,
//   reloadApp: api.reloadApp,
//   claim,
// };

// // Expose only in the top frame of a trusted origin. If the window is ever
// // navigated somewhere else, the page gets no window.electron at all.
// if (isMainFrame && isTrustedOrigin) {
//   contextBridge.exposeInMainWorld("electron", publicApi);
// } else if (isMainFrame) {
//   console.warn(
//     `[Infinitely] window.electron was NOT exposed: untrusted origin ${window.location.origin}. ` +
//       "Add it to TRUSTED_ORIGINS in desktop/preload.cjs and desktop/utils/ipc-security.cjs.",
//   );
// }

// module.exports = { api, publicApi };
