// Full-file read guarantees: complete content or a hard error, never a silent
// clip. No app, renderer, or live WordPress is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  FILE_OUTPUT_BYTES,
  fileJsonResult,
  jsonResult,
  OutputTooLargeError,
} from "../src/util.js";
import { registerRendererTools } from "../src/renderer-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");

// 1. Ordinary JSON keeps the legacy 64 KB truncation (bounded aggregate tools).
const big = { text: "x".repeat(200 * 1024) };
const truncated = jsonResult(big);
assert.ok(truncated.content[0].text.includes("[truncated"), "legacy jsonResult must truncate");

// 2. File reads NEVER throw for size and NEVER clip: a payload above the
//    transport budget returns metadata + paging guidance instead of content.
const huge = { path: "js/index.js", bytes: 20 * 1024 * 1024, text: "x".repeat(FILE_OUTPUT_BYTES + 64 * 1024) };
const summarized = JSON.parse(fileJsonResult(huge).content[0].text);
assert.equal(summarized.warning, "FILE_TOO_LARGE_FOR_TRANSPORT");
assert.equal(summarized.path, "js/index.js");
assert.ok(summarized.guidance.includes("offset/limit"), "oversized reads must return paging guidance");
assert.ok(!("text" in summarized), "oversized reads must not carry partial content");
let threw = false;
try {
  fileJsonResult(huge);
} catch {
  threw = true;
}
assert.equal(threw, false, "file reads must not throw for size");

// 3. Payloads within the budget pass through complete.
const small = { path: "js/index.js", text: "export const a = 1;" };
const ok = fileJsonResult(small);
assert.equal(JSON.parse(ok.content[0].text).text, small.text);
const largeButFine = fileJsonResult({ path: "css/shop.css", text: "x".repeat(2 * 1024 * 1024) });
assert.equal(JSON.parse(largeButFine.content[0].text).text.length, 2 * 1024 * 1024);

// 4. The complete-read tools accept limit:0 (whole file) in their schemas.
const toolRegistry = createToolRegistry();
registerRendererTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
for (const name of ["inf_opfs_read", "inf_editor_page_source_get"]) {
  const shape = registered.get(name)?.metadata?.inputSchema;
  assert.ok(shape, `missing tool: ${name}`);
  assert.equal(shape.limit.safeParse(0).success, true, `${name}.limit must accept 0 (whole file)`);
  assert.equal(shape.limit.safeParse(4000).success, true, `${name}.limit must accept explicit bounds`);
}

// 5. Every full-content read tool routes through readCompleteOp so a clip is
//    impossible at the transport layer.
const rendererTools = readFileSync(path.join(repo, "mcp/src/renderer-tools.js"), "utf8");
for (const op of [
  "inf_editor_get_page",
  "inf_build_page",
  "inf_opfs_read",
  "inf_editor_page_source_get",
  "inf_page_architecture_get",
  "inf_code_editor_get",
]) {
  assert.ok(
    rendererTools.includes(`readCompleteOp("${op}"`),
    `${op} must use readCompleteOp (complete content or throw).`,
  );
}

// 6. Renderer-side guarantees: whole-file default, truncation metadata is an
//    error, and credential-looking source fails closed instead of masking.
const bridge = readFileSync(path.join(repo, "src/desktop/mcpRendererBridge.js"), "utf8");
// Secrets and very large files warn instead of masking or throwing; the user
// decides what to do with the complete content.
assert.match(bridge, /function inspectSourceSafety/);
assert.match(bridge, /SOURCE_CONTAINS_SECRET/);
assert.match(bridge, /LARGE_SOURCE/);
assert.doesNotMatch(bridge, /"SOURCE_CONTAINS_SECRET",\s*`File "\$\{path\}" contains a credential-like value\. It is returned neither masked/);
assert.match(bridge, /limit === 0 or omitted means "return the full source"/);
assert.match(bridge, /lineLimit > 0 \? from \+ lineLimit - 1 : Infinity/);

const readOpSource = readFileSync(path.join(repo, "mcp/src/renderer-tools.js"), "utf8");
// Partial peeks warn (PARTIAL_READ) instead of throwing; warnings are placed
// first in the payload so the agent sees them before the content.
assert.match(readOpSource, /PARTIAL_READ/);
assert.match(readOpSource, /warnings\.length \? \{ warnings \} : \{\}/);
assert.doesNotMatch(readOpSource, /INCOMPLETE_READ/);
assert.match(readOpSource, /fileJsonResult/);
const utilSource = readFileSync(path.join(repo, "mcp/src/util.js"), "utf8");
assert.match(utilSource, /export const FILE_OUTPUT_BYTES = 16 \* 1024 \* 1024/);
assert.match(utilSource, /FILE_TOO_LARGE_FOR_TRANSPORT/);

console.log("OK: reads return complete content with warnings first (no throws for size, no masking, no clips).");
