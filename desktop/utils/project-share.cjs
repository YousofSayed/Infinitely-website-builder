"use strict";

// Temporary public HTTPS preview for normal builder projects. Generated project
// files and the builder's bundled runtime scripts/styles are copied out; no MCP
// token, workspace source, or credential ever enters the served directory or the
// public URL.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const https = require("node:https");
const { spawn } = require("node:child_process");
const { tunnelLookup, waitUntilReachable } = require("./mcp-tunnel.cjs");

const TUNNEL_URL_PATTERN = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
const MAX_SHARE_FILES = 500;
const MAX_SHARE_FILE_BYTES = 32 * 1024 * 1024;
const MAX_TOTAL_BYTES = 120 * 1024 * 1024;
const TUNNEL_START_TIMEOUT_MS = 60_000;
const TUNNEL_READY_TIMEOUT_MS = 90_000;

// Generated HTML loads these from the app's public root with absolute URLs.
// They must travel with the share snapshot or the public page shows 404s and
// `gsap is not defined`.
const RUNTIME_ASSET_DIRS = ["scripts", "styles"];
const RUNTIME_ASSET_PATTERN = /\.(?:js|mjs|css|map)$/i;
const MAX_RUNTIME_ASSET_FILES = 300;
const MAX_RUNTIME_ASSET_BYTES = 32 * 1024 * 1024;
const SHAREABLE_REUSABLE_CSS = /^editor\/(symbols|templates)\/[A-Za-z0-9_-]{1,160}\/[A-Za-z0-9_-]{1,160}\.css$/i;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Exported for tests: keeps generated hash routers on their requested route.
 * A hash is never sent to the static server, so this guard lives in the served
 * HTML. It re-announces the hash after the generated app mounts, preserves it
 * when same-page history calls omit it, and restores a same-page accidental
 * root navigation without ever touching a token or credential.
 */
function hashRouteGuardScript() {
  return `<script>
(() => {
  const KEY = "infinitely-live-share-hash-route";
  const AGE_MS = 8000;
  const read = () => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (
        !saved ||
        typeof saved.hash !== "string" ||
        !saved.hash.startsWith("#/") ||
        saved.path !== location.pathname ||
        saved.search !== location.search ||
        !Number.isFinite(saved.at) ||
        Date.now() - saved.at > AGE_MS
      ) {
        sessionStorage.removeItem(KEY);
        return null;
      }
      return saved.hash;
    } catch {
      return null;
    }
  };
  const remember = () => {
    if (!location.hash.startsWith("#/")) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        at: Date.now(),
        path: location.pathname,
        search: location.search,
        hash: location.hash,
      }));
    } catch {}
  };
  const clear = () => { try { sessionStorage.removeItem(KEY); } catch {} };

  remember();
  const savedHash = read();
  if (!location.hash && savedHash) {
    try {
      history.replaceState(history.state, "", location.pathname + location.search + savedHash);
    } catch {}
    clear();
  }

  const preserveHash = (method) => {
    const original = history[method];
    if (typeof original !== "function") return;
    history.__infinitelyHashPatched = history.__infinitelyHashPatched || {};
    if (history.__infinitelyHashPatched[method]) return;
    history.__infinitelyHashPatched[method] = true;
    history[method] = function (state, title, url) {
      if (typeof url === "string") {
        try {
          const target = new URL(url, location.href);
          const hash = location.hash || read() || "";
          if (
            hash &&
            target.origin === location.origin &&
            target.pathname === location.pathname &&
            !target.hash
          ) {
            target.hash = hash;
            url = target.pathname + target.search + target.hash;
          }
        } catch {}
      }
      return original.call(history, state, title, url);
    };
  };
  preserveHash("pushState");
  preserveHash("replaceState");

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    const anchor = target && target.closest && target.closest("a[href]");
    if (!anchor || anchor.getAttribute("href") !== "") return;
    if (!location.hash && !read()) return;
    event.preventDefault();
  }, true);

  const announceRoute = () => {
    if (!location.hash.startsWith("#/")) return;
    try {
      window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    } catch {
      window.dispatchEvent(new Event("popstate"));
    }
  };
  document.addEventListener("DOMContentLoaded", () => setTimeout(announceRoute, 0), { once: true });
  window.addEventListener("load", () => setTimeout(announceRoute, 0), { once: true });
})();
<\/script>`;
}

/** Exported for tests: adds a small page switcher without editing project files. */
function injectShareNav(html, pages, currentPath = "/index.html") {
  const doc = String(html ?? "");
  if (!/<\/body\s*>/i.test(doc)) return doc;

  const links = ["index", ...pages.filter((page) => page && page !== "index")]
    .filter((page, index, all) => all.indexOf(page) === index)
    .map((page) => {
      const href = page === "index" ? "/index.html" : `/pages/${encodeURIComponent(page)}.html`;
      const active = href === currentPath || (page === "index" && currentPath === "/");
      const style = active
        ? "background:rgba(255,255,255,.22);color:#fff"
        : "background:rgba(0,0,0,.42);color:#fff";
      return `<a href="${escapeHtml(href)}" style="padding:4px 9px;border-radius:999px;text-decoration:none;font:500 12px/1.4 system-ui,sans-serif;${style}">${escapeHtml(page)}</a>`;
    })
    .join("");

  const nav = `<nav id="infinitely-live-share-nav" style="position:fixed;z-index:2147483647;right:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:5px;max-width:min(90vw,560px);padding:6px;border-radius:999px;background:rgba(0,0,0,.28);backdrop-filter:blur(8px)">${links}</nav>`;
  const guard = hashRouteGuardScript();
  const withGuard = /<\/head\s*>/i.test(doc)
    ? doc.replace(/<\/head\s*>/i, `${guard}</head>`)
    : doc.replace(/<\/body\s*>/i, `${guard}</body>`);
  return withGuard.replace(/<\/body\s*>/i, `${nav}</body>`);
}

/** Exported for tests: only deploy-ready generated files are shared. */
function filterShareFiles(entries) {
  const blocked = ["ai/", "posts/", "node_modules/"];
  const blockedNames = new Set(["screenshot.webp", "infinitely.json", "admin-preview.png", "config.json"]);
  const blockedPattern = /(^|\/)\.[^/]|\.(env|key|pem|p12|pfx|enc|log)$|^(config|mcp|ngrok)[\w.-]*\.json$/i;
  return (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry && entry.kind === "file")
    .map((entry) => String(entry.path || "").replace(/\\/g, "/").replace(/^\.\//, ""))
    .filter((name) => name && !name.includes("..") && !path.isAbsolute(name))
    .filter((name) => !blocked.some((prefix) => name.startsWith(prefix)))
    // Source pages/config stay private, but generated pages link to symbol and
    // template CSS from these folders, so that CSS is deploy-ready output.
    .filter((name) => !name.startsWith("editor/") || SHAREABLE_REUSABLE_CSS.test(name))
    .filter((name) => !blockedNames.has(name))
    .filter((name) => !blockedPattern.test(name))
    .slice(0, MAX_SHARE_FILES);
}

function pagesFromFiles(files) {
  const pages = [];
  if (files.includes("index.html")) pages.push("index");
  for (const file of files) {
    const match = /^pages\/([^/]+)\.html$/i.exec(file);
    if (match) pages.push(decodeURIComponent(match[1]));
  }
  return [...new Set(pages)].slice(0, 200);
}

function cloudflaredCommand(app) {
  const candidates = [];
  if (app?.isPackaged && process.resourcesPath) {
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
  return candidates.find((candidate) => fs.existsSync(candidate)) || "cloudflared";
}

function createStaticServer(rootDirOrGetter, pagesOrGetter) {
  // Both values may be getters so an in-place refresh can change the served
  // snapshot without restarting the server or rotating the tunnel URL.
  const getRootDir = typeof rootDirOrGetter === "function" ? rootDirOrGetter : () => rootDirOrGetter;
  const getPages = typeof pagesOrGetter === "function" ? pagesOrGetter : () => pagesOrGetter;

  return http.createServer((req, res) => {
    const send = (status, headers, body = "") => {
      res.writeHead(status, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    };
    try {
      const rootValue = getRootDir();
      if (!rootValue) {
        send(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, "Live preview is restarting. Try again in a moment.");
        return;
      }
      const rootDir = path.resolve(String(rootValue));
      let pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
      if (pathname === "/" || pathname === "/index") pathname = "/index.html";
      if (pathname.endsWith("/")) pathname += "index.html";

      const target = path.resolve(rootDir, `.${pathname}`);
      if (target !== rootDir && !target.startsWith(`${rootDir}${path.sep}`)) {
        send(403, { "Content-Type": "text/plain; charset=utf-8" }, "Forbidden");
        return;
      }

      let file = target;
      let stat;
      try {
        stat = fs.statSync(file);
      } catch {
        send(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }, injectShareNav("<!DOCTYPE html><html><body><h1>Page not found</h1></body></html>", getPages(), pathname));
        return;
      }
      if (stat.isDirectory()) {
        file = path.join(file, "index.html");
        if (!fs.existsSync(file)) {
          send(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, "Not found");
          return;
        }
      }

      const extension = path.extname(file).toLowerCase();
      const type = MIME_TYPES[extension] || "application/octet-stream";
      if (type.startsWith("text/html")) {
        const html = fs.readFileSync(file, "utf8");
        send(200, { "Content-Type": type, "Cache-Control": "no-store" }, injectShareNav(html, getPages(), pathname));
        return;
      }

      send(200, { "Content-Type": type, "Cache-Control": "no-store" }, fs.readFileSync(file));
    } catch (error) {
      send(500, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, String(error?.message || error).slice(0, 300));
    }
  });
}

function probeSite(url) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const request = https.get(url, { lookup: tunnelLookup, timeout: 8000 }, (response) => {
      response.resume();
      done(response.statusCode >= 200 && response.statusCode < 400);
    });
    request.on("timeout", () => request.destroy());
    request.on("error", () => done(false));
  });
}

function parseSiteUrl(text) {
  const match = TUNNEL_URL_PATTERN.exec(String(text ?? ""));
  if (!match) return null;
  try {
    const parsed = new URL(match[0]);
    return `${parsed.origin}/`;
  } catch {
    return null;
  }
}

function startSiteTunnel(command, port) {
  const child = spawn(
    command,
    [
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
    ],
    { stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );

  return new Promise((resolve, reject) => {
    let settled = false;
    let url = "";
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };
    const collect = (chunk) => {
      const text = String(chunk);
      if (!url) url = parseSiteUrl(text) || "";
      if (url) finish(null, { url, child });
    };
    const timer = setTimeout(() => {
      finish(new Error("The live share tunnel did not provide a URL in time. Check the internet connection and try again."));
    }, TUNNEL_START_TIMEOUT_MS);
    timer.unref?.();

    child.stdout?.on("data", collect);
    child.stderr?.on("data", collect);
    child.once("error", (error) => {
      finish(new Error(`Live share tunnel failed: ${error?.message || error}`));
    });
    child.once("exit", (code, signal) => {
      if (!settled) {
        finish(new Error(`Live share tunnel stopped before a URL was ready (${code == null ? `signal ${signal}` : `exit code ${code}`}).`));
      }
    });
  });
}

function userDataPath(app) {
  return app?.getPath?.("userData") || path.join(os.homedir(), ".infinitely-studio");
}

function shareDirFor(app, projectId) {
  return path.join(userDataPath(app), "project-share", `project-${projectId}`);
}

function runtimeAssetsRoot(app) {
  const candidates = [];
  if (app?.isPackaged && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, "public"));
  }
  if (typeof app?.getAppPath === "function") {
    candidates.push(path.join(app.getAppPath(), "public"));
  }
  // Dev sessions and tests run from the source tree.
  candidates.push(path.join(__dirname, "..", "..", "public"));
  return (
    candidates.find((candidate) =>
      RUNTIME_ASSET_DIRS.every((dir) => fs.existsSync(path.join(candidate, dir))),
    ) || ""
  );
}

function copyRuntimeTree(sourceDir, targetDir, budget) {
  if (!fs.existsSync(sourceDir)) return;
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const source = path.join(sourceDir, entry.name);
    const target = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyRuntimeTree(source, target, budget);
      continue;
    }
    if (!entry.isFile() || !RUNTIME_ASSET_PATTERN.test(entry.name)) continue;

    budget.files += 1;
    budget.bytes += fs.statSync(source).size;
    if (budget.files > MAX_RUNTIME_ASSET_FILES) {
      throw new Error("The live preview runtime has too many files to share.");
    }
    if (budget.bytes > MAX_RUNTIME_ASSET_BYTES) {
      throw new Error("The live preview runtime is too large to share.");
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
}

/** Generated HTML references /scripts/* and /styles/* from the app public root. */
function copyRuntimeAssets(app, rootDir) {
  const publicDir = runtimeAssetsRoot(app);
  if (!publicDir) {
    throw new Error("Live preview runtime assets are missing. Reinstall Infinitely Studio.");
  }
  const budget = { files: 0, bytes: 0 };
  for (const dir of RUNTIME_ASSET_DIRS) {
    copyRuntimeTree(path.join(publicDir, dir), path.join(rootDir, dir), budget);
  }
}

function createProjectShare({
  app,
  bridge,
  clipboard,
  startTunnel = startSiteTunnel,
  tunnelCommand = cloudflaredCommand,
  probe = probeSite,
} = {}) {
  let state = {
    running: false,
    url: "",
    projectId: null,
    projectName: "",
    pages: [],
    startedAt: null,
    ready: false,
    readyAt: null,
    refreshedAt: null,
    error: "",
  };
  let server = null;
  let tunnelChild = null;
  let generation = 0;
  let pending = null;
  let starting = false;
  let refreshing = null;
  let refreshQueued = false;
  let refreshPayload = {};
  let activeRootDir = null;
  const pagesRef = { current: [] };

  const status = () => ({
    running: state.running,
    url: state.url,
    projectId: state.projectId,
    projectName: state.projectName,
    pages: [...state.pages],
    pageCount: state.pages.length,
    startedAt: state.startedAt,
    ready: Boolean(state.ready),
    readyAt: state.readyAt,
    refreshedAt: state.refreshedAt,
    temporary: true,
    error: state.error,
  });

  async function closeResources() {
    const child = tunnelChild;
    const currentServer = server;
    tunnelChild = null;
    server = null;
    if (child && !child.killed) {
      try { child.kill("SIGTERM"); } catch {}
    }
    if (currentServer) {
      await new Promise((resolve) => {
        try {
          currentServer.closeAllConnections?.();
          currentServer.close(() => resolve());
        } catch {
          resolve();
        }
      });
    }
  }

  async function stop(options = {}) {
    generation += 1;
    if (!options.keepQueued) refreshQueued = false;
    if (refreshing) await refreshing.catch(() => {});
    await closeResources();
    activeRootDir = null;
    pagesRef.current = [];
    state = {
      running: false,
      url: "",
      projectId: null,
      projectName: "",
      pages: [],
      startedAt: null,
      ready: false,
      readyAt: null,
      refreshedAt: null,
      error: "",
    };
    return status();
  }

  async function resolveProject(payload = {}) {
    let id = Number(payload.projectId ?? payload.id ?? 0) || 0;
    let name = String(payload.projectName ?? payload.name ?? "");
    let appType = String(payload.appType ?? payload.app_type ?? "").toLowerCase();
    if (!id || !appType) {
      const outcome = await bridge.call("project.list", {});
      const projects = Array.isArray(outcome?.projects) ? outcome.projects : [];
      const active = id
        ? projects.find((project) => Number(project.id) === id)
        : projects.find((project) => project.current) ||
          projects.find((project) => Number(project.id) === Number(outcome?.activeProjectId));
      if (active) {
        id = Number(active.id) || id;
        name = name || String(active.name || "");
        appType = appType || String(active.appType || active.app_type || "normal").toLowerCase();
      }
    }
    if (!id) throw new Error("Open a normal project in Infinitely Studio before creating a live link.");
    if (appType && appType !== "normal") {
      throw new Error("Live share links are for normal projects. WordPress sites use the deploy tools.");
    }
    return { id, name: name || `Project ${id}` };
  }

  async function copyProjectFiles(project, rootDir) {
    fs.rmSync(rootDir, { recursive: true, force: true });
    fs.mkdirSync(rootDir, { recursive: true });

    const listing = await bridge.call("opfs.list", { path: ".", recursive: true, limit: MAX_SHARE_FILES });
    const files = filterShareFiles(listing?.entries);
    if (!files.some((file) => file === "index.html" || /^pages\/[^/]+\.html$/i.test(file))) {
      throw new Error("This project has no generated pages yet. Save a page in the builder and try again.");
    }

    let total = 0;
    for (const relative of files) {
      const outcome = await bridge.call("opfs.read", { path: relative, encoding: "base64" });
      const bytes = Number(outcome?.bytes) || 0;
      total += bytes;
      if (total > MAX_TOTAL_BYTES) throw new Error("This project is too large for a temporary live link.");
      if (bytes > MAX_SHARE_FILE_BYTES) throw new Error(`A project file is too large to share: ${relative}.`);
      const target = path.resolve(rootDir, `.${path.posix.normalize(`/${relative}`)}`);
      if (!target.startsWith(`${rootDir}${path.sep}`)) throw new Error("Unsafe project file path.");
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, Buffer.from(String(outcome?.base64 || ""), "base64"));
    }

    // The builder serves runtime scripts/styles from its public root. The
    // public preview has no Vite server, so those exact files must be present
    // in the snapshot or the generated HTML logs 404s and `gsap` stays undefined.
    copyRuntimeAssets(app, rootDir);

    // buildPageContentFromData hardcodes /styles/style.css; keep a harmless
    // fallback for installs that genuinely lack that optional stylesheet.
    const stylesDir = path.join(rootDir, "styles");
    fs.mkdirSync(stylesDir, { recursive: true });
    if (!fs.existsSync(path.join(stylesDir, "style.css"))) {
      fs.writeFileSync(path.join(stylesDir, "style.css"), "/* Infinitely live preview */\n");
    }

    return pagesFromFiles(files);
  }

  // A renderer IPC message is only a hint. Re-read the active project in main
  // so a same-origin iframe cannot redirect a refresh to another project.
  async function activeProjectForRefresh(payload = {}) {
    const outcome = await bridge.call("project.list", {});
    const projects = Array.isArray(outcome?.projects) ? outcome.projects : [];
    const active = projects.find((project) => project.current) ||
      projects.find((project) => Number(project.id) === Number(outcome?.activeProjectId));
    if (!active) return null;

    const id = Number(active.id) || 0;
    const appType = String(active.appType || active.app_type || "normal").toLowerCase();
    const requestedId = Number(payload?.id ?? payload?.projectId ?? payload?.projectID ?? 0) || 0;
    if (!id || appType !== "normal") return null;
    if (requestedId && requestedId !== id) return null;
    return { id, name: String(active.name || `Project ${id}`) };
  }

  function watchReadiness(url, shareGeneration) {
    // The URL is returned as soon as the tunnel assigns it. Edge propagation
    // is observed in the background so the first copy is never held hostage by
    // DNS or a slow Cloudflare warm-up.
    void waitUntilReachable(url, probe, TUNNEL_READY_TIMEOUT_MS)
      .then(() => {
        if (generation !== shareGeneration || !state.running || state.url !== url) return;
        state = {
          ...state,
          ready: true,
          readyAt: new Date().toISOString(),
          error: "",
        };
      })
      .catch(() => {
        if (generation !== shareGeneration || !state.running || state.url !== url) return;
        state = {
          ...state,
          ready: false,
          readyAt: null,
        };
      });
  }

  async function build(project) {
    const shareGeneration = generation + 1;
    await stop({ keepQueued: true });
    generation = shareGeneration;

    try {
      const rootDir = shareDirFor(app, project.id);
      const pages = await copyProjectFiles(project, rootDir);
      pagesRef.current = pages;
      activeRootDir = rootDir;
      state = {
        ...state,
        projectId: project.id,
        projectName: project.name,
        pages,
        ready: false,
        readyAt: null,
        refreshedAt: null,
        error: "",
      };

      server = createStaticServer(() => activeRootDir, () => pagesRef.current);
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
      });
      const port = server.address()?.port;
      if (!port) throw new Error("Could not start the local live preview server.");

      const started = await startTunnel(tunnelCommand(app), port);
      if (generation !== shareGeneration) {
        try { started.child.kill("SIGTERM"); } catch {}
        await closeResources();
        return status();
      }
      tunnelChild = started.child;

      state = {
        running: true,
        url: started.url,
        projectId: project.id,
        projectName: project.name,
        pages,
        startedAt: new Date().toISOString(),
        ready: false,
        readyAt: null,
        refreshedAt: null,
        error: "",
      };
      watchReadiness(started.url, shareGeneration);
      return status();
    } catch (error) {
      await closeResources();
      if (generation === shareGeneration) {
        activeRootDir = null;
        pagesRef.current = [];
        state = {
          ...state,
          running: false,
          url: "",
          ready: false,
          readyAt: null,
          refreshedAt: null,
          error: String(error?.message || error),
        };
      }
      throw error;
    }
  }

  async function performRefresh(payload) {
    const active = await activeProjectForRefresh(payload);
    if (!state.running || !active || active.id !== state.projectId) return status();

    const copyGeneration = generation;
    const previousRoot = activeRootDir;
    const stageDir = path.join(
      userDataPath(app),
      "project-share",
      `project-${active.id}.stage-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );

    try {
      const pages = await copyProjectFiles(active, stageDir);
      if (generation !== copyGeneration || !state.running || state.projectId !== active.id) {
        fs.rmSync(stageDir, { recursive: true, force: true });
        return status();
      }

      // Swap the pointer first: request handlers read the getter on every
      // request, so the public URL never sees a half-copied directory.
      activeRootDir = stageDir;
      pagesRef.current = pages;
      state = {
        ...state,
        projectName: active.name || state.projectName,
        pages,
        refreshedAt: new Date().toISOString(),
        error: "",
      };
      if (previousRoot && previousRoot !== stageDir) {
        try { fs.rmSync(previousRoot, { recursive: true, force: true }); } catch {}
      }
      return status();
    } catch (error) {
      fs.rmSync(stageDir, { recursive: true, force: true });
      throw error;
    }
  }

  async function refresh(payload = {}) {
    refreshPayload = payload || {};
    // A save during tunnel startup must be applied after the build settles,
    // otherwise the fresh tunnel would serve the pre-save snapshot. `starting`
    // closes the gap before getLink() has assigned `pending`.
    if (starting || pending) {
      refreshQueued = true;
      return refreshing || status();
    }
    if (!state.running) return status();
    if (refreshing) {
      refreshQueued = true;
      return refreshing;
    }

    refreshing = (async () => {
      try {
        return await performRefresh(refreshPayload);
      } finally {
        refreshing = null;
        if (refreshQueued && state.running && !pending && !starting) {
          refreshQueued = false;
          void refresh(refreshPayload).catch(() => {});
        }
      }
    })();
    return refreshing;
  }

  async function getLink(payload = {}) {
    starting = true;
    try {
      const project = await resolveProject(payload);
      if (state.running && state.projectId === project.id && !payload.refresh) {
        if (refreshing) await refreshing.catch(() => {});
        if (refreshQueued && !pending && !starting) {
          refreshQueued = false;
          await refresh(refreshPayload).catch(() => {});
        }
        return status();
      }
      if (pending) return pending;

      pending = build(project).finally(async () => {
        pending = null;
        if (refreshQueued && state.running) {
          refreshQueued = false;
          await refresh(refreshPayload).catch(() => {});
        }
      });
      return pending;
    } finally {
      starting = false;
    }
  }

  async function copy() {
    if (!state.url) throw new Error("Create a live share link first.");
    const target = clipboard || require("electron").clipboard;
    target.writeText(state.url);
    return true;
  }

  return { status, getLink, refresh, stop, copy };
}

module.exports = {
  copyRuntimeAssets,
  createProjectShare,
  createStaticServer,
  filterShareFiles,
  hashRouteGuardScript,
  injectShareNav,
  pagesFromFiles,
  parseSiteUrl,
};
