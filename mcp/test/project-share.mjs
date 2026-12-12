// Whole-project live share link: static site serving, page switcher, and the
// desktop/MCP/UI wiring. No tunnel is spawned and no secret is printed.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const requireFromRepo = createRequire(path.join(repo, "package.json"));
const share = requireFromRepo("./desktop/utils/project-share.cjs");
const read = (relative) => fs.readFileSync(path.join(repo, relative), "utf8");
const listingFor = (content) => [...content.keys()].map((item) => ({ path: item, kind: "file" }));
const servedIndex = (root) => fs.readdirSync(path.join(root, "project-share"))
  .filter((name) => name.startsWith("project-1"))
  .map((name) => path.join(root, "project-share", name, "index.html"))
  .filter((file) => fs.existsSync(file))
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");
const activeShareDir = (root) => fs.readdirSync(path.join(root, "project-share"))
  .filter((name) => name.startsWith("project-1"))
  .map((name) => path.join(root, "project-share", name))
  .find((dir) => fs.existsSync(path.join(dir, "index.html")));

const files = share.filterShareFiles([
  { path: "index.html", kind: "file" },
  { path: "pages/admin.html", kind: "file" },
  { path: "css/admin.css", kind: "file" },
  { path: "editor/symbols/abc/abc.css", kind: "file" },
  { path: "editor/templates/tpl/tpl.css", kind: "file" },
  { path: "editor/symbols/abc/abc.html", kind: "file" },
  { path: "editor/pages/admin.html", kind: "file" },
  { path: "ai/chat.json", kind: "file" },
  { path: "posts/page.json", kind: "file" },
  { path: "infinitely.json", kind: "file" },
  { path: "screenshot.webp", kind: "file" },
  { path: "admin-preview.png", kind: "file" },
  { path: ".env", kind: "file" },
  { path: "secrets/key.pem", kind: "file" },
  { path: "mcp-config.json", kind: "file" },
  { path: "../secret.txt", kind: "file" },
]);
assert.deepEqual(files, [
  "index.html",
  "pages/admin.html",
  "css/admin.css",
  "editor/symbols/abc/abc.css",
  "editor/templates/tpl/tpl.css",
]);
assert.deepEqual(share.pagesFromFiles(files), ["index", "admin"]);

const nav = share.injectShareNav("<html><body><main>home</main></body></html>", ["index", "admin", "dashboard"]);
assert.match(nav, /id="infinitely-live-share-nav"/);
assert.match(nav, /href="\/index\.html"/);
assert.match(nav, /href="\/pages\/admin\.html"/);
assert.match(nav, /href="\/pages\/dashboard\.html"/);
assert.match(nav, /<\/nav><\/body>/);

// Hash routes are never sent to the static server, so shared HTML must carry a
// client-side guard that keeps /#/shop from falling back to the root page.
const guard = share.hashRouteGuardScript();
assert.match(guard, /infinitely-live-share-hash-route/);
assert.match(guard, /history\.replaceState/);
assert.match(guard, /addEventListener\("click"/);
assert.match(guard, /"popstate"/);
assert.match(nav, /infinitely-live-share-hash-route/);

assert.equal(share.parseSiteUrl("tunnel https://fresh-Abc123.trycloudflare.com/ established"), "https://fresh-abc123.trycloudflare.com/");
assert.equal(share.parseSiteUrl("nothing here"), null);

// A local static server must serve every generated page and never escape root.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-"));
try {
  fs.mkdirSync(path.join(root, "pages"));
  fs.mkdirSync(path.join(root, "css"));
  fs.mkdirSync(path.join(root, "scripts"));
  fs.writeFileSync(path.join(root, "index.html"), "<html><body><main>home</main></body></html>");
  fs.writeFileSync(path.join(root, "pages", "admin.html"), "<html><body>admin</body></html>");
  fs.writeFileSync(path.join(root, "css", "admin.css"), "body{color:red}");
  fs.writeFileSync(path.join(root, "scripts", "gsap.min.js"), "window.gsap=1;");
  fs.writeFileSync(path.join(root, "secret.txt"), "do not serve");

  const server = share.createStaticServer(root, ["index", "admin"]);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address()?.port;
  const get = (pathname) =>
    new Promise((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${port}${pathname}`, (response) => {
          let body = "";
          response.on("data", (chunk) => { body += chunk; });
          response.on("end", () => resolve({ status: response.statusCode, body }));
        })
        .on("error", reject);
    });

  const home = await get("/");
  assert.equal(home.status, 200);
  assert.match(home.body, /home/);
  assert.match(home.body, /infinitely-live-share-nav/);

  const admin = await get("/pages/admin.html");
  assert.equal(admin.status, 200);
  assert.match(admin.body, /admin/);
  assert.match(admin.body, /href="\/index\.html"/);

  const css = await get("/css/admin.css");
  assert.equal(css.status, 200);
  assert.match(css.body, /color:red/);

  // Generated script tags include query strings such as ?source=preview.
  const script = await get("/scripts/gsap.min.js?source=preview");
  assert.equal(script.status, 200);
  assert.match(script.body, /window\.gsap/);

  // URL normalizes encoded dot segments before decodeURIComponent, but an
  // encoded slash survives long enough to attempt a real root escape.
  const blocked = await get("/..%2fsecret.txt");
  assert.equal(blocked.status, 403);
  await new Promise((resolve) => server.close(resolve));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

// Lifecycle: a mocked tunnel must stay alive and be reported as running.
// This guards the generation check and waitUntilReachable contract.
const shareRoot = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-manager-"));
try {
  const html = "<html><body>fixture</body></html>";
  const fakeBridge = {
    call: async (op) => {
      if (op === "opfs.list") {
        return {
          entries: [
            { path: "index.html", kind: "file" },
            { path: "pages/admin.html", kind: "file" },
            { path: "css/index.css", kind: "file" },
          ],
        };
      }
      if (op === "opfs.read") {
        return { bytes: Buffer.byteLength(html), base64: Buffer.from(html).toString("base64") };
      }
      throw new Error(`Unexpected bridge op ${op}`);
    },
  };
  const child = { killed: false, kill() { this.killed = true; } };
  const manager = share.createProjectShare({
    app: { getPath: () => shareRoot },
    bridge: fakeBridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: async () => ({ url: "https://fresh-abc123.trycloudflare.com/", child }),
    probe: async () => true,
  });

  const live = await manager.getLink({ projectId: 1, projectName: "Test", appType: "normal" });
  assert.equal(live.running, true, `Live share failed: ${live.error}`);
  assert.equal(live.url, "https://fresh-abc123.trycloudflare.com/");
  assert.deepEqual(live.pages, ["index", "admin"]);
  assert.equal(child.killed, false);

  // The public URL must contain every runtime file referenced by generated HTML.
  const liveDir = activeShareDir(shareRoot);
  assert.ok(liveDir, "The live share directory was not created.");
  for (const runtime of [
    "scripts/gsap.min.js",
    "scripts/scrollTrigger.min.js",
    "scripts/splitText.min.js",
    "scripts/initGsap.js",
    "scripts/p-vue.js",
    "scripts/initPVue.js",
    "scripts/logsHandler.js",
    "scripts/iframeLogs.js",
    "scripts/previewHmr.dev.js",
    "scripts/auto-animate.js",
    "scripts/petite-vue-animated.js",
    "scripts/pVuePlugins.js",
    "scripts/dev.js",
    "scripts/infinitely.js",
    "styles/style.css",
    "styles/global-rules.css",
  ]) {
    assert.ok(
      fs.existsSync(path.join(liveDir, runtime)),
      `Live share is missing runtime asset ${runtime}.`,
    );
  }
  assert.match(fs.readFileSync(path.join(liveDir, "scripts", "gsap.min.js"), "utf8"), /gsap/i);

  const reused = await manager.getLink({ projectId: 1, projectName: "Test", appType: "normal" });
  assert.equal(reused.url, live.url);
  assert.equal(child.killed, false);

  const stopped = await manager.stop();
  assert.equal(stopped.running, false);
  assert.equal(child.killed, true);
} finally {
  fs.rmSync(shareRoot, { recursive: true, force: true });
}

// First creation copies the URL as soon as the tunnel assigns it; edge
// reachability is observed afterwards and must not delay the IPC response.
const fastRoot = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-fast-"));
try {
  const html = "<html><body>fast</body></html>";
  const bridge = {
    call: async (op) => {
      if (op === "opfs.list") {
        return { entries: [{ path: "index.html", kind: "file" }] };
      }
      if (op === "opfs.read") {
        return { bytes: Buffer.byteLength(html), base64: Buffer.from(html).toString("base64") };
      }
      throw new Error(`Unexpected bridge op ${op}`);
    },
  };
  const child = { killed: false, kill() { this.killed = true; } };
  let settleProbe = () => {};
  let probeSettled = false;
  const probeGate = new Promise((resolve) => {
    settleProbe = () => {
      probeSettled = true;
      resolve(true);
    };
  });
  const manager = share.createProjectShare({
    app: { getPath: () => fastRoot },
    bridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: async () => ({ url: "https://fast-abc123.trycloudflare.com/", child }),
    probe: () => probeGate,
  });

  const live = await manager.getLink({ projectId: 1, projectName: "Fast", appType: "normal" });
  assert.equal(live.running, true, `Fast share failed: ${live.error}`);
  assert.equal(live.url, "https://fast-abc123.trycloudflare.com/");
  assert.equal(live.ready, false);
  assert.equal(probeSettled, false, "getLink waited for the background reachability probe.");

  settleProbe();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(manager.status().ready, true);
  assert.ok(manager.status().readyAt);
  assert.equal(child.killed, false);
  await manager.stop();
} finally {
  fs.rmSync(fastRoot, { recursive: true, force: true });
}

// Saves must refresh the same URL in place, including page list changes.
const liveRoot = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-live-"));
try {
  const content = new Map([
    ["index.html", "<html><body>V1</body></html>"],
    ["pages/admin.html", "<html><body>admin V1</body></html>"],
  ]);
  const listing = () => [...content.keys()].map((item) => ({ path: item, kind: "file" }));
  const bridge = {
    call: async (op, params = {}) => {
      if (op === "project.list") {
        return { projects: [{ id: 1, name: "Test", current: true, appType: "normal" }], activeProjectId: 1 };
      }
      if (op === "opfs.list") return { entries: listing() };
      if (op === "opfs.read") {
        const text = content.get(params.path);
        if (text == null) throw new Error(`Missing fixture ${params.path}`);
        return { bytes: Buffer.byteLength(text), base64: Buffer.from(text).toString("base64") };
      }
      throw new Error(`Unexpected bridge op ${op}`);
    },
  };
  const children = [];
  const tunnelChild = () => {
    const child = { killed: false, kill() { this.killed = true; } };
    children.push(child);
    return child;
  };
  const manager = share.createProjectShare({
    app: { getPath: () => liveRoot },
    bridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: async () => ({ url: "https://fresh-abc123.trycloudflare.com/", child: tunnelChild() }),
    probe: async () => true,
  });
  const base = path.join(liveRoot, "project-share");
  const servedTexts = () => fs.readdirSync(base)
    .filter((name) => name.startsWith("project-1"))
    .map((name) => path.join(base, name))
    .filter((dir) => fs.existsSync(path.join(dir, "index.html")))
    .map((dir) => ({
      html: fs.readFileSync(path.join(dir, "index.html"), "utf8"),
      pages: fs.readdirSync(path.join(dir, "pages"), { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
        .map((entry) => entry.name),
    }));

  const live = await manager.getLink({ projectId: 1, projectName: "Test", appType: "normal" });
  assert.equal(live.running, true, `Live share failed: ${live.error}`);
  assert.ok(servedTexts().some((entry) => entry.html.includes("V1")));
  assert.equal(children.length, 1);

  content.set("index.html", "<html><body>V2</body></html>");
  const refreshed = await manager.refresh({ id: 1, app_type: "normal" });
  assert.equal(refreshed.running, true);
  assert.equal(refreshed.url, live.url);
  assert.equal(refreshed.startedAt, live.startedAt);
  assert.ok(refreshed.refreshedAt);
  assert.equal(children.length, 1);
  assert.equal(children[0].killed, false);
  assert.ok(servedTexts().some((entry) => entry.html.includes("V2")));
  assert.ok(!servedTexts().some((entry) => entry.html.includes("V1")));

  content.set("pages/about.html", "<html><body>about</body></html>");
  const withPage = await manager.refresh({ id: 1, app_type: "normal" });
  assert.ok(withPage.pages.includes("about"));
  assert.ok(servedTexts().some((entry) => entry.pages.includes("about.html")));

  content.delete("pages/about.html");
  const withoutPage = await manager.refresh({ id: 1, app_type: "normal" });
  assert.ok(!withoutPage.pages.includes("about"));
  assert.ok(!servedTexts().some((entry) => entry.pages.includes("about.html")));

  content.set("index.html", "<html><body>WRONG-PROJECT</body></html>");
  const wrongProject = await manager.refresh({ id: 2, app_type: "normal" });
  assert.equal(wrongProject.url, live.url);
  assert.ok(!servedTexts().some((entry) => entry.html.includes("WRONG-PROJECT")));

  const noShare = share.createProjectShare({
    app: { getPath: () => path.join(liveRoot, "empty") },
    bridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: async () => ({ url: "https://unused-abc123.trycloudflare.com/", child: tunnelChild() }),
    probe: async () => true,
  });
  const noShareStatus = await noShare.refresh({ id: 1, app_type: "normal" });
  assert.equal(noShareStatus.running, false);
  assert.equal(children.length, 1);
  await manager.stop();
} finally {
  fs.rmSync(liveRoot, { recursive: true, force: true });
}

// A save during tunnel startup must be applied after the build, on the same URL.
const queuedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-queued-"));
try {
  const content = new Map([["index.html", "<html><body>BEFORE</body></html>"]]);
  const bridge = {
    call: async (op, params = {}) => {
      if (op === "project.list") {
        return { projects: [{ id: 1, name: "Queued", current: true, appType: "normal" }], activeProjectId: 1 };
      }
      if (op === "opfs.list") return { entries: listingFor(content) };
      if (op === "opfs.read") {
        const text = content.get(params.path);
        return { bytes: Buffer.byteLength(text), base64: Buffer.from(text).toString("base64") };
      }
      throw new Error(`Unexpected bridge op ${op}`);
    },
  };
  let releaseTunnel = () => {};
  let markTunnelStarted = () => {};
  const tunnelStarted = new Promise((resolve) => { markTunnelStarted = resolve; });
  const child = { killed: false, kill() { this.killed = true; } };
  const manager = share.createProjectShare({
    app: { getPath: () => queuedRoot },
    bridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: () => {
      markTunnelStarted();
      return new Promise((resolve) => {
        releaseTunnel = () => resolve({ url: "https://queued-abc123.trycloudflare.com/", child });
      });
    },
    probe: async () => true,
  });
  const pendingLink = manager.getLink({ projectId: 1, projectName: "Queued", appType: "normal" });
  await tunnelStarted;
  content.set("index.html", "<html><body>AFTER</body></html>");
  await manager.refresh({ id: 1, app_type: "normal" });
  releaseTunnel();
  const live = await pendingLink;
  const served = servedIndex(queuedRoot);
  assert.equal(live.running, true, `Queued share failed: ${live.error}`);
  assert.equal(live.url, "https://queued-abc123.trycloudflare.com/");
  assert.match(served, /AFTER/);
  assert.doesNotMatch(served, /BEFORE/);
  assert.equal(child.killed, false);
  await manager.stop();
} finally {
  fs.rmSync(queuedRoot, { recursive: true, force: true });
}

// A refresh copied while stop() runs must never swap into the stopped share.
const stoppedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "infinitely-share-stop-"));
try {
  const content = new Map([["index.html", "<html><body>SAFE</body></html>"]]);
  let gateRead = false;
  let releaseRead = () => {};
  const baseBridge = {
    call: async (op, params = {}) => {
      if (op === "project.list") {
        return { projects: [{ id: 1, name: "Stop", current: true, appType: "normal" }], activeProjectId: 1 };
      }
      if (op === "opfs.list") return { entries: listingFor(content) };
      if (op === "opfs.read") {
        if (gateRead && params.path === "index.html") {
          gateRead = false;
          content.set("index.html", "<html><body>DANGER</body></html>");
          return await new Promise((resolve) => {
            releaseRead = () => {
              const text = content.get(params.path);
              resolve({ bytes: Buffer.byteLength(text), base64: Buffer.from(text).toString("base64") });
            };
          });
        }
        const text = content.get(params.path);
        return { bytes: Buffer.byteLength(text), base64: Buffer.from(text).toString("base64") };
      }
      throw new Error(`Unexpected bridge op ${op}`);
    },
  };
  const child = { killed: false, kill() { this.killed = true; } };
  const manager = share.createProjectShare({
    app: { getPath: () => stoppedRoot },
    bridge: baseBridge,
    clipboard: { writeText() {} },
    tunnelCommand: () => "fake-cloudflared",
    startTunnel: async () => ({ url: "https://stop-abc123.trycloudflare.com/", child }),
    probe: async () => true,
  });
  await manager.getLink({ projectId: 1, projectName: "Stop", appType: "normal" });
  gateRead = true;
  const refreshPromise = manager.refresh({ id: 1, app_type: "normal" });
  await new Promise((resolve) => setImmediate(resolve));
  const stopPromise = manager.stop();
  releaseRead();
  await Promise.all([refreshPromise, stopPromise]);
  const stopped = manager.status();
  assert.equal(stopped.running, false);
  assert.equal(child.killed, true);
  assert.doesNotMatch(servedIndex(stoppedRoot), /DANGER/);
} finally {
  fs.rmSync(stoppedRoot, { recursive: true, force: true });
}

// Wiring: desktop owns the tunnel, MCP gets a sanitized tool, UI gets a button.
const mainProcess = read("desktop/main-process.cjs");
assert.match(mainProcess, /createProjectShare/);
assert.match(mainProcess, /__INFINITY_MCP_SHARE_BRIDGE__/);
for (const channel of ["mcp:share-status", "mcp:share-link", "mcp:share-stop", "mcp:share-copy", "mcp:share-refresh"]) {
  assert.ok(mainProcess.includes(channel), `Missing desktop handler ${channel}.`);
}
assert.match(mainProcess, /projectShare\.refresh\(payload\)/);

const preload = read("desktop/preload.cjs");
for (const method of ["shareStatus", "shareLink", "shareStop", "shareCopy", "shareRefresh"]) {
  assert.match(preload, new RegExp(`${method}:`));
}

const shareTools = read("mcp/src/share-tools.js");
assert.match(shareTools, /inf_project_share/);
assert.match(shareTools, /inf_project_share_status/);
assert.doesNotMatch(shareTools, /token\s*:/);
assert.doesNotMatch(shareTools, /liveApproval/);

const projectShareSource = read("desktop/utils/project-share.cjs");
assert.match(projectShareSource, /function copyRuntimeAssets/);
assert.match(projectShareSource, /RUNTIME_ASSET_DIRS = \["scripts", "styles"\]/);
assert.match(projectShareSource, /SHAREABLE_REUSABLE_CSS/);
assert.match(projectShareSource, /copyRuntimeAssets\(app, rootDir\)/);
assert.match(projectShareSource, /function hashRouteGuardScript/);
assert.match(projectShareSource, /watchReadiness\(started\.url, shareGeneration\)/);
assert.doesNotMatch(projectShareSource, /await waitUntilReachable\(started\.url/);
assert.match(shareTools, /ready: Boolean\(status\.ready\)/);

const packageJson = JSON.parse(read("package.json"));
for (const packagedAsset of ["public/scripts/**/*", "public/styles/**/*"]) {
  assert.ok(
    packageJson.build.files.includes(packagedAsset),
    `Packaged app must include ${packagedAsset}.`,
  );
}

const serverSource = read("mcp/src/server.js");
assert.match(serverSource, /registerShareTools\(toolRegistry\)/);
assert.match(shareTools, /"inf_project_share"/);
assert.match(shareTools, /refreshedAt/);
assert.match(read("mcp/src/prompts.js"), /builder saves refresh that same URL in place/);

const helpers = read("src/helpers/functions.jsx");
assert.match(helpers, /export function notifyLiveShareRefresh/);
assert.match(helpers, /mcp\.shareRefresh\(\{ id, app_type: "normal" \}\)/);

const idb = read("src/plugins/IDB.jsx");
assert.match(idb, /notifyLiveShareRefresh\(projectID\)/);

const rendererBridge = read("src/desktop/mcpRendererBridge.js");
assert.match(rendererBridge, /notifyShareForPath\(relative\)/);
assert.match(rendererBridge, /notifyLiveShareRefresh\(getProjectId\(\)\)/);
assert.match(rendererBridge, /notifyLiveShareRefresh\(projectId\)/);

const pagesManager = read("src/components/Editor/Modals/PagesManager.jsx");
assert.match(pagesManager, /pages\/\$\{pageName\}\.html/);
assert.match(pagesManager, /notifyLiveShareRefresh\(projectId\)/);

const header = read("src/components/Editor/EditorHeader.jsx");
assert.match(header, /createLiveShareLink/);
assert.match(header, /const mcpApi = electronApi\?\.mcp/);
assert.match(header, /mcpApi\.shareLink\(/);
assert.match(header, /mcpApi\.shareCopy\(/);
assert.match(header, /shareEpochRef\.current \+= 1/);
assert.match(header, /shareEpoch !== shareEpochRef\.current/);
assert.match(header, /response\?\.status/);
assert.doesNotMatch(header, /electronApi\.shareCopy\(/);
assert.match(header, /navigator\.clipboard\.writeText\(url\)/);
assert.match(header, /mcpApi\.shareStatus\(\)/);
assert.match(header, /existing\?\.running/);
const createLinkIndex = header.indexOf("const createLiveShareLink");
const statusIndex = header.indexOf("mcpApi.shareStatus()", createLinkIndex);
const projectDataIndex = header.indexOf("getProjectData()", createLinkIndex);
assert.ok(
  statusIndex > -1 && statusIndex < projectDataIndex,
  "Repeated copy must check the running share before any project-data read.",
);
assert.match(header, /copy live link/);
assert.match(header, /Icons\.liveLink/);
assert.match(header, /onClick=\{createLiveShareLink\}/);
// The original file-share button keeps its own behavior and icon.
assert.match(header, /title="share"/);
assert.match(header, /shareProject\(\)/);
assert.match(header, /Icons\.share/);
const icons = read("src/components/Icons/Icons.jsx");
assert.match(icons, /liveLink:/);

// The share action belongs in the editor header, not the MCP dialog.
const dialog = read("src/components/McpServerDialog.jsx");
assert.doesNotMatch(dialog, /Live project share/);
assert.doesNotMatch(dialog, /api\.shareLink\(/);

console.log("OK: whole-project live share serves all pages, blocks escapes, and is wired through desktop, MCP, and UI.");
