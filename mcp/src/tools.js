// Tool registrations for the local Infinitely MCP server.
import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  loadConfig,
  publicConfigSummary,
  DOCS_ROOT,
} from "./config.js";
import {
  WordPressClient,
  WpRestError,
  interpretBackendValidation,
} from "./wp-client.js";
import {
  safeResolve,
  assertNoSymlinkEscape,
  relativeDisplay,
} from "./paths.js";
import {
  jsonResult,
  fileJsonResult,
  withToolErrors,
  requireConfirm,
  redactSecrets,
  truncateText,
  MAX_OUTPUT_BYTES,
  FILE_OUTPUT_BYTES,
} from "./util.js";
import {
  BUILDER_STRUCTURE,
  PLUGIN_STRUCTURE,
  HOOKS_DOC,
  ENDPOINTS_DOC,
  SNIPPET_SCHEMA_DOC,
  SNIPPET_RULES_DOC,
} from "./structure.js";
import { validateSnippetLocally, SNIPPET_CODE_BYTES } from "./validation.js";
import { WP_REST_NAMESPACE, WP_ROUTES } from "./wordpress-contract.js";
import { MUTATING_METHODS, requireLiveApproval } from "./approval.js";
import { assertMotionHandlerOnlyInWordPressPayload } from "./motion-guard.js";
import { registerWpGatewayTools } from "./wp-gateway.js";
import { registerWpTypedTools, WP_TYPED_TOOL_NAMES } from "./wp-typed-tools.js";
import { registerContextPackTools } from "./context-pack.js";
import { callRenderer } from "./renderer-tools.js";
import {
  generatedPagePathGuide,
  isGeneratedPagePath,
} from "./editor-paths.js";

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".electron-types",
  "dist",
  "release",
  ".opencode",
  "vendor",
]);
const SKIP_EXT = new Set([".zip", ".rar", ".png", ".jpg", ".jpeg", ".gif", ".ico", ".pdf", ".woff", ".woff2", ".map"]);
const MAX_SCAN_FILE_BYTES = 2 * 1024 * 1024;

function plainTextResult(text, maxBytes = MAX_OUTPUT_BYTES) {
  return { content: [{ type: "text", text: truncateText(text, maxBytes) }] };
}

async function configState() {
  return loadConfig();
}

async function newClient() {
  const state = await configState();
  return new WordPressClient(state.config);
}

// The shared canonical registry (src/shared/agent/registry.js) is the one
// registrar: definitions are stored once and materialized on the MCP SDK
// server in a single loop by server.js (error wrapping included).
function register(toolRegistry, name, description, inputSchema, handler, meta) {
  toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta });
}

// Group helpers: inf_status derives its tool lists from the registry via
// these groups (never from hand-maintained arrays).
const registerWp = (toolRegistry, name, description, inputSchema, handler, meta) =>
  register(toolRegistry, name, description, inputSchema, handler, { group: "wordpress", ...(meta || {}) });
const registerSnippet = (toolRegistry, name, description, inputSchema, handler, meta) =>
  register(toolRegistry, name, description, inputSchema, handler, { group: "snippets", ...(meta || {}) });

// True when an OPFS-backed builder project is open in the host. In that mode
// the renderer bridge owns file access and the local-file tools must be
// hidden — they would let an agent bypass OPFS scope and read the developer
// machine's `D:\code projects\Infinitely-website-builder\src\**` tree, which
// is exactly the failure mode the user wants to prevent.
function isProjectOpen() {
  const bridge = globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
  try {
    return Boolean(bridge) && typeof bridge.isReady === "function" && bridge.isReady() === true;
  } catch {
    return false;
  }
}

// Register a tool only when no OPFS-backed project is open. The fallback
// (standalone stdio or no project) keeps these tools available because that
// is the only mode where the agent has to discover source through
// `src/**` rather than through `inf_opfs_*`.
function registerLocalOnly(toolRegistry, name, description, inputSchema, handler) {
  if (isProjectOpen()) return;
  register(toolRegistry, name, description, inputSchema, handler);
}

function requiredConfirm(message = "confirm:true is required for this operation.") {
  return z.boolean().refine((value) => value === true, { message });
}

// Mutating REST routes that change live site state. Read/render routes stay confirm-only.
const LIVE_REST_PATTERNS = [
  /^option(?:\/|$)/i,
  /^meta\/update$/i,
  /^settings\/update$/i,
  /^save-code$/i,
  /^helmet\/update$/i,
  /^insert-posts?$/i,
  /^delete-posts$/i,
  /^update-symbols?$/i,
  /^media\/(?:upload|update-content|update-media-by-slugs|delete-media-by-slugs)$/i,
  /^upload\/(?:prepare|restore)$/i,
  /^cart(?:\/|$)/i,
];

function restRouteNeedsLiveApproval(method, endpoint) {
  return MUTATING_METHODS.has(method) && LIVE_REST_PATTERNS.some((pattern) => pattern.test(endpoint));
}

async function readTextSlice(absolute, offset, limit) {
  const raw = await fs.readFile(absolute, "utf8");
  const lines = raw.split(/\r?\n/);
  const total = lines.length;
  const start = Math.max(0, (offset ?? 1) - 1);
  // A limit of 0 (or omitted) means "return everything from start".
  const requested = limit ?? 0;
  const end = requested > 0
    ? Math.min(total, start + requested)
    : total;
  const selected = lines.slice(start, end).join("\n");
  return {
    text: truncateText(selected, FILE_OUTPUT_BYTES),
    totalLines: lines.length,
    returnedLines: end - start,
    offset: start + 1,
    truncated: end < lines.length || Buffer.byteLength(selected, "utf8") > FILE_OUTPUT_BYTES,
  };
}

async function walkFiles(root, { include } = {}) {
  const results = [];
  const includeSet = include?.length
    ? new Set(include.map((item) => (item.startsWith(".") ? item.toLowerCase() : `.${item.toLowerCase()}`)))
    : null;

  async function walk(dir, depth) {
    if (depth > 16 || results.length > 20000) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) await walk(path.join(dir, entry.name), depth + 1);
        continue;
      }
      if (!entry.isFile() || entry.isSymbolicLink()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (SKIP_EXT.has(ext)) continue;
      if (includeSet && !includeSet.has(ext)) continue;
      const absolute = path.join(dir, entry.name);
      try {
        const stat = await fs.stat(absolute);
        if (stat.size > MAX_SCAN_FILE_BYTES) continue;
      } catch {
        continue;
      }
      results.push(absolute);
    }
  }

  await walk(root, 0);
  return results;
}

const WP_ALLOWLIST = [
  { pattern: /^option$/, methods: ["POST", "PUT"] },
  { pattern: /^option\/[A-Za-z0-9_-]+$/, methods: ["GET", "DELETE"] },
  { pattern: /^meta\/get$/, methods: ["GET"] },
  { pattern: /^meta\/update$/, methods: ["POST"] },
  { pattern: /^get-posts$/, methods: ["GET"] },
  { pattern: /^posts-with-inf-meta$/, methods: ["GET"] },
  { pattern: /^get-tokens$/, methods: ["GET"] },
  { pattern: /^render-tokens$/, methods: ["POST"] },
  { pattern: /^query$/, methods: ["POST"] },
  { pattern: /^settings$/, methods: ["GET"] },
  { pattern: /^settings\/update$/, methods: ["POST", "PUT"] },
  { pattern: /^editor\/read$/, methods: ["POST"] },
  { pattern: /^save-code$/, methods: ["POST"] },
  { pattern: /^helmet\/get$/, methods: ["GET"] },
  { pattern: /^helmet\/update$/, methods: ["POST", "PUT"] },
  { pattern: /^insert-post$/, methods: ["POST"] },
  { pattern: /^insert-posts$/, methods: ["POST"] },
  { pattern: /^delete-posts$/, methods: ["POST"] },
  { pattern: /^get-symbols$/, methods: ["GET"] },
  { pattern: /^update-symbol$/, methods: ["POST", "PUT"] },
  { pattern: /^update-symbols$/, methods: ["POST", "PUT"] },
  { pattern: /^get-blocks$/, methods: ["GET"] },
  { pattern: /^render-template$/, methods: ["POST"] },
  { pattern: /^render-inf-components$/, methods: ["POST"] },
  { pattern: /^render-inf-components-tokens$/, methods: ["POST"] },
  { pattern: /^render-inf-components-template-tokens$/, methods: ["POST"] },
  { pattern: /^all-post-types$/, methods: ["GET"] },
  { pattern: /^authors$/, methods: ["GET"] },
  { pattern: /^posts-all$/, methods: ["GET"] },
  { pattern: /^categories-all$/, methods: ["GET"] },
  { pattern: /^tags-all$/, methods: ["GET"] },
  { pattern: /^taxonomies-all$/, methods: ["GET"] },
  { pattern: /^terms-all$/, methods: ["GET"] },
  { pattern: /^media\/by-slugs$/, methods: ["POST"] },
  { pattern: /^media\/get-media-files-by-slugs$/, methods: ["POST"] },
  { pattern: /^media\/get-all-files$/, methods: ["GET"] },
  { pattern: /^media\/update-content$/, methods: ["POST"] },
  { pattern: /^media\/upload$/, methods: ["POST"] },
  { pattern: /^media\/delete-media-by-slugs$/, methods: ["POST"] },
  { pattern: /^media\/update-media-by-slugs$/, methods: ["POST"] },
  { pattern: /^upload\/prepare$/, methods: ["POST"] },
  { pattern: /^upload\/restore$/, methods: ["POST"] },
  { pattern: /^cart$/, methods: ["GET"] },
  { pattern: /^cart\/add$/, methods: ["POST"] },
  { pattern: /^cart\/[A-Za-z0-9]+$/, methods: ["PUT", "DELETE"] },
  // Snippet routes are deliberately excluded here. They require nonce handling
  // and backend validation before writes; use the dedicated inf_snippet_* tools
  // so that flow cannot be bypassed through the generic REST tool.
];

function checkWpAllowlist(method, endpoint) {
  const clean = endpoint.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\") || clean.includes("?") || clean.includes("#")) {
    throw new Error("endpoint must be a clean relative path inside infinitely-api/v1.");
  }
  if (clean === WP_ROUTES.snippets.list || clean.startsWith(`${WP_ROUTES.snippets.list}/`)) {
    throw new Error(
      "Snippet REST routes are not available through inf_wp_rest. Use inf_snippets_catalog, inf_snippet_validate, inf_snippet_create, inf_snippet_update, inf_snippet_delete, or inf_snippet_execute so nonce handling and validation cannot be bypassed.",
    );
  }
  for (const rule of WP_ALLOWLIST) {
    if (rule.pattern.test(clean)) {
      if (!rule.methods.includes(method)) {
        throw new Error(`${method} is not allowed for ${clean}. Allowed: ${rule.methods.join(", ")}.`);
      }
      return { endpoint: clean };
    }
  }
  throw new Error(`Endpoint '${clean}' is not allowlisted. See infinitely://endpoints.`);
}

async function getInfConfig(client) {
  const payload = await client.request("GET", `${WP_ROUTES.config.option}/inf_config`);
  const value = payload?.value ?? payload?.data?.value ?? null;
  return { payload, value };
}

function projectSummaries(value) {
  const items = Array.isArray(value)
    ? value
    : Array.isArray(value?.projects)
      ? value.projects
      : value && typeof value === "object"
        ? [value]
        : [];
  return items.map((item) =>
    redactSecrets({
      id: item?.id ?? null,
      name: item?.name ?? null,
      app_type: item?.app_type ?? null,
      save_state: item?.save_state ?? null,
      postType: item?.wp_meta?.post_type ?? null,
      websiteConfigured: Boolean(item?.wp_meta?.website_url),
      hasAppPassword: Boolean(item?.wp_meta?.app_password),
      currentEditingPage: item?.currentEditingPage ?? null,
    }),
  );
}

// Set by the in-app builder session or inf_open_project. In-memory only.
let activeProject = null;

async function ensureActiveProject() {
  if (activeProject) return activeProject;
  const state = await configState();
  const context = state.config.projectContext;
  if (context && (context.id != null || context.name)) {
    activeProject = {
      id: context.id ?? null,
      name: context.name ?? null,
      postType: context.postType ?? null,
      currentPageId: context.currentPageId ?? null,
    };
  }
  return activeProject;
}

function extractPosts(response) {
  if (Array.isArray(response)) return response;
  for (const key of ["posts", "results", "data"]) {
    if (Array.isArray(response?.[key])) return response[key];
  }
  return [];
}

function resolveProject(projects, query) {
  const needle = String(query).trim();
  const lower = needle.toLowerCase();
  const numeric = /^\d+$/.test(needle) ? Number(needle) : null;

  if (numeric !== null) {
    const byId = projects.filter((item) => Number(item.id) === numeric);
    if (byId.length === 1) return { project: byId[0] };
    if (byId.length > 1) return { ambiguous: byId };
  }

  const exact = projects.filter(
    (item) => typeof item.name === "string" && item.name.toLowerCase() === lower,
  );
  if (exact.length === 1) return { project: exact[0] };
  if (exact.length > 1) return { ambiguous: exact };

  const partial = projects.filter(
    (item) => typeof item.name === "string" && item.name.toLowerCase().includes(lower),
  );
  if (partial.length === 1) return { project: partial[0] };
  if (partial.length > 1) return { ambiguous: partial };

  return { missing: true };
}

const snippetBaseShape = {
  name: z.string().min(1).max(120),
  code: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value, "utf8") <= SNIPPET_CODE_BYTES, {
      message: `code must be at most ${SNIPPET_CODE_BYTES} UTF-8 bytes.`,
    }),
  description: z.string().max(1000).optional(),
  hook: z.string().min(1).max(120).default("manual"),
  is_filter: z.boolean().default(false),
  priority: z.number().int().min(-100).max(10000).default(10),
  accepted_args: z.number().int().min(0).max(20).default(0),
  enabled: z.boolean().default(true),
};

const updateSnippetShape = Object.fromEntries(
  Object.entries(snippetBaseShape).map(([key, schema]) => [key, schema.optional()]),
);

function snippetRecord(input) {
  return {
    name: input.name,
    code: input.code,
    description: input.description ?? "",
    hook: input.hook ?? "manual",
    is_filter: Boolean(input.is_filter ?? false),
    priority: Number.isInteger(input.priority) ? input.priority : 10,
    accepted_args: Number.isInteger(input.accepted_args) ? input.accepted_args : 1,
    enabled: Boolean(input.enabled ?? true),
  };
}

/** Use exact catalog keys; backend forces is_filter/accepted_args for non-manual hooks. */
function applyCatalogHook(catalog, snippet) {
  const hooks = catalog?.hooks && typeof catalog.hooks === "object" ? catalog.hooks : {};
  const entry = hooks[snippet.hook];

  if (entry && typeof entry === "object") {
    const is_filter = entry.type === "filter" ? true : entry.type === "action" ? false : Boolean(snippet.is_filter);
    const accepted_args = Number.isInteger(entry.accepted_args)
      ? entry.accepted_args
      : Number.isInteger(snippet.accepted_args)
        ? snippet.accepted_args
        : 1;
    return {
      snippet: { ...snippet, is_filter, accepted_args },
      hookInfo: {
        type: entry.type,
        is_filter: entry.is_filter,
        args: Array.isArray(entry.args) ? entry.args : [],
        accepted_args: entry.accepted_args,
        source: entry.source,
        description: entry.description,
      },
    };
  }

  if (snippet.hook === "manual") {
    return {
      snippet: { ...snippet, is_filter: Boolean(snippet.is_filter), accepted_args: snippet.accepted_args },
      hookInfo: {
        type: "manual",
        is_filter: Boolean(snippet.is_filter),
        args: ["params"],
        accepted_args: snippet.accepted_args,
        source: "client-default",
        description: "Manual hooks run only through POST /snippets/execute.",
      },
    };
  }

  throw new Error(
    `Unknown hook '${snippet.hook}'. Use an exact key from inf_snippets_catalog (type/is_filter/args/accepted_args/source/description).`,
  );
}

function localAdvisory(snippet) {
  const result = validateSnippetLocally(snippet);
  return { valid: result.valid, errors: result.errors, warnings: result.warnings };
}

function validationErrorMessage(result) {
  return `Snippet validation failed: ${result.errors.join("; ")}`;
}

function validationFailurePayload(error) {
  return {
    success: false,
    error: {
      code: error?.code ?? "validation_failed",
      message: error?.message ?? "Snippet validation failed.",
    },
    validation: error?.validation ?? { ok: false, errors: [error?.message ?? "Snippet validation failed."], warnings: [] },
    hook: error?.hook ?? null,
  };
}

/** Callers must fetch the nonce first so validate + mutation share it. */
async function validateForWrite(client, snippet) {
  let payload;
  try {
    payload = await client.validateSnippet(snippet);
  } catch (error) {
    if (error instanceof WpRestError && error.validation) {
      throw new Error(validationErrorMessage(interpretBackendValidation(validationFailurePayload(error))));
    }
    throw error;
  }
  const result = interpretBackendValidation(payload);
  if (!result.valid) throw new Error(validationErrorMessage(result));
  return { payload, result };
}

/**
 * Register the MCP server's direct (non-renderer) tools: status/structure,
 * docs, workspace projects, legacy WordPress `inf_config` tools, page code
 * get/save, the PHP snippet suite, the universal WordPress gateway, the typed
 * WordPress tools, and the context pack - plus delegation to
 * {@link registerWpGatewayTools}, {@link registerWpTypedTools} and
 * {@link registerContextPackTools}.
 *
 * @param {object} server The MCP server instance to register tools on.
 * @returns {void}
 */
export function registerTools(toolRegistry) {
  register(
    toolRegistry,
    "inf_status",
    "Report the active builder project, available transport, renderer readiness, workspace access, and integration discovery. Never returns secrets or credential setup instructions.",
    {},
    async () => {
      const state = await configState();
      let workspaceRootExists = false;
      try {
        const stat = await fs.stat(state.config.workspaceRoot);
        workspaceRootExists = stat.isDirectory();
      } catch {
        workspaceRootExists = false;
      }
      const bridge = globalThis.__INFINITY_MCP_RENDERER_BRIDGE__;
      let rendererBridgeReady = false;
      try {
        rendererBridgeReady = typeof bridge?.isReady === "function" && bridge.isReady() === true;
      } catch {
        rendererBridgeReady = false;
      }
      return jsonResult({
        ...publicConfigSummary(state, workspaceRootExists),
        transports: ["stdio", "loopback-http", "loopback-https", "public-https"],
        rendererBridgeReady,
        universalGateway: true,
        projectScope: "active-builder-project",
      });
    },
  );

  register(
    toolRegistry,
    "inf_get_structure",
    "Return a concise architecture map of the builder, plugin, hooks, endpoints, and snippet rules.",
    {
      section: z
        .enum(["all", "builder", "plugin", "hooks", "endpoints", "schema", "rules"])
        .default("all"),
    },
    async ({ section }) => {
      const map = {
        builder: BUILDER_STRUCTURE,
        plugin: PLUGIN_STRUCTURE,
        hooks: HOOKS_DOC,
        endpoints: ENDPOINTS_DOC,
        schema: SNIPPET_SCHEMA_DOC,
        rules: SNIPPET_RULES_DOC,
      };
      if (section === "all") {
        return plainTextResult(
          Object.values(map).join("\n\n---\n\n"),
        );
      }
      return plainTextResult(map[section]);
    },
  );

  registerLocalOnly(
    toolRegistry,
    "inf_list_docs",
    "List markdown docs under public/docs with path containment. Hidden when an OPFS-backed project is open; use the builder source embedded in the agent prompt or `inf_status` instead.",
    {
      path: z.string().optional(),
      limit: z.number().int().min(1).max(500).default(100),
    },
    async ({ path: relPath, limit }) => {
      const start = relPath ? await safeResolve(DOCS_ROOT, relPath, "docs path") : DOCS_ROOT;
      await assertNoSymlinkEscape(DOCS_ROOT, start);
      const stat = await fs.stat(start);
      if (!stat.isDirectory()) throw new Error("docs path must be a directory.");
      const files = await walkFiles(start, { include: [".md"] });
      const listed = files.slice(0, limit).map((file) => relativeDisplay(DOCS_ROOT, file));
      return jsonResult({
        root: "public/docs",
        path: relativeDisplay(DOCS_ROOT, start) || ".",
        count: listed.length,
        truncated: files.length > listed.length,
        files: listed,
      });
    },
  );

  registerLocalOnly(
    toolRegistry,
    "inf_read_doc",
    "Read a markdown document from public/docs. Paths are relative and contained. Hidden when an OPFS-backed project is open; builder documentation is already embedded in the agent prompt and source.",
    {
      path: z.string().min(1),
      offset: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(5000).optional(),
    },
    async ({ path: relPath, offset, limit }) => {
      const absolute = await safeResolve(DOCS_ROOT, relPath, "docs path");
      const stat = await fs.stat(absolute);
      if (!stat.isFile()) throw new Error("Document path is not a file.");
      const slice = await readTextSlice(absolute, offset, limit);
      return fileJsonResult({ path: relativeDisplay(DOCS_ROOT, absolute), ...slice });
    },
  );

  registerWp(
    toolRegistry,
    "inf_wp_rest",
    "Make an allowlisted WordPress REST request inside infinitely-api/v1. Mutating methods require confirm:true; live site-state routes also require liveApproval:'PUBLISH NOW'.",
    {
      method: z.enum(["GET", "POST", "PUT", "DELETE"]),
      endpoint: z.string().min(1),
      params: z.record(z.unknown()).optional(),
      body: z.record(z.unknown()).optional(),
      confirm: z.boolean().optional(),
      liveApproval: z.string().optional(),
    },
    async ({ method, endpoint, params, body, confirm, liveApproval }) => {
      if (MUTATING_METHODS.has(method) && confirm !== true) {
        throw new Error("confirm:true is required for mutating WordPress requests.");
      }
      const checked = checkWpAllowlist(method, endpoint);
      requireLiveApproval(
        { liveApproval },
        restRouteNeedsLiveApproval(method, checked.endpoint),
        `${method} ${checked.endpoint}`,
      );
      // The generic gateway can reach save-code too, so the motion handler
      // contract is enforced here as well: no raw GSAP may reach a live page.
      if (checked.endpoint === WP_ROUTES.pages.saveCode) {
        const payload = body && typeof body === "object" ? body : {};
        assertMotionHandlerOnlyInWordPressPayload(payload.meta, payload.global);
      }
      const client = await newClient();
      const response = await client.request(method, checked.endpoint, { params, body });
      return jsonResult({
        method,
        endpoint: checked.endpoint,
        nonceUsed: client.lastNonceUsed,
        response: redactSecrets(response),
      });
    },
  );

  // "Projects" is a workspace concept first. This tool used to read the
  // WordPress inf_config option, which made "give me all projects" fail in the
  // common case where the active project has no saved WordPress connection.
  // Prefer the renderer's workspace DB when Infinitely Studio is open; only
  // fall back to the legacy WordPress option when no renderer bridge exists
  // (for example a standalone stdio session with a configured WordPress site).
  register(
    toolRegistry,
    "inf_list_projects",
    "List all local builder workspace projects from the active app DB (normal, WordPress, and future integrations). Equivalent to inf_local_projects; requires no WordPress connection. Falls back to the legacy WordPress inf_config option only when the renderer bridge is unavailable. Secrets are redacted.",
    {
      query: z.string().max(200).optional(),
      appType: z.string().max(60).optional(),
    },
    async (args) => {
      const outcome = await callRenderer("inf_local_projects", args ?? {});
      if (outcome.ok) {
        const payload =
          outcome.result && typeof outcome.result === "object" && !Array.isArray(outcome.result)
            ? outcome.result
            : { projects: outcome.result };
        return jsonResult({
          ...payload,
          source: "workspace",
          readOnlyContext: true,
          note: "Workspace projects come from the app DB. Generated files and WordPress inf_config are not the source of truth.",
        });
      }
      if (outcome.error?.code !== "renderer_bridge_unavailable") {
        throw new Error(outcome.error?.message ?? "Could not read workspace projects.");
      }

      const client = await newClient();
      const state = await configState();
      const { payload, value } = await getInfConfig(client);
      return jsonResult({
        success: payload?.success ?? true,
        configuredProjectId: state.config.projectId,
        projects: projectSummaries(value),
        rawShape: Array.isArray(value)
          ? "array"
          : Array.isArray(value?.projects)
            ? "object.projects"
            : "single-object",
        source: "wordpress_inf_config",
      });
    },
  );

  register(
    toolRegistry,
    "inf_get_project",
    "Legacy WordPress-only tool. Read the inf_config project option (or a configured projectId) with secrets redacted. Do not use for workspace project discovery; use inf_local_projects or inf_list_projects instead.",
    {
      projectId: z.number().int().positive().optional(),
    },
    async ({ projectId }) => {
      const client = await newClient();
      const state = await configState();
      const active = await ensureActiveProject();
      const configured = state.config.projectId ? Number(state.config.projectId) : null;
      const requested =
        projectId ??
        (active?.id != null ? Number(active.id) : configured);
      const { payload, value } = await getInfConfig(client);
      const summaries = projectSummaries(value);
      let selected = summaries[0] ?? null;
      let warning = null;

      if (requested && summaries.length > 1) {
        selected = summaries.find((item) => Number(item.id) === requested) ?? null;
        if (!selected) warning = `Project ${requested} was not found in inf_config; returning the first project.`;
      } else if (requested && selected && selected.id !== null && Number(selected.id) !== requested) {
        warning = `inf_config contains project id ${selected.id}; requested ${requested}.`;
      }

      return jsonResult({
        success: payload?.success ?? true,
        requestedProjectId: requested,
        activeProjectId: active?.id ?? null,
        warning,
        project: selected ? redactSecrets(selected) : null,
      });
    },
  );

  register(
    toolRegistry,
    "inf_open_project",
    "Legacy WordPress-only tool. Resolve a project in the inf_config option by name or id, make it active for this MCP session, and return a compact context pack. It requires the active project's saved WordPress connection; do not use it for local workspace projects, use inf_project_open (confirm:true) instead.",
    {
      project: z
        .string()
        .min(1)
        .optional()
        .describe("Optional project name or numeric id; defaults to the active builder project."),
      postType: z
        .string()
        .min(1)
        .optional()
        .describe("Optional page post type; defaults to the project post type or 'page'."),
      includePages: z.boolean().default(true),
    },
    async ({ project, postType, includePages }) => {
      const seeded = await ensureActiveProject();
      const request = project?.trim() || (seeded?.id != null ? String(seeded.id) : seeded?.name || "");
      if (!request) {
        return jsonResult({
          success: false,
          error: "No project is active. Open a project in Infinitely Studio or pass project explicitly.",
        });
      }

      const client = await newClient();
      const state = await configState();
      const { payload, value } = await getInfConfig(client);
      const projects = projectSummaries(value);
      const resolved = resolveProject(projects, request);
      const matchesSeed =
        seeded &&
        (String(seeded.id ?? "") === String(request) ||
          String(seeded.name ?? "").toLowerCase() === String(request).toLowerCase());
      if (resolved.missing && matchesSeed) {
        resolved.missing = false;
        resolved.project = { ...seeded, source: "builder" };
      }

      if (resolved.ambiguous) {
        return jsonResult({
          success: false,
          error: `Project name '${request}' is ambiguous. Use the numeric id or a more specific name.`,
          candidates: resolved.ambiguous.map((item) => ({ id: item.id, name: item.name })),
        });
      }

      if (resolved.missing) {
        return jsonResult({
          success: false,
          error: `Project '${request}' was not found in inf_config.`,
          available: projects.map((item) => ({ id: item.id, name: item.name })),
        });
      }

      activeProject = {
        id: resolved.project.id ?? seeded?.id ?? null,
        name: resolved.project.name ?? seeded?.name ?? null,
        postType: resolved.project.postType ?? seeded?.postType ?? null,
        currentPageId: seeded?.currentPageId ?? null,
      };

      let pages = [];
      if (includePages) {
        const type = postType ?? activeProject.postType ?? "page";
        const pageResponse = await client.request("GET", WP_ROUTES.pages.getPosts, {
          params: { post_type: type },
        });
        pages = extractPosts(pageResponse)
          .slice(0, 50)
          .map((item) => ({
            id: item?.ID ?? item?.id ?? null,
            title: item?.post_title ?? item?.title ?? null,
            postType: item?.post_type ?? type,
            status: item?.post_status ?? null,
          }));
      }

      return jsonResult({
        success: true,
        activeProject,
        project: resolved.project,
        pages,
        context: {
          structureTool: "inf_get_structure",
          docTools: ["inf_list_docs", "inf_read_doc"],
          projectTools: ["inf_opfs_list", "inf_opfs_read", "inf_editor_page_source_get"],
          contextTools: ["inf_get_context_pack"],
          // Tool groups are DERIVED from the shared registry (one declaration
          // per tool) - never hand-maintained lists that drift.
          rendererTools: toolRegistry.names({ group: "renderer" }),
          builderRecordTools: toolRegistry.names({ group: "builder-record" }),
          wpTools: toolRegistry.names({ group: "wordpress" }),
          snippetTools: toolRegistry.names({ group: "snippets" }),
          resources: [
            "infinitely://structure/builder",
            "infinitely://structure/plugin",
            "infinitely://builder/suites",
            "infinitely://builder/gaps",
            "infinitely://hooks",
            "infinitely://endpoints",
            "infinitely://schemas/snippet",
            "infinitely://snippets/rules",
            "infinitely://workflow/context-first",
            "infinitely://rules",
            "infinitely://docs/{path}",
          ],
        },
        note:
          "Project is active for this MCP session. A later inf_get_project call with no id returns this project.",
        configuredProjectId: state.config.projectId ?? null,
        nonceUsed: client.lastNonceUsed,
      });
    },
  );

  registerWp(
    toolRegistry,
    "inf_save_project_meta",
    "Patch the inf_config WordPress option with merge:true. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it changes live WordPress configuration.",
    {
      patch: z.record(z.unknown()),
      projectId: z.number().int().positive().optional(),
      confirm: requiredConfirm(),
      liveApproval: z.string().max(40).optional(),
    },
    async ({ patch, projectId, confirm, liveApproval }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "saving WordPress project meta");
      const client = await newClient();
      const response = await client.request("PUT", WP_ROUTES.config.option, {
        body: { name: "inf_config", value: patch, merge: true },
      });
      return jsonResult({
        response: redactSecrets(response),
        projectId: projectId ?? activeProject?.id ?? null,
        activeProjectId: activeProject?.id ?? null,
        note: "inf_config is a single WordPress option; merge:true patches its existing object.",
      });
    },
  );

  registerWp(
    toolRegistry,
    "inf_update_option",
    "Create/update a WordPress option. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it changes live WordPress state.",
    {
      name: z.string().regex(/^[A-Za-z0-9_-]+$/, "Option name must match [A-Za-z0-9_-]+."),
      value: z.unknown(),
      merge: z.boolean().default(false),
      confirm: requiredConfirm(),
      liveApproval: z.string().max(40).optional(),
    },
    async ({ name, value, merge, confirm, liveApproval }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "updating a WordPress option");
      const client = await newClient();
      const response = await client.request("PUT", WP_ROUTES.config.option, { body: { name, value, merge } });
      return jsonResult({ response: redactSecrets(response) });
    },
  );

  registerWp(
    toolRegistry,
    "inf_list_pages",
    "List WordPress pages/posts via infinitely-api/v1/get-posts.",
    {
      postType: z.string().min(1).default("page"),
      postId: z.number().int().positive().optional(),
    },
    async ({ postType, postId }) => {
      const client = await newClient();
      const params = { post_type: postType };
      if (postId) params.post_id = postId;
      const response = await client.request("GET", WP_ROUTES.pages.getPosts, { params });
      return jsonResult({ response: redactSecrets(response) });
    },
  );

  registerWp(
    toolRegistry,
    "inf_get_page_code",
    "Read a page's inf_meta via GET /meta/get.",
    {
      postId: z.number().int().positive(),
      postType: z.string().min(1).default("page"),
      metaKey: z.string().min(1).default("inf_meta"),
    },
    async ({ postId, postType, metaKey }) => {
      const client = await newClient();
      const response = await client.request("GET", WP_ROUTES.meta.get, {
        params: { post_id: postId, post_type: postType, meta_key: metaKey },
      });
      return jsonResult({
        response: redactSecrets(response),
        stateKeys:
          response?.meta && typeof response.meta === "object"
            ? Object.keys(response.meta).filter((key) => key === "saved" || key === "before_save")
            : [],
      });
    },
  );

  registerWp(
    toolRegistry,
    "inf_save_page_code",
    "Save page code via POST /save-code. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it changes live WordPress page state. GSAP animations are NOT allowed in the payload: animations must exist as builder motion records created with inf_builder_feature_apply feature:'motion' (MOTION_HANDLER_REQUIRED otherwise).",
    {
      postId: z.number().int().positive(),
      saveState: z.enum(["saved", "before_save"]),
      meta: z.record(z.unknown()),
      global: z.record(z.unknown()).default({}),
      helmet: z.record(z.unknown()).optional(),
      confirm: requiredConfirm(),
      liveApproval: z.string().max(40).optional(),
    },
    async ({ postId, saveState, meta, global, helmet, confirm, liveApproval }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "saving live page code");
      // Motion handler contract: the same server-side gate as every renderer
      // write, applied to the WordPress save-code payload.
      assertMotionHandlerOnlyInWordPressPayload(meta, global);
      const client = await newClient();
      const body = {
        post_id: postId,
        meta,
        global,
        save_state: saveState,
      };
      if (helmet !== undefined) body.helmet = helmet;
      const response = await client.request("POST", WP_ROUTES.pages.saveCode, { body });
      return jsonResult({ response: redactSecrets(response) });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippets_catalog",
    "Fetch the backend snippet catalog with exact hook keys and limits (nonce required).",
    {},
    async () => {
      const client = await newClient();
      const catalog = await client.snippetCatalog();
      return jsonResult({
        ...catalog,
        hookKeys: Object.keys(catalog?.hooks ?? {}),
        nonceUsed: client.lastNonceUsed,
      });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippets_list",
    "List snippets from GET /snippets with X-WP-Nonce.",
    {},
    async () => {
      const client = await newClient();
      const response = await client.snippetList();
      return jsonResult({ ...response, nonceUsed: client.lastNonceUsed });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippet_validate",
    "Validate snippet code with POST /snippets/validate using a bootstrapped nonce.",
    snippetBaseShape,
    async (args) => {
      const client = await newClient();
      await client.beginSnippetSession();
      const raw = snippetRecord(args);

      let catalog = null;
      let applied = null;
      try {
        catalog = await client.snippetCatalog();
        applied = applyCatalogHook(catalog, raw);
      } catch (error) {
        if (!/Unknown hook/.test(error.message)) throw error;
        applied = null;
      }
      const snippet = applied?.snippet ?? raw;

      let response;
      try {
        response = await client.validateSnippet(snippet);
      } catch (error) {
        if (error instanceof WpRestError && error.validation) {
          const failure = validationFailurePayload(error);
          return jsonResult({
            ...failure,
            validation: interpretBackendValidation(failure),
            hookInfo: applied?.hookInfo ?? null,
            localAdvisory: localAdvisory(snippet),
            nonceUsed: client.lastNonceUsed,
          });
        }
        throw error;
      }

      const interpreted = interpretBackendValidation(response);
      return jsonResult({
        success: response?.success ?? interpreted.valid,
        validation: response?.validation ?? interpreted,
        hook: response?.hook ?? snippet.hook,
        error: response?.error ?? null,
        interpreted,
        hookInfo: applied?.hookInfo ?? null,
        localAdvisory: localAdvisory(snippet),
        nonceUsed: client.lastNonceUsed,
      });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippet_create",
    "Validate then create a snippet. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it installs live WordPress PHP state.",
    { ...snippetBaseShape, confirm: requiredConfirm(), liveApproval: z.string().max(40).optional() },
    async (args) => {
      requireConfirm(args);
      requireLiveApproval(args, true, "creating a snippet");
      const client = await newClient();
      await client.beginSnippetSession();
      const catalog = await client.snippetCatalog();
      const { snippet, hookInfo } = applyCatalogHook(catalog, snippetRecord(args));
      const { payload: validationPayload, result } = await validateForWrite(client, snippet);
      const response = await client.snippetMutation("POST", "snippets", snippet);
      return jsonResult({
        ...response,
        validation: validationPayload?.validation ?? result,
        hookInfo,
        localAdvisory: localAdvisory(snippet),
        nonceUsed: client.lastNonceUsed,
      });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippet_update",
    "Validate then update a snippet. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it changes live WordPress PHP state.",
    {
      id: z.number().int().positive(),
      ...updateSnippetShape,
      confirm: requiredConfirm(),
      liveApproval: z.string().max(40).optional(),
    },
    async ({ id, confirm, liveApproval, ...provided }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "updating a snippet");
      const client = await newClient();
      await client.beginSnippetSession();

      const currentPayload = await client.snippetGet(id);
      const current = currentPayload?.snippet;
      if (!current) throw new Error(`Snippet ${id} was not found.`);

      const merged = snippetRecord({
        name: provided.name ?? current.name,
        code: provided.code ?? current.code,
        description: provided.description ?? current.description ?? "",
        hook: provided.hook ?? current.hook ?? "manual",
        is_filter: provided.is_filter ?? current.is_filter ?? false,
        priority: provided.priority ?? current.priority ?? 10,
        accepted_args: provided.accepted_args ?? current.accepted_args ?? 1,
        enabled: provided.enabled ?? current.enabled ?? true,
      });

      const catalog = await client.snippetCatalog();
      const { snippet, hookInfo } = applyCatalogHook(catalog, merged);
      const { payload: validationPayload, result } = await validateForWrite(client, snippet);
      const response = await client.snippetMutation("PUT", `${WP_ROUTES.snippets.list}/${id}`, snippet);
      return jsonResult({
        ...response,
        validation: validationPayload?.validation ?? result,
        hookInfo,
        localAdvisory: localAdvisory(snippet),
        nonceUsed: client.lastNonceUsed,
      });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippet_delete",
    "Delete a snippet. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it removes live WordPress PHP state.",
    { id: z.number().int().positive(), confirm: requiredConfirm(), liveApproval: z.string().max(40).optional() },
    async ({ id, confirm, liveApproval }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "deleting a snippet");
      const client = await newClient();
      const response = await client.snippetMutation("DELETE", `${WP_ROUTES.snippets.list}/${id}`);
      return jsonResult({ ...response, nonceUsed: client.lastNonceUsed });
    },
  );

  registerSnippet(
    toolRegistry,
    "inf_snippet_execute",
    "Execute a saved snippet by id or name. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it runs PHP against the live WordPress site.",
    {
      id: z.number().int().positive().optional(),
      name: z.string().min(1).optional(),
      params: z.record(z.unknown()).default({}),
      confirm: requiredConfirm(),
      liveApproval: z.string().max(40).optional(),
    },
    async ({ id, name, params, confirm, liveApproval }) => {
      requireConfirm({ confirm });
      requireLiveApproval({ liveApproval }, true, "executing a snippet");
      if (!id && !name) throw new Error("Provide either id or name.");
      if (id && name) throw new Error("Provide either id or name, not both.");
      const client = await newClient();
      const endpoint = id ? `${WP_ROUTES.snippets.list}/${id}/execute` : `${WP_ROUTES.snippets.list}/execute`;
      const body = name ? { ...params, name } : params;
      const response = await client.snippetExecute(endpoint, body);
      return jsonResult({ ...response, nonceUsed: client.lastNonceUsed });
    },
  );

  registerWpGatewayTools(toolRegistry);
  registerWpTypedTools(toolRegistry);
  registerContextPackTools(toolRegistry, { register, newClient, configState, ensureActiveProject });
}
