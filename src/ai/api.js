// Public function API of the AI engine. Import from here in your own code:
//
//   import { registerSkill, registerTool, importSkillFile } from "@/ai/api";
//
// Skills (Markdown the model can load):   registerSkill, unregisterSkill, listSkills, getSkill,
//                                         saveUserSkill, importSkillFile, removeUserSkill, setSkillEnabled,
//                                         canUploadSkills, onSkillsChange
// Tools (functions the model can call):   registerTool, unregisterTool, listTools, onToolsChange
//
// Nothing here is exposed on window: a script running in the canvas cannot reach it.

export {
  canUploadSkills,
  getSkill,
  importSkillFile,
  listSkills,
  onSkillsChange,
  refreshSkills,
  removeUserSkill,
  setSkillEnabled,
  unregisterSkill,
} from "@/ai/skills";
export { listTools, onToolsChange, unregisterTool } from "@/ai/registry";

// Harness, context management and web research are also available to your own code.
export { runAgent } from "@/ai/agent";
export { createToolbox } from "@/ai/toolbox";
export { compactConversation, createMemory, resolveBudget } from "@/ai/context";
export { fetchWebPage, webSearch } from "@/ai/webSearch";

// registerTool refuses names that belong to built-in tools, so a custom tool can never replace one.
import { registerTool as registerToolRaw } from "@/ai/registry";
import { registerSkill as registerSkillRaw, saveUserSkill as saveUserSkillRaw } from "@/ai/skills";
import { BUILTIN_TOOL_NAMES } from "@/ai/toolbox";

/** @typedef {import("./registry").AiToolSpec} AiToolSpec */
/** @typedef {import("./registry").AiToolContext} AiToolContext */
/** @typedef {import("./registry").AiToolProposalSpec} AiToolProposalSpec */

/**
 * A skill the model can load on demand with `use_skill` (in-app AI) or
 * `inf_ai_skill_read` (MCP agent).
 *
 * @typedef {Object} AiSkillSpec
 * @property {string} name 2-49 chars: lowercase letters, numbers and dashes.
 *   Must not clash with a built-in skill.
 * @property {string} description 1-3 sentences - this is what appears in the
 *   skill index the model uses to decide when to load it.
 * @property {string} content The markdown the model receives when it loads
 *   the skill. Guidance only: it can never override the grounding rules.
 * @property {boolean} [always] true = the content is included in every system
 *   prompt (use sparingly - it costs context every turn).
 * @property {string[]} [tags] Free-form grouping tags.
 */

/**
 * Register an in-memory skill for BOTH agents (in-app AI + MCP).
 * Note: code-registered skills live for the current app session; for skills
 * that survive restarts use {@link saveUserSkill} or the Skills manager UI.
 *
 * ```js
 * import { registerSkill } from "@/ai/api";
 *
 * registerSkill({
 *   name: "my-store-guidelines",
 *   description: "قواعد بناء صفحات متجر إلكتروني في الاستوديو",
 *   content: "# قواعد المتجر\n- استخدم خدمة الدفع المستضافة...",
 * });
 * ```
 *
 * @param {AiSkillSpec} spec The skill definition (validated, then registered).
 * @returns {() => void} Unregister function.
 * @throws {Error} On a bad or duplicate name.
 */
export const registerSkill = (spec) => registerSkillRaw(spec);

/**
 * Persist a user skill (encrypted in the desktop app, survives restarts) and
 * make it available to both agents immediately.
 *
 * @param {AiSkillSpec} spec The skill to persist.
 * @returns {Promise<object>} The saved skill record.
 * @throws {Error} When the name is taken, or no desktop skills bridge exists
 *   (plain-browser builds cannot persist skills).
 */
export const saveUserSkill = (spec) => saveUserSkillRaw(spec);

/**
 * Register a custom tool for BOTH agents (in-app AI + MCP via
 * `inf_ai_tools_list` / `inf_ai_tools_run`). See the full `AiToolSpec` docs in
 * src/ai/registry.js - including the `ctx` your handler receives and the
 * direct-apply flow (changes apply immediately; there is no Apply card).
 *
 * @param {AiToolSpec} spec The tool definition (validated, then registered).
 * @returns {() => void} An unregister function for this exact tool.
 * @throws {Error} With all validation problems joined by spaces.
 */
export const registerTool = (spec) => registerToolRaw(spec, { reserved: BUILTIN_TOOL_NAMES });
