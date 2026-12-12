/**
 * Shared agent core - the single home for the registrar contract and the
 * skill registry core that power BOTH Infinitely AI and the MCP server.
 *
 * Layout:
 * - `registry.js`   `createToolRegistry()` - the one tool registrar
 *                    implementation (validation, dedupe, listing,
 *                    materialization onto an MCP SDK server).
 * - `api.js`        Public API barrel (import from here in your code).
 * - `skills/core.js` The runtime-neutral skill registry core
 *                    (front-matter parsing, record shape, createSkillRegistry).
 *
 * Canonical tool/skill DEFINITIONS are declared exactly once through the
 * registration APIs: MCP tools in their `mcp/src/*-tools.js` modules (into
 * the shared registry), AI built-in tools through the AI adapter's registry
 * (`src/ai/registry.js`), user/extension tools through `src/ai/api.js`.
 * Canonical skill CONTENT lives in `mcp/skills/` (bundled design skills,
 * provenance-pinned) and `src/ai/skills/` (app built-ins); both interfaces
 * load the same files through thin runtime adapters.
 *
 * @module shared/agent
 */

export * from "./api.js";
