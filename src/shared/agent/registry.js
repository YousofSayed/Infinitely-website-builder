/**
 * The canonical tool registrar shared by both agent interfaces.
 *
 * One tool definition - name, description, input schema, execute handler,
 * metadata - is registered exactly once, and every consumer derives its
 * representation from that single record:
 *
 * - **MCP server**: `materialize(server)` registers every tool on the MCP SDK
 *   server in one loop (`mcp/src/server.js`); `inf_status` tool groups and the
 *   extension reserved-name check are derived from the registry instead of
 *   hand-maintained arrays; extensions cannot shadow a registered name.
 * - **Infinitely AI**: the AI adapter's registry (`src/ai/registry.js`)
 *   implements the same record shape with the AI-session concerns added
 *   (proposal apply/undo pairing, timeouts, mode filtering), so both runtimes
 *   validate, list, and dispatch tools identically. Tools whose execution
 *   lives in the renderer are additionally reachable from the AI through the
 *   shared renderer-bridge ops (`mcp_bridge_call` / `inf_ai_tools_run`).
 *
 * The two runtimes cannot share one live registry object (separate processes),
 * so the guarantee is: one registrar IMPLEMENTATION, one declaration per tool,
 * and the existing renderer bridge as the shared execution path.
 *
 * The module is isomorphic on purpose (no `node:*`, no DOM, no fetch): it is
 * imported by the Node-side MCP server and importable by browser code.
 *
 * @module shared/agent/registry
 */

/** Valid tool name: lowercase letters/digits/underscores, 3-64 chars, letter first. */
const NAME = /^[a-z][a-z0-9_]{2,63}$/;

/**
 * @typedef {Object} ToolDefinition
 * @property {string} name Tool name (MCP tool name / AI tool name).
 * @property {string} description What the model reads to decide when to call it.
 * @property {object} inputSchema The canonical input schema (zod for MCP
 *   tools; JSON Schema for renderer-side tools - each interface derives its
 *   representation from this one record).
 * @property {(args: object, context?: any) => any} execute The one handler
 *   both interfaces run.
 * @property {{group?: string, [key: string]: any}} [meta] Free-form metadata
 *   (e.g. `group: "wordpress"` used to derive `inf_status` tool lists).
 */

/**
 * Create a tool registry instance.
 *
 * Duplicate names throw immediately - accidental double registration can
 * never silently shadow an earlier definition. The MCP project gate (which
 * must guard every tool call) keeps working because materialization happens
 * through `server.registerTool`, which the gate has already wrapped.
 *
 * @param {{maxTools?: number}} [options] Upper bound for safety (default 500).
 * @returns {object} Registry API: `registerTool`, `getTool`, `has`, `names`,
 *   `listTools`, `size`, `materialize`.
 */
export function createToolRegistry({ maxTools = 500 } = {}) {
  /** @type {Map<string, ToolDefinition & {meta: object}>} */
  const tools = new Map();

  /**
   * Register one canonical tool definition.
   *
   * @param {ToolDefinition} definition The tool to register (validated, then stored).
   * @returns {() => void} An unregister function for this exact tool.
   * @throws {Error} With every validation problem joined by spaces: bad name,
   *   short/missing description, missing schema, missing handler, duplicate
   *   name, or registry full.
   */
  function registerTool(definition = {}) {
    const errors = [];
    const name = String(definition.name || "");
    if (!NAME.test(name)) {
      errors.push("name must be lowercase letters, digits and underscores (3-64 characters, starting with a letter).");
    }
    const description = String(definition.description || "").trim();
    if (description.length < 10) {
      errors.push("description must be at least 10 characters: it tells the model when to use the tool.");
    }
    if (!definition.inputSchema || typeof definition.inputSchema !== "object") {
      errors.push("inputSchema must be an object (a zod schema for MCP tools, a JSON Schema for renderer-side tools).");
    }
    if (typeof definition.execute !== "function") {
      errors.push("execute must be a function.");
    }
    if (tools.has(name)) {
      errors.push(`"${name}" is already registered - every tool must be defined exactly once.`);
    }
    if (!tools.has(name) && tools.size >= maxTools) {
      errors.push(`At most ${maxTools} tools.`);
    }
    if (errors.length) throw new Error(`registerTool("${name}"): ${errors.join(" ")}`);

    tools.set(name, {
      name,
      description,
      inputSchema: definition.inputSchema,
      execute: definition.execute,
      meta: definition.meta && typeof definition.meta === "object" ? definition.meta : {},
    });
    return () => tools.delete(name);
  }

  /**
   * Look up one registered tool.
   *
   * @param {string} name Tool name.
   * @returns {(ToolDefinition & {meta: object})|null} The live record, or null.
   */
  function getTool(name) {
    return tools.get(String(name ?? "")) || null;
  }

  /**
   * Whether a tool name is registered.
   *
   * @param {string} name Tool name.
   * @returns {boolean}
   */
  function has(name) {
    return tools.has(String(name ?? ""));
  }

  /**
   * Registered tool names, optionally filtered by a metadata predicate.
   *
   * @param {{group?: string}} [filter] When `group` is given, only tools whose
   *   `meta.group` matches are returned (used to derive `inf_status` lists).
   * @returns {string[]} Sorted tool names.
   */
  function names(filter = {}) {
    const out = [];
    for (const tool of tools.values()) {
      if (filter.group != null && tool.meta.group !== filter.group) continue;
      out.push(tool.name);
    }
    return out.sort();
  }

  /**
   * Snapshot of every registered tool (bounded copies - handlers excluded).
   *
   * @returns {Array<{name: string, description: string, inputSchema: object, meta: object}>}
   */
  function listTools() {
    return [...tools.values()].map(({ name, description, inputSchema, meta }) => ({
      name,
      description,
      inputSchema,
      meta,
    }));
  }

  /**
   * Register every stored tool on an MCP SDK server in one loop.
   *
   * Handlers are wrapped once here (`withToolErrors` + redaction at the call
   * boundary) instead of in every tool file, so the per-file registrars that
   * used to duplicate that wrapping are gone.
   *
   * @param {object} server The MCP SDK server (or any object with a
   *   compatible `registerTool(name, config, handler)` method - test stubs
   *   included).
   * @param {{wrap?: (handler: Function, name: string) => Function}} [options]
   *   Optional handler wrapper (defaults to the identity wrapper).
   * @returns {string[]} The tool names materialized on the server, in
   *   registration order.
   */
  function materialize(server, { wrap = (handler) => handler } = {}) {
    if (!server || typeof server.registerTool !== "function") {
      throw new Error("materialize(server) requires an object with a registerTool method.");
    }
    const materialized = [];
    for (const tool of tools.values()) {
      server.registerTool(tool.name, {
        title: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      }, wrap(tool.execute, tool.name));
      materialized.push(tool.name);
    }
    return materialized;
  }

  return {
    registerTool,
    getTool,
    has,
    names,
    listTools,
    get size() {
      return tools.size;
    },
    materialize,
  };
}

/**
 * Build a recording server stub for tests: captures every materialized tool
 * as `Map<name, {metadata, handler}>` - the exact shape the MCP tool tests
 * already assert against.
 *
 * @returns {{registerTool: Function, handlers: Map<string, {metadata: object, handler: Function}>}}
 */
export function recordingServer() {
  const handlers = new Map();
  return {
    handlers,
    registerTool(name, metadata, handler) {
      handlers.set(name, { metadata, handler });
    },
  };
}
