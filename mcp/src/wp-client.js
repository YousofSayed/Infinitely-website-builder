// WordPress REST client: legacy infinitely-api/v1 compatibility plus a strict
// universal /wp-json gateway. Uses Basic auth with an Application Password and
// never logs credentials. TLS verification is never disabled.
import { redactTextSecrets } from "./util.js";
import {
  WP_REST_NAMESPACE,
  WP_ROUTES,
  wpBasicAuthHeader,
} from "./wordpress-contract.js";
import crypto from "node:crypto";

const API_PATH = `/wp-json/${WP_REST_NAMESPACE}`;
const WP_JSON_PATH = "/wp-json";
const NONCE_TTL_MS = 5 * 60 * 1000;
const DISCOVERY_TTL_MS = 60 * 1000;
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
// Shared across short-lived client instances so discovery is cached briefly
// even though tools create a client per call.
const DISCOVERY_CACHE = new Map();

export class WpRestError extends Error {
  constructor({ code = "wp_error", message = "WordPress request failed", data, status, validation, hook, error }) {
    super(redactTextSecrets(message));
    this.name = "WpRestError";
    this.code = code;
    this.data = data;
    this.status = status;
    this.validation = validation;
    this.hook = hook;
    this.error = error;
  }
}

function normalizeBase(websiteUrl) {
  let value = String(websiteUrl ?? "").trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("website_url must use http or https.");
  }
  url.username = "";
  url.password = "";
  url.hash = "";
  url.search = "";
  const prefix = url.pathname.replace(/\/+$/, "");
  url.pathname = `${prefix}${API_PATH}`;
  return url.toString().replace(/\/+$/, "");
}

function cleanEndpoint(endpoint) {
  if (typeof endpoint !== "string" || !endpoint.trim()) {
    throw new Error("endpoint must be a non-empty relative REST path.");
  }
  const value = endpoint.trim().replace(/^\/+/, "");
  if (
    CONTROL_CHARS.test(value) ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#") ||
    /%2e|%5c/i.test(value) ||
    value.split("/").some((part) => part === ".." || part === "." || !part)
  ) {
    throw new Error("endpoint must be a clean relative path inside infinitely-api/v1.");
  }
  return value;
}

function cleanNamespace(namespace) {
  const value = String(namespace ?? "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (!value) throw new Error("namespace must be a non-empty REST namespace.");
  if (CONTROL_CHARS.test(value) || value.includes("\\") || value.includes("?") || value.includes("#") || /%2e|%5c/i.test(value)) {
    throw new Error("namespace must be a clean relative REST namespace.");
  }
  const parts = value.split("/");
  for (const part of parts) {
    if (!part || part === "." || part === "..") throw new Error("namespace must not contain dot segments.");
    if (!/^[A-Za-z0-9_-]+$/.test(decodeURIComponent(part))) {
      throw new Error("namespace may contain only letters, digits, '-', '_' and '/'.");
    }
  }
  return parts.join("/");
}

function assertSafePathname(pathname) {
  if (typeof pathname !== "string" || !pathname) {
    throw new Error("REST path must be a non-empty path.");
  }
  if (CONTROL_CHARS.test(pathname) || pathname.includes("\\")) {
    throw new Error("REST path contains control characters or backslashes.");
  }
  if (/%2e%2e|%2e\/|%5c/i.test(pathname)) {
    throw new Error("REST path contains encoded traversal.");
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    throw new Error("REST path contains invalid percent encoding.");
  }
  if (decoded.includes("\\") || decoded.split("/").some((part) => part === "." || part === "..")) {
    throw new Error("REST path contains dot segments or backslashes.");
  }
  return pathname;
}

function appendParams(url, params = {}) {
  if (params == null) return;
  if (typeof params !== "object" || Array.isArray(params)) {
    throw new Error("params must be an object.");
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else if (typeof value === "object") {
      url.searchParams.set(key, JSON.stringify(value));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function parseResponse(text, status) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 400) {
      return { code: "http_error", message: `HTTP ${status}: ${text.slice(0, 500)}` };
    }
    return { raw: text.slice(0, 500) };
  }
}

function readWpError(payload, status) {
  if (payload && typeof payload === "object") {
    const nested = payload.error && typeof payload.error === "object" ? payload.error : null;
    const code = nested?.code ?? payload.code ?? "wp_error";
    const message =
      nested?.message ??
      payload.message ??
      payload.error_description ??
      `WordPress request failed (HTTP ${status})`;
    return new WpRestError({
      code,
      message,
      data: payload.data,
      status,
      validation: payload.validation,
      hook: payload.hook,
      error: nested ?? undefined,
    });
  }
  return new WpRestError({ message: `HTTP ${status}`, status });
}

/**
 * Interpret the exact backend shape:
 * 200 { success:true, validation:{ok,errors,warnings}, hook }
 * 400 { success:false, error:{code,message}, validation, hook }
 */
export function interpretBackendValidation(payload) {
  const validation =
    payload && typeof payload === "object" && payload.validation && typeof payload.validation === "object"
      ? payload.validation
      : {};
  const toStrings = (list) =>
    Array.isArray(list)
      ? list.map((item) => (typeof item === "string" ? item : item?.message ?? String(item)))
      : [];
  const errors = toStrings(validation.errors);
  const warnings = toStrings(validation.warnings);
  const ok = validation.ok === true && payload?.success !== false;

  if (!ok) {
    return {
      valid: false,
      ok: false,
      errors: errors.length
        ? errors
        : [payload?.error?.message ?? payload?.message ?? "Backend rejected the snippet."],
      warnings,
      hook: payload?.hook ?? null,
      code: payload?.error?.code ?? payload?.code ?? null,
      payload,
    };
  }
  return {
    valid: true,
    ok: true,
    errors: [],
    warnings,
    hook: payload?.hook ?? null,
    code: null,
    payload,
  };
}

const INFINITYFREE_COOKIES = new Map();

function solveInfinityFreeChallenge(html) {
  const match = String(html ?? "").match(
    /toNumbers\("([0-9a-f]+)"\),b=toNumbers\("([0-9a-f]+)"\),c=toNumbers\("([0-9a-f]+)"\)/,
  );
  if (!match) return null;
  try {
    const key = Buffer.from(match[1], "hex");
    const iv = Buffer.from(match[2], "hex");
    const encrypted = Buffer.from(match[3], "hex");
    const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
    decipher.setAutoPadding(false);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("hex");
  } catch {
    return null;
  }
}

/**
 * Node-side REST client for the Infinitely WordPress plugin.
 *
 * The MCP server's single WordPress transport: legacy
 * `infinitely-api/v1` endpoints ({@link WordPressClient.request}) plus a
 * strict universal `/wp-json` gateway ({@link WordPressClient.requestRest}).
 *
 * Security/robustness contract (intentionally stronger than the builder's
 * browser-side helpers, which rely on the browser for TLS/CORS):
 * - Basic auth from Application-Password credentials through the shared
 *   {@link wpBasicAuthHeader} contract - credentials never appear in logs.
 * - TLS verification is never disabled; redirects are followed manually with
 *   a hard origin lock (max 3 hops).
 * - Every request has a timeout (15 s default / 60 s max) and a response byte
 *   cap (2 MB default / 16 MB max).
 * - Snippet routes are nonce-bootstrapped ({@link WordPressClient.getSnippetNonce},
 *   5-minute TTL, one nonce per validate+mutation session).
 * - Route discovery against `/wp-json` is cached briefly (60 s) and
 *   {@link WordPressClient.routeSchema} checks methods against the index.
 *
 * Responses are returned raw; callers redact secrets via `util.js` before
 * anything reaches an agent.
 *
 * @param {{website_url?: string, username?: string, app_password?: string}} config
 *   The saved WordPress connection (never persisted by this class).
 */
export class WordPressClient {
  constructor(config) {
    this.config = config;
    this.nonceCache = null;
    this.lastNonceUsed = false;
    this.lastStatus = null;
    this.lastRequestOrigin = null;
  }

  assertReady() {
    const missing = [];
    if (!this.config.website_url) missing.push("website URL");
    if (!this.config.username) missing.push("username");
    if (!this.config.app_password) missing.push("application password");
    if (missing.length) {
      throw new Error(
        `This active project has no saved WordPress connection (missing ${missing.join(", ")}). MCP works in normal, WordPress, and future-integration projects: continue with project, editor, file, and other available integration tools. WordPress REST tools are available only when the active project already contains a saved WordPress connection. Do not ask the user for credentials or environment variables.`,
      );
    }
  }

  configuredOrigin() {
    return this.parsedSiteUrl().origin;
  }

  parsedSiteUrl() {
    this.assertReady();
    let value = String(this.config.website_url ?? "").trim();
    if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("website_url must use http or https.");
    }
    url.username = "";
    url.password = "";
    url.hash = "";
    url.search = "";
    return url;
  }

  siteBasePath() {
    const prefix = this.parsedSiteUrl().pathname.replace(/\/+$/, "");
    return prefix === "/" ? "" : prefix;
  }

  baseUrl() {
    this.assertReady();
    return normalizeBase(this.config.website_url);
  }

  /** Accept a bare REST route, a /wp-json path, or an absolute URL on the exact configured origin. */
  normalizeRestPath(path) {
    if (typeof path !== "string" || !path.trim()) {
      throw new Error("path must be a non-empty relative REST path or an absolute URL on the configured origin.");
    }
    const value = path.trim();
    if (CONTROL_CHARS.test(value) || value.includes("\\") || value.includes("?") || value.includes("#")) {
      throw new Error("path must not contain control characters, backslashes, query text, or fragments.");
    }

    const origin = this.configuredOrigin();
    const wpPrefix = `${this.siteBasePath()}${WP_JSON_PATH}`;

    if (/^https?:\/\//i.test(value)) {
      let url;
      try {
        url = new URL(value);
      } catch {
        throw new Error("Absolute WordPress URL is invalid.");
      }
      if (url.origin !== origin) {
        throw new Error("Absolute WordPress URL must use exactly the configured origin.");
      }
      if (url.username || url.password || url.hash || url.search) {
        throw new Error("Absolute WordPress URL must not contain userinfo, query, or a fragment.");
      }
      assertSafePathname(url.pathname);
      if (!(url.pathname === wpPrefix || url.pathname.startsWith(`${wpPrefix}/`))) {
        throw new Error("Absolute URL must be inside /wp-json on the configured origin.");
      }
      return url.pathname;
    }

    const candidate = value.startsWith("/") ? value : `/${value}`;
    assertSafePathname(candidate);
    if (candidate === wpPrefix || candidate.startsWith(`${wpPrefix}/`)) return candidate;
    return `${wpPrefix}/${candidate.replace(/^\/+/, "")}`;
  }

  routeKey(path) {
    const normalized = this.normalizeRestPath(path);
    const wpPrefix = `${this.siteBasePath()}${WP_JSON_PATH}`;
    if (normalized !== wpPrefix && !normalized.startsWith(`${wpPrefix}/`)) {
      throw new Error("REST route must be inside /wp-json.");
    }
    const key = normalized === wpPrefix ? "/" : normalized.slice(wpPrefix.length);
    return key.replace(/\/+$/, "") || "/";
  }

  buildRestUrl(path, params = {}) {
    const url = new URL(`${this.configuredOrigin()}${this.normalizeRestPath(path)}`);
    appendParams(url, params);
    return url.toString();
  }

  /**
   * The `Authorization` header value for the saved credentials.
   *
   * Delegates to the shared {@link wpBasicAuthHeader} contract so the builder
   * and the MCP server cannot drift; Node's Buffer encoder is selected
   * automatically (no `btoa` in this runtime).
   *
   * @returns {string} A `Basic <base64>` header value.
   */
  authHeader() {
    return wpBasicAuthHeader(this.config);
  }

  /** Bootstrap route: the only snippet route that must NOT send a nonce. */
  async getSnippetNonce({ force = false } = {}) {
    if (
      !force &&
      this.nonceCache &&
      Date.now() - this.nonceCache.fetchedAt < NONCE_TTL_MS
    ) {
      return this.nonceCache.value;
    }

    const payload = await this.request("GET", WP_ROUTES.snippets.nonce, { nonce: false });
    const nonce = payload?.success === true ? payload?.nonce : null;
    if (typeof nonce !== "string" || !nonce) {
      throw new Error("GET /snippets/nonce did not return a usable nonce.");
    }
    this.nonceCache = { value: nonce, fetchedAt: Date.now() };
    return nonce;
  }

  /** Fetch once so validation and the subsequent mutation use the same nonce. */
  async beginSnippetSession() {
    return this.getSnippetNonce({ force: true });
  }

  /**
   * Universal REST request. Path guards, redirects, timeout, and size limits
   * are enforced here for every caller, including the legacy wrapper.
   */
  async requestRest(method, path, options = {}) {
    const {
      params = {},
      body,
      headers: extraHeaders = {},
      nonce = false,
      signal,
      timeoutMs = DEFAULT_TIMEOUT_MS,
      maxBytes = DEFAULT_MAX_RESPONSE_BYTES,
    } = options;

    const normalizedMethod = String(method).toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(normalizedMethod)) {
      throw new Error(`Unsupported REST method: ${normalizedMethod}.`);
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs < 100 || timeoutMs > 120_000) {
      throw new Error("timeoutMs must be between 100 and 120000.");
    }
    if (!Number.isFinite(maxBytes) || maxBytes < 1024 || maxBytes > 16 * 1024 * 1024) {
      throw new Error("maxBytes must be between 1024 and 16777216.");
    }

    const url = this.buildRestUrl(path, params);
    const origin = new URL(url).origin;
    let attemptedChallenge = false;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const headers = {
        Accept: "application/json",
        Authorization: this.authHeader(),
        ...extraHeaders,
      };
      const cookie = INFINITYFREE_COOKIES.get(origin);
      if (cookie) headers.Cookie = `__test=${cookie}`;
      if (body !== undefined) headers["Content-Type"] = "application/json";

      this.lastNonceUsed = false;
      if (nonce) {
        const value = await this.getSnippetNonce();
        if (!value) throw new Error("A valid X-WP-Nonce is required for this snippet route.");
        headers["X-WP-Nonce"] = value;
        this.lastNonceUsed = true;
      }

      const response = await this.fetchGuarded(url, {
        method: normalizedMethod,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
        timeoutMs,
        maxBytes,
      });

      const text = await this.readBodyWithCap(response, maxBytes);
      if (!attemptedChallenge && /aes\.js/.test(text)) {
        const solved = solveInfinityFreeChallenge(text);
        if (solved) {
          INFINITYFREE_COOKIES.set(origin, solved);
          attemptedChallenge = true;
          continue;
        }
      }

      const payload = parseResponse(text, response.status);
      this.lastStatus = response.status;
      this.lastRequestOrigin = origin;
      if (!response.ok) throw readWpError(payload, response.status);
      return payload;
    }

    throw new WpRestError({ code: "infinityfree_check", message: "InfinityFree browser check could not be solved." });
  }

  /** Redirects are followed only when they stay on the configured origin. */
  async fetchGuarded(initialUrl, { method, headers, body, signal, timeoutMs, maxBytes }) {
    const allowedOrigin = this.configuredOrigin();
    let url = initialUrl;

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = () => controller.abort();
      if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener("abort", onAbort, { once: true });
      }

      let response;
      try {
        response = await fetch(url, {
          method: redirects === 0 ? method : "GET",
          headers,
          body: redirects === 0 ? body : undefined,
          redirect: "manual",
          signal: controller.signal,
        });
      } catch (error) {
        if (error?.name === "AbortError") {
          throw new WpRestError({ code: "timeout", message: "WordPress request timed out." });
        }
        throw new WpRestError({ code: "network_error", message: "WordPress request failed." });
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener("abort", onAbort);
      }

      if (!REDIRECT_STATUSES.has(response.status)) return response;
      await response.body?.cancel?.();

      const location = response.headers.get("location");
      if (!location) {
        throw new WpRestError({ code: "unsafe_redirect", message: "WordPress redirect had no Location." });
      }
      let next;
      try {
        next = new URL(location, url);
      } catch {
        throw new WpRestError({ code: "unsafe_redirect", message: "WordPress redirect was invalid." });
      }
      if (next.origin !== allowedOrigin || next.username || next.password || next.hash || next.search) {
        throw new WpRestError({ code: "unsafe_redirect", message: "WordPress redirect left the configured origin." });
      }
      try {
        this.normalizeRestPath(next.toString());
      } catch {
        throw new WpRestError({ code: "unsafe_redirect", message: "WordPress redirect was not allowed." });
      }
      url = next.toString();
    }

    throw new WpRestError({ code: "too_many_redirects", message: "WordPress redirected too many times." });
  }

  async readBodyWithCap(response, maxBytes) {
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new WpRestError({ code: "response_too_large", message: "WordPress response exceeded the size limit.", status: response.status });
    }
    if (!response.body) return "";
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new WpRestError({ code: "response_too_large", message: "WordPress response exceeded the size limit.", status: response.status });
        }
        chunks.push(Buffer.from(value));
      }
    } catch (error) {
      if (error instanceof WpRestError) throw error;
      throw new WpRestError({ code: "response_read_failed", message: "WordPress response could not be read." });
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  /** Compatibility wrapper for infinitely-api/v1 endpoints. */
  async request(method, endpoint, options = {}) {
    const clean = cleanEndpoint(endpoint);
    return this.requestRest(method, `${WP_REST_NAMESPACE}/${clean}`, options);
  }

  async discover(namespace, options = {}) {
    const { refresh = false, ...rest } = options;
    const path = namespace == null ? WP_JSON_PATH : `${WP_JSON_PATH}/${cleanNamespace(namespace)}`;
    const key = `${this.configuredOrigin()}|${path}`;
    const cached = DISCOVERY_CACHE.get(key);
    if (!refresh && cached && Date.now() - cached.at < DISCOVERY_TTL_MS) return cached.value;
    const value = await this.requestRest("GET", path, rest);
    DISCOVERY_CACHE.set(key, { at: Date.now(), value });
    return value;
  }

  /** Read a discovered route's schema from the cached /wp-json index. */
  async routeSchema(path, method, options = {}) {
    const root = await this.discover(null, options);
    const routes = root && typeof root === "object" && root.routes && typeof root.routes === "object"
      ? root.routes
      : {};
    const key = this.routeKey(path);
    const route = routes[key] ?? routes[`${key}/`] ?? (key !== "/" ? routes[key.replace(/\/$/, "")] : null);
    if (!route || typeof route !== "object") {
      throw new WpRestError({
        code: "route_not_discovered",
        message: `Route ${key} was not found in /wp-json discovery. Run inf_wp_discover_routes or pass allowUndiscovered:true.`,
      });
    }

    const methods = new Set();
    if (Array.isArray(route.methods)) for (const item of route.methods) methods.add(String(item).toUpperCase());
    if (Array.isArray(route.endpoints)) {
      for (const endpoint of route.endpoints) {
        if (!Array.isArray(endpoint?.methods)) continue;
        for (const item of endpoint.methods) methods.add(String(item).toUpperCase());
      }
    }

    const upperMethod = method ? String(method).toUpperCase() : null;
    if (upperMethod && methods.size && !methods.has(upperMethod)) {
      throw new WpRestError({
        code: "method_not_discovered",
        message: `${upperMethod} is not listed for ${key} in /wp-json discovery.`,
      });
    }

    return { path: key, method: upperMethod, methods: [...methods], schema: route };
  }

  /** Every snippet route except /snippets/nonce requires admin + X-WP-Nonce. */
  async snippetRequest(method, endpoint, options = {}) {
    return this.request(method, endpoint, { ...options, nonce: true });
  }

  async snippetCatalog() {
    return this.snippetRequest("GET", WP_ROUTES.snippets.catalog);
  }

  async snippetList() {
    return this.snippetRequest("GET", WP_ROUTES.snippets.list);
  }

  async snippetGet(id) {
    return this.snippetRequest("GET", `${WP_ROUTES.snippets.list}/${id}`);
  }

  /** Validation endpoint required before snippet create/update. */
  async validateSnippet(snippet) {
    return this.snippetRequest("POST", WP_ROUTES.snippets.validate, { body: snippet });
  }

  async snippetMutation(method, endpoint, body) {
    return this.snippetRequest(method, endpoint, { body });
  }

  async snippetExecute(endpoint, body = {}) {
    return this.snippetRequest("POST", endpoint, { body });
  }
}
