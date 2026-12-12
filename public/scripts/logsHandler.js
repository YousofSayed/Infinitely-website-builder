(() => {
  if (window.__infinitelyEarlyConsoleHook) return;

  window.__infinitelyEarlyConsoleHook = true;
  window.__earlyLogs = [];
  window.__consoleFeedActive = false;

  const methods = [
    "log",
    "info",
    "warn",
    "error",
    "debug",
    "table",
    "dir",
    "trace",
    "group",
    "groupCollapsed",
    "groupEnd",
    "clear",
    "count",
    "countReset",
    "assert",
    "time",
    "timeEnd",
    "timeLog",
  ];

  for (const method of methods) {
    const original = console[method];
    console[method] = function (...args) {
      // Only buffer if console-feed hasn't taken over yet
      if (!window.__consoleFeedActive) {
        window.__earlyLogs.push({ method, args });
      }
      return original.apply(console, args);
    };
  }
})();
