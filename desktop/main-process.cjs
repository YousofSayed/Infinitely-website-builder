const { app, shell, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");


const { openDropboxAuth } = require("./utils/dropboxOAuth.cjs");
const { secureOn, secureHandle } = require("./utils/ipc-security.cjs");
const { registerLicenseIpc } = require("./utils/license.cjs");
const { registerAiIpc } = require("./utils/ai/ipc.cjs");
const { registerDevtoolsIpc } = require("./utils/devtools.cjs");
const { registerDeployIpc } = require("./utils/deploy.cjs");
const { registerWpFetchIpc } = require("./utils/wp-fetch.cjs");
const { registerTestWindowIpc } = require("./utils/test-window.cjs");
const { installMcpRendererBridge } = require("./utils/mcp-renderer-bridge.cjs");
const { createProjectShare } = require("./utils/project-share.cjs");
const mcpServer = require("./utils/mcp.cjs");
const {  handleDevKeys } = require("./helpers/handleDevKeys.cjs");

require("./utils/gpu.cjs");

// ---------------------------------------------------------------------------
// Window controls
// ---------------------------------------------------------------------------

secureOn("window:minimize", (event) => {
  BrowserWindow.fromWebContents(event.sender)?.minimize();
});

secureOn("window:maximize", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;

  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

secureOn("window:close", (event) => {
  BrowserWindow.fromWebContents(event.sender)?.close();
});

secureOn("reload-electron-app", (event) => {
  BrowserWindow.fromWebContents(event.sender)?.reload();
});



// ---------------------------------------------------------------------------
// Open new window 
// ---------------------------------------------------------------------------
secureHandle("open-app-window", async (event , url) => {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    backgroundColor: "#020617",
    icon:  path.join(__dirname, "..", "public", "favicon.ico"), //path.join(__dirname, "public", "favicon.ico"),
    webPreferences: {
      // preload: path.join(__dirname, "desktop", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webviewTag: false,
      partition: "persist:infinitely",
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  win.webContents.on("did-fail-load", (_, code, description, url) => {
    console.error("[Child Window] Load failed:", {
      code, 
      description,
      url,
    });
  });

  win.webContents.on("console-message", (_, details) => {
    console.log("[Child Window Console]", details.message);
  });

  handleDevKeys(win , true);

  try {
    await win.loadURL(url);
    win.show();
    return true;
  } catch (error) {
    console.error("[Child Window] Failed:", error);
    win.destroy();
    throw error;
  }
});


// ---------------------------------------------------------------------------
// App info
// ---------------------------------------------------------------------------

secureHandle("app:version", () => app.getVersion());

// ---------------------------------------------------------------------------
// Dropbox OAuth
// ---------------------------------------------------------------------------

secureHandle("dropbox:open-auth", async (event, authUrl) => {
  if (typeof authUrl !== "string" || !authUrl) {
    throw new Error("Invalid Dropbox authorization URL");
  }

  let url;
  try {
    url = new URL(authUrl);
  } catch {
    throw new Error("Malformed Dropbox authorization URL");
  }

  if (
    url.protocol !== "https:" ||
    !["dropbox.com", "www.dropbox.com"].includes(url.hostname) ||
    url.port ||
    url.username ||
    url.password
  ) {
    throw new Error("Untrusted Dropbox authorization URL");
  }

  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) {
    throw new Error("Could not find the Electron window");
  }

  openDropboxAuth(url.href, win);
  return true;
});

// ---------------------------------------------------------------------------
// External links
// ---------------------------------------------------------------------------

secureHandle("open-external", async (_event, value) => {
  if (typeof value !== "string") {
    throw new Error("Invalid external URL");
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Malformed external URL");
  }

  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Untrusted external URL");
  }

  await shell.openExternal(url.href);
  return true;
});

// ---------------------------------------------------------------------------
// License (all network calls, the key and its storage live in the main process)
// ---------------------------------------------------------------------------

registerLicenseIpc();

// ---------------------------------------------------------------------------
// AI (API keys are encrypted here and every model call is made from this process)
// ---------------------------------------------------------------------------

registerAiIpc();

// ---------------------------------------------------------------------------
// AI device tools (commands and file writes stay in this process)
// ---------------------------------------------------------------------------

registerDevtoolsIpc();

// ---------------------------------------------------------------------------
// Deploy (tokens, file dialogs and provider uploads stay in this process)
// ---------------------------------------------------------------------------

registerDeployIpc();

// ---------------------------------------------------------------------------
// Local WordPress REST proxy (HTTPS editor -> HTTP/self-signed site.test)
// ---------------------------------------------------------------------------

registerWpFetchIpc({ secureHandle });

// ---------------------------------------------------------------------------
// MCP agent testing environment (sandboxed viewer windows for built pages)
// ---------------------------------------------------------------------------

registerTestWindowIpc({ secureHandle });

// ---------------------------------------------------------------------------
// Local MCP server (loopback HTTP, bundled with the desktop app)
// ---------------------------------------------------------------------------

const MCP_DIAG_PATH = path.join(process.env.TEMP || require("os").tmpdir(), "opencode", "mcp-renderer-diag.json");
ipcMain.on("mcp:diag", (_event, payload) => {
  try {
    fs.mkdirSync(path.dirname(MCP_DIAG_PATH), { recursive: true });
    fs.writeFileSync(MCP_DIAG_PATH, JSON.stringify(payload));
  } catch {}
});

secureHandle("mcp:status", () => mcpServer.status());
secureHandle("mcp:start", (_event, payload) => mcpServer.start(payload));
secureHandle("mcp:restart", (_event, payload) => mcpServer.restart(payload));
secureHandle("mcp:stop", () => mcpServer.stop());
secureHandle("mcp:copy-link", () => mcpServer.copyLink());
secureHandle("mcp:copy-public-link", () => mcpServer.copyPublicLink());
secureHandle("mcp:copy-permanent-link", () => mcpServer.copyPermanentLink());
secureHandle("mcp:copy-quick-public-link", () => mcpServer.copyQuickPublicLink());
secureHandle("mcp:copy-local-https-link", () => mcpServer.copyLocalHttpsLink());
secureHandle("mcp:copy-local-https-certificate", () => mcpServer.copyLocalHttpsCertificate());
secureHandle("mcp:fixed-link-status", () => mcpServer.fixedLinkStatus());
secureHandle("mcp:fixed-link-set-token", (_event, payload) => mcpServer.setFixedLinkToken(payload));
secureHandle("mcp:fixed-link-clear-token", () => mcpServer.clearFixedLinkToken());
secureHandle("mcp:link-token-rotate", () => mcpServer.rotateLinkToken());

app.on("before-quit", () => {
  // Kill the tunnel children synchronously first: the async shutdown below may
  // not finish before Electron exits, and a lingering ngrok would keep the free
  // dev domain bound, so the next launch could fail with "endpoint already online".
  try {
    mcpServer.shutdownNow?.();
  } catch {
    // Best effort; the async shutdown still runs below.
  }
  mcpServer.shutdown();
  projectShare.stop().catch(() => {});
});

// Renderer-backed MCP operations. The bridge installs the main-process global
// that MCP tools call; registration itself comes from the app renderer.
const rendererBridge = installMcpRendererBridge({ secureHandle, secureOn });
const projectShare = createProjectShare({ app, bridge: rendererBridge });

// MCP tools run here as well; the share bridge never exposes a token because a
// public project preview is intentionally unauthenticated and read-only.
globalThis.__INFINITY_MCP_SHARE_BRIDGE__ = Object.freeze({
  status: () => projectShare.status(),
  getLink: (payload) => projectShare.getLink(payload),
  stop: () => projectShare.stop(),
});

secureHandle("mcp:share-status", () => projectShare.status());
secureHandle("mcp:share-link", (_event, payload) => projectShare.getLink(payload));
secureHandle("mcp:share-stop", () => projectShare.stop());
secureHandle("mcp:share-copy", () => projectShare.copy());

// Save notifications are hints only: projectShare.refresh() re-reads the active
// project and updates the existing static files without rotating the URL.
secureOn("mcp:share-refresh", (_event, payload) => {
  void projectShare.refresh(payload).catch((error) => {
    console.warn("[Share] Refresh skipped:", String(error?.message || error).slice(0, 300));
  });
});
