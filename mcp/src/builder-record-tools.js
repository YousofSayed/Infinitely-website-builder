// Typed REST model tools built only from already-allowlisted renderer ops.
// Records live in projectData.restAPIModels and are persisted through the
// builder's own project store; no raw OPFS or generated file writes occur.

import { z } from "zod";

import { callRenderer } from "./renderer-tools.js";
import { jsonResult, requireConfirm } from "./util.js";

const REST_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const MAX_MODELS = 200;

const dryRunSchema = z.boolean().default(true);
const confirmSchema = z.boolean().optional();
const reasonSchema = z.string().max(1000).optional();

function toolError(message) {
  return { isError: true, content: [{ type: "text", text: message }] };
}

async function readModels() {
  const outcome = await callRenderer("inf_builder_data_get", { key: "restAPIModels" });
  if (!outcome.ok) throw new Error(outcome.error.message);
  const records = outcome.result?.records || [];
  return records.map((entry) => ({ ...entry.value, id: entry.id || entry.value?.id || null }));
}

async function writeModels(models) {
  const outcome = await callRenderer("inf_project_store", {
    patch: { restAPIModels: models.slice(0, MAX_MODELS) },
    confirm: true,
  });
  if (!outcome.ok) throw new Error(outcome.error.message);
  return outcome.result || outcome;
}

function redactUrl(url) {
  try {
    const parsed = new URL(String(url));
    return `${parsed.protocol}//${parsed.host}${parsed.pathname.slice(0, 120)}`;
  } catch {
    return "[invalid-url]";
  }
}

function summary(model) {
  return {
    id: model.id || null,
    name: String(model.name || "").slice(0, 200),
    method: String(model.method || "").slice(0, 20),
    url: redactUrl(model.url || ""),
    varName: String(model.varName || "").slice(0, 120),
    hasHeaders: Boolean(model.headers && Object.keys(model.headers).length),
    hasBody: Boolean(model.body),
    hasResponse: Boolean(model.response),
  };
}

function validModelInput(args, partial = false) {
  if (!partial) {
    for (const field of ["name", "url", "method", "varName"]) {
      if (!args[field]) throw new Error(`${field} is required.`);
    }
  }
  if (args.method && !REST_METHODS.includes(String(args.method).toUpperCase())) {
    throw new Error(`method must be one of ${REST_METHODS.join(", ")}.`);
  }
  if (args.url) {
    let parsed;
    try {
      parsed = new URL(String(args.url));
    } catch {
      throw new Error("url must be an absolute http(s) URL.");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("url must use http or https.");
    if (parsed.username || parsed.password) throw new Error("url must not embed credentials.");
  }
  if (args.varName && !/^[A-Za-z_$][A-Za-z0-9_$]{0,120}$/.test(String(args.varName))) {
    throw new Error("varName must be a JavaScript-safe identifier.");
  }
}

const modelFields = {
  name: z.string().min(1).max(200).optional(),
  url: z.string().max(2000).optional(),
  method: z.enum(REST_METHODS).optional(),
  varName: z.string().min(1).max(120).optional(),
  headers: z.record(z.string().max(2000)).optional(),
  body: z.string().max(64 * 1024).optional(),
};

/**
 * Register the six REST-model tools on the shared canonical registry
 * (src/shared/agent/registry.js). Every tool is a thin adapter over the
 * already-allowlisted renderer ops (inf_builder_data_get / inf_project_store):
 * the builder stays the single source of truth for the records.
 *
 * @param {object} toolRegistry The shared tool registry
 *   (createToolRegistry() from src/shared/agent/registry.js).
 * @returns {void}
 */
export function registerBuilderRecordTools(toolRegistry) {
  const register = (name, description, inputSchema, handler, meta) =>
    toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta: { group: "builder-record", ...(meta || {}) } });
  register(
    "inf_rest_model_list",
    "List REST API models saved in the active builder project. Read-only; URLs, headers, bodies and responses are redacted.",
    {},
    async () => {
      try {
        const models = await readModels();
        return jsonResult({ models: models.map(summary), count: models.length });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  register(
        "inf_rest_model_get",
    "Read one redacted REST API model by its discovered id. Read-only; use inf_code_editor_get for a full response editor value when open.",
    { id: z.string().min(1).max(160) },
    async (args) => {
      try {
        const models = await readModels();
        const model = models.find((entry) => entry.id === args.id);
        if (!model) return toolError("REST model not found. Call inf_rest_model_list for valid ids.");
        return jsonResult({ model: { ...summary(model), headers: model.headers ? "[redacted]" : undefined, body: model.body ? "[redacted]" : undefined, response: model.response ? "[redacted]" : undefined } });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  register(
        "inf_rest_model_create",
    "Create a REST API model record in the builder project. Requires dryRun:false and confirm:true. This stores metadata only; it does not fetch the URL.",
    {
      ...modelFields,
      dryRun: dryRunSchema,
      reason: reasonSchema,
      confirm: confirmSchema,
    },
    async (args) => {
      try {
        validModelInput(args);
        if (args.dryRun !== false) {
          return jsonResult({ dryRun: true, planned: { action: "create", fields: { ...args, url: redactUrl(args.url) } } });
        }
        requireConfirm(args);
        const models = await readModels();
        const model = {
          id: `rest-api-id-${globalThis.crypto?.randomUUID?.() || Date.now()}-`,
          name: args.name,
          url: args.url,
          method: String(args.method).toUpperCase(),
          varName: args.varName,
          headers: args.headers || {},
          body: args.body || "",
          response: "",
        };
        const stored = await writeModels([...models, model]);
        return jsonResult({ created: summary(model), stored });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  register(
        "inf_rest_model_update",
    "Update one REST API model record by discovered id. Requires dryRun:false and confirm:true; only schema-allowed fields are changed.",
    {
      id: z.string().min(1).max(160),
      ...modelFields,
      dryRun: dryRunSchema,
      reason: reasonSchema,
      confirm: confirmSchema,
    },
    async (args) => {
      try {
        validModelInput(args, true);
        const patch = {};
        for (const key of Object.keys(modelFields)) {
          if (args[key] !== undefined) patch[key] = args[key];
        }
        if (Object.keys(patch).length === 0) throw new Error("At least one model field is required.");
        if (args.dryRun !== false) {
          return jsonResult({ dryRun: true, planned: { action: "update", id: args.id, fields: { ...patch, url: patch.url ? redactUrl(patch.url) : undefined } } });
        }
        requireConfirm(args);
        const models = await readModels();
        const index = models.findIndex((entry) => entry.id === args.id);
        if (index < 0) return toolError("REST model not found. Call inf_rest_model_list for valid ids.");
        const next = { ...models[index], ...patch };
        if (next.method) next.method = String(next.method).toUpperCase();
        const updated = [...models];
        updated[index] = next;
        const stored = await writeModels(updated);
        return jsonResult({ updated: summary(next), stored });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  register(
        "inf_rest_model_delete",
    "Delete one REST API model record by discovered id. Requires dryRun:false and confirm:true.",
    {
      id: z.string().min(1).max(160),
      dryRun: dryRunSchema,
      reason: reasonSchema,
      confirm: confirmSchema,
    },
    async (args) => {
      try {
        if (args.dryRun !== false) {
          return jsonResult({ dryRun: true, planned: { action: "delete", id: args.id } });
        }
        requireConfirm(args);
        const models = await readModels();
        const next = models.filter((entry) => entry.id !== args.id);
        if (next.length === models.length) return toolError("REST model not found. Call inf_rest_model_list for valid ids.");
        const stored = await writeModels(next);
        return jsonResult({ deleted: args.id, remaining: next.length, stored });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );

  register(
        "inf_rest_model_response_clear",
    "Clear a stale response on one REST API model so the builder's own Refresh control can fetch it again. Requires dryRun:false and confirm:true. MCP never performs unrestricted external fetches.",
    {
      id: z.string().min(1).max(160),
      dryRun: dryRunSchema,
      reason: reasonSchema,
      confirm: confirmSchema,
    },
    async (args) => {
      try {
        if (args.dryRun !== false) {
          return jsonResult({ dryRun: true, planned: { action: "clear-response", id: args.id } });
        }
        requireConfirm(args);
        const models = await readModels();
        const index = models.findIndex((entry) => entry.id === args.id);
        if (index < 0) return toolError("REST model not found. Call inf_rest_model_list for valid ids.");
        const next = { ...models[index], response: "" };
        const updated = [...models];
        updated[index] = next;
        const stored = await writeModels(updated);
        return jsonResult({
          cleared: args.id,
          stored,
          note: "Response cleared. Open REST API models and use the builder's Refresh control to fetch from the saved URL; arbitrary external fetches are not exposed through MCP.",
        });
      } catch (error) {
        return toolError(error.message);
      }
    },
  );
}
