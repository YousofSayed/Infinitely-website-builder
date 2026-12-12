const { ipcMain, app, BrowserWindow } = require("electron");

const PROD_ORIGINS = ["https://infinitely.pages.dev"];
const DEV_ORIGINS = ["https://localhost:5173", "http://localhost:5173"];

function getTrustedOrigins() {
  const isPackaged = typeof app !== "undefined" && Boolean(app.isPackaged);
  return isPackaged ? PROD_ORIGINS : [...PROD_ORIGINS, ...DEV_ORIGINS];
}

// Exact origin comparison. Never use startsWith() on URLs:
// "https://infinitely.pages.dev.evil.com".startsWith("https://infinitely.pages.dev") is true.
function isTrustedUrl(url) {
  try {
    return getTrustedOrigins().includes(new URL(url).origin);
  } catch {
    return false;
  }
}

// An IPC message is accepted only if it comes from the top frame of a real
// app window AND that frame is currently on a trusted origin.
//
// NOTE: this stops foreign origins (a window that navigated somewhere else,
// a child window, a compromised redirect). It can NOT tell apart the app's
// own code from a same-origin iframe that calls parent.electron.*, because
// contextBridge functions run inside the main frame. That is why secrets
// (e.g. the license key) must never be handed to the renderer at all.
function isTrustedSender(event) {
  try {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame) return false;
    if (!isTrustedUrl(frame.url)) return false;

    const win = BrowserWindow.fromWebContents(event.sender);
    return Boolean(win && !win.isDestroyed());
  } catch {
    return false;
  }
}

function secureOn(channel, listener) {
  ipcMain.on(channel, (event, ...args) => {
    if (!isTrustedSender(event)) {
      console.warn(`[Security] Rejected IPC event: ${channel}`);
      return;
    }
    listener(event, ...args);
  });
}

function secureHandle(channel, listener) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedSender(event)) {
      console.warn(`[Security] Rejected IPC request: ${channel}`);
      throw new Error("Unauthorized IPC sender");
    }
    return listener(event, ...args);
  });
}

module.exports = {
  getTrustedOrigins,
  isTrustedUrl,
  isTrustedSender,
  secureOn,
  secureHandle,
};
