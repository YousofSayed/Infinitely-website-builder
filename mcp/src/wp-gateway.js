// Universal WordPress gateway tools: discovery, schema lookup, guarded REST
// requests, and a bounded, secret-free audit ring. No live network is used by
// the tests; all calls go through the configured WordPress origin.
import { z } from "zod";
import { loadConfig } from "./config.js";
import { WordPressClient } from "./wp-client.js";
import {
  jsonResult,
  redactSecrets,
  redactTextSecrets,
  withToolErrors,
} from "./util.js";
import { WP_REST_NAMESPACE } from "./wordpress-contract.js";
import {
  LIVE_APPROVAL_PHRASE,
  MUTATING_METHODS,
  normalizedRoutePath,
  requireLiveApproval,
  restRouteNeedsLiveApproval,
} from "./approval.js";

const AUDIT_LIMIT = 200;
const SENSITIVE_NAME = /(pass|password|secret|token|authorization|api[_-]?key|nonce|cookie|live_value)/i;
const auditRing = [];
let auditCounter = 0;

// The shared canonical registry (src/shared/agent/registry.js) is the one
// registrar: definitions are stored once and materialized on the MCP SDK
// server in a single loop by server.js (error wrapping included).
const register = (toolRegistry, name, description, inputSchema, handler, meta) =>
  toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta: { group: "wordpress", ...(meta || {}) } });

async function newClient() {
  const state = await loadConfig();
  return new WordPressClient(state.config);
}

function safeKeys(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.keys(value).filter((key) => !SENSITIVE_NAME.test(key)).slice(0, 40);
}

function recordAudit(entry) {
  auditCounter += 1;
  const id = `wp-${auditCounter}`;
  const safe = {
    id,
    at: new Date().toISOString(),
    method: String(entry.method ?? "").toUpperCase(),
    path: redactTextSecrets(String(entry.path ?? "").replace(/[?#].*$/, "")),
    urlOrigin: entry.urlOrigin ?? null,
    status: entry.status ?? null,
    routeSource: entry.routeSource ?? "unknown",
    confirm: entry.confirm === true,
    liveApprovalUsed: entry.liveApprovalUsed === true,
    reasonProvided: Boolean(entry.reason),
    durationMs: entry.durationMs ?? 0,
    responseKeys: safeKeys(entry.response),
    errorCode: entry.errorCode ?? null,
  };
  auditRing.push(safe);
  if (auditRing.length > AUDIT_LIMIT) auditRing.splice(0, auditRing.length - AUDIT_LIMIT);
  return id;
}

// Security-critical route guards. Patterns are derived from the shared
// contract namespace so a namespace change can never silently un-guard them.
const NS_PATTERN = WP_REST_NAMESPACE.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
const nsRoute = (suffix) => new RegExp(`^${NS_PATTERN}/${suffix}`, "i");

const DENIED_ROUTES = [
  {
    pattern: nsRoute("snippets(?:\\/|$)"),
    message:
      "Snippet REST routes are not available through inf_wp_request. Use inf_snippets_catalog, inf_snippet_validate, inf_snippet_create, inf_snippet_update, inf_snippet_delete, or inf_snippet_execute so nonce handling and validation cannot be bypassed.",
  },
  {
    pattern: /^wp\/v2\/inf_snippets(?:\/|$)/i,
    message:
      "The inf_snippets CPT is not available through inf_wp_request. Use the dedicated inf_snippet_* tools instead.",
  },
  {
    pattern: nsRoute("(?:connect|proxy)(?:\\/|$)"),
    message:
      "Connection and proxy routes are reserved for Infinitely Studio and are not available through inf_wp_request.",
  },
  {
    pattern: nsRoute("(?:media\\/upload|upload\\/(?:prepare|restore))$"),
    message:
      "This route accepts only multipart/form-data; dedicated upload support is required instead of inf_wp_request.",
  },
];

function containsInfSnippets(value, seen = new WeakSet()) {
  if (typeof value === "string") return /inf_snippets/i.test(value);
  if (!value || typeof value !== "object") return false;
  if (seen.has(value)) return false;
  seen.add(value);
  for (const [key, item] of Object.entries(value)) {
    if (/inf_snippets/i.test(key) || containsInfSnippets(item, seen)) return true;
  }
  return false;
}

function containsMultipartMarker(value, seen = new WeakSet()) {
  if (typeof value === "string") return /multipart\/form-data|\bFormData\b/i.test(value);
  if (!value || typeof value !== "object") return false;
  if (seen.has(value)) return false;
  seen.add(value);
  for (const [key, item] of Object.entries(value)) {
    if (/multipart|attachment|upload_file/i.test(key) || containsMultipartMarker(item, seen)) return true;
  }
  return false;
}

function routeIsMultipartOnly(schemaInfo, method) {
  const route = schemaInfo?.schema;
  if (!route || typeof route !== "object") return false;
  const upper = String(method).toUpperCase();
  const endpoint = Array.isArray(route.endpoints)
    ? route.endpoints.find((item) => Array.isArray(item?.methods) && item.methods.map(String).some((m) => m.toUpperCase() === upper))
    : null;
  const consumes = endpoint?.consumes ?? route.consumes ?? [];
  if (Array.isArray(consumes) && consumes.length && consumes.every((item) => /multipart/i.test(String(item)))) {
    return true;
  }
  const content = endpoint?.requestBody?.content ?? route.requestBody?.content;
  if (content && typeof content === "object" && !content["application/json"] && content["multipart/form-data"]) {
    return true;
  }
  return false;
}

function methodsOfRoute(route) {
  const methods = new Set();
  if (Array.isArray(route?.methods)) for (const item of route.methods) methods.add(String(item).toUpperCase());
  if (Array.isArray(route?.endpoints)) {
    for (const endpoint of route.endpoints) {
      if (!Array.isArray(endpoint?.methods)) continue;
      for (const item of endpoint.methods) methods.add(String(item).toUpperCase());
    }
  }
  return [...methods];
}

export function registerWpGatewayTools(toolRegistry) {
  register(
    toolRegistry,
    "inf_wp_discover_routes",
    "Read-only WordPress /wp-json discovery. With no namespace, list the root route index; with a namespace, list that namespace index. Cached briefly; refresh:true bypasses the cache.",
    {
      namespace: z.string().min(1).optional(),
      refresh: z.boolean().default(false),
      includeSchemas: z.boolean().default(false),
      limit: z.number().int().min(1).max(500).default(100),
    },
    async ({ namespace, refresh, includeSchemas, limit }) => {
      const client = await newClient();
      const root = await client.discover(namespace, { refresh });
      const routes = root && typeof root === "object" && root.routes && typeof root.routes === "object"
        ? root.routes
        : {};
      const entries = Object.entries(routes);
      const listed = entries.slice(0, limit);
      const items = [];
      for (const [path, route] of listed) {
        const schema = includeSchemas ? await client.routeSchema(path) : null;
        items.push({
          path,
          methods: methodsOfRoute(route),
          schema: schema ? redactSecrets(schema.schema) : undefined,
        });
      }
      return jsonResult({
        namespace: namespace ?? null,
        name: root?.name ?? null,
        description: root?.description ?? null,
        routeCount: entries.length,
        routes: items,
        truncated: entries.length > listed.length,
        routeSource: "discovered",
        note: "Read-only route metadata. Generated schemas are context, not authoritative source code.",
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_route_schema",
    "Read-only schema lookup for a discovered WordPress REST route. Call inf_wp_discover_routes first if the route is not in the cached index.",
    {
      path: z.string().min(1),
      method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
    },
    async ({ path, method }) => {
      const client = await newClient();
      const info = await client.routeSchema(path, method);
      return jsonResult({
        path: info.path,
        method: info.method,
        methods: info.methods,
        schema: redactSecrets(info.schema?.schema ?? info.schema),
        routeSource: "discovered",
        note: "Read-only schema context; do not treat generated schemas as authoritative source code.",
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_request",
    "Universal guarded WordPress REST request. Discovery is required by default (allowUndiscovered:true is audited). Mutating methods need confirm:true; every live-state mutation also needs fresh liveApproval:'PUBLISH NOW'. Snippet, connect, proxy, and multipart-only routes are denied; all output is redacted.",
    {
      method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
      path: z.string().min(1),
      params: z.record(z.unknown()).optional(),
      body: z.record(z.unknown()).optional(),
      confirm: z.boolean().optional(),
      liveApproval: z.string().optional(),
      reason: z.string().max(1000).optional(),
      allowUndiscovered: z.boolean().default(false),
    },
    async ({ method, path, params, body, confirm, liveApproval, reason, allowUndiscovered }) => {
      const started = Date.now();
      const client = await newClient();
      const urlOrigin = client.configuredOrigin();
      let routeSource = "unknown";
      let liveApprovalUsed = false;
      const auditBase = {
        method,
        path,
        urlOrigin,
        confirm,
        liveApprovalUsed,
        reason,
        durationMs: 0,
      };

      try {
        const routePath = client.routeKey(path);
        const denyPath = normalizedRoutePath(routePath);
        for (const rule of DENIED_ROUTES) {
          if (rule.pattern.test(denyPath)) throw new Error(rule.message);
        }
        if (containsInfSnippets(params) || containsInfSnippets(body)) {
          throw new Error(
            "params/body targeting inf_snippets are not available through inf_wp_request. Use the dedicated inf_snippet_* tools.",
          );
        }
        if (containsMultipartMarker(params) || containsMultipartMarker(body)) {
          throw new Error("Multipart uploads require dedicated support and are not available through inf_wp_request.");
        }

        // Gate mutations before discovery or any network request. The decision
        // depends only on method and route, not on server responses.
        if (MUTATING_METHODS.has(method) && confirm !== true) {
          throw new Error("confirm:true is required for mutating WordPress requests.");
        }
        const needsApproval = restRouteNeedsLiveApproval(method, routePath);
        requireLiveApproval({ liveApproval }, needsApproval, `${method} ${routePath}`);
        liveApprovalUsed = needsApproval && liveApproval === LIVE_APPROVAL_PHRASE;
        auditBase.liveApprovalUsed = liveApprovalUsed;

        let schemaInfo = null;
        try {
          schemaInfo = await client.routeSchema(routePath, method);
          routeSource = "discovered";
        } catch (error) {
          const undiscovered = error?.code === "route_not_discovered" || error?.code === "method_not_discovered";
          if (!undiscovered) throw error;
          if (!allowUndiscovered) {
            throw new Error(
              `${method} ${routePath} was not found in /wp-json discovery. Run inf_wp_discover_routes first, or pass allowUndiscovered:true to audit an explicit request.`,
            );
          }
          routeSource = "undiscovered-explicit";
        }
        auditBase.routeSource = routeSource;
        if (routeIsMultipartOnly(schemaInfo, method)) {
          throw new Error("This route accepts only multipart/form-data; dedicated support is required.");
        }

        const response = await client.requestRest(method, path, { params, body });
        auditBase.durationMs = Date.now() - started;
        const auditId = recordAudit({
          ...auditBase,
          status: client.lastStatus,
          response,
          errorCode: null,
        });
        return jsonResult({
          method,
          path: routePath,
          urlOrigin: client.lastRequestOrigin ?? urlOrigin,
          status: client.lastStatus,
          routeSource,
          nonceUsed: client.lastNonceUsed,
          confirm: confirm === true,
          liveApprovalUsed,
          reason: reason ? redactTextSecrets(reason) : null,
          auditId,
          durationMs: auditBase.durationMs,
          response: redactSecrets(response),
          note: "REST response is read-only context. Secrets are redacted; generated HTML is not authoritative source.",
        });
      } catch (error) {
        auditBase.durationMs = Date.now() - started;
        recordAudit({
          ...auditBase,
          status: client.lastStatus,
          errorCode: error?.code ?? "request_rejected",
        });
        throw error;
      }
    },
  );

  register(
    toolRegistry,
    "inf_wp_audit",
    "Read-only view of the bounded in-memory WordPress gateway audit ring. Never stores request bodies, nonces, authorization headers, or secret values.",
    {
      limit: z.number().int().min(1).max(AUDIT_LIMIT).default(50),
      route: z.string().optional(),
    },
    async ({ limit, route }) => {
      const needle = route ? normalizedRoutePath(route).toLowerCase() : null;
      const matches = needle
        ? auditRing.filter((entry) => entry.path.toLowerCase().includes(needle))
        : [...auditRing];
      const listed = matches.slice(-limit);
      return jsonResult({
        count: listed.length,
        truncated: matches.length > listed.length,
        entries: listed,
        note: "Audit metadata only; no bodies, nonces, authorization headers, or secret values are retained.",
      });
    },
  );

  return ["inf_wp_discover_routes", "inf_wp_route_schema", "inf_wp_request", "inf_wp_audit"];
}
