"use strict";
const { app, clipboard } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { startTunnel } = require("./mcp-tunnel.cjs");
const fixedLink = require("./mcp-fixed-link.cjs");
const linkIdentity = require("./mcp-link-identity.cjs");
const localPorts = require("./mcp-local-ports.cjs");
const deploy = require("./deploy.cjs");

// Internal test seam only; in-app sessions never read a config file or env for
// tunnel settings. The desktop runtime always performs the public reachability check.
const skipTunnelReadyCheck = process.env.MCP_TUNNEL_SKIP_READY_CHECK === "1";
// Only an explicit ngrok refusal means the pin itself is wrong. Network drops,
// timeouts, and agent restarts must keep the pin so the permanent URL never
// rotates to a random host on retry.
const PIN_REJECTION_PATTERN = /ERR_NGROK_(?:313|4015|4016)/i;

// The HTTP MCP runtime lives in the Electron main process. Every builder project
// can start it. The active project supplies its WordPress connection only when
// one is saved; credentials are kept only in memory for this MCP session and
// cleared on stop/quit. Projects without a connection still get all builder,
// editor, OPFS, screenshot, and context tools.

const SESSION_ENV_KEYS = [
  "INFINITY_WP_URL",
  "INFINITY_WP_USERNAME",
  "INFINITY_WP_APP_PASSWORD",
  "INFINITY_PROJECT_ID",
  "INFINITY_MCP_PROJECT_CONTEXT",
  "INFINITY_MCP_IGNORE_FILE_CONFIG",
];

let runtime = null;
let session = null;
// The ngrok fixed link and the Cloudflare quick tunnel now run side by side.
// The fixed one is the primary public link when configured; the temporary one
// stays available as a backup and is always shown in the MCP panel.
let fixedTunnel = null;
let fixedTunnelReady = false;
let fixedTunnelError = null;
let fixedTunnelGeneration = 0;
let quickTunnel = null;
let quickTunnelReady = false;
let quickTunnelError = null;
let quickTunnelGeneration = 0;
let localHttpsRuntime = null;
let localHttpsError = null;
let queue = Promise.resolve();

// A tunnel that fails right after an app restart (the previous ngrok may still
// be releasing the dev domain) or that drops while the app stays open must heal
// itself. One supervisor tick is cheap and only launches a tunnel that is
// missing *and* errored, so a healthy link is never touched.
const TUNNEL_HEAL_INTERVAL_MS = (() => {
  const raw = Number(process.env.MCP_TUNNEL_HEAL_INTERVAL_MS);
  if (!Number.isFinite(raw) || raw <= 0) return 10000;
  return Math.min(Math.max(Math.round(raw), 50), 60000);
})();
let tunnelHealTimer = null;
const tunnelLaunchInflight = { fixed: 0, quick: 0 };

function clearLegacySessionFile() {
  try {
    fs.unlinkSync(path.join(app.getPath("userData"), "mcp-session.json"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn("[MCP] Could not remove a stale session file:", error?.message);
    }
  }
}

clearLegacySessionFile();

function serialized(task) {
  const result = queue.then(task, task);
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function mcpModuleUrl() {
  return pathToFileURL(path.join(__dirname, "..", "..", "mcp", "src", "http.js")).href;
}

// MCP tools run in this main process. Deploy credentials stay encrypted here;
// the MCP side only receives sanitized status and a final result. Tokens never
// cross this boundary as tool arguments or tool output.
function installDeployBridge() {
  if (globalThis.__INFINITY_MCP_DEPLOY_BRIDGE__) return;
  globalThis.__INFINITY_MCP_DEPLOY_BRIDGE__ = Object.freeze({
    status: () => ({
      github: deploy.credentialStatus().github,
      sites: deploy.listDeployedSites(session?.project?.id),
    }),
    githubDeploy: (payload) =>
      deploy.mcpGithubDeploy({
        ...payload,
        // Only the active MCP session may claim a published address.
        projectId: session?.project?.id,
      }),
  });
}

function cloudflaredCommand() {
  const candidates = [];
  if (app.isPackaged && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, "cloudflared.exe"));
    candidates.push(path.join(process.resourcesPath, "cloudflared"));
  }

  const projectRoot = path.join(__dirname, "..", "..");
  if (process.platform === "win32") {
    candidates.push(path.join(projectRoot, "bin", "cloudflared-win32-x64.exe"));
  } else if (process.platform === "darwin") {
    candidates.push(path.join(projectRoot, "bin", "cloudflared-darwin-arm64"));
    candidates.push(path.join(projectRoot, "bin", "cloudflared-darwin-amd64"));
  } else {
    candidates.push(path.join(projectRoot, "bin", "cloudflared-linux-x64"));
    candidates.push(path.join(projectRoot, "bin", "cloudflared-linux-arm64"));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "cloudflared"; // Fallback for a system-installed binary on any platform.
}

function fixedLinkCommand() {
  const candidates = [];
  if (app.isPackaged && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, "ngrok.exe"));
    candidates.push(path.join(process.resourcesPath, "ngrok"));
  }

  const projectRoot = path.join(__dirname, "..", "..");
  candidates.push(path.join(projectRoot, "bin", "ngrok-win32-x64.exe"));
  if (process.platform === "darwin") {
    candidates.push(path.join(projectRoot, "bin", "ngrok-darwin-arm64"));
    candidates.push(path.join(projectRoot, "bin", "ngrok-darwin-amd64"));
  } else if (process.platform !== "win32") {
    candidates.push(path.join(projectRoot, "bin", "ngrok-linux-x64"));
    candidates.push(path.join(projectRoot, "bin", "ngrok-linux-arm64"));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "ngrok"; // Fallback for a system-installed agent.
}

function docsRoot() {
  return path.join(__dirname, "..", "..", "public", "docs");
}

function localTlsDirectory() {
  return path.join(app.getPath("userData"), "mcp-local-tls");
}

function defaultWorkspaceRoot() {
  if (process.env.INFINITY_WORKSPACE_ROOT) return process.env.INFINITY_WORKSPACE_ROOT;
  return app.isPackaged
    ? path.join(app.getPath("documents"), "Infinitely Studio")
    : path.join(__dirname, "..", "..");
}

function cleanUrl(value) {
  const text = String(value ?? "").trim();
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error("The active project does not have a valid WordPress URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("The active project WordPress URL is not valid.");
  }
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/+$/, "");
}

function optionalText(value) {
  const text = String(value ?? "").trim();
  return text || null;
}

function readWordPressConnection(wp) {
  const rawUrl = optionalText(wp.website_url);
  const username = optionalText(wp.username);
  const appPassword = optionalText(wp.app_password);
  let websiteUrl = null;
  if (rawUrl) {
    try {
      websiteUrl = cleanUrl(rawUrl);
    } catch {
      // An unusable saved URL must not block the non-WordPress MCP tools.
    }
  }

  const anyField = Boolean(rawUrl || username || appPassword);
  const configured = Boolean(websiteUrl && username && appPassword);
  return {
    configured,
    incomplete: anyField && !configured,
    websiteUrl,
    username,
    appPassword,
  };
}

function buildSession(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("No active builder project was supplied to the MCP server.");
  }
  const wp = payload.wp_meta && typeof payload.wp_meta === "object" ? payload.wp_meta : {};
  const project = {
    id: payload.id ?? null,
    name: String(payload.name ?? "").trim() || null,
    app_type: String(payload.app_type ?? "").trim() || null,
    postType: String(payload.postType ?? "").trim() || null,
    currentPageId: payload.currentPageId ?? null,
  };

  return {
    project,
    wordpress: readWordPressConnection(wp),
  };
}

function activeProjectSummary() {
  if (!session) return null;
  return {
    ...session.project,
    wordpressConfigured: session.wordpress.configured,
    wordpressIncomplete: session.wordpress.incomplete,
    websiteUrl: session.wordpress.websiteUrl,
    username: session.wordpress.username,
    appPasswordConfigured: Boolean(session.wordpress.appPassword),
  };
}

function sessionKey(value) {
  if (!value) return null;
  return JSON.stringify({
    project: value.project,
    wordpress: {
      configured: value.wordpress.configured,
      websiteUrl: value.wordpress.websiteUrl,
      username: value.wordpress.username,
      appPassword: value.wordpress.appPassword,
    },
  });
}

function applyEnvironment() {
  if (!session) return;
  const workspaceRoot = defaultWorkspaceRoot();
  try {
    fs.mkdirSync(workspaceRoot, { recursive: true });
  } catch (error) {
    console.warn("[MCP] Could not create the workspace folder:", error?.message);
  }

  const wp = session.wordpress;
  const values = {
    INFINITY_MCP_TRANSPORT: "streamable-http",
    INFINITY_WP_URL: wp.configured ? wp.websiteUrl : null,
    INFINITY_WP_USERNAME: wp.configured ? wp.username : null,
    INFINITY_WP_APP_PASSWORD: wp.configured ? wp.appPassword : null,
    INFINITY_PROJECT_ID: session.project.id == null ? "" : String(session.project.id),
    INFINITY_MCP_PROJECT_CONTEXT: JSON.stringify(session.project),
    INFINITY_WORKSPACE_ROOT: workspaceRoot,
    INFINITY_DOCS_ROOT: docsRoot(),
    INFINITY_MCP_CONFIG_PATH: path.join(app.getPath("userData"), "mcp-config.json"),
    // App sessions never fall back to an old on-disk config for another project.
    INFINITY_MCP_IGNORE_FILE_CONFIG: "1",
  };

  for (const [key, value] of Object.entries(values)) {
    if (value) process.env[key] = value;
    else delete process.env[key];
  }
}

function clearSession() {
  session = null;
  for (const key of SESSION_ENV_KEYS) delete process.env[key];
}

function maskedUrl(url) {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.has("token")) parsed.searchParams.set("token", "REDACTED");
    return parsed.toString();
  } catch {
    return "";
  }
}

function tunnelState(kind) {
  if (kind === "fixed") {
    return {
      tunnel: fixedTunnel,
      ready: fixedTunnelReady,
      error: fixedTunnelError,
      provider: "ngrok",
      fixed: true,
    };
  }
  return {
    tunnel: quickTunnel,
    ready: quickTunnelReady,
    error: quickTunnelError,
    provider: "cloudflare-quick-tunnel",
    fixed: false,
  };
}

function statusForState(state) {
  if (state.tunnel) return state.ready ? "running" : "starting";
  if (state.error) return "error";
  return runtime ? "starting" : "stopped";
}

function primaryTunnelState() {
  return fixedTunnel ? tunnelState("fixed") : tunnelState("quick");
}

function publicStatus() {
  const primary = primaryTunnelState();
  const fixed = tunnelState("fixed");
  const quick = tunnelState("quick");
  return {
    running: Boolean(runtime),
    url: maskedUrl(runtime?.url),
    linkAvailable: Boolean(runtime),
    publicUrl: maskedUrl(primary.tunnel?.url),
    publicLinkAvailable: Boolean(primary.tunnel && primary.ready),
    localHttpsUrl: maskedUrl(localHttpsRuntime?.url),
    localHttpsLinkAvailable: Boolean(localHttpsRuntime),
    localHttpsError: localHttpsError || "",
    localHttpsCertificatePath: localHttpsRuntime?.certificatePath || "",
    tunnelStatus: statusForState(primary),
    tunnelError: primary.error || "",
    publicProvider: primary.tunnel ? primary.provider : null,
    publicLinkFixed: Boolean(fixed.tunnel),
    fixedPublicUrl: maskedUrl(fixed.tunnel?.url),
    fixedPublicLinkAvailable: Boolean(fixed.tunnel && fixed.ready),
    fixedTunnelStatus: statusForState(fixed),
    fixedTunnelError: fixed.error || "",
    quickPublicUrl: maskedUrl(quick.tunnel?.url),
    quickPublicLinkAvailable: Boolean(quick.tunnel && quick.ready),
    quickTunnelStatus: statusForState(quick),
    quickTunnelError: quick.error || "",
    fixedLink: fixedLink.status(),
    linkIdentity: linkIdentity.status(),
    token: "",
    port: runtime?.port ?? null,
    localPortInfo: {
      http: runtime?.port ?? null,
      https: localHttpsRuntime?.port ?? null,
      preferred: { ...localPorts.DEFAULTS },
      saved: localPorts.read(app.getPath("userData")),
    },
    host: runtime?.host ?? "127.0.0.1",
    workspaceRoot: defaultWorkspaceRoot(),
    packaged: app.isPackaged,
    activeProject: activeProjectSummary(),
  };
}

function setTunnelState(kind, next) {
  if (kind === "fixed") {
    fixedTunnel = next.tunnel ?? null;
    fixedTunnelReady = Boolean(next.ready);
    fixedTunnelError = next.error ?? null;
  } else {
    quickTunnel = next.tunnel ?? null;
    quickTunnelReady = Boolean(next.ready);
    quickTunnelError = next.error ?? null;
  }
}

function currentTunnelGeneration(kind) {
  return kind === "fixed" ? fixedTunnelGeneration : quickTunnelGeneration;
}

function bumpTunnelGeneration(kind) {
  return kind === "fixed" ? ++fixedTunnelGeneration : ++quickTunnelGeneration;
}

function startTunnelHealer() {
  if (tunnelHealTimer) return;
  tunnelHealTimer = setInterval(() => {
    if (!runtime) return;
    if (tunnelLaunchInflight.fixed || tunnelLaunchInflight.quick) return;
    const fixed = tunnelState("fixed");
    const quick = tunnelState("quick");
    const needsFixed =
      !fixed.tunnel && Boolean(fixed.error) && Boolean(fixedLink.resolveToken());
    const needsQuick = !quick.tunnel && Boolean(quick.error);
    if (!needsFixed && !needsQuick) return;
    retryFailedTunnels().catch(() => {});
  }, TUNNEL_HEAL_INTERVAL_MS);
  tunnelHealTimer.unref?.();
}

function stopTunnelHealer() {
  if (!tunnelHealTimer) return;
  clearInterval(tunnelHealTimer);
  tunnelHealTimer = null;
}

// Clear a tunnel that died after it had already reported ready. The generation
// check ignores the exit of a tunnel that was intentionally replaced or closed.
function watchTunnelExit(kind, generation, started, fallback) {
  if (!started || typeof started.exited?.then !== "function") return;
  started.exited
    .then(() => {
      if (generation !== currentTunnelGeneration(kind)) return;
      if (!runtime) return;
      if (!tunnelState(kind).tunnel) return;
      setTunnelState(kind, {
        tunnel: null,
        ready: false,
        error: `${fallback.ready} It disconnected and is being restarted.`,
      });
    })
    .catch(() => {});
}

// Synchronous best-effort teardown used on app quit. It releases the free ngrok
// dev domain immediately so the next launch does not race "endpoint already
// online" and the saved connector link keeps working.
function shutdownNow() {
  stopTunnelHealer();
  for (const kind of ["fixed", "quick"]) {
    const current = tunnelState(kind).tunnel;
    // Bump first so the exit watcher does not try to "heal" a tunnel that is
    // being intentionally torn down during quit.
    bumpTunnelGeneration(kind);
    try {
      current?.kill?.();
    } catch {
      // Already gone.
    }
  }
}

async function closeTunnel() {
  stopTunnelHealer();
  bumpTunnelGeneration("fixed");
  bumpTunnelGeneration("quick");
  const closing = [];
  for (const kind of ["fixed", "quick"]) {
    const current = tunnelState(kind).tunnel;
    setTunnelState(kind, { tunnel: null, ready: false, error: null });
    if (current) closing.push(current.close());
  }
  if (closing.length) await Promise.all(closing);
}

async function closeLocalHttps() {
  const current = localHttpsRuntime;
  localHttpsRuntime = null;
  localHttpsError = null;
  if (current) await current.close();
}

async function ensureLocalHttps(module) {
  if (!runtime) return;
  await closeLocalHttps();

  try {
    const credentials = module.ensureLocalTlsCredentials({ directory: localTlsDirectory() });
    const started = await localPorts.startWithFixedPort({
      start: (options) => module.startHttpMcpServer(options),
      directory: app.getPath("userData"),
      key: "https",
      reservedPorts: [localPorts.DEFAULTS.http, runtime?.port],
      options: {
        host: "127.0.0.1",
        token: runtime.token,
        publicMode: false,
        tls: { key: credentials.key, cert: credentials.cert },
      },
    });
    localHttpsRuntime = {
      ...started,
      certificatePath: credentials.certPath,
      certificate: credentials.certificate,
      fingerprint: credentials.fingerprint,
    };
    localHttpsError = null;
  } catch (error) {
    localHttpsError = error?.message || "Could not start the local HTTPS MCP listener.";
  }
}

async function launchManagedTunnel(kind, start, fallback) {
  const generation = bumpTunnelGeneration(kind);
  tunnelLaunchInflight[kind] += 1;
  setTunnelState(kind, { tunnel: null, ready: false, error: null });

  let started = null;
  try {
    started = await start();
    if (generation !== currentTunnelGeneration(kind)) {
      await started.close();
      return null;
    }

    const publicUrl = new URL(started.url);
    publicUrl.searchParams.set("token", runtime.token);
    setTunnelState(kind, {
      tunnel: { ...started, url: publicUrl.toString() },
      ready: skipTunnelReadyCheck,
      error: null,
    });
    watchTunnelExit(kind, generation, started, fallback);

    started.ready
      .then(() => {
        if (generation !== currentTunnelGeneration(kind)) return;
        setTunnelState(kind, {
          tunnel: tunnelState(kind).tunnel,
          ready: true,
          error: null,
        });
      })
      .catch((error) => {
        if (generation !== currentTunnelGeneration(kind)) return;
        setTunnelState(kind, {
          tunnel: null,
          ready: false,
          error: error?.message || fallback.ready,
        });
        started.close().catch(() => {});
      });
    return started.url;
  } catch (error) {
    if (generation === currentTunnelGeneration(kind)) {
      setTunnelState(kind, {
        tunnel: null,
        ready: false,
        error: error?.message || fallback.create,
      });
    }
    return null;
  } finally {
    tunnelLaunchInflight[kind] = Math.max(0, tunnelLaunchInflight[kind] - 1);
  }
}

async function launchFixedTunnel(resolved) {
  if (!resolved) {
    bumpTunnelGeneration("fixed");
    setTunnelState("fixed", { tunnel: null, ready: false, error: null });
    return;
  }

  const command = fixedLinkCommand();
  if (!command) {
    bumpTunnelGeneration("fixed");
    setTunnelState("fixed", {
      tunnel: null,
      ready: false,
      error: "The bundled fixed HTTPS tunnel is missing from this installation.",
    });
    return;
  }

  const start = (hostname) =>
    fixedLink.startTunnel({
      port: runtime.port,
      command,
      token: resolved.token,
      hostname,
      skipReadyCheck: skipTunnelReadyCheck,
    });
  const fallback = {
    ready: "The fixed HTTPS link did not become reachable.",
    create: "Could not create the fixed HTTPS tunnel.",
  };
  const pinRejected = () => PIN_REJECTION_PATTERN.test(fixedTunnelError || "");

  const closeCurrentFixedTunnel = async () => {
    const current = tunnelState("fixed").tunnel;
    setTunnelState("fixed", { tunnel: null, ready: false, error: null });
    if (current) await current.close();
  };

  // A free ngrok account can only use its one static "dev domain". Requesting
  // any other hostname fails with ERR_NGROK_313 and kills the tunnel, so only an
  // explicit dev domain is ever passed as `--url`. When no pin is saved, ask the
  // account that owns the stored authtoken for its free dev domain and pin it
  // automatically; no manual claim/retry is needed after an outage.
  let devDomain = await fixedLink.autoPinDevDomain(resolved.token);
  if (devDomain) {
    const startedUrl = await launchManagedTunnel("fixed", () => start(devDomain), fallback);

    if (startedUrl) {
      const startedHost = new URL(startedUrl).hostname.toLowerCase();
      if (startedHost === devDomain.toLowerCase()) {
        fixedLink.rememberHost(startedUrl);
        return;
      }
      // ngrok ignored the requested domain; keeping that pin would show a
      // permanent URL while actually serving a different host.
      fixedLink.rememberRejectedDevDomain(devDomain);
      fixedLink.clearDevDomain();
      await closeCurrentFixedTunnel();
    } else if (!pinRejected()) {
      // Offline or slow start: keep the pin so the next WiFi retry reuses it
      // instead of rotating the public link to a random host.
      return;
    } else {
      fixedLink.rememberRejectedDevDomain(devDomain);
      fixedLink.clearDevDomain();
    }

    const alternate = await fixedLink.autoPinDevDomain(resolved.token);
    if (alternate) {
      const alternateUrl = await launchManagedTunnel("fixed", () => start(alternate), fallback);
      if (alternateUrl) {
        fixedLink.rememberHost(alternateUrl);
        return;
      }
      if (!pinRejected()) return;
      fixedLink.rememberRejectedDevDomain(alternate);
      fixedLink.clearDevDomain();
    }
  }

  const startedUrl = await launchManagedTunnel("fixed", () => start(""), fallback);
  if (startedUrl) fixedLink.rememberHost(startedUrl);
}

async function launchQuickTunnel() {
  const command = cloudflaredCommand();
  if (!command) {
    bumpTunnelGeneration("quick");
    setTunnelState("quick", {
      tunnel: null,
      ready: false,
      error: "The bundled temporary HTTPS tunnel is missing from this installation.",
    });
    return;
  }

  await launchManagedTunnel(
    "quick",
    () =>
      startTunnel({
        port: runtime.port,
        command,
        skipReadyCheck: skipTunnelReadyCheck,
      }),
    {
      ready: "The temporary HTTPS link did not become reachable.",
      create: "Could not create the temporary HTTPS tunnel.",
    },
  );
}

async function ensureTunnel() {
  if (!runtime) return;
  startTunnelHealer();
  await Promise.all([launchFixedTunnel(fixedLink.resolveToken()), launchQuickTunnel()]);
}

async function retryFailedTunnels() {
  if (!runtime) return;
  if (tunnelLaunchInflight.fixed || tunnelLaunchInflight.quick) return;
  const tasks = [];
  const fixed = tunnelState("fixed");
  const quick = tunnelState("quick");
  const resolved = fixedLink.resolveToken();
  if (resolved && !fixed.tunnel && fixed.error) tasks.push(launchFixedTunnel(resolved));
  if (!quick.tunnel && quick.error) tasks.push(launchQuickTunnel());
  if (tasks.length) await Promise.all(tasks);
}

async function startLocked(payload) {
  const nextSession = buildSession(payload);
  installDeployBridge();
  if (runtime && sessionKey(session) === sessionKey(nextSession)) {
    // A previous tunnel or local HTTPS attempt may have failed while the
    // primary server kept running. Starting again retries both links without
    // losing the active session.
    const module = await import(mcpModuleUrl());
    await retryFailedTunnels();
    if (!localHttpsRuntime || localHttpsError) await ensureLocalHttps(module);
    return;
  }

  if (runtime) {
    const current = runtime;
    runtime = null;
    await closeTunnel();
    await closeLocalHttps();
    await current.close();
    clearSession();
  } else {
    await closeTunnel();
    await closeLocalHttps();
  }

  session = nextSession;
  applyEnvironment();

  let started = null;
  try {
    const module = await import(mcpModuleUrl());
    started = await localPorts.startWithFixedPort({
      start: (options) => module.startHttpMcpServer(options),
      directory: app.getPath("userData"),
      key: "http",
      reservedPorts: [localPorts.DEFAULTS.https],
      options: {
        host: "127.0.0.1",
        publicMode: true,
        token: linkIdentity.getToken(),
      },
    });
    runtime = started;
    await ensureLocalHttps(module);
    await ensureTunnel();
  } catch (error) {
    await closeLocalHttps();
    if (started) await started.close();
    runtime = null;
    clearSession();
    throw error;
  }
}

async function stopLocked() {
  if (
    !runtime &&
    !tunnelState("fixed").tunnel &&
    !tunnelState("quick").tunnel &&
    !localHttpsRuntime
  ) {
    return;
  }
  const current = runtime;
  runtime = null;
  await closeTunnel();
  await closeLocalHttps();
  if (current) await current.close();
  clearSession();
}

async function start(payload) {
  await serialized(() => startLocked(payload));
  return publicStatus();
}

async function restart(payload) {
  await serialized(async () => {
    await stopLocked();
    await startLocked(payload);
  });
  return publicStatus();
}

async function stop() {
  await serialized(() => stopLocked());
  return publicStatus();
}

async function shutdown() {
  try {
    await stop();
  } catch (error) {
    console.warn("[MCP] Shutdown failed:", error?.message);
  }
}

function status() {
  return publicStatus();
}

function isRunning() {
  return Boolean(runtime);
}

async function copyLink() {
  if (!runtime) throw new Error("Start the MCP server before copying its link.");
  await clipboard.writeText(runtime.url);
  return { copied: true };
}

async function copyPublicLink() {
  const primary = primaryTunnelState();
  if (!primary.tunnel || !primary.ready) {
    throw new Error(
      primary.error ||
        "The public HTTPS MCP link is not ready yet. Wait for the tunnel or restart the server.",
    );
  }
  await clipboard.writeText(primary.tunnel.url);
  return { copied: true };
}

async function copyQuickPublicLink() {
  const quick = tunnelState("quick");
  if (!quick.tunnel || !quick.ready) {
    throw new Error(
      quick.error ||
        "The temporary HTTPS MCP link is not ready yet. Wait for the tunnel or restart the server.",
    );
  }
  await clipboard.writeText(quick.tunnel.url);
  return { copied: true };
}

async function copyLocalHttpsLink() {
  if (!localHttpsRuntime) {
    throw new Error(
      localHttpsError || "The local HTTPS MCP link is not available. Restart the server.",
    );
  }
  await clipboard.writeText(localHttpsRuntime.url);
  return { copied: true };
}

async function copyLocalHttpsCertificate() {
  if (!localHttpsRuntime) {
    throw new Error(
      localHttpsError || "The local HTTPS MCP certificate is not available. Restart the server.",
    );
  }
  await clipboard.writeText(localHttpsRuntime.certificate);
  return { copied: true };
}

// Copies the exact permanent MCP link from the pinned dev domain and the
// encrypted link token. Nothing containing the real token is returned to IPC.
async function copyPermanentLink() {
  const state = fixedLink.status();
  if (!state?.stable || !state?.host) {
    throw new Error(
      "The permanent MCP link is not ready yet. Start the server once so the free dev domain is saved.",
    );
  }
  const token = linkIdentity.getToken();
  await clipboard.writeText(`https://${state.host}/mcp?token=${token}`);
  return { copied: true };
}

function fixedLinkStatus() {
  return fixedLink.status();
}

function setFixedLinkToken(payload) {
  return fixedLink.setToken(payload?.token ?? payload);
}

function clearFixedLinkToken() {
  return fixedLink.clearToken();
}

function rotateLinkToken() {
  return linkIdentity.rotateToken();
}

module.exports = {
  start,
  restart,
  stop,
  shutdown,
  // Synchronous kill of the tunnel children, called on app quit before the
  // async shutdown so the free dev domain is released immediately.
  shutdownNow,
  status,
  isRunning,
  copyLink,
  copyPublicLink,
  copyPermanentLink,
  copyQuickPublicLink,
  copyLocalHttpsLink,
  copyLocalHttpsCertificate,
  fixedLinkStatus,
  setFixedLinkToken,
  clearFixedLinkToken,
  rotateLinkToken,
};

