// Local extension discovery. A user can scaffold a source file through MCP,
// edit it like normal code, then restart the server; the server never executes
// code supplied in MCP arguments.
//
// TWO-TIER EXTENSION MODEL (one product, two hosts):
//
// 1. MCP server extensions (this module): `mcp/extensions/*.mjs`, loaded by the
//    Node-side MCP server. A spec's `run(args, ctx)` executes here and reaches
//    builder capabilities through `ctx.callRenderer(op, params)` - the same
//    guarded renderer bridge every built-in MCP tool uses. Gated by
//    `spec.gates` (dryRun/confirm/liveApproval) and the shared project gate.
//
// 2. In-app AI extensions (`src/ai/extensions.js`): `src/ai/extensions/*.js`
//    plus `src/ai/extensions/skills/*.md`, loaded by the renderer through
//    Vite. They register into the SHARED tool/skill registries
//    (`src/ai/api.js` registerTool/registerSkill), which the MCP agent also
//    reads through the `inf_ai_tools_list` / `inf_ai_skills_list` bridge ops -
//    so a renderer-side extension tool is automatically available to BOTH
//    agents without re-registration.
//
// The two hosts never import each other's runtime (Node vs browser). They
// share conventions instead: the reserved-name protection (this module's
// `collectReservedToolNames` also covers the app's built-in tool names via the
// stub registration below), and the `inf_extension_scaffold` templates, which
// generate source targeting the app-side `registerTool` API shape.
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createToolRegistry } from "../../src/shared/agent/registry.js";
import { registerBuilderRecordTools } from "./builder-record-tools.js";
import { registerDeployTools } from "./deploy-tools.js";
import { registerDesignSkillsTools } from "./design-skills-tools.js";
import { MAX_EXTENSIONS, MAX_EXTENSION_BYTES, jsonSchemaToZod, validateExtensionSpec } from "./extension-schema.js";
import editorCapabilities from "./editor-capabilities.json" with { type: "json" };
import { registerRendererTools } from "./renderer-tools.js";
import { registerShareTools } from "./share-tools.js";
import { safeResolve } from "./paths.js";
import { registerExtensionTools } from "./extension-tools.js";
import { registerTools } from "./tools.js";

const MCP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MCP_EXTENSIONS_DIR = path.join(MCP_ROOT, "extensions");
export const REPO_ROOT = path.resolve(MCP_EXTENSIONS_DIR, "..", "..");
export const AI_EXTENSIONS_DIR = path.join(REPO_ROOT, "src", "ai", "extensions");
export const AI_SKILLS_DIR = path.join(AI_EXTENSIONS_DIR, "skills");
export const EXTENSION_TOOL_NAMES = Object.freeze(["inf_extension_list", "inf_extension_scaffold"]);

let loadedExtensions = [];

/**
 * Every built-in MCP name that a user extension may not shadow.
 *
 * Derived from the shared canonical registry (one declaration per tool), plus
 * the renderer-bridge operation names and the extension-management tools.
 * Re-registering built-ins into a stub server (the old approach) is gone -
 * the registry is the single source of truth for the tool surface.
 *
 * @returns {Set<string>} Reserved tool names.
 */
export function collectReservedToolNames() {
  const toolRegistry = createToolRegistry();
  registerTools(toolRegistry);
  registerRendererTools(toolRegistry);
  registerDeployTools(toolRegistry);
  registerShareTools(toolRegistry);
  registerDesignSkillsTools(toolRegistry);
  registerBuilderRecordTools(toolRegistry);
  registerExtensionTools(toolRegistry);
  const names = [
    ...toolRegistry.names(),
    ...Object.keys(editorCapabilities.ops || {}),
    ...EXTENSION_TOOL_NAMES,
  ];
  return new Set(names.filter((name) => typeof name === "string" && name));
}

async function extensionFiles() {
  await fs.mkdir(MCP_EXTENSIONS_DIR, { recursive: true });
  const entries = await fs.readdir(MCP_EXTENSIONS_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".mjs"))
    .map((entry) => entry.name)
    .sort();
}

/** Import reviewed local modules once at server start and validate their spec. */
export async function loadMcpExtensions() {
  const files = await extensionFiles();
  if (files.length > MAX_EXTENSIONS) {
    throw new Error(`At most ${MAX_EXTENSIONS} MCP extensions are allowed; found ${files.length}.`);
  }
  const reserved = collectReservedToolNames();
  const loaded = [];
  for (const fileName of files) {
    const absolute = await safeResolve(MCP_EXTENSIONS_DIR, fileName, "extension path");
    const stat = await fs.stat(absolute);
    if (!stat.isFile() || stat.size > MAX_EXTENSION_BYTES) {
      throw new Error(`Extension ${fileName} must be a file under ${MAX_EXTENSION_BYTES} bytes.`);
    }
    const module = await import(pathToFileURL(absolute).href);
    const spec = module.spec || module.default;
    const valid = validateExtensionSpec(spec, {
      reserved,
      sourceName: fileName.replace(/\.mjs$/i, ""),
    });
    reserved.add(valid.name);
    loaded.push({
      ...valid,
      file: fileName,
      zodSchema: jsonSchemaToZod(valid.inputSchema),
    });
  }
  loadedExtensions = loaded;
  return loaded;
}

export function listLoadedExtensions() {
  return loadedExtensions.map(({ name, description, risk, gates, file, inputSchema }) => ({
    name,
    description,
    risk,
    gates,
    file,
    inputSchema,
  }));
}

async function listLocalFiles(dir, suffix) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(suffix)).sort();
    return Promise.all(
      files.map(async (entry) => {
        const stat = await fs.stat(path.join(dir, entry.name));
        return { file: entry.name, bytes: stat.size };
      }),
    );
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function listAiExtensionFiles() {
  return {
    tools: await listLocalFiles(AI_EXTENSIONS_DIR, ".js"),
    skills: await listLocalFiles(AI_SKILLS_DIR, ".md"),
  };
}
