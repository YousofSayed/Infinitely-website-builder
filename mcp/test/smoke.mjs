// Smoke check: start the stdio server, perform the legacy initialize handshake,
// and verify tools/prompts/resources are listed. No WordPress calls are made.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";
import { registerTools } from "../src/tools.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { registerBuilderRecordTools } from "../src/builder-record-tools.js";
import { registerDeployTools } from "../src/deploy-tools.js";
import { registerShareTools } from "../src/share-tools.js";
import { registerDesignSkillsTools } from "../src/design-skills-tools.js";
import { createToolRegistry } from "../../src/shared/agent/registry.js";
import { loadMcpExtensions } from "../src/extension-registry.js";
import { registerExtensionTools } from "../src/extension-tools.js";
import { registerPrompts } from "../src/prompts.js";
import { registerResources } from "../src/resources.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(MCP_ROOT, "src", "index.js");

// Compute expected registrations from the same registration functions the
// server uses. No stale hardcoded counts or name lists.
async function collectRegistrations() {
  const toolNames = [];
  const promptNames = [];
  const resourceUris = [];
  const toolRegistry = createToolRegistry();
  registerTools(toolRegistry);
  registerRendererTools(toolRegistry);
  registerDeployTools(toolRegistry);
  registerShareTools(toolRegistry);
  registerDesignSkillsTools(toolRegistry);
  registerBuilderRecordTools(toolRegistry);
  registerExtensionTools(toolRegistry);
  toolRegistry.materialize({
    registerTool(name) {
      toolNames.push(name);
    },
  });
  for (const extension of await loadMcpExtensions()) toolNames.push(extension.name);
  const stub = {
    registerPrompt(name) {
      promptNames.push(name);
    },
    registerResource(name, uri) {
      if (typeof uri === "string") resourceUris.push(uri);
    },
  };
  registerPrompts(stub);
  registerResources(stub);
  return { toolNames, promptNames, resourceUris };
}

const { toolNames: EXPECTED_TOOLS, promptNames: EXPECTED_PROMPTS, resourceUris: EXPECTED_RESOURCES } =
  await collectRegistrations();

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function stripInfinityEnv(source) {
  const env = { ...source };
  for (const key of Object.keys(env)) {
    if (/^INFINITY_/i.test(key)) delete env[key];
  }
  return env;
}

const child = spawn(process.execPath, [SERVER], {
  cwd: MCP_ROOT,
  env: stripInfinityEnv(process.env),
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

async function main() {
  const init = await request(1, "initialize", {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "infinitely-smoke", version: "1.0.0" },
  });
  assert(!init.error, `initialize failed: ${JSON.stringify(init.error)}`);
  assert(init.result?.serverInfo?.name === "infinitely-local-mcp", "Unexpected server name.");
  assert(typeof init.result?.instructions === "string" && init.result.instructions.length > 50, "Missing server instructions.");
  notify("notifications/initialized");

  const tools = await request(2, "tools/list", {});
  const toolNames = (tools.result?.tools ?? []).map((tool) => tool.name);
  for (const name of EXPECTED_TOOLS) assert(toolNames.includes(name), `Missing tool: ${name}`);
  assert(toolNames.length === EXPECTED_TOOLS.length, `Expected ${EXPECTED_TOOLS.length} tools, got ${toolNames.length}.`);

  const prompts = await request(3, "prompts/list", {});
  const promptNames = (prompts.result?.prompts ?? []).map((prompt) => prompt.name);
  for (const name of EXPECTED_PROMPTS) assert(promptNames.includes(name), `Missing prompt: ${name}`);
  assert(promptNames.length === EXPECTED_PROMPTS.length, `Expected ${EXPECTED_PROMPTS.length} prompts, got ${promptNames.length}.`);

  const resources = await request(4, "resources/list", {});
  const resourceUris = (resources.result?.resources ?? []).map((resource) => resource.uri);
  for (const uri of EXPECTED_RESOURCES) assert(resourceUris.includes(uri), `Missing resource: ${uri}`);
  assert(resourceUris.length === EXPECTED_RESOURCES.length, `Expected ${EXPECTED_RESOURCES.length} resources, got ${resourceUris.length}.`);

  const templates = await request(5, "resources/templates/list", {});
  const templateUris = (templates.result?.resourceTemplates ?? []).map((template) => template.uriTemplate);
  assert(templateUris.includes("infinitely://docs/{path}"), "Missing docs resource template.");

  const status = await request(6, "tools/call", {
    name: "inf_status",
    arguments: {},
  });
  const statusText = status.result?.content?.[0]?.text ?? "";
  const statusJson = JSON.parse(statusText);
  assert(statusJson.transport === "stdio", "inf_status did not report stdio transport.");
  assert(statusJson.credentials.appPasswordConfigured === false, "Smoke env unexpectedly had a password.");
  assert(!statusText.includes("app_password"), "inf_status leaked a secret key.");

  const rendererGuard = await request(15, "tools/call", {
    name: "inf_builder_status",
    arguments: {},
  });
  const rendererText = rendererGuard.result?.content?.[0]?.text ?? "";
  assert(rendererGuard.result?.isError === true, "Renderer tools must fail cleanly without a bridge.");
  assert(rendererText.includes("Renderer bridge is not ready."), "Renderer bridge error message was missing.");

  // Device-filesystem tools are intentionally gone from the surface: agents
  // reach project files only through the OPFS/editor/library tools.
  for (const removedTool of ["inf_run_command", "inf_write_file", "inf_read_file", "inf_search_code"]) {
    assert(
      !EXPECTED_TOOLS.includes(removedTool),
      `${removedTool} must not be registered (device filesystem is out of scope).`,
    );
    const unknown = await request(7, "tools/call", {
      name: removedTool,
      arguments: {},
    });
    assert(
      unknown.result?.isError === true || unknown.error,
      `${removedTool} unexpectedly succeeded; it must not exist.`,
    );
  }

  const previewGuard = await request(16, "tools/call", {
    name: "inf_opfs_write",
    arguments: { path: "pages/about.html", content: "generated", confirm: true },
  });
  // Without a renderer bridge the write fails cleanly; the generated-path
  // rejection itself is asserted in storage-routing.mjs.
  assert(previewGuard.result?.isError === true, "inf_opfs_write did not fail cleanly without a bridge.");

  const editorConfirmGuard = await request(17, "tools/call", {
    name: "inf_editor_page_source_set",
    arguments: { page: "about", html: "<div>test</div>" },
  });
  const editorConfirmText = editorConfirmGuard.result?.content?.[0]?.text ?? "";
  assert(editorConfirmGuard.result?.isError === true, "Editor page write did not require confirm:true.");
  assert(editorConfirmText.includes("confirm: true"), "Editor confirm error missing.");

  const rules = await request(9, "tools/call", {
    name: "inf_get_structure",
    arguments: { section: "rules" },
  });
  const rulesText = rules.result?.content?.[0]?.text ?? "";
  assert(rulesText.includes("Ordinary local variables"), "Snippet rules do not mention local variables.");

  console.log(
    `OK: ${toolNames.length} tools, ${promptNames.length} prompts, ${resourceUris.length} resources, ${templateUris.length} template(s).`,
  );
  console.log(`Protocol: ${init.result?.protocolVersion ?? "negotiated"}`);
  if (stderrBuffer.trim()) console.log(`stderr: ${stderrBuffer.trim().slice(0, 500)}`);
}

try {
  await main();
} catch (error) {
  console.error(`SMOKE FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  child.stdin.end();
  child.kill("SIGTERM");
}
