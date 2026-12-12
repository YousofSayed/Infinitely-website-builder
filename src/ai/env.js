import { uniqueId } from "lodash";
import {
  wp_get_tokens,
  wp_update_main_global_files,
  wp_update_option,
  wp_upload_multiple_files,
} from "@/Apps/wordpress/functions";
import { actions } from "@/constants/actions";
import { eventNames } from "@/constants/hsValues";
import { current_page_id, interactionId, interactionInstanceId, mainInteractionId, mainMotionId, motionId, motionInstanceId } from "@/constants/shared";
import "@/ai/skills";
import {
  buildGsapMotionsScript,
  buildInteractionsAttributes,
  buildThemesCss,
  defineRoot,
  fileNameToMediaSlug,
  getFonts,
  normalizeComponentsTree,
} from "@/helpers/bridge";
import { uniqueID } from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  callWorkerCommand,
  doInNormalAsync,
  doInWordpressAsync,
  getProjectData,
  getProjectId,
  getProjectSettings,
  getTokensQueryVars,
  isWordpress,
  removeAttributesInAllPages,
  setInteractionsAttributes,
  workerCallbackMaker,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { opfs } from "@/helpers/initOpfs";
import { clip } from "@/ai/text";
// ONE source of generated-path rules for BOTH agents: the same predicates the
// MCP renderer bridge uses to refuse writes to builder-generated output.
import {
  generatedBuilderAssetPathGuide,
  isGeneratedBuilderAssetPath,
  isGeneratedPagePath,
} from "../../mcp/src/editor-paths.js";

// The one place where the AI engine touches the builder. Everything else in src/ai receives this
// object, which keeps the engine testable and makes it obvious what the AI is allowed to reach.

let docsCache = null;
export async function fetchBuilderDocs() {
  if (docsCache) return docsCache;
  try {
    const response = await fetch("/docs/builder/infinitely.md");
    docsCache = response.ok ? await response.text() : "";
  } catch {
    docsCache = "";
  }
  return docsCache;
}

// Bounded, allow-listed reads of the plugin-facing markdown. Nothing here accepts a
// caller-supplied path, so the AI cannot reach arbitrary device files or credentials.
const DOC_CHAR_LIMIT = 24000;
const BUILDER_DOC_URLS = Object.freeze({
  plugin_architecture: "/docs/PLUGIN_ARCHITECTURE.md",
  plugin_components: "/docs/INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md",
  wordpress_rest_reference: "/docs/wordpress-rest-reference.md",
});
const docFetchCache = new Map();
const CONTEXT_SECRET_KEY = /auth|token|secret|password|passwd|api[-_]?key|bearer|cookie|credential|nonce|wp_meta/i;
const MAX_TOKEN_VARS = 20;
const MAX_TOKEN_CHARS = 5000;

export async function fetchBuilderDoc(name, maxChars = DOC_CHAR_LIMIT) {
  const url = BUILDER_DOC_URLS[String(name)];
  if (!url) {
    return { name: String(name), available: false, warning: `Unknown builder doc "${name}".` };
  }
  const limit = Math.max(200, Math.min(Math.floor(Number(maxChars) || DOC_CHAR_LIMIT), DOC_CHAR_LIMIT));
  if (!docFetchCache.has(url)) {
    docFetchCache.set(url, (async () => {
      try {
        const response = await fetch(url);
        return response.ok
          ? { text: await response.text() }
          : { warning: `Could not load ${url} (HTTP ${response.status}).` };
      } catch (error) {
        return { warning: `Could not load ${url} (${error?.message || error}).` };
      }
    })());
  }
  const doc = await docFetchCache.get(url);
  if (doc.warning) return { name, url, available: false, warning: doc.warning };
  const text = clip(doc.text, limit, `\n[... truncated ${url} ...]`);
  return { name, url, available: true, text, truncated: doc.text.length > limit };
}

function sanitizeContextValue(value, depth = 0) {
  if (depth > 6) return "[deep]";
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => sanitizeContextValue(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !CONTEXT_SECRET_KEY.test(key))
        .map(([key, item]) => [key, sanitizeContextValue(item, depth + 1)]),
    );
  }
  if (typeof value === "string" && value.length > 600) return `${value.slice(0, 600)}…`;
  return value;
}

export function createAiEnv(editor) {
  const rootPrefix = () => defineRoot("x").slice(0, -1); // "projects/project-<id>/"

  const env = {
    editor,
    get projectId() {
      return getProjectId();
    },
    constants: { interactionId, mainInteractionId, interactionInstanceId, motionId, mainMotionId, motionInstanceId },
    catalogs: { actions, eventNames },
    db,
    infinitelyWorker,
    callWorkerCommand,
    workerCallbackMaker,
    defineRoot,
    buildThemesCss,
    buildFontsCss: getFonts,
    opfs,
    fileNameToMediaSlug,
    wp_update_main_global_files,
    // the same normalizer your Code Manager uses after Parser.parseHtml
    normalizeTree: normalizeComponentsTree,
    buildGsapMotionsScript,
    buildInteractionsAttributes,
    setInteractionsAttributes,
    removeAttributesInAllPages,
    wp_update_option,
    wp_upload_multiple_files,
    getProjectSettings,
    fetchBuilderDoc,
    doInNormalAsync,
    doInWordpressAsync,
    isWordpress: () => Boolean(isWordpress()),
    getProjectData: async () => (await getProjectData()) || {},
    getCurrentPageId: () => localStorage.getItem(current_page_id) || "",

    // Bounded WordPress token/schema read. Uses the builder's own wp_get_tokens
    // helper; the post id comes from project data, never from arbitrary storage.
    async getWordPressTokenGroups({ postId, vars, includeArrays = true } = {}) {
      if (!isWordpress()) {
        return { available: false, warning: "WordPress token groups skipped: this is not a WordPress project." };
      }
      const projectId = getProjectId();
      if (!projectId) {
        return { available: false, warning: "WordPress token groups unavailable: no project id." };
      }
      let projectData = {};
      try {
        projectData = (await getProjectData()) || {};
      } catch {}
      const resolvedPostId = postId || projectData.currentEditingPage?.id || null;
      if (!resolvedPostId) {
        return { available: false, warning: "WordPress token groups unavailable: no current post id." };
      }
      let rawVars = [];
      try {
        rawVars = Array.isArray(vars)
          ? vars
          : Array.isArray(getTokensQueryVars())
            ? getTokensQueryVars()
            : [];
      } catch {
        rawVars = [];
      }
      const boundedVars = rawVars
        .slice(0, MAX_TOKEN_VARS)
        .map((item) => sanitizeContextValue(item))
        .filter((item) => item && typeof item === "object" && item.name);
      try {
        const result = await wp_get_tokens({
          projectId,
          post_id: resolvedPostId,
          vars: boundedVars,
          include_arrays: Boolean(includeArrays),
        });
        const compact = clip(
          JSON.stringify(sanitizeContextValue(result)),
          MAX_TOKEN_CHARS,
          "\n[... token schema truncated ...]",
        );
        return {
          available: true,
          post_id: resolvedPostId,
          vars: boundedVars.length,
          vars_truncated: rawVars.length > boundedVars.length,
          groups_json: compact,
        };
      } catch (error) {
        return { available: false, warning: `WordPress token groups failed: ${error?.message || error}` };
      }
    },

    makeMotionId: () => uniqueId(`mt${uniqueID()}`),

    async listProjectFiles(dir = "") {
      const root = defineRoot(dir || "").replace(/\/+$/, "");
      let entries = [];
      try {
        entries = await opfs.getAllFiles(root, { recursive: true, onChunk: () => {}, chunksCount: 15, chunksDelay: 0, chunksStart: 0 });
      } catch {
        return [];
      }
      const prefix = rootPrefix();
      const out = [];
      for (const entry of entries) {
        let size = 0;
        try {
          size = await entry.getSize();
        } catch {}
        out.push({ path: String(entry.path).replace(prefix, ""), size });
      }
      return out.sort((a, b) => a.path.localeCompare(b.path));
    },

    async readProjectFile(path) {
      try {
        const handle = await opfs.getFile(defineRoot(path));
        if (!(await handle.exists())) return null;
        return await handle.text();
      } catch {
        return null;
      }
    },

    /**
     * Write a project file into OPFS.
     *
     * This is the single execution-level writer every raw file write flows
     * through (js/file proposals from BOTH agents, custom tool handlers), so it
     * enforces the shared generated-path rules here in addition to the
     * tool-level guards: builder-generated assets (css/infinitely-themes.css,
     * css/fonts.css, css/inf-all-styles.css, inf-all-*-scripts.js, local.js)
     * and generated page output are refused - change the builder config
     * instead, so project data and the generated files never diverge.
     *
     * @param {string} path Project-relative file path.
     * @param {string} content File content to write.
     * @returns {Promise<void>} Resolves when the file is persisted.
     * @throws {Error} When `path` targets builder-generated output.
     */
    async writeProjectFile(path, content) {
      const cleanPath = String(path || "").replace(/\\/g, "/").replace(/^\/+/, "");
      if (isGeneratedBuilderAssetPath(cleanPath)) {
        throw new Error(generatedBuilderAssetPathGuide(cleanPath));
      }
      if (isGeneratedPagePath(cleanPath)) {
        throw new Error(`"${cleanPath}" is generated from the editor canvas. Edit the page in the editor instead of writing this file.`);
      }
      const name = String(path).split("/").pop();
      const root = defineRoot(path);
      // writeFilesToOPFS only overwrites files that already exist. Chat logs live
      // under ai/chats/<uuid>.json and are created on the first message, so a
      // plain write silently failed and every reply disappeared on remount.
      // createFile creates missing parent folders too; use the worker write for
      // existing files so the OPFS event broadcast stays the same as the builder.
      let exists = false;
      try {
        const handle = await opfs.getFile(root);
        exists = await handle.exists();
      } catch {
        exists = false;
      }
      if (!exists) {
        await opfs.createFile(root, content);
        return;
      }
      const file = new File([content], name, { type: "text/plain" });
      await callWorkerCommand(infinitelyWorker, "writeFilesToOPFS", { files: [{ content: file, path: root }] });
    },
  };
  return env;
}
