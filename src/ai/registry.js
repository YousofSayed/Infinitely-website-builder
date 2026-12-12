// Tool registry: lets your own code add tools the model can call (the "function API for tools").
//
//   registerTool({
//     name: "get_brand_colors",                      // lowercase, digits, underscores
//     description: "Return the brand colour palette.",
//     parameters: { type: "object", properties: {} },  // JSON schema (objects need properties)
//     mode: "read",                                  // "read" = chat + builder, "builder" = builder only
//     handler: async (args, ctx) => ({ primary: "#0ea5e9" }),
//   });
//
// A tool can also apply a change immediately (same direct-apply contract as the
// in-app AI's built-in apply_* tools and the MCP agent - no review card):
//
//   registerTool({
//     name: "set_brand_update", mode: "builder", description: "...", parameters: {...},
//     handler: async (args, ctx) => ctx.createProposal({ title: "Update brand", summary: "...", data: {...} }),
//     describe: (data) => ["Set brand colour to " + data.color],
//     apply: async (data, env) => { ...; return { previous }; },   // returns what undo needs
//     undo: async (record, env) => { ... },
//   });
//
// A tool registered here is exposed to BOTH agents: the in-app AI runs it
// natively, and the MCP agent reaches the same registry through the
// renderer-bridge ops ai.toolsList / ai.toolsRun (mcp tools inf_ai_tools_list /
// inf_ai_tools_run). Write it once - nothing to register twice.

/**
 * Everything a tool handler can touch. This is the sandbox: nothing outside
 * these fields reaches your handler.
 *
 * @typedef {Object} AiToolContext
 * @property {object} env The AI builder bridge (see src/ai/env.js): db, opfs,
 *   infinitelyWorker, callWorkerCommand, defineRoot, buildThemesCss,
 *   getProjectData(), getProjectSettings(), listProjectFiles(),
 *   readProjectFile(path), writeProjectFile(path, content), isWordpress(),
 *   wp_update_option, wp_upload_multiple_files, constants, catalogs, ...
 * @property {object|null} editor The GrapesJS editor (may be null for read
 *   tools while the canvas is still loading).
 * @property {Object<string, any>} args The parsed tool arguments from the model.
 * @property {"chat"|"builder"} mode The active session mode.
 * @property {() => Promise<object>} getProjectData Full project data (await it).
 * @property {(path: string) => Promise<string|null>} readFile Read a project
 *   file by project-relative path (null when missing).
 * @property {(spec: AiToolProposalSpec) => Promise<{content: string}>} createProposal
 *   Builder-mode only: apply the change immediately through `apply` + `undo`.
 *   Returns `{ content }` that you should return from the handler; no review
 *   card is shown.
 */

/**
 * A change record applied immediately (no review card).
 *
 * @typedef {Object} AiToolProposalSpec
 * @property {string} [title] Short proposal-card title (defaults to the tool label).
 * @property {string} [summary] One or two sentences explaining the change and why.
 * @property {any} data The validated payload - passed straight to `apply`.
 * @property {string[]} [warnings] Risks shown on the card before applying.
 * @property {string[]} [lines] Bullet lines describing the change (defaults to `describe`).
 */

/**
 * The tool definition passed to {@link registerTool}.
 *
 * @typedef {Object} AiToolSpec
 * @property {string} name Lowercase letters/digits/underscores, 3-41 chars,
 *   starting with a letter. Must not clash with a built-in tool.
 * @property {string} description 10-600 chars. This is what tells the model
 *   WHEN to use the tool - write it like an instruction, not a label.
 * @property {object} [parameters] JSON schema for the arguments. Top-level type
 *   must be "object"; nested objects need `properties` (free-form objects are
 *   not portable across providers - accept a JSON string instead, e.g.
 *   `options_json`). Max 20 properties, max depth 4.
 * @property {"read"|"builder"} [mode="read"] "read" = available in chat and
 *   builder. "builder" = builder mode only; required when the tool applies
 *   changes.
 * @property {(args: Object<string, any>, ctx: AiToolContext) => any} handler
 *   The tool body. Return plain JSON-serialisable data (objects/strings), or
 *   the result of `ctx.createProposal(...)`. Throwing is fine - the message is
 *   sent back to the model so it can correct the call.
 * @property {(data: any) => string[]} [describe] Human lines describing what
 *   the proposal changes (shown on the Apply card).
 * @property {(data: any, env: AiToolContext["env"]) => Promise<any>} [apply]
 *   Proposal tools only: apply the change, return the record undo needs. Must
 *   be paired with `undo`, and forces mode "builder".
 * @property {(record: any, env: AiToolContext["env"]) => Promise<any>} [undo]
 *   Proposal tools only: revert what `apply` did using the returned record.
 * @property {string} [label] Fallback proposal title (max 40 chars).
 * @property {number} [timeoutMs] Handler timeout, 1000-60000 (default 20000).
 */

const NAME = /^[a-z][a-z0-9_]{2,40}$/;
const MAX_TOOLS = 40;
const TYPES = new Set(["string", "number", "integer", "boolean", "array", "object"]);
const tools = new Map();
const listeners = new Set();
const emit = () => listeners.forEach((listener) => { try { listener(); } catch {} });

/**
 * Register one BUILT-IN AI tool definition (definition-only: the handler
 * dispatch stays in src/ai/toolbox.js because built-in handlers close over
 * the per-session toolbox state).
 *
 * This makes the registry the single source of ALL AI tool definitions -
 * built-ins, user customs and extension tools share one store, one name
 * uniqueness rule and one listing path. Custom registration refuses names
 * taken here, so a custom tool can never shadow a built-in.
 *
 * @param {object} definition The built-in definition.
 * @param {string} definition.name Tool name (same NAME rule as customs).
 * @param {string} definition.description What tells the model when to use it.
 * @param {object} definition.parameters JSON schema for the arguments.
 * @param {"read"|"builder"} definition.mode "read" = chat + builder; "builder" = builder only.
 * @returns {() => void} Unregister function for this exact definition.
 * @throws {Error} On a bad name, short description, invalid schema or duplicate name.
 */
export function registerBuiltInTool({ name, description, parameters, mode = "read" }) {
  const errors = [];
  if (!NAME.test(String(name || ""))) errors.push("name must be lowercase letters, digits and underscores (3-41 characters, starting with a letter).");
  if (String(description || "").trim().length < 10) errors.push("description must be at least 10 characters.");
  if (!parameters || typeof parameters !== "object") errors.push("parameters must be a JSON schema object.");
  if (!["read", "builder"].includes(mode)) errors.push('mode must be "read" or "builder".');
  if (tools.has(String(name || ""))) errors.push(`"${name}" is already registered - every tool must be defined exactly once.`);
  if (errors.length) throw new Error(`registerBuiltInTool("${name}"): ${errors.join(" ")}`);
  tools.set(name, {
    name,
    description: String(description).trim(),
    parameters,
    mode,
    builtin: true,
    handler: null,
    describe: null,
    apply: null,
    undo: null,
    label: String(name).slice(0, 40),
    timeoutMs: 20000,
    kind: null,
  });
  emit();
  return () => tools.delete(name);
}

/** Names of every registered BUILT-IN tool (customs excluded). */
export const builtinToolNames = () => [...tools.values()].filter((tool) => tool.builtin).map((tool) => tool.name);

/**
 * Provider-ready definitions of the BUILT-IN tools, filtered by session mode.
 *
 * @param {"chat"|"builder"} mode
 * @returns {{name: string, description: string, parameters: object}[]}
 */
export const builtinToolDefinitions = (mode) =>
  [...tools.values()]
    .filter((tool) => tool.builtin && (tool.mode === "read" || mode === "builder"))
    .map(({ name, description, parameters }) => ({ name, description, parameters }));

function checkSchema(schema, path, errors, depth = 0) {
  if (!schema || typeof schema !== "object") return errors.push(`${path} must be an object.`);
  if (depth > 4) return errors.push(`${path} is nested too deeply.`);
  if (!TYPES.has(schema.type)) return errors.push(`${path}.type must be one of ${[...TYPES].join(", ")}.`);
  if (schema.type === "object") {
    const props = schema.properties;
    if (props == null && depth === 0) return; // no parameters
    if (!props || typeof props !== "object" || Array.isArray(props) || (Object.keys(props).length === 0 && depth > 0)) {
      return errors.push(`${path} is an object without properties. Free-form objects are not portable across providers: accept a JSON string instead (e.g. "options_json").`);
    }
    if (Object.keys(props).length > 20) errors.push(`${path} has more than 20 properties.`);
    for (const [key, value] of Object.entries(props)) checkSchema(value, `${path}.${key}`, errors, depth + 1);
    for (const key of schema.required || []) if (!(key in props)) errors.push(`${path}.required lists "${key}" which is not a property.`);
  }
  if (schema.type === "array") {
    if (!schema.items) return errors.push(`${path} is an array without items.`);
    checkSchema(schema.items, `${path}[]`, errors, depth + 1);
  }
}

/**
 * Register a custom tool for both agents (in-app AI + MCP).
 *
 * ```js
 * import { registerTool } from "@/ai/api";
 *
 * const unregister = registerTool({
 *   name: "get_brand_colors",
 *   description: "Return the saved brand colour palette of this project.",
 *   parameters: { type: "object", properties: {} },
 *   mode: "read",
 *   handler: async (args, ctx) => ({ colors: (await ctx.getProjectData()).brandColors || [] }),
 * });
 * ```
 *
 * Validation errors (bad name, short description, invalid schema, missing
 * undo, reserved name, registry full) throw immediately with every reason
 * listed - nothing is half-registered.
 *
 * @param {AiToolSpec} spec The tool definition (validated, then registered).
 * @param {{reserved?: string[]}} [options] Internal: extra reserved names
 *   (the built-in tools are always reserved).
 * @returns {() => void} An unregister function for this exact tool.
 * @throws {Error} With all validation problems joined by spaces.
 */
export function registerTool(spec = {}, { reserved = [] } = {}) {
  const errors = [];
  const name = String(spec.name || "");
  if (!NAME.test(name)) errors.push("name must be lowercase letters, digits and underscores (3-41 characters, starting with a letter).");
  if (reserved.includes(name) || tools.has(name)) errors.push(`"${name}" is a built-in tool name.`);
  const description = String(spec.description || "").trim();
  if (description.length < 10 || description.length > 600) errors.push("description must be 10-600 characters: it is what tells the model when to use the tool.");
  const mode = spec.mode === "builder" ? "builder" : "read";
  if (typeof spec.handler !== "function") errors.push("handler must be a function (async allowed).");
  const parameters = spec.parameters || { type: "object", properties: {} };
  if (parameters.type !== "object") errors.push("parameters.type must be \"object\".");
  else checkSchema(parameters, "parameters", errors);
  if ((spec.apply || spec.undo) && (typeof spec.apply !== "function" || typeof spec.undo !== "function")) errors.push("a tool that applies changes needs both apply(data, env) and undo(record, env).");
  if (spec.apply && mode !== "builder") errors.push('tools that apply changes must use mode: "builder".');
  if (!tools.has(name) && tools.size >= MAX_TOOLS) errors.push(`At most ${MAX_TOOLS} custom tools.`);
  if (errors.length) throw new Error(`registerTool("${name}"): ${errors.join(" ")}`);

  tools.set(name, {
    name,
    description,
    parameters,
    mode,
    handler: spec.handler,
    describe: typeof spec.describe === "function" ? spec.describe : null,
    apply: spec.apply || null,
    undo: spec.undo || null,
    label: String(spec.label || name).slice(0, 40),
    timeoutMs: Math.min(Math.max(Number(spec.timeoutMs) || 20000, 1000), 60000),
    kind: spec.apply ? `custom:${name}` : null,
  });
  emit();
  return () => unregisterTool(name);
}

/**
 * Remove a previously registered tool. Both agents stop seeing it on their
 * next list/run call.
 *
 * @param {string} name The tool name to remove.
 * @returns {boolean} True when a tool was actually removed.
 */
export function unregisterTool(name) {
  const removed = tools.delete(name);
  if (removed) emit();
  return removed;
}

/**
 * Look up one registered tool by name.
 *
 * @param {string} name
 * @returns {AiToolSpec | null} The live spec (with `kind` for proposal tools), or null.
 */
export const getRegisteredTool = (name) => tools.get(name) || null;

/**
 * Find a registered proposal tool by its generated kind (`custom:<name>`).
 *
 * @param {string} kind
 * @returns {AiToolSpec | null}
 */
export const getCustomKind = (kind) => [...tools.values()].find((tool) => tool.kind === kind) || null;

/**
 * Snapshot of every registered CUSTOM tool (both agents list through this;
 * built-ins are excluded - they are exposed natively by the AI toolbox).
 *
 * @returns {{name: string, description: string, mode: "read"|"builder", label: string, proposes: boolean}[]}
 */
export const listTools = () => [...tools.values()].filter((tool) => !tool.builtin).map(({ name, description, mode, label, kind }) => ({ name, description, mode, label, proposes: Boolean(kind) }));

/**
 * Provider-ready CUSTOM tool definitions (name/description/parameters only),
 * filtered by the active mode. Built-ins are excluded (see
 * {@link builtinToolDefinitions}).
 *
 * @param {"chat"|"builder"} mode
 * @returns {{name: string, description: string, parameters: object}[]}
 */
export const toolDefinitions = (mode) =>
  [...tools.values()]
    .filter((tool) => !tool.builtin && (tool.mode === "read" || mode === "builder"))
    .map(({ name, description, parameters }) => ({ name, description, parameters }));

/**
 * Subscribe to registry changes (register/unregister). Useful to refresh UI
 * lists or re-announce tools to a connected client.
 *
 * @param {() => void} listener
 * @returns {() => void} Unsubscribe function.
 */
export const onToolsChange = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
