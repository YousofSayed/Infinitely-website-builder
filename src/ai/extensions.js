// Self-service Infinitely AI extensions. Drop a .js module into
// src/ai/extensions/ or a Markdown skill into src/ai/extensions/skills/.
// This module is imported once from main.jsx; no window API is exposed.
//
// Anything registered here goes into the SHARED registries
// (src/ai/registry.js / src/ai/skills*), which the MCP agent reads through the
// `inf_ai_tools_list` / `inf_ai_skills_list` / `inf_ai_tools_run` /
// `inf_ai_skill_read` renderer-bridge ops - so one registration serves both
// the in-app AI and the MCP agent. (Server-side developer extensions live in
// mcp/extensions/*.mjs instead; see mcp/src/extension-registry.js for the
// two-tier model.)
import { registerTool } from "@/ai/api";
import { BUILTIN_TOOL_NAMES } from "@/ai/toolbox";
import { registerSkill } from "@/ai/skills";
import { parseSkillMarkdown } from "@/shared/agent/skills/core";

const toolModules = import.meta.glob("./extensions/*.js", { eager: true });
const skillFiles = import.meta.glob("./extensions/skills/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

let loaded = false;

function exportedSpecs(module) {
  if (Array.isArray(module.tools)) return module.tools;
  const spec = module.tool || module.spec || module.default;
  return spec && typeof spec === "object" ? [spec] : [];
}

/** Register exported specs. Modules may also call registerTool() at import time. */
export function loadAiExtensions() {
  if (loaded) return { tools: [], skills: [] };
  loaded = true;
  const tools = [];
  const skills = [];

  for (const [file, module] of Object.entries(toolModules)) {
    for (const spec of exportedSpecs(module)) {
      if (BUILTIN_TOOL_NAMES.includes(spec?.name)) {
        console.warn(`[AI extensions] Skipping reserved tool name in ${file}: ${spec.name}`);
        continue;
      }
      try {
        registerTool(spec);
        tools.push({ name: spec.name, file });
      } catch (error) {
        console.warn(`[AI extensions] Could not register ${file}: ${error?.message || error}`);
      }
    }
  }

  for (const [file, raw] of Object.entries(skillFiles)) {
    const { meta, body } = parseSkillMarkdown(raw);
    const name = String(meta.name || "").trim();
    const description = String(meta.description || "").trim();
    if (!name || !description) {
      console.warn(`[AI extensions] ${file} needs name and description front matter.`);
      continue;
    }
    try {
      registerSkill({
        name,
        description,
        content: body,
        always: meta.always === "true",
        tags: [],
      });
      skills.push({ name, file });
    } catch (error) {
      console.warn(`[AI extensions] Could not register skill ${file}: ${error?.message || error}`);
    }
  }

  return { tools, skills };
}

loadAiExtensions();
