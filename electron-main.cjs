const { app, BrowserWindow, Menu , session ,  } = require("electron");
const path = require("path");
const fs = require("fs"); // Added for OPFS check


require("./desktop/main-process.cjs");

const { installSecurityHandlers } = require("./desktop/security.cjs");
const { secureHandle } = require("./desktop/utils/ipc-security.cjs");
const { 
  setupUpdater,
  checkForUpdates,
  downloadUpdate,
  installUpdate,
} = require("./desktop/utils/updater.cjs");
const {handleDevKeys } = require("./desktop/helpers/handleDevKeys.cjs");
const mcpServer = require("./desktop/utils/mcp.cjs");

// ============================================================
// DEV: keep Vite's HMR alive (no hard renderer reload)
// ============================================================
// `electronmon` (the dev watcher) hard-reloads every window with
// `webContents.reloadIgnoringCache()` whenever a watched file changes.
// In dev the renderer IS the Vite dev server, so that reload throws the
// running app away and kills HMR: saving a component in `src/` reloaded
// the whole Electron window instead of hot-updating the changed module.
//
// The renderer tree is excluded from electronmon's watch list (see
// `electronmon.patterns` in package.json). This guard also covers a
// watcher that still runs with the old patterns, because electronmon
// reads its configuration only once, at startup.
//
// Electron 44 does not export the WebContents class, so there is no
// prototype to patch - the method has to be shadowed per instance.
if (process.env.ELECTRONMON_LOGLEVEL !== undefined) {
  const blockRendererReload = (wc) => {
    if (!wc || typeof wc.reloadIgnoringCache !== "function" || wc.__viteHmrGuard) return;
    wc.__viteHmrGuard = true;
    wc.reloadIgnoringCache = () => {
      console.log(
        "[dev] blocked an electronmon renderer reload - Vite HMR updates the changed module",
      );
    };
  };

  // Every window created after startup (splash, main, MCP test windows).
  app.on("browser-window-created", (_event, win) => {
    blockRendererReload(win?.webContents);
  });

  // Windows that already exist by the time this module runs.
  for (const win of BrowserWindow.getAllWindows()) blockRendererReload(win.webContents);
}
 
// ============================================================
// OPFS EXTENSION (Cleaned up to avoid ugly errors)
// ============================================================
async function installOPFS_Ext() {
  if (app.isPackaged) return;

  try {
    const extPath = path.join(
      process.env.LOCALAPPDATA || "",
      "Microsoft",
      "Edge",
      "User Data",
      "Default",
      "Extensions",
      "odbpcdmkgeikdcmcdlfmdkbjiaeknnbd",
      "0.2.0_0",
    );

    if (!fs.existsSync(extPath)) {
      console.warn("[OPFS] Extension not found:", extPath);
      return;
    }

    // IMPORTANT: Use the same session as your main BrowserWindow.
    const infinitelySession = session.fromPartition("persist:infinitely");

    const ext = await infinitelySession.extensions.loadExtension(
      extPath,
      {
        allowFileAccess: true,
      }
    );

    console.log("[OPFS] Loaded successfully:", ext.name);
  } catch (err) {
    console.error("[OPFS] Failed to load:", err);
  }
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.commandLine.appendSwitch("enable-gpu-rasterization");
  app.commandLine.appendSwitch("enable-zero-copy");

  secureHandle("update:check", checkForUpdates);
  secureHandle("update:download", downloadUpdate);
  secureHandle("update:install", installUpdate);
}

let mainWindow = null;
let splashWindow = null;

async function createWindow() {
  const gpuMode = process.env.INFINITELY_GPU_MODE || "auto";
  if (gpuMode === "integrated") {
    app.commandLine.appendSwitch("force_low_power_gpu");
  } else if (gpuMode === "dedicated") {
    app.commandLine.appendSwitch("force_high_performance_gpu");
  }

  splashWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    titleBarStyle: "default",
    transparent: true,
    resizable: false,
    show: false,
    icon: path.join(__dirname, "public", "favicon.ico"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  await splashWindow.loadFile(path.join(__dirname, "desktop", "splash.html"));
  splashWindow.show();

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    backgroundColor: "#020617",
    icon: path.join(__dirname, "public", "favicon.ico"),
    titleBarStyle: "hidden",
    webPreferences: {
      preload: path.join(__dirname, "desktop", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webviewTag: false,
      focusOnNavigation: false,
      partition: "persist:infinitely",
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow = win;

  

  handleDevKeys(win);

  // win.webContents.on("before-input-event", (event, input) => {
  //   if (
  //     input.type === "keyDown" &&
  //     input.control &&
  //     input.key.toLowerCase() === "r"
  //   ) {
  //     win.reload();
  //     event.preventDefault();
  //     return;
  //   }

  //   if (app.isPackaged) {
  //     if (
  //       input.key === "F12" ||
  //       (input.control && input.shift && input.key.toLowerCase() === "i")
  //     ) {
  //       event.preventDefault();
  //       return;
  //     }
  //   } else {
  //     if (input.type === "keyDown" && input.key === "F12") {
  //       win.webContents.toggleDevTools();
  //       event.preventDefault();
  //       return;
  //     }
  //     if (
  //       input.type === "keyDown" &&
  //       input.control &&
  //       input.shift &&
  //       input.key.toLowerCase() === "i"
  //     ) {
  //       win.webContents.toggleDevTools();
  //       event.preventDefault();
  //     }
  //   }
  // });

  // Navigation lock and window.open handling now live in desktop/security.cjs
  // (exact-origin checks, https-only external links, no child windows).

  const targetURL = app.isPackaged
    ? "https://infinitely.pages.dev/add-blocks"
    : "https://localhost:5173/add-blocks";

  try {
    await win.loadURL(targetURL);
  } catch (err) {
    console.error("Failed to load URL:", err);
  }

  win.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    win.show();
  });

  setTimeout(() => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    if (win && !win.isVisible()) {
      win.show();
    }
  }, 5000);

  return win;
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);

  installSecurityHandlers();
  await installOPFS_Ext();
  const win = await createWindow();
  setupUpdater(win);

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const newWindow = await createWindow();
      setupUpdater(newWindow);
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    mcpServer.shutdown().finally(() => app.quit());
  }
});

app.on("before-quit", (event) => {
  if (!mcpServer.isRunning()) return;
  event.preventDefault();
  mcpServer.shutdown().finally(() => app.quit());
});
