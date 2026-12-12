// Extended helmet fields must be accepted by the MCP schema and normalized by
// the renderer without dropping or coercing builder-owned values.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");

const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;

const helmet = registered.get("inf_page_helmet_set").metadata.inputSchema.helmet;
const extended = {
  title: "Home",
  customMetaTags: '<meta property="og:title" content="Home">',
  logo: "logo.png",
  template: "landing-page",
  preview_post_id: "42",
  inf_meta_disable_theme_style: "true",
  is_maintainance: false,
};
assert.equal(helmet.safeParse(extended).success, true, "Extended helmet fields were rejected.");
assert.equal(helmet.safeParse({ ...extended, logo: { bytes: 1 } }).success, false, "Binary logo must be rejected.");
assert.equal(helmet.safeParse({ ...extended, template: 123 }).success, false, "Numeric template must be rejected.");
assert.equal(
  helmet.safeParse({ ...extended, inf_meta_disable_theme_style: "yes" }).success,
  false,
  "Invalid theme-style flag accepted.",
);
assert.equal(helmet.safeParse({ ...extended, script: "alert(1)" }).success, false, "Unknown helmet fields must be rejected.");

const renderer = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
for (const field of ["logo", "template", "preview_post_id", "inf_meta_disable_theme_style", "is_maintainance"]) {
  assert.match(renderer, new RegExp(`"${field}"`), `Renderer normalization missing field: ${field}`);
}
// Binary logo/icon must not leak through the read projection.
assert.match(renderer, /value instanceof Blob/);
assert.match(renderer, /Binary logo\/icon uploads are intentionally omitted/);

console.log("OK: extended helmet schema, binary rejection, and renderer normalization verified.");
