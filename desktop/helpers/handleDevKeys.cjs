const { app } = require("electron");

/**
 *
 * @param {import('electron').BrowserWindow} win
 */
function handleDevKeys(win , inBuildToo = false) {
  if (app.isPackaged) {
    win.webContents.on("devtools-opened", () => {
      win.webContents.closeDevTools();
    });
    win.setMenu(null);
  }

  win.webContents.on("before-input-event", (event, input) => {
    if (
      input.type === "keyDown" &&
      input.control &&
      input.key.toLowerCase() === "r"
    ) {
      win.reload();
      event.preventDefault();
      return;
    }

    if (app.isPackaged && !inBuildToo) {
      if (
        input.key === "F12" ||
        (input.control && input.shift && input.key.toLowerCase() === "i")
      ) {
        event.preventDefault();
        return;
      }
    } else {
      if (input.type === "keyDown" && input.key === "F12") {
        win.webContents.toggleDevTools();
        event.preventDefault();
        return;
      }
      if (
        input.type === "keyDown" &&
        input.control &&
        input.shift &&
        input.key.toLowerCase() === "i"
      ) {
        win.webContents.toggleDevTools();
        event.preventDefault();
      }
    }
  });
}

module.exports = {handleDevKeys};