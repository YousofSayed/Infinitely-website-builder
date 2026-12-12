/**
 * Public API of the shared agent core.
 *
 * This is the ONE place developers register agent capabilities. Import from
 * here - never from a runtime-specific module:
 *
 * ```js
 * import { registerTool, registerSkill } from "@/shared/agent";
 *
 * registerTool({
 *   name: "get_pages",
 *   description: "Retrieve the pages of the active website project.",
 *   inputSchema: { type: "object", properties: {} },
 *   execute: async (input, context) => context.callRenderer("editor.pagesList", input),
 * });
 * ```
 *
 * A tool registered once is discovered and executed by both agent interfaces
 * without touching any per-interface list:
 *
 * - **MCP server** (Node/Electron main): definitions are declared into a
 *   {@link createToolRegistry} instance and materialized onto the MCP SDK
 *   server in one loop (`mcp/src/server.js`). Tools whose execution lives in
 *   the builder receive a `context.callRenderer` that routes through the
 *   existing renderer bridge; Node-only tools (WordPress REST, deploy,
 *   snippets) declare `meta: { interfaces: ["mcp"] }`.
 * - **Infinitely AI** (renderer): the same record shapes flow through the
 *   renderer-side registry (`src/ai/registry.js` - the AI adapter of this
 *   contract, carrying the AI-session concerns: proposal apply/undo pairing,
 *   timeouts, mode filtering). The AI additionally reaches every
 *   renderer-executed builder operation through the same bridge the MCP
 *   server uses (`mcp_bridge_call`), so both interfaces execute the same
 *   underlying handlers.
 *
 * The two runtimes cannot share one live registry OBJECT (separate processes:
 * Electron main vs renderer window), so the architecture is one shared
 * registrar implementation + one declaration per tool + the existing bridge
 * as the execution path. Skills follow the same shape: one registry core
 * (`skills/core.js`), one canonical content set, thin per-runtime loaders.
 *
 * @module shared/agent/api
 */

export {
  createToolRegistry,
  recordingServer,
} from "./registry.js";

export {
  MAX_SKILL_CHARS,
  NAME as SKILL_NAME,
  CORE_SKILL,
  parseSkillMarkdown,
  createSkillRegistry,
} from "./skills/core.js";
