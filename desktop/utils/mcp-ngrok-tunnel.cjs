"use strict";

const { spawn } = require("node:child_process");
const https = require("node:https");

// Free ngrok agent tunnel. The token never appears on the command line; it is
// passed only through the child process environment.
//
// Important free-plan rule: ngrok only lets paid accounts request a custom
// subdomain. Passing `--url https://<random-host>` fails with ERR_NGROK_313 and
// kills the tunnel. A free account's one static "dev domain" is used
// automatically when `--url` is omitted, so that is the only correct way to get
// a stable hostname for free. `--url` is therefore sent only when the caller
// supplies an explicit dev domain (not an observed random host).
//
// Only the loopback MCP port is exposed; no inbound port is opened on the host.

const NGROK_HOST_PATTERN = /^[a-z0-9-]+(?:[.-][a-z0-9-]+)*\.ngrok(?:-free)?\.(?:app|dev|io)$/i;
const URL_PATTERN = /https:\/\/[^\s"'<>]+/gi;

function failureCode(text) {
  const match = /ERR_NGROK_[0-9]+/i.exec(String(text ?? ""));
  return match ? ` (${match[0].toUpperCase()})` : "";
}

function parseNgrokUrl(text) {
  const source = String(text ?? "");
  for (const match of source.matchAll(URL_PATTERN)) {
    const raw = match[0].replace(/[),.;]+$/, "");
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) continue;
    if (!NGROK_HOST_PATTERN.test(parsed.hostname)) continue;
    return `${parsed.origin}/mcp`;
  }
  return null;
}

function probeOnce(url) {
  return new Promise((resolve) => {
    let target;
    try {
      target = new URL(url);
    } catch {
      resolve(false);
      return;
    }

    const request = https.request(
      {
        hostname: target.hostname,
        port: 443,
        path: `${target.pathname}${target.search}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": 2,
          // The free ngrok interstitial must never be mistaken for readiness.
          "ngrok-skip-browser-warning": "1",
          "User-Agent": "Infinitely-Studio-MCP/1.0",
        },
      },
      (response) => {
        response.resume();
        // The MCP server answers 401 while the tunnel reaches the loopback
        // origin. That is the proof that the public URL is wired correctly.
        resolve(response.statusCode === 401);
      },
    );
    request.setTimeout(3000, () => request.destroy());
    request.on("error", () => resolve(false));
    request.end("{}");
  });
}

async function waitUntilReachable(url, probeImpl, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probeImpl(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    "The fixed HTTPS link was created but did not become reachable in time. Check the free tunnel account and try again.",
  );
}

function requestedUrl(hostname) {
  const raw = String(hostname ?? "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (parsed.protocol !== "https:" || !NGROK_HOST_PATTERN.test(parsed.hostname)) return "";
    return `https://${parsed.hostname}`;
  } catch {
    return "";
  }
}

function startTunnel({
  port,
  command,
  token,
  hostname = "",
  timeoutMs = 60000,
  readyTimeoutMs = 90000,
  skipReadyCheck = false,
  name = "infinitely-mcp",
  spawnImpl = spawn,
  probeImpl = probeOnce,
} = {}) {
  if (!command || typeof command !== "string") {
    return Promise.reject(new Error("No fixed HTTPS tunnel executable is available."));
  }
  if (!Number.isInteger(port) || port <= 0) {
    return Promise.reject(new Error("A valid loopback port is required for the tunnel."));
  }
  if (typeof token !== "string" || !token.trim()) {
    return Promise.reject(new Error("A free fixed-link token is required."));
  }

  // A free account's static dev domain is selected automatically when `--url`
  // is omitted. Only an explicit dev domain is passed as `--url`; a host that
  // was merely observed from a previous random assignment must never be sent,
  // because the free plan rejects it with ERR_NGROK_313.
  const requested = requestedUrl(hostname);
  const args = [
    "http",
    String(port),
    "--log=stdout",
    "--log-format=json",
  ];
  if (requested) {
    args.push("--url", requested);
  }
  args.push(
    "--host-header",
    `127.0.0.1:${port}`,
    "--name",
    name,
  );

  let child;
  try {
    child = spawnImpl(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      env: { ...process.env, NGROK_AUTHTOKEN: token.trim() },
    });
  } catch (error) {
    return Promise.reject(
      new Error(`Could not start the fixed HTTPS tunnel: ${error?.message || error}`),
    );
  }

  let logs = "";
  let startSettled = false;
  let readySettled = false;
  let urlFound = false;
  let timer = null;
  let closePromise = null;

  let resolveStart;
  let rejectStart;
  let resolveReady;
  let rejectReady;

  const startPromise = new Promise((resolve, reject) => {
    resolveStart = resolve;
    rejectStart = reject;
  });
  const readyPromise = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  readyPromise.catch(() => {});
  // Resolves on any child exit, intentional or not. The owner uses this to clear
  // a tunnel that died after it was already ready, so the supervisor can heal it.
  const exited = new Promise((resolve) => {
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });

  const settleReady = (fn, value) => {
    if (readySettled) return;
    readySettled = true;
    fn(value);
  };

  const terminate = () => {
    if (closePromise) return closePromise;
    if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();

    closePromise = new Promise((resolve) => {
      let done = false;
      let forceTimer = null;
      const complete = () => {
        if (done) return;
        done = true;
        if (forceTimer) clearTimeout(forceTimer);
        resolve();
      };

      child.once("exit", complete);
      forceTimer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // Already gone.
        }
        complete();
      }, 3000);
      forceTimer.unref?.();

      try {
        child.kill("SIGTERM");
      } catch {
        complete();
      }
    });
    return closePromise;
  };

  const close = async () => {
    settleReady(rejectReady, new Error("Fixed HTTPS tunnel was closed."));
    await terminate();
  };

  const failReady = (error) => {
    settleReady(rejectReady, error);
    terminate().catch(() => {});
  };

  const failStart = (error) => {
    if (startSettled) {
      failReady(error);
      return;
    }
    startSettled = true;
    if (timer) clearTimeout(timer);
    settleReady(rejectReady, error);
    terminate().finally(() => rejectStart(error));
  };

  const collect = (chunk) => {
    logs = `${logs}${chunk.toString()}`.slice(-100000);
    const url = parseNgrokUrl(logs);
    if (!url || urlFound || startSettled) return;
    urlFound = true;
    if (timer) clearTimeout(timer);

    // `kill` is a synchronous best-effort teardown used on app quit so the free
    // dev domain is released before the next launch tries to bind it again.
    resolveStart({ url, close, ready: readyPromise, exited, kill: terminate });

    if (skipReadyCheck) {
      settleReady(resolveReady);
      return;
    }

    waitUntilReachable(url, probeImpl, readyTimeoutMs)
      .then(() => settleReady(resolveReady))
      .catch(failReady);
  };

  child.stdout?.on("data", collect);
  child.stderr?.on("data", collect);
  child.once("error", (error) => {
    failStart(new Error(`Fixed HTTPS tunnel failed: ${error?.message || error}`));
  });
  child.once("exit", (code, signal) => {
    const detail = code == null ? `signal ${signal}` : `exit code ${code}`;
    if (!urlFound) {
      failStart(
        new Error(
          `The fixed HTTPS tunnel stopped before a URL was ready (${detail})${failureCode(logs)}. Check the locally stored free account token.`,
        ),
      );
      return;
    }
    failReady(
      new Error(`Fixed HTTPS tunnel stopped before it was reachable (${detail})${failureCode(logs)}.`),
    );
  });

  timer = setTimeout(() => {
    failStart(
      new Error(
        "The fixed HTTPS tunnel did not provide a URL in time. Check the internet connection and the locally stored free account token.",
      ),
    );
  }, timeoutMs);
  timer.unref?.();

  return startPromise;
}

module.exports = {
  NGROK_HOST_PATTERN,
  failureCode,
  parseNgrokUrl,
  probeOnce,
  requestedUrl,
  startTunnel,
  waitUntilReachable,
};
