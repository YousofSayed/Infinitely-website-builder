import { parseSkillMarkdown } from "@/shared/agent/skills/core";
import { BUNDLED_DESIGN_SKILLS } from "@/ai/skillsBundled";
import builderToolbox from "@/ai/skills/builder-toolbox.md?raw";
import codeReview from "@/ai/skills/code-review.md?raw";
import frontendDesign from "@/ai/skills/frontend-design.md?raw";
import humanCraftedDesign from "@/ai/skills/human-crafted-design.md?raw";
import interactions from "@/ai/skills/infinitely-interactions.md?raw";
import motions from "@/ai/skills/infinitely-motions.md?raw";
import stunningUi from "@/ai/skills/stunning-ui.md?raw";
import workflow from "@/ai/skills/infinitely-workflow.md?raw";
import petiteVue from "@/ai/skills/petite-vue.md?raw";
import petiteVueArchitecture from "@/ai/skills/petite-vue-architecture.md?raw";
import tailwind from "@/ai/skills/tailwind-v4.md?raw";
import taskCompletion from "@/ai/skills/task-completion.md?raw";
import wordpress from "@/ai/skills/wordpress-dynamic.md?raw";

// The built-in skills are plain Markdown files in src/ai/skills/. Edit them like any other file.
const appSkills = [
  workflow,
  taskCompletion,
  builderToolbox,
  humanCraftedDesign,
  stunningUi,
  petiteVue,
  petiteVueArchitecture,
  tailwind,
  frontendDesign,
  motions,
  interactions,
  wordpress,
  codeReview,
].map((raw) => {
  const { meta, body } = parseSkillMarkdown(raw);
  return { name: meta.name, description: meta.description, content: body, always: meta.always === "true", tags: [] };
});

// The design skills bundled with the MCP server (mcp/skills/<id>/SKILL.md) are
// the canonical copies of those instructions - the MCP server serves them from
// disk and the in-app AI registers the same files, so the two agents share one
// set. Names already taken by an app built-in keep the app's own variant.
const taken = new Set(appSkills.map((skill) => skill.name));
export const BUILTIN_SKILLS = [
  ...appSkills,
  ...BUNDLED_DESIGN_SKILLS.filter((skill) => !taken.has(skill.name)),
];
