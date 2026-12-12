import { Hook, Decode } from "https://esm.sh/console-feed@latest";



const sendToParent = (log) => {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(
      {
        type: "CONSOLE_LOG",
        from: "preview",
        payload: { ...log },
      },
      "*",
    );
  }
};

// Wrap the current console.
// Note: This wraps our early hook wrapper, creating a chain.
Hook(window.console, (log) => sendToParent(log));

// Tell the early hook to stop buffering logs to prevent memory leaks
window.__consoleFeedActive = true;

if (window.__earlyLogs && window.__earlyLogs.length > 0) {
  window.__earlyLogs.forEach((entry) => {
    // Replay early logs. Because console is now wrapped by Hook,
    // this will trigger the sendToParent callback AND print locally!
    if (console[entry.method]) {
      console[entry.method].apply(console, entry.args);
    }
  });
  window.__earlyLogs = [];
}
