// Universal WordPress gateway tests against a local mock HTTP server only.
// No live WordPress site is contacted.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(MCP_ROOT, "src", "index.js");
const USER = "mockuser";
const PASS = "mockpass";
const BASIC = `Basic ${Buffer.from(`${USER}:${PASS}`, "utf8").toString("base64")}`;
const SECRETS = ["LEAKME123", "NONCE123", "TOKEN123"];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const log = [];
const pageSchema = {
  namespace: "wp/v2",
  methods: ["GET", "POST"],
  endpoints: [
    { methods: ["GET"], args: {} },
    { methods: ["POST"], args: {} },
  ],
  schema: { title: "pages", type: "object" },
};
const rootDoc = {
  name: "Mock Site",
  description: "Local gateway fixture",
  routes: {
    "/": { methods: ["GET"] },
    "/wp/v2": { methods: ["GET"] },
    "/wp/v2/pages": pageSchema,
    "/custom/v1/report": { methods: ["GET"] },
  },
};
const namespaceDoc = {
  namespace: "wp/v2",
  routes: { "/wp/v2/pages": pageSchema },
};

const backend = createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const route = url.pathname;
    const auth = typeof req.headers.authorization === "string" ? req.headers.authorization : null;
    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    log.push({ method: req.method, route, auth, body });

    const send = (status, payload) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
    };

    if (auth !== BASIC) {
      return send(401, { code: "missing_auth", message: "missing auth" });
    }
    if (route === "/wp-json" && req.method === "GET") return send(200, rootDoc);
    if (route === "/wp-json/wp/v2" && req.method === "GET") return send(200, namespaceDoc);
    if (route === "/wp-json/wp/v2/pages" && req.method === "GET") {
      return send(200, [
        { id: 1, app_password: "LEAKME123", nonce: "NONCE123", token: "TOKEN123" },
      ]);
    }
    if (route === "/wp-json/wp/v2/pages" && req.method === "POST") {
      return send(201, { id: 2, created: true });
    }
    if (route === "/wp-json/custom/v1/undocumented" && req.method === "GET") {
      return send(200, { ok: true, source: "undocumented" });
    }
    if (route === "/wp-json/custom/v1/report" && req.method === "GET") {
      return send(200, { ok: true, source: "documented" });
    }
    for (const denied of [
      "/wp-json/wp/v2/inf_snippets",
      "/wp-json/infinitely-api/v1/snippets/anything",
      "/wp-json/infinitely-api/v1/connect",
      "/wp-json/infinitely-api/v1/proxy",
    ]) {
      if (route === denied) return send(200, { should_not_be_called: true });
    }
    return send(404, { code: "not_found", message: "no mock route" });
  });
});

await new Promise((resolve, reject) => {
  backend.once("error", reject);
  backend.listen(0, "127.0.0.1", resolve);
});
const port = backend.address().port;

const child = spawn(process.execPath, [SERVER], {
  cwd: MCP_ROOT,
  env: {
    ...process.env,
    INFINITY_WP_URL: `http://127.0.0.1:${port}`,
    INFINITY_WP_USERNAME: USER,
    INFINITY_WP_APP_PASSWORD: PASS,
  },
  stdio: ["pipe", "pipe", "pipe"],
});

let stdoutBuffer = "";
let stderrBuffer = "";
const pending = new Map();

child.stdout.on("data", (chunk) => {
  stdoutBuffer += chunk.toString("utf8");
  let index;
  while ((index = stdoutBuffer.indexOf("\n")) >= 0) {
    const line = stdoutBuffer.slice(0, index).trim();
    stdoutBuffer = stdoutBuffer.slice(index + 1);
    if (!line) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, timer } = pending.get(message.id);
      clearTimeout(timer);
      pending.delete(message.id);
      resolve(message);
    }
  }
});
child.stderr.on("data", (chunk) => {
  stderrBuffer += chunk.toString("utf8");
});

function request(id, method, params) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out waiting for ${method}. stderr: ${stderrBuffer.slice(0, 1000)}`));
    }, 15000);
    pending.set(id, { resolve, timer });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
}

function notify(method, params = {}) {
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
}

async function callTool(id, name, args = {}) {
  const raw = await request(id, "tools/call", { name, arguments: args });
  const text = raw.result?.content?.[0]?.text ?? "";
  let value = null;
  try {
    value = JSON.parse(text);
  } catch {
    value = null;
  }
  return { raw, text, value };
}

function assertNoSecrets(text, label) {
  for (const secret of SECRETS) assert(!text.includes(secret), `${label} leaked ${secret}.`);
  assert(!text.includes(BASIC), `${label} leaked an authorization header.`);
}

async function main() {
  const init = await request(1, "initialize", {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "infinitely-wp-gateway-test", version: "1.0.0" },
  });
  assert(!init.error, `initialize failed: ${JSON.stringify(init.error)}`);
  notify("notifications/initialized");

  // Root discovery.
  const root = await callTool(2, "inf_wp_discover_routes");
  assert(root.raw.result?.isError !== true, `Root discovery failed: ${root.text.slice(0, 500)}`);
  assert(root.value.routeCount >= 4, "Root discovery did not return route metadata.");
  assert(root.value.routes.some((item) => item.path === "/wp/v2/pages"), "Root route index missed /wp/v2/pages.");

  // Namespace discovery with schemas.
  const ns = await callTool(3, "inf_wp_discover_routes", {
    namespace: "wp/v2",
    includeSchemas: true,
    limit: 10,
  });
  assert(ns.raw.result?.isError !== true, `Namespace discovery failed: ${ns.text.slice(0, 500)}`);
  assert(ns.value.routes.some((item) => item.path === "/wp/v2/pages" && item.schema), "Namespace schemas were not included.");

  // Explicit schema lookup.
  const schema = await callTool(4, "inf_wp_route_schema", { path: "wp/v2/pages", method: "GET" });
  assert(schema.raw.result?.isError !== true, `Schema lookup failed: ${schema.text.slice(0, 500)}`);
  assert(schema.value.path === "/wp/v2/pages", "Schema lookup returned the wrong route.");
  assert(schema.value.schema?.title === "pages", "Schema lookup did not return the mock schema.");

  // Discovered GET through the universal gateway, with secret redaction.
  const pages = await callTool(5, "inf_wp_request", { method: "GET", path: "wp/v2/pages" });
  assert(pages.raw.result?.isError !== true, `Allowed GET failed: ${pages.text.slice(0, 800)}`);
  assert(pages.value.status === 200, `Unexpected status: ${pages.value.status}`);
  assert(pages.value.routeSource === "discovered", "Discovered route source was not recorded.");
  assert(pages.value.nonceUsed === false, "Gateway unexpectedly used a snippet nonce.");
  assert(pages.value.response?.[0]?.app_password === "[redacted]", "app_password was not redacted.");
  assert(pages.value.response?.[0]?.nonce === "[redacted]", "nonce was not redacted.");
  assertNoSecrets(pages.text, "Gateway response");

  // Undiscovered custom route is blocked by default and audited when explicit.
  const blocked = await callTool(6, "inf_wp_request", {
    method: "GET",
    path: "custom/v1/undocumented",
  });
  assert(blocked.raw.result?.isError === true, "Undiscovered custom route was allowed by default.");
  assert(blocked.text.includes("discovery"), "Undiscovery error did not explain the discovery requirement.");
  const allowed = await callTool(7, "inf_wp_request", {
    method: "GET",
    path: "custom/v1/undocumented",
    allowUndiscovered: true,
  });
  assert(allowed.raw.result?.isError !== true, `allowUndiscovered request failed: ${allowed.text.slice(0, 500)}`);
  assert(allowed.value.routeSource === "undiscovered-explicit", "Explicit undiscovered source was not recorded.");
  assert(allowed.value.response?.source === "undocumented", "Undiscovered route did not return mock data.");

  // Denied route families.
  const deniedCases = [
    [8, "wp/v2/inf_snippets", "inf_snippet"],
    [9, "infinitely-api/v1/snippets/anything", "inf_snippet"],
    [10, "infinitely-api/v1/connect", "reserved"],
    [11, "infinitely-api/v1/proxy", "reserved"],
    [20, "infinitely-api/v1/media/upload", "multipart"],
  ];
  for (const [id, route, hint] of deniedCases) {
    const denied = await callTool(id, "inf_wp_request", { method: "GET", path: route });
    assert(denied.raw.result?.isError === true, `Denied route was allowed: ${route}`);
    assert(denied.text.includes(hint), `Denied route ${route} did not explain the dedicated tool path.`);
  }

  // Confirm and live approval gates.
  const unconfirmed = await callTool(12, "inf_wp_request", { method: "POST", path: "wp/v2/pages", body: { title: "x" } });
  assert(unconfirmed.raw.result?.isError === true, "Mutation without confirm was allowed.");
  assert(unconfirmed.text.includes("confirm:true"), "Mutation error did not mention confirm:true.");
  const unapproved = await callTool(13, "inf_wp_request", {
    method: "POST",
    path: "wp/v2/pages",
    body: { title: "x" },
    confirm: true,
  });
  assert(unapproved.raw.result?.isError === true, "Live mutation without PUBLISH NOW was allowed.");
  assert(unapproved.text.includes('liveApproval:"PUBLISH NOW"'), "Live approval phrase was missing from the error.");

  // Strict path guards.
  const badPaths = [
    "http://evil.example/wp-json/wp/v2/pages",
    "wp/v2/../pages",
    "wp\\v2\\pages",
    "wp/v2/pages?post_id=1",
    "wp/v2/pages#section",
    "wp/%2e%2e/pages",
    "wp/%5cpages",
  ];
  for (const [index, badPath] of badPaths.entries()) {
    const rejected = await callTool(100 + index, "inf_wp_request", { method: "GET", path: badPath });
    assert(rejected.raw.result?.isError === true, `Unsafe path was accepted: ${badPath}`);
  }

  // Audit metadata contains no secrets or raw request values.
  const audit = await callTool(50, "inf_wp_audit", { limit: 100 });
  assert(audit.raw.result?.isError !== true, `Audit read failed: ${audit.text.slice(0, 500)}`);
  assert(audit.value.count > 0, "Audit ring was empty after gateway calls.");
  assertNoSecrets(audit.text, "Audit ring");
  for (const entry of audit.value.entries) {
    for (const forbidden of ["body", "params", "authorization", "nonce", "liveApproval"]) {
      assert(!Object.hasOwn(entry, forbidden), `Audit entry stored ${forbidden}.`);
    }
  }
  assert(
    audit.value.entries.some((entry) => entry.routeSource === "undiscovered-explicit"),
    "Audit did not record the explicit undiscovered request.",
  );

  // Denied routes must never reach the mock backend.
  for (const entry of log) {
    for (const denied of [
      "/wp-json/wp/v2/inf_snippets",
      "/wp-json/infinitely-api/v1/snippets/anything",
      "/wp-json/infinitely-api/v1/connect",
      "/wp-json/infinitely-api/v1/proxy",
    ]) {
      assert(entry.route !== denied, `Denied route reached the backend: ${denied}`);
    }
  }

  console.log(`OK: universal WP gateway (${log.length} mock requests) — discovery, guarded requests, denials, approvals, redaction, and audit.`);
  if (stderrBuffer.trim()) console.log(`stderr: ${stderrBuffer.trim().slice(0, 500)}`);
}

try {
  await main();
} catch (error) {
  console.error(`WP GATEWAY TEST FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  child.stdin.end();
  child.kill("SIGTERM");
  await new Promise((resolve) => backend.close(resolve));
}
