// Internal connection configuration. The desktop app injects the active
// builder project's saved integration details in memory; env/file values remain
// only as an advanced source-level fallback and are never advertised to agents.
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MCP_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const BUILDER_ROOT = path.resolve(MCP_ROOT, "..");
export const DOCS_ROOT = process.env.INFINITY_DOCS_ROOT?.trim()
  ? path.resolve(process.env.INFINITY_DOCS_ROOT.trim())
  : path.join(BUILDER_ROOT, "public", "docs");
export const CONFIG_PATH = process.env.INFINITY_MCP_CONFIG_PATH?.trim()
  ? path.resolve(process.env.INFINITY_MCP_CONFIG_PATH.trim())
  : path.join(MCP_ROOT, "config.json");
export const IGNORE_FILE_CONFIG = /^(1|true|yes|on)$/i.test(
  process.env.INFINITY_MCP_IGNORE_FILE_CONFIG?.trim() || "",
);

function nonEmpty(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function pick(...values) {
  for (const value of values) {
    const clean = nonEmpty(value);
    if (clean) return clean;
  }
  return null;
}

function parseProjectContext(value) {
  const clean = nonEmpty(value);
  if (!clean) return null;
  try {
    const parsed = JSON.parse(clean);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return {
      id: parsed.id ?? null,
      name: typeof parsed.name === "string" ? parsed.name : null,
      app_type: typeof parsed.app_type === "string" ? parsed.app_type : null,
      postType: typeof parsed.postType === "string" ? parsed.postType : null,
      currentPageId: parsed.currentPageId ?? null,
    };
  } catch {
    return null;
  }
}

function resolveWorkspaceRoot(value) {
  const clean = nonEmpty(value);
  if (!clean) return BUILDER_ROOT;
  return path.isAbsolute(clean) ? path.resolve(clean) : path.resolve(BUILDER_ROOT, clean);
}

/**
 * Load config from env + mcp/config.json. Returns a safe object and never
 * includes secret values in `sources` or `publicSummary`.
 */
export async function loadConfig() {
  let fileConfig = {};
  let configError = null;

  if (!IGNORE_FILE_CONFIG) {
    try {
      const raw = await fs.readFile(CONFIG_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("config.json must contain a JSON object");
      }
      fileConfig = parsed;
    } catch (error) {
      if (error.code !== "ENOENT") {
        configError = `Could not read MCP config (${CONFIG_PATH}): ${error.message}`;
      }
    }
  }

  const env = process.env;
  const sources = {
    configFile: IGNORE_FILE_CONFIG
      ? "disabled-by-env"
      : configError
        ? "error"
        : Object.keys(fileConfig).length
          ? "file:config.json"
          : "missing",
  };

  const website_url = pick(
    env.INFINITY_WP_URL,
    env.INFINITY_WEBSITE_URL,
    fileConfig.website_url,
  );
  sources.website_url = nonEmpty(env.INFINITY_WP_URL)
    ? "env:INFINITY_WP_URL"
    : nonEmpty(env.INFINITY_WEBSITE_URL)
      ? "env:INFINITY_WEBSITE_URL"
      : nonEmpty(fileConfig.website_url)
        ? "file:config.json"
        : "missing";

  const username = pick(env.INFINITY_WP_USERNAME, fileConfig.username);
  sources.username = nonEmpty(env.INFINITY_WP_USERNAME)
    ? "env:INFINITY_WP_USERNAME"
    : nonEmpty(fileConfig.username)
      ? "file:config.json"
      : "missing";

  const app_password = pick(env.INFINITY_WP_APP_PASSWORD, fileConfig.app_password);
  sources.app_password = nonEmpty(env.INFINITY_WP_APP_PASSWORD)
    ? "env:INFINITY_WP_APP_PASSWORD"
    : nonEmpty(fileConfig.app_password)
      ? "file:config.json"
      : "missing";

  const projectId = pick(env.INFINITY_PROJECT_ID, fileConfig.projectId);
  sources.projectId = nonEmpty(env.INFINITY_PROJECT_ID)
    ? "env:INFINITY_PROJECT_ID"
    : nonEmpty(fileConfig.projectId)
      ? "file:config.json"
      : "missing";

  const projectContext = parseProjectContext(env.INFINITY_MCP_PROJECT_CONTEXT);
  sources.projectContext = projectContext ? "env:INFINITY_MCP_PROJECT_CONTEXT" : "missing";

  const workspaceRoot = resolveWorkspaceRoot(
    pick(env.INFINITY_WORKSPACE_ROOT, fileConfig.workspaceRoot),
  );
  sources.workspaceRoot = nonEmpty(env.INFINITY_WORKSPACE_ROOT)
    ? "env:INFINITY_WORKSPACE_ROOT"
    : nonEmpty(fileConfig.workspaceRoot)
      ? "file:config.json"
      : "default";

  const config = {
    website_url,
    username,
    app_password,
    projectId,
    projectContext,
    workspaceRoot,
  };

  return { config, sources, configError, configPath: CONFIG_PATH };
}

/** Redacted view used by inf_status; no secret values are ever returned. */
export function publicConfigSummary(state, workspaceRootExists = true) {
  const { config, sources, configError, configPath } = state;
  const transport = process.env.INFINITY_MCP_TRANSPORT?.trim() || "stdio";
  const appSession =
    /^(streamable-http|http|https)$/i.test(transport) || Boolean(config.projectContext);
  const genericSource = (source) => {
    if (appSession) return "active-project";
    if (source === "missing") return "missing";
    return source.startsWith("env:") ? "environment" : "config-file";
  };
  return {
    transport,
    connectionSource: appSession ? "active-project" : "environment-or-config-file",
    integrationDiscovery: "inf_integrations",
    credentials: {
      websiteUrlConfigured: Boolean(config.website_url),
      usernameConfigured: Boolean(config.username),
      appPasswordConfigured: Boolean(config.app_password),
      sources: {
        websiteUrl: genericSource(sources.website_url),
        username: genericSource(sources.username),
        appPassword: genericSource(sources.app_password),
      },
    },
    projectIdConfigured: Boolean(config.projectId),
    activeProject: config.projectContext
      ? { id: config.projectContext.id, name: config.projectContext.name }
      : null,
    workspaceRoot: config.workspaceRoot,
    workspaceRootExists,
    configPath,
    configError,
    configFileEnabled: !IGNORE_FILE_CONFIG,
    configFileSource: sources.configFile,
  };
}

// Credential-writing helpers were removed. The normal and remote MCP paths use
// the active builder project's saved connection; agents never receive a tool
// for writing credentials or a config file.
