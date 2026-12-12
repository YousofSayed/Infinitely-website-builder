// Mock-backend test: proves the exact snippet nonce + validation-before-write
// flow against a local HTTP server. No live WordPress site is contacted.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(MCP_ROOT, "src", "index.js");
const NONCE = "mock-nonce-abc123";
const USER = "mockuser";
const PASS = "mockpass";
const API_PREFIX = "/wp-json/infinitely-api/v1";
const BASIC = `Basic ${Buffer.from(`${USER}:${PASS}`, "utf8").toString("base64")}`;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const log = [];

const backend = createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const route = url.pathname.slice(API_PREFIX.length);
    const nonce = typeof req.headers["x-wp-nonce"] === "string" ? req.headers["x-wp-nonce"] : null;
    const auth = typeof req.headers.authorization === "string" ? req.headers.authorization : null;
    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    log.push({ method: req.method, route, nonce, auth, body, order: log.length });

    const send = (status, payload) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
    };

    if (route === "/snippets/nonce" && req.method === "GET") {
      if (nonce) {
        return send(400, {
          success: false,
          error: { code: "nonce_on_bootstrap", message: "bootstrap must not send X-WP-Nonce" },
        });
      }
      return send(200, { success: true, nonce: NONCE });
    }

    const isSnippetRoute = route === "/snippets" || route.startsWith("/snippets/");
    if (isSnippetRoute && (nonce !== NONCE || auth !== BASIC)) {
      return send(401, { success: false, error: { code: "missing_nonce", message: "missing nonce or auth" } });
    }
    if (!isSnippetRoute && auth !== BASIC) {
      return send(401, { success: false, error: { code: "missing_auth", message: "missing auth" } });
    }

    if (route === "/option/inf_config" && req.method === "GET") {
      return send(200, {
        success: true,
        value: {
          projects: [
            { id: 42, name: "Demo Site", wp_meta: { post_type: "page" } },
          ],
        },
      });
    }

    if (route === "/get-posts" && req.method === "GET") {
      return send(200, {
        success: true,
        posts: [
          { ID: 99, post_title: "Home", post_type: "page", post_status: "publish" },
        ],
      });
    }

    if (route === "/snippets/catalog" && req.method === "GET") {
      return send(200, {
        success: true,
        hooks: {
          the_content: {
            type: "filter",
            is_filter: true,
            args: ["content"],
            accepted_args: 2,
            source: "wordpress-core",
            description: "Filters post content.",
          },
          wp_footer: {
            type: "action",
            is_filter: false,
            args: [],
            accepted_args: 1,
            source: "wordpress-core",
            description: "Fires in the footer.",
          },
        },
        functions: ["esc_html"],
        variables: ["$args", "$params", "$context"],
        constants: [],
        limits: { code_bytes: 20000, output_bytes: 65536, audit_entries: 100 },
        safety: ["Ordinary local variables created by assignment or foreach are allowed."],
      });
    }

    if (route === "/snippets/validate" && req.method === "POST") {
      if (typeof body?.code === "string" && body.code.includes("BAD")) {
        return send(400, {
          success: false,
          error: { code: "invalid_snippet", message: "blocked by mock validator" },
          validation: { ok: false, errors: ["blocked by mock validator"], warnings: [] },
          hook: body.hook,
        });
      }
      return send(200, {
        success: true,
        validation: { ok: true, errors: [], warnings: [] },
        hook: body.hook,
      });
    }

    if (route === "/snippets" && req.method === "POST") {
      return send(200, { success: true, snippet: { id: 7, ...(body ?? {}) } });
    }
    if (route === "/snippets" && req.method === "GET") {
      return send(200, {
        success: true,
        snippets: [{ id: 7, name: "mock", code: "return $args[0];", validation: { ok: true, errors: [], warnings: [] } }],
      });
    }
    if (route === "/snippets/7" && req.method === "GET") {
      return send(200, {
        success: true,
        snippet: {
          id: 7,
          name: "mock",
          code: "return $args[0];",
          description: "mock",
          hook: "the_content",
          is_filter: true,
          priority: 10,
          accepted_args: 2,
          enabled: true,
        },
      });
    }
    if (route === "/snippets/7" && req.method === "PUT") {
      return send(200, { success: true, snippet: { id: 7, ...(body ?? {}) } });
    }
    if (route === "/snippets/7" && req.method === "DELETE") {
      return send(200, { success: true, deleted: 7 });
    }
    if (route === "/snippets/7/execute" && req.method === "POST") {
      return send(200, { success: true, snippet: { id: 7 }, output: "ok", return: null });
    }

    return send(404, { success: false, error: { code: "not_found", message: `No mock route for ${req.method} ${route}` } });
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
    INFINITY_MCP_PROJECT_CONTEXT: JSON.stringify({ id: 42, name: "Demo Site" }),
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

function parseText(response) {
  const text = response?.result?.content?.[0]?.text ?? "";
  try {
    return { text, value: JSON.parse(text) };
  } catch {
    return { text, value: null };
  }
}

async function main() {
  const init = await request(1, "initialize", {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "infinitely-snippet-test", version: "1.0.0" },
  });
  assert(!init.error, `initialize failed: ${JSON.stringify(init.error)}`);
  notify("notifications/initialized");

  // 0. The desktop bridge seeds the active project through the environment.
  // An argument-free inf_open_project must resolve it without a project lookup hint.
  const seededOpen = parseText(
    await request(100, "tools/call", { name: "inf_open_project", arguments: {} }),
  );
  assert(seededOpen.value?.success === true, `Seeded inf_open_project failed: ${seededOpen.text.slice(0, 500)}`);
  assert(seededOpen.value?.activeProject?.id === 42, "Seeded active project id was not used.");
  assert(seededOpen.value?.activeProject?.name === "Demo Site", "Seeded active project name was not used.");

  // 1. Create with catalog-driven hook fields, same nonce end to end.
  const created = parseText(
    await request(2, "tools/call", {
      name: "inf_snippet_create",
      arguments: {
        name: "mock snippet",
        code: "return $args[0];",
        description: "mock",
        hook: "the_content",
        is_filter: false,
        accepted_args: 1,
        confirm: true,
        liveApproval: "PUBLISH NOW",
      },
    }),
  );
  assert(!created.value?.isError, `create failed: ${created.text.slice(0, 500)}`);
  assert(created.value.snippet?.id === 7, "create did not return the backend snippet.");
  assert(created.value.hookInfo?.type === "filter", "catalog type was not reflected.");
  assert(created.value.hookInfo?.accepted_args === 2, "catalog accepted_args was not reflected.");
  assert(created.value.nonceUsed === true, "create did not report nonce use.");

  const bootstrapCalls = log.filter((entry) => entry.route === "/snippets/nonce");
  assert(bootstrapCalls.length === 1, `Expected one nonce bootstrap, got ${bootstrapCalls.length}.`);
  assert(bootstrapCalls[0].nonce === null, "Nonce bootstrap incorrectly sent X-WP-Nonce.");
  assert(bootstrapCalls[0].auth === BASIC, "Basic auth missing on nonce bootstrap.");

  for (const entry of log) {
    assert(entry.auth === BASIC, `${entry.method} ${entry.route} was missing Basic auth.`);
    const snippetRoute = entry.route === "/snippets" || entry.route.startsWith("/snippets/");
    if (snippetRoute && entry.route !== "/snippets/nonce") {
      assert(entry.nonce === NONCE, `${entry.method} ${entry.route} did not use the bootstrapped nonce.`);
    }
  }

  const validateIndex = log.findIndex((entry) => entry.route === "/snippets/validate");
  const createIndex = log.findIndex((entry) => entry.route === "/snippets" && entry.method === "POST");
  assert(validateIndex >= 0, "Backend validate endpoint was not called.");
  assert(createIndex > validateIndex, "Snippet was created before backend validation.");
  assert(log[validateIndex].body.is_filter === true, "validate body did not use catalog is_filter.");
  assert(log[validateIndex].body.accepted_args === 2, "validate body did not use catalog accepted_args.");
  assert(log[createIndex].body.is_filter === true, "create body did not use catalog is_filter.");
  assert(log[createIndex].body.accepted_args === 2, "create body did not use catalog accepted_args.");

  // 2. Invalid snippet: validation must block the write.
  const beforeInvalid = log.length;
  const invalidRaw = await request(3, "tools/call", {
    name: "inf_snippet_create",
    arguments: {
      name: "bad",
      code: "BAD echo 'x';",
      hook: "manual",
      confirm: true,
      liveApproval: "PUBLISH NOW",
    },
  });
  const invalid = parseText(invalidRaw);
  assert(invalidRaw.result?.isError === true, `Invalid snippet was not rejected: ${invalid.text.slice(0, 800)}`);
  assert(invalid.text.includes("blocked by mock validator"), "Validation error was not surfaced.");
  const afterInvalid = log.slice(beforeInvalid).map((entry) => `${entry.method} ${entry.route}`);
  assert(afterInvalid.includes("POST /snippets/validate"), "Invalid snippet was not validated.");
  assert(!afterInvalid.includes("POST /snippets"), "Invalid snippet was still created.");

  // 3. inf_snippet_validate surfaces the backend validation object on 400.
  const validateOnly = parseText(
    await request(4, "tools/call", {
      name: "inf_snippet_validate",
      arguments: { name: "v", code: "BAD", hook: "manual" },
    }),
  );
  assert(validateOnly.value?.success === false, "validate tool did not reflect success:false.");
  assert(validateOnly.value?.validation?.ok === false, "validate tool did not reflect validation.ok:false.");
  assert(
    validateOnly.value?.validation?.errors?.includes("blocked by mock validator"),
    "validate tool did not surface backend errors.",
  );

  // 4. Delete requires confirmation plus fresh live approval.
  const unconfirmedDeleteRaw = await request(5, "tools/call", {
    name: "inf_snippet_delete",
    arguments: { id: 7 },
  });
  assert(unconfirmedDeleteRaw.result?.isError === true, "Unconfirmed delete was allowed.");
  const unapprovedDeleteRaw = await request(11, "tools/call", {
    name: "inf_snippet_delete",
    arguments: { id: 7, confirm: true },
  });
  assert(unapprovedDeleteRaw.result?.isError === true, "Delete without live approval was allowed.");
  assert(
    parseText(unapprovedDeleteRaw).text.includes('liveApproval:"PUBLISH NOW"'),
    "Delete error did not state the live approval phrase.",
  );
  const wrongApprovalRaw = await request(12, "tools/call", {
    name: "inf_snippet_delete",
    arguments: { id: 7, confirm: true, liveApproval: "publish now" },
  });
  assert(wrongApprovalRaw.result?.isError === true, "Delete accepted a wrong approval phrase.");
  const confirmedDelete = parseText(
    await request(6, "tools/call", {
      name: "inf_snippet_delete",
      arguments: { id: 7, confirm: true, liveApproval: "PUBLISH NOW" },
    }),
  );
  assert(confirmedDelete.value?.deleted === 7, "Confirmed delete did not return backend response.");

  // 5. Execution and generic REST bypass check.
  const executed = parseText(
    await request(7, "tools/call", {
      name: "inf_snippet_execute",
      arguments: { id: 7, confirm: true, liveApproval: "PUBLISH NOW" },
    }),
  );
  assert(executed.value?.output === "ok", "Snippet execution did not return backend output.");

  const bypassRaw = await request(8, "tools/call", {
    name: "inf_wp_rest",
    arguments: { method: "POST", endpoint: "snippets", body: { name: "bypass", code: "return 1;" }, confirm: true },
  });
  const bypass = parseText(bypassRaw);
  assert(bypassRaw.result?.isError === true, "inf_wp_rest allowed a snippet write bypass.");
  assert(bypass.text.includes("inf_snippet_create"), "Bypass error did not point to dedicated tools.");

  const liveRaw = await request(9, "tools/call", {
    name: "inf_wp_rest",
    arguments: {
      method: "POST",
      endpoint: "save-code",
      body: { app_password: "LEAKME123" },
      confirm: true,
    },
  });
  const live = parseText(liveRaw);
  assert(liveRaw.result?.isError === true, "Live site-state REST write was not gated.");
  assert(live.text.includes('liveApproval:"PUBLISH NOW"'), "Live approval phrase missing from REST error.");
  assert(!live.text.includes("LEAKME123"), "Live REST error echoed a secret.");

  const opened = parseText(
    await request(10, "tools/call", {
      name: "inf_open_project",
      arguments: { project: "Demo Site" },
    }),
  );
  assert(opened.value?.success === true, `inf_open_project did not resolve the project: ${opened.text.slice(0, 500)}`);
  assert(opened.value?.activeProject?.id === 42, "inf_open_project did not activate the project.");
  assert(opened.value?.pages?.[0]?.id === 99, "inf_open_project did not return the project page.");
  for (const name of [
    "inf_styles_rule_get",
    "inf_wp_global_regenerate",
    "inf_wp_media_upload",
    "inf_console_read",
    "inf_component_toolbar_run",
    "inf_code_editor_save",
    "inf_keyframes_get",
    "inf_keyframes_apply",
    "inf_keyframes_delete",
    "inf_symbols_list",
    "inf_symbols_create",
    "inf_symbols_insert",
    "inf_symbols_delete",
    "inf_templates_list",
    "inf_templates_create",
    "inf_templates_delete",
  ]) {
    assert(opened.value?.context?.rendererTools?.includes(name), `Project context does not advertise ${name}.`);
  }
  assert(
    opened.value?.context?.builderRecordTools?.includes("inf_rest_model_list"),
    "Project context does not advertise REST model tools.",
  );

  console.log(`OK: snippet flow (${log.length} mock requests) — nonce bootstrap, catalog fields, validate-before-write, confirmation plus live approval, no REST bypass, and project open.`);
  if (stderrBuffer.trim()) console.log(`stderr: ${stderrBuffer.trim().slice(0, 500)}`);
}

try {
  await main();
} catch (error) {
  console.error(`SNIPPET TEST FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  child.stdin.end();
  child.kill("SIGTERM");
  await new Promise((resolve) => backend.close(resolve));
}
