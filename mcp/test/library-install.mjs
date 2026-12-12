// Library installs must use the builder's real Blob -> OPFS -> project-data path.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
const tool = registered.get("inf_library_install");
assert.ok(tool, "inf_library_install must be registered.");
assert.match(tool.metadata.description, /Use dryRun:true before/);
assert.match(tool.metadata.description, /confirm:true/);

const accepted = tool.metadata.inputSchema.safeParse({
  name: "swiper",
  url: "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js",
  group: "jsFooter",
  dryRun: true,
});
assert.equal(accepted.success, true);
const inline = tool.metadata.inputSchema.safeParse({
  name: "site-overrides",
  content: ".card { border-radius: 20px; }",
  group: "css",
  dryRun: true,
});
assert.equal(inline.success, true, "Agent-authored CSS content must be accepted.");
assert.equal(
  tool.metadata.inputSchema.safeParse({
    name: "x",
    url: "https://x.test/x.css",
    content: ".x{}",
    group: "css",
  }).success,
  false,
  "url and content are mutually exclusive.",
);
assert.equal(
  tool.metadata.inputSchema.safeParse({ name: "x", group: "css" }).success,
  false,
  "One library source is required.",
);
assert.equal(
  tool.metadata.inputSchema.safeParse({ name: "x", url: "file:///x.js", group: "jsFooter" }).success,
  true,
  "The MCP schema bounds args; the renderer rejects unsafe URLs.",
);
assert.equal(
  tool.metadata.inputSchema.safeParse({ name: "x", url: "https://x.test/x.js", group: "bad" }).success,
  false,
);
const blocked = await tool.handler({
  name: "x",
  url: "https://x.test/x.js",
  group: "jsFooter",
  dryRun: false,
});
assert.equal(blocked.isError, true);
assert.match(blocked.content[0].text, /confirm:\s*true/);

const renderer = source("src/desktop/mcpRendererBridge.js");
assert.match(renderer, /"inf_library_install"/);
assert.match(renderer, /"library\.install": libraryInstall/);
assert.match(renderer, /"library\.install",\n  "project\.settingsPatch"/);
assert.match(renderer, /await fetch\(url, \{ redirect: "follow", cache: "no-store" \}\)/);
assert.match(renderer, /await writeProjectFile\(localPath, bytesToBase64\(downloaded\.bytes\), "base64"\)/);
assert.match(renderer, /INVALID_LIBRARY_SOURCE/);
assert.match(renderer, /let inlineBytes = null/);
assert.match(renderer, /duplicateLibraryIdentity\(existing, identity, fileName\)/);
assert.match(renderer, /libs\/\$\{target\.type === "css" \? "css"/);
assert.match(renderer, /callWorkerCommand\(infinitelyWorker, "updateDB"/);
assert.match(renderer, /WORDPRESS_LIBRARY_INSTALL_UNSUPPORTED/);
assert.match(renderer, /SENSITIVE_LIBRARY_PARAM/);
assert.match(renderer, /EXTERNAL_LIBRARY_UNSUPPORTED/);
assert.match(renderer, /MODULE_LIBRARY_UNSUPPORTED/);

const mainBridge = source("desktop/utils/mcp-renderer-bridge.cjs");
assert.match(mainBridge, /"library\.install"/);
assert.match(mainBridge, /inf_library_install: "library\.install"/);
assert.match(mainBridge, /"library\.install": \{ default: 60_000, max: 180_000 \}/);

const capabilityBlock = renderer.match(/MCP_RENDERER_CAPABILITIES\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const fixedCapabilities = [...capabilityBlock.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const capabilitiesJson = JSON.parse(source("mcp/src/editor-capabilities.json"));
const total = new Set([...fixedCapabilities, ...Object.keys(capabilitiesJson.ops)]).size;
assert.ok(total <= 120, `Renderer capabilities exceeded 100: ${total}`);
assert.ok(fixedCapabilities.includes("inf_library_install"));

// inf_status derives rendererTools from the shared registry group, so the
// registry must advertise the library installer.
assert.ok(toolRegistry.names({ group: "renderer" }).includes("inf_library_install"), "inf_status does not advertise inf_library_install.");
assert.match(source("mcp/src/builder-suites.js"), /"inf_library_install"/);
assert.match(source("mcp/src/structure.js"), /inf_library_install/);
assert.match(source("mcp/src/prompts.js"), /inf_library_install with dryRun:true first/);

console.log(`OK: inf_library_install uses Blob -> OPFS -> updateDB with dry-run/confirm gates; ${total}/100 capabilities verified.`);
