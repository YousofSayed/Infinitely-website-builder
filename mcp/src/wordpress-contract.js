/**
 * Shared WordPress contract for the Infinitely plugin REST API.
 *
 * This module is the SINGLE source of truth for the pieces of the plugin
 * contract that more than one runtime consumes:
 *
 * - the Infinitely REST namespace,
 * - the canonical route catalog (route names are part of the public contract
 *   with the WordPress plugin - they must never drift between consumers),
 * - site-URL normalization (bare-host default protocol parameterized: the
 *   builder defaults local/bare hosts to `http://`, the MCP server defaults
 *   them to `https://` - both behaviors are intentional and preserved),
 * - the Basic Authorization header built from Application-Password credentials.
 *
 * It is isomorphic on purpose: it is imported by the browser/worker side
 * (`src/Apps/wordpress/functions.jsx`, via Vite) and by the Node-side MCP
 * server (`mcp/src/wp-client.js`, `mcp/src/wp-typed-tools.js`). It must
 * therefore stay free of any runtime-specific imports (no `node:*`, no DOM,
 * no Dexie, no `fetch`).
 *
 * @module wordpress-contract
 */

/**
 * The REST namespace the Infinitely WordPress plugin registers.
 *
 * @constant {string}
 */
export const WP_REST_NAMESPACE = "infinitely-api/v1";

/**
 * Canonical Infinitely plugin REST routes, grouped by area.
 *
 * Every consumer (builder app, MCP server) must reference routes from here
 * instead of re-typing path literals, so a plugin route rename happens in
 * exactly one place. `mcp/test/wordpress-contract.mjs` scans both sides and
 * fails when a route is used somewhere but missing from this catalog.
 *
 * Names mirror the plugin's REST route paths verbatim (`helmet/get`,
 * `media/by-slugs`, ...), so a catalog entry maps 1:1 to a wire route.
 *
 * @constant {Readonly<{pages: Readonly<Record<string, string>>, meta: Readonly<Record<string, string>>, editor: Readonly<Record<string, string>>, media: Readonly<Record<string, string>>, config: Readonly<Record<string, string>>, snippets: Readonly<Record<string, string>>, commerce: Readonly<Record<string, string>>>}
 */
export const WP_ROUTES = Object.freeze({
  /** Page / post CRUD routes shared by the builder and MCP page tools. */
  pages: Object.freeze({
    connect: "connect",
    getPosts: "get-posts",
    postsWithInfMeta: "posts-with-inf-meta",
    insertPost: "insert-post",
    insertPosts: "insert-posts",
    deletePosts: "delete-posts",
    saveCode: "save-code",
    allPostTypes: "all-post-types",
    authors: "authors",
    postsAll: "posts-all",
    categoriesAll: "categories-all",
    tagsAll: "tags-all",
    taxonomiesAll: "taxonomies-all",
    termsAll: "terms-all",
  }),
  /** Post-meta routes (page code storage). */
  meta: Object.freeze({
    get: "meta/get",
    update: "meta/update",
  }),
  /** Editor publishing / rendering routes. */
  editor: Object.freeze({
    editor: "editor",
    headerFooter: "header-footer",
    renderTemplate: "render-template",
    renderInfComponents: "render-inf-components",
    renderInfComponentsTokens: "render-inf-components-tokens",
    renderInfComponentsTemplateTokens: "render-inf-components-template-tokens",
    getShortcode: "get-shortcode",
  }),
  /** Media library routes. */
  media: Object.freeze({
    upload: "upload",
    media: "media",
    getAllFiles: "media/get-all-files",
    bySlugs: "media/by-slugs",
    updateContent: "media/update-content",
    updateMediaBySlugs: "media/update-media-by-slugs",
    deleteMediaBySlugs: "media/delete-media-by-slugs",
    asset: "asset",
  }),
  /** Builder configuration routes (options, settings, tokens, helmet, symbols). */
  config: Object.freeze({
    option: "option",
    settings: "settings",
    settingsUpdate: "settings/update",
    getTokens: "get-tokens",
    helmetGet: "helmet/get",
    helmetUpdate: "helmet/update",
    getSymbols: "get-symbols",
    updateSymbol: "update-symbol",
    updateSymbols: "update-symbols",
    getBlocks: "get-blocks",
    symbols: "symbols",
  }),
  /** PHP snippet routes (nonce bootstrapped). */
  snippets: Object.freeze({
    list: "snippets",
    catalog: "snippets/catalog",
    nonce: "snippets/nonce",
    validate: "snippets/validate",
  }),
  /** WooCommerce cart routes. */
  commerce: Object.freeze({
    get: "cart",
    add: "cart/add",
    remove: "cart/remove",
  }),
});

/**
 * Normalize a stored WordPress site URL into a clean origin + subpath.
 *
 * Trims whitespace, strips trailing slashes, and - for a bare host such as
 * `example.com` or `mysite.test` - prepends a default protocol. The default
 * protocol is parameterized because the two runtimes intentionally differ:
 *
 * - the builder (`insecureDefault: true`) defaults bare hosts to `http://`,
 *   because developer sites on Laragon/.test domains are plain HTTP;
 * - the MCP server (default) defaults bare hosts to `https://`, because its
 *   saved connections are usually remote public sites.
 *
 * A URL that already carries `http://` or `https://` is kept as-is in both
 * modes; empty input returns `""` (the builder relies on that).
 *
 * @param {string} websiteUrl The raw stored site URL (may be a bare host).
 * @param {{insecureDefault?: boolean}} [options] `insecureDefault: true`
 *   defaults bare hosts to `http://` instead of `https://`.
 * @returns {string} The normalized origin (+ subpath), without a trailing
 *   slash; `""` when the input is empty.
 * @throws {TypeError} Never - invalid input degrades to `""`/best effort so
 *   the builder UI can show its own connection error.
 *
 * @example
 * normalizeWpSiteUrl("example.com");                        // "https://example.com"
 * normalizeWpSiteUrl("mysite.test", { insecureDefault: true }); // "http://mysite.test"
 * normalizeWpSiteUrl("https://site.com/blog/");            // "https://site.com/blog"
 */
export function normalizeWpSiteUrl(websiteUrl, { insecureDefault = false } = {}) {
  const value = String(websiteUrl ?? "")
    .trim()
    .replace(/\/+$/, "");

  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `${insecureDefault ? "http" : "https"}://${value}`;
}

/**
 * Encode a string as base64 in the current runtime.
 *
 * Uses the browser `btoa` when available (renderer window and web workers),
 * otherwise Node's `Buffer`. The builder has always used `btoa`; the MCP
 * server has always used `Buffer` - both are preserved exactly.
 *
 * @param {string} value The string to encode (expected to be Latin-1 safe in
 *   the browser; credentials are ASCII application passwords in practice).
 * @returns {string} The base64 encoding of `value`.
 */
function encodeBase64(value) {
  if (typeof btoa === "function") return btoa(value);
  return Buffer.from(value, "utf8").toString("base64");
}

/**
 * Build a WordPress Application-Password "Basic" Authorization header value.
 *
 * This is the one auth implementation shared by the builder's REST helpers and
 * the MCP server's WordPress client.
 *
 * @param {{username?: string, app_password?: string}} credentials Stored
 *   WordPress credentials (`app_password` is the Application Password).
 * @param {{encode?: (value: string) => string}} [options] Override the base64
 *   encoder (tests only); defaults to the runtime-appropriate encoder.
 * @returns {string} A `Basic <base64>` header value.
 * @throws {Error} Never throws for missing fields - callers decide whether a
 *   request may proceed without credentials.
 *
 * @example
 * wpBasicAuthHeader({ username: "admin", app_password: "xxxx yyyy" });
 * // => "Basic YWRtaW46eHh4eCB5eXl5"
 */
export function wpBasicAuthHeader(credentials, { encode = encodeBase64 } = {}) {
  const username = String(credentials?.username ?? "");
  const appPassword = String(credentials?.app_password ?? "");
  return `Basic ${encode(`${username}:${appPassword}`)}`;
}

/**
 * Build a full REST URL for a route of the Infinitely plugin namespace.
 *
 * @param {string} websiteUrl The raw stored site URL (bare hosts allowed).
 * @param {string} route A route path such as `"get-posts"` (relative to
 *   `/wp-json/infinitely-api/v1/`), or any explicit REST path/namespace.
 * @param {{insecureDefault?: boolean}} [options] Passed through to
 *   {@link normalizeWpSiteUrl}.
 * @returns {string} The absolute URL, e.g.
 *   `https://example.com/wp-json/infinitely-api/v1/get-posts`.
 *
 * @example
 * wpRestUrl("example.com", WP_ROUTES.pages.getPosts);
 */
export function wpRestUrl(websiteUrl, route, options = {}) {
  const base = normalizeWpSiteUrl(websiteUrl, options);
  const cleanRoute = String(route ?? "").replace(/^\/+|\/+$/g, "");
  return `${base}/wp-json/${WP_REST_NAMESPACE}/${cleanRoute}`;
}
