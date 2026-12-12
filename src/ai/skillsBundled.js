import { parseSkillMarkdown } from "@/shared/agent/skills/core";

/**
 * Loader for the design skills bundled with the MCP server
 * (`mcp/skills/<id>/SKILL.md`).
 *
 * These files are the CANONICAL copies of the bundled design-intelligence
 * skills: the MCP server serves them from disk (`mcp/src/skills-registry.js`)
 * and the in-app AI registers the same files here through Vite's `?raw` glob -
 * one set of skill instructions, both agents. Never copy a skill's content
 * into this repo twice; add a new skill by dropping its directory under
 * `mcp/skills/` and both surfaces pick it up.
 *
 * Registry provenance (licenses, upstream git SHAs) lives in
 * `mcp/skills/PROVENANCE.md` and is enforced on the MCP side; this loader
 * only reads the canonical `SKILL.md` entry file of each skill.
 */

// Files keyed by their path (…/mcp/skills/<id>/SKILL.md) - eager so the
// registry is complete at module load, exactly like src/ai/skills/*.md.
const rawSkills = import.meta.glob("../../mcp/skills/*/SKILL.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

/**
 * Extract a one-line description for a skill file without front-matter:
 * the first non-heading, non-empty line of the body (what the upstream file
 * opens with), capped to the registry's description budget.
 *
 * @param {string} body The markdown body (front-matter already stripped).
 * @returns {string} A 1-300 character description.
 */
const descriptionFromBody = (body) => {
  const line = String(body || "")
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"));
  return String(line || "").replace(/\s+/g, " ").slice(0, 300);
};

/**
 * The canonical bundled design skills as app-registry skill specs.
 *
 * - `name`/`description` come from the file's front-matter (the same fields
 *   the MCP server's registry reads); a file without front-matter falls back
 *   to its directory name + opening body line.
 * - Names already used by an app built-in are skipped here (`src/ai/skills/`
 *   keeps its own builder-adapted skill for that name - e.g.
 *   `frontend-design` is a builder-specific quality ruleset, not the upstream
 *   aesthetic-direction guide).
 *
 * @returns {{name: string, description: string, content: string, always: boolean, tags: string[], bundled: true}[]}
 */
export const BUNDLED_DESIGN_SKILLS = Object.entries(rawSkills)
  .map(([filePath, raw]) => {
    const id = filePath.match(/mcp\/skills\/([^/]+)\/SKILL\.md$/)?.[1] || "";
    const { meta, body } = parseSkillMarkdown(raw);
    const name = String(meta.name || id).toLowerCase();
    const description = String(meta.description || "").trim() || descriptionFromBody(body);
    return { name, description, content: body, always: false, tags: ["design"], bundled: true };
  })
  .filter((skill) => skill.name);
