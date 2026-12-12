// The WordPress route catalog (mcp/src/wordpress-contract.js) is the single
// source of truth for Infinitely plugin REST route names shared by the builder
// app and the MCP server. This test prevents drift in BOTH directions:
//
//   1. CATALOG COVERAGE: every `infinitely-api/v1/<route>` literal actually
//      used by either side must exist in the catalog. A plugin route rename
//      happens in one place; a missed consumer fails here instead of at
//      runtime against a live site.
//   2. AUTH + URL CONTRACT: the builder's createWpToken /
//      normalizeWpWebsiteUrl / createWebsiteLink delegate to the shared
//      contract (one auth + URL implementation, two intentional bare-host
//      presets: builder `http://`, MCP `https://`).
//   3. MCP WIRING: the MCP server's client and typed tools consume the
//      contract (namespace, routes, auth header) instead of re-implementing.
//   4. SECURITY: the gateway's denied-route patterns are derived from the
//      contract namespace, so a namespace change cannot silently un-guard them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const contract = source("mcp/src/wordpress-contract.js");
const appWp = source("src/Apps/wordpress/functions.jsx");
const mcpClient = source("mcp/src/wp-client.js");
const mcpTyped = source("mcp/src/wp-typed-tools.js");
const mcpTools = source("mcp/src/tools.js");
const mcpGateway = source("mcp/src/wp-gateway.js");
const mcpContextPack = source("mcp/src/context-pack.js");

// ---- 1. Catalog coverage ----------------------------------------------------

// Extract every catalog route value (the string literals inside WP_ROUTES).
const catalogRouteValues = new Set();
for (const match of contract.matchAll(/:\s*"([a-z0-9][a-z0-9\-/]*)"/g)) {
  catalogRouteValues.add(match[1]);
}
assert.ok(
  catalogRouteValues.has("get-posts") && catalogRouteValues.has("save-code") && catalogRouteValues.has("snippets/nonce"),
  "The catalog must contain the core plugin routes.",
);

// Every route literal used by either consumer must be in the catalog.
const collectUsedRoutes = (text) => {
  const used = new Set();
  for (const match of text.matchAll(/infinitely-api\/v1\/([A-Za-z0-9][A-Za-z0-9\-/.]*)/g)) {
    // Strip trailing slashes and sentence-final dots (prose references).
    used.add(match[1].replace(/[./]+$/, ""));
  }
  for (const match of text.matchAll(/(?:request|snippetRequest|snippetMutation)\(\s*["'][A-Z]+["']\s*,\s*["']([a-z0-9][a-z0-9\-/]*)["']/g)) {
    used.add(match[1]);
  }
  return used;
};

const consumers = {
  "src/Apps/wordpress/functions.jsx": appWp,
  "mcp/src/wp-client.js": mcpClient,
  "mcp/src/wp-typed-tools.js": mcpTyped,
  "mcp/src/tools.js": mcpTools,
  "mcp/src/context-pack.js": mcpContextPack,
};

const missing = [];
for (const [file, text] of Object.entries(consumers)) {
  for (const route of collectUsedRoutes(text)) {
    // Route segments may carry dynamic parts (e.g. snippets/<id>) - check the
    // static prefix against the catalog.
    const staticPrefix = route.split("/").slice(0, 2).join("/");
    const covered =
      catalogRouteValues.has(route) ||
      catalogRouteValues.has(staticPrefix) ||
      catalogRouteValues.has(route.split("/")[0]);
    if (!covered) missing.push(`${file}: infinitely-api/v1/${route}`);
  }
}
assert.deepEqual(
  missing,
  [],
  `Routes used by a consumer but missing from the WP_ROUTES catalog (add them to mcp/src/wordpress-contract.js):\n${missing.join("\n")}`,
);

// ---- 2. Builder wiring (behavior-preserving delegation) ---------------------

assert.match(
  appWp,
  /import \{[^}]*normalizeWpSiteUrl[^}]*wpBasicAuthHeader[^}]*\} from "(\.\.\/)+mcp\/src\/wordpress-contract\.js"/,
  "The builder must import the shared WordPress contract.",
);
assert.match(
  appWp,
  /export function createWpToken\(wp_meta\) \{\s*return wpBasicAuthHeader\(wp_meta\);\s*\}/,
  "createWpToken must delegate to the shared auth header builder.",
);
assert.match(
  appWp,
  /export function normalizeWpWebsiteUrl\(website_url = ""\) \{\s*return normalizeWpSiteUrl\(website_url, \{ insecureDefault: true \}\);\s*\}/,
  "normalizeWpWebsiteUrl must delegate to the shared normalizer with the builder's http:// bare-host preset.",
);

// ---- 3. MCP wiring ----------------------------------------------------------

assert.match(
  mcpClient,
  /import \{[^}]*WP_REST_NAMESPACE[^}]*WP_ROUTES[^}]*wpBasicAuthHeader[^}]*\} from "\.\/wordpress-contract\.js"/,
  "The MCP WordPress client must consume the shared contract.",
);
assert.match(
  mcpClient,
  /const API_PATH = `\/wp-json\/\$\{WP_REST_NAMESPACE\}`;/,
  "The MCP API path must be built from the shared namespace.",
);
assert.match(
  mcpClient,
  /authHeader\(\) \{\s*return wpBasicAuthHeader\(this\.config\);\s*\}/,
  "The MCP client auth header must delegate to the shared builder.",
);
assert.match(
  mcpTyped,
  /import \{ WP_ROUTES \} from "\.\/wordpress-contract\.js"/,
  "The MCP typed tools must reference the shared route catalog.",
);
assert.ok(
  (mcpTyped.match(/WP_ROUTES\./g) || []).length >= 10,
  "The typed tools must reference the catalog for their endpoints.",
);
assert.ok(
  (mcpTools.match(/WP_ROUTES\./g) || []).length >= 8,
  "The core MCP tools must reference the catalog for their endpoints.",
);

// ---- 4. Security patterns derive from the contract --------------------------

assert.match(
  mcpGateway,
  /import \{ WP_REST_NAMESPACE \} from "\.\/wordpress-contract\.js"/,
  "The gateway must import the shared namespace.",
);
assert.match(
  mcpGateway,
  /const NS_PATTERN = WP_REST_NAMESPACE\.replace\(/,
  "The gateway's denied-route patterns must be derived from the contract namespace.",
);
const deniedBlock = mcpGateway.split("DENIED_ROUTES")[1]?.split("];")[0] ?? "";
assert.ok(
  !deniedBlock.includes("infinitely-api"),
  "Denied-route patterns must not hardcode the namespace literal (derive them from NS_PATTERN).",
);

// ---- 5. Contract is isomorphic ---------------------------------------------

// Strip comments so prose mentions (e.g. "renderer window") don't false-positive.
const contractCode = contract
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

assert.doesNotMatch(
  contractCode,
  /from ["']node:/,
  "The contract must stay runtime-neutral (no node: imports) - the browser imports it too.",
);
assert.doesNotMatch(
  contractCode,
  /\bfetch\(|\bdocument\b|\bwindow\b|\blocalStorage\b/,
  "The contract must stay free of transport/DOM references.",
);

console.log("OK: one WordPress contract - catalog covers both consumers, auth/URL are shared, security patterns derive from the namespace.");
