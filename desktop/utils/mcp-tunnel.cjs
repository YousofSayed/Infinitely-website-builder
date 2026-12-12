"use strict";

const { spawn } = require("node:child_process");
const dns = require("node:dns");
const https = require("node:https");

// Account-free Cloudflare Quick Tunnel. It only forwards to the loopback MCP
// server, so no port is opened on the host and no credential is stored on disk.
// The public URL is temporary and dies with the tunnel child process.

const TUNNEL_HOST_SUFFIX = ".trycloudflare.com";
const TUNNEL_URL_PATTERN = /https:\/\/[a-z0-9-]+\.trycloudflare\.com(?:\/[^\s]*)?/i;

function parseTunnelUrl(text) {
  const match = TUNNEL_URL_PATTERN.exec(String(text ?? ""));
  if (!match) return null;
  try {
    const parsed = new URL(match[0]);
    if (parsed.protocol !== "https:") return null;
    if (!parsed.hostname.toLowerCase().endsWith(TUNNEL_HOST_SUFFIX)) return null;
    return `${parsed.origin}/mcp`;
  } catch {
    return null;
  }
}

function tunnelLookup(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }

  const host = String(hostname ?? "").toLowerCase();
  if (!host.endsWith(TUNNEL_HOST_SUFFIX)) {
    dns.lookup(hostname, options, callback);
    return;
  }

  // A quick-tunnel hostname is created only seconds earlier, and some local
  // resolvers refuse it temporarily. Cloudflare's apex resolves to the same
  // anycast edge used by every *.trycloudflare.com tunnel, so the readiness
  // probe uses that address while keeping the real hostname for SNI/Host.
  dns.lookup("trycloudflare.com", options, (error, address, family) => {
    if (!error) {
      if (Array.isArray(address)) callback(null, address);
      else callback(null, address, family);
      return;
    }

    const resolver = new dns.Resolver();
    resolver.setServers(["1.1.1.1", "1.0.0.1"]);
    resolver.resolve4("trycloudflare.com", (dnsError, addresses) => {
      if (dnsError || !addresses.length) {
        callback(error);
        return;
      }
      callback(null, addresses[0], 4);
    });
  });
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
        lookup: tunnelLookup,
        headers: { "Content-Type": "application/json", "Content-Length": 2 },
      },
      (response) => {
        response.resume();
        // The MCP server answers 401 while the tunnel is healthy but no token
        // was supplied. That proves Cloudflare reached the loopback origin.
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
    "The public HTTPS link was created but did not become reachable in time. Try starting the server again.",
  );
}

function startTunnel({
  port,
  command,
  timeoutMs = 60000,
  readyTimeoutMs = 90000,
  skipReadyCheck = false,
  spawnImpl = spawn,
  probeImpl = probeOnce,
} = {}) {
  if (!command || typeof command !== "string") {
    return Promise.reject(new Error("No public HTTPS tunnel executable is available."));
  }
  if (!Number.isInteger(port) || port <= 0) {
    return Promise.reject(new Error("A valid loopback port is required for the tunnel."));
  }

  const args = [
    "tunnel",
    "--no-autoupdate",
    "--output",
    "json",
    "--loglevel",
    "info",
    "--http-host-header",
    `127.0.0.1:${port}`,
    "--url",
    `http://127.0.0.1:${port}`,
  ];

  let child;
  try {
    child = spawnImpl(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
  } catch (error) {
    return Promise.reject(
      new Error(`Could not start the public HTTPS tunnel: ${error?.message || error}`),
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
  // Readiness is observed by the MCP runtime; keep Node from reporting an
  // unhandled rejection if a caller only wants the URL.
  readyPromise.catch(() => {});
  // Resolves on any child exit so the owner can detect a tunnel that died after
  // it was already ready and let the supervisor restart it.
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
    settleReady(rejectReady, new Error("Public HTTPS tunnel was closed."));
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
    const url = parseTunnelUrl(logs);
    if (!url || urlFound || startSettled) return;
    urlFound = true;
    if (timer) clearTimeout(timer);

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
    failStart(new Error(`Public HTTPS tunnel failed: ${error?.message || error}`));
  });
  child.once("exit", (code, signal) => {
    const detail = code == null ? `signal ${signal}` : `exit code ${code}`;
    if (!urlFound) {
      failStart(new Error(`Public HTTPS tunnel stopped before a URL was ready (${detail}).`));
      return;
    }
    failReady(new Error(`Public HTTPS tunnel stopped before it was reachable (${detail}).`));
  });

  timer = setTimeout(() => {
    failStart(
      new Error("The public HTTPS tunnel did not provide a URL in time. Check the internet connection and try again."),
    );
  }, timeoutMs);
  timer.unref?.();

  return startPromise;
}

module.exports = {
  parseTunnelUrl,
  probeOnce,
  startTunnel,
  tunnelLookup,
  waitUntilReachable,
};
