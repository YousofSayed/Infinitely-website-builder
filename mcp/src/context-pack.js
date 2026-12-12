// Context-first pack: WordPress tokens, current page state, bounded project
// files, and plugin markdown references in one read-only result.
import { promises as fs } from "node:fs";
import { createHash } from "node:crypto";
import { z } from "zod";
import { DOCS_ROOT } from "./config.js";
import { safeResolve, relativeDisplay } from "./paths.js";
import { callRenderer } from "./renderer-tools.js";
import { jsonResult, truncateText, redactTextSecrets } from "./util.js";
import { WP_ROUTES } from "./wordpress-contract.js";

const TOTAL_BUDGET = 60 * 1024;
const FILE_BUDGET = 24 * 1024;
const SENSITIVE_KEY = /(pass|password|secret|token|authorization|api[_-]?key|nonce|cookie|live_value)/i;
const GENERATED_PATH = /(^|\/)(editor|libs|assets|tailwind|generated)(\/|$)/i;
const GENERATED_EXT = /\.(?:html|css|js|map)$/i;

const PLUGIN_DOC_PATHS = [
  "PLUGIN_ARCHITECTURE.md",
  "INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md",
  "wordpress-rest-reference.md",
];

function redactPack(value, redactions, seen = new WeakSet()) {
  if (typeof value === "string") {
    const cleaned = redactTextSecrets(value);
    if (cleaned !== value) redactions.push("text-pattern");
    return cleaned;
  }
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redactPack(item, redactions, seen));

  const output = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) {
      redactions.push(key);
      output[key] = "[redacted]";
    } else {
      output[key] = redactPack(item, redactions, seen);
    }
  }
  return output;
}

function lineSlice(text, maxLines, maxBytes) {
  const raw = String(text ?? "");
  const lines = raw.split(/\r?\n/);
  const selected = lines.slice(0, maxLines).join("\n");
  const kept = truncateText(selected, maxBytes);
  const bytes = Buffer.byteLength(kept, "utf8");
  return {
    text: kept,
    lines: { start: 1, end: Math.min(lines.length, maxLines), total: lines.length },
    bytes,
    truncated: lines.length > maxLines || kept !== selected,
  };
}

function nonEmptyObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length > 0;
}

function countLeaves(value) {
  let count = 0;
  function walk(item, depth) {
    if (count > 1000 || depth > 8) return;
    if (Array.isArray(item)) {
      for (const child of item) walk(child, depth + 1);
    } else if (item && typeof item === "object") {
      for (const child of Object.values(item)) walk(child, depth + 1);
    } else if (item !== undefined && item !== null) {
      count += 1;
    }
  }
  walk(value, 0);
  return count;
}

function extractPaths(result) {
  const list = Array.isArray(result)
    ? result
    : result && typeof result === "object"
      ? result.files ?? result.paths ?? result.entries ?? []
      : [];
  if (!Array.isArray(list)) return [];
  const paths = list
    .map((item) => (typeof item === "string" ? item : item?.path ?? item?.name ?? null))
    .filter((item) => typeof item === "string" && item.trim())
    .map((item) => item.trim().replace(/\\/g, "/"));
  return [...new Set(paths)].slice(0, 12);
}

function rendererText(result) {
  if (typeof result === "string") return result;
  if (result && typeof result === "object") {
    if (typeof result.text === "string") return result.text;
    if (typeof result.content === "string") return result.content;
  }
  return JSON.stringify(result ?? null, null, 2);
}

function docVersion(text, sha256) {
  const match = /(?:version|v)\s*[:=]?\s*(\d+\.\d+(?:\.\d+)?)/i.exec(text);
  return match ? match[1] : `content-${sha256.slice(0, 8)}`;
}

function payloadBytes(payload) {
  return Buffer.byteLength(JSON.stringify(payload), "utf8");
}

function omitText(section, label) {
  if (!section || typeof section.text !== "string" || !section.text) return false;
  const bytes = section.bytes ?? Buffer.byteLength(section.text, "utf8");
  section.text = `[omitted ${bytes} bytes: ${label} trimmed to stay under budget]`;
  section.bytes = Buffer.byteLength(section.text, "utf8");
  section.truncated = true;
  return true;
}

/**
 * Keep the final pack below its own 60 KiB budget (and therefore below the
 * 64 KiB MCP output cap). Metadata, hashes, source labels, and line ranges are
 * retained; only preview text is removed first.
 */
function enforcePackBudget(payload, budget) {
  const fits = () => payloadBytes(payload) <= budget;
  const note = (item) => {
    if (!payload.omittedForBudget.includes(item)) payload.omittedForBudget.push(item);
  };

  if (!fits()) {
    for (const file of payload.files) {
      if (fits()) break;
      if (omitText(file, `file:${file.path}`)) note(`file:${file.path}`);
    }
  }
  if (!fits()) {
    for (const doc of payload.pluginDocs) {
      if (fits()) break;
      if (omitText(doc, `doc:${doc.path}`)) note(`doc:${doc.path}`);
    }
  }
  if (!fits()) {
    for (const [section, label] of [
      [payload.tokens?.preview, "tokens"],
      [payload.currentPage?.preview, "current page"],
    ]) {
      if (fits()) break;
      if (omitText(section, label)) note(label);
    }
  }
  if (!fits()) {
    while (payload.files.length && !fits()) {
      const file = payload.files.pop();
      note(`file:${file.path}`);
    }
  }
  if (!fits()) {
    while (payload.pluginDocs.length && !fits()) {
      const doc = payload.pluginDocs.pop();
      note(`doc:${doc.path}`);
    }
  }

  payload.sizeBytes = payloadBytes(payload);
  payload.sizeBudgetBytes = budget;
  payload.truncated = payload.omittedForBudget.length > 0 || payload.sizeBytes > budget;
  return payload;
}

export function registerContextPackTools(toolRegistry, { register, newClient, configState, ensureActiveProject }) {
  register(
    toolRegistry,
    "inf_get_context_pack",
    "Read-only context-first pack: WordPress get-tokens, current page inf_meta (before_save preferred), bounded builder-OPFS project file references, and plugin markdown with sha256/version metadata. Device workspace files are never read. All values are redacted and capped under 64 KiB. Generated markup and OPFS files are read-only context.",
    {
      project: z.string().min(1).optional(),
      postId: z.number().int().positive().optional(),
      postType: z.string().min(1).optional(),
      includeTokens: z.boolean().default(true),
      includeCurrentPage: z.boolean().default(true),
      includePluginMarkdown: z.boolean().default(true),
      includeFiles: z.boolean().default(true),
      tokenVars: z.array(z.string().min(1)).max(50).default([]),
    },
    async (args) => {
      const state = await configState();
      const active = await ensureActiveProject();
      const redactions = [];
      const warnings = [];

      const project = {
        id: active?.id ?? state.config.projectId ?? null,
        name: active?.name ?? null,
        postType: active?.postType ?? state.config.projectContext?.postType ?? null,
        currentPageId: active?.currentPageId ?? state.config.projectContext?.currentPageId ?? null,
        source: active ? "active-builder-context" : state.config.projectId ? "configured-project-id" : "unspecified",
      };
      if (args.project) {
        if (/^\d+$/.test(args.project.trim())) {
          project.id = Number(args.project.trim());
        } else {
          project.name = args.project.trim();
        }
        project.source = "argument";
      }

      const postId = args.postId ?? active?.currentPageId ?? state.config.projectContext?.currentPageId ?? null;
      const postType = args.postType ?? project.postType ?? "page";
      if (!project.id && !project.name) warnings.push("No active project is known; pass project or open it in Infinitely Studio.");
      if (!postId) warnings.push("No current page id is known; pass postId to include current page data and tokens.");

      let client = null;
      try {
        client = await newClient();
      } catch (error) {
        warnings.push(`WordPress context omitted: ${redactTextSecrets(error?.message ?? "connection unavailable")}`);
      }

      let tokens = null;
      if (args.includeTokens && client && postId) {
        try {
          const params = {
            post_id: postId,
            post_type: postType,
            include_arrays: "1",
            vars: args.tokenVars.length ? JSON.stringify(args.tokenVars) : undefined,
          };
          const payload = await client.request("GET", WP_ROUTES.config.getTokens, { params });
          const safe = redactPack(payload, redactions);
          tokens = {
            endpoint: `infinitely-api/v1/${WP_ROUTES.config.getTokens}`,
            postId,
            postType,
            tokenVars: args.tokenVars,
            leafCount: countLeaves(safe),
            topLevelKeys: safe && typeof safe === "object" && !Array.isArray(safe) ? Object.keys(safe).slice(0, 40) : [],
            preview: lineSlice(JSON.stringify(safe, null, 2), 50, 6000),
          };
        } catch (error) {
          warnings.push(`Token context unavailable: ${redactTextSecrets(error?.message ?? "get-tokens failed")}`);
        }
      }

      let currentPage = null;
      if (args.includeCurrentPage && client && postId) {
        try {
          const payload = await client.request("GET", WP_ROUTES.meta.get, {
            params: { post_id: postId, post_type: postType, meta_key: "inf_meta" },
          });
          const meta = payload?.meta ?? payload?.data?.meta ?? (payload?.inf_meta ? payload : null);
          const before = meta?.before_save ?? null;
          const saved = meta?.saved ?? null;
          const selected = nonEmptyObject(before) ? "before_save" : "saved";
          const chosen = selected === "before_save" ? before : saved;
          const safe = redactPack(chosen, redactions);
          currentPage = {
            endpoint: `infinitely-api/v1/${WP_ROUTES.meta.get}`,
            metaKey: "inf_meta",
            postId,
            postType,
            selectedSaveState: selected,
            availableSaveStates: [before && "before_save", saved && "saved"].filter(Boolean),
            beforeSavePreferred: true,
            keys: nonEmptyObject(safe) ? Object.keys(safe).slice(0, 40) : [],
            preview: lineSlice(JSON.stringify(safe ?? null, null, 2), 50, 6000),
          };
        } catch (error) {
          warnings.push(`Current page context unavailable: ${redactTextSecrets(error?.message ?? "meta/get failed")}`);
        }
      }

      const files = [];
      let fileBytes = 0;
      if (args.includeFiles) {
        const listed = await callRenderer("inf_opfs_list", { path: ".", recursive: true, limit: 30 });
        if (!listed.ok) {
          warnings.push(`builder-opfs files omitted: ${listed.error.message}`);
        } else {
          for (const filePath of extractPaths(listed.result)) {
            if (files.length >= 8 || fileBytes >= FILE_BUDGET) break;
            const read = await callRenderer("inf_opfs_read", {
              path: filePath,
              offset: 1,
              limit: 60,
              encoding: "utf8",
            });
            if (!read.ok) continue;
            const slice = lineSlice(rendererText(read.result), 40, 3000);
            files.push({
              source: "builder-opfs",
              path: filePath,
              generated: GENERATED_PATH.test(filePath) || GENERATED_EXT.test(filePath),
              ...slice,
            });
            fileBytes += slice.bytes;
          }
        }

        // Device workspace source is intentionally never read. Agent context is
        // confined to Infinitely OPFS/project data; plugin product docs below
        // are a separate bounded, published-doc surface.
      }

      const pluginDocs = [];
      if (args.includePluginMarkdown) {
        for (const rel of PLUGIN_DOC_PATHS) {
          try {
            const absolute = await safeResolve(DOCS_ROOT, rel, "plugin doc path");
            const stat = await fs.stat(absolute);
            if (!stat.isFile()) continue;
            const raw = await fs.readFile(absolute, "utf8");
            const sha256 = createHash("sha256").update(raw).digest("hex");
            pluginDocs.push({
              path: rel,
              sha256,
              version: docVersion(raw, sha256),
              modifiedAt: stat.mtime.toISOString(),
              ...lineSlice(raw, 50, 5000),
            });
          } catch {
            warnings.push(`Plugin doc ${rel} was not present under public/docs; skipped.`);
          }
        }
      }

      const payload = {
        workflowResource: "infinitely://workflow/context-first",
        readOnlyContext: true,
        note: "All content here is read-only context. Generated HTML/OPFS snapshots are not authoritative source; token live_value and secret-like values are redacted.",
        project,
        post: { id: postId, postType },
        redactions: [...new Set(redactions)],
        warnings: [...new Set(warnings)],
        tokens,
        currentPage,
        files,
        pluginDocs,
        pluginArchitectureCaveat:
          "Plugin 1.3.1 hardened snippet behavior is treated as target architecture unless verified in the bundled zip; the WordPress plugin exposes REST routes only and has no MCP endpoint.",
        omittedForBudget: [],
        sizeBudgetBytes: TOTAL_BUDGET,
        sizeBytes: 0,
        truncated: false,
      };
      return jsonResult(enforcePackBudget(payload, TOTAL_BUDGET));
    },
  );

  return ["inf_get_context_pack"];
}
