// Unified skills registry: the design skills bundled with the MCP server
// (mcp/skills/<id>/SKILL.md) are the CANONICAL instructions - the MCP server
// serves them from disk and the in-app AI registers the same files through
// Vite's ?raw glob (src/ai/skillsBundled.js). One set of instructions, both
// agents; no copied skill content.
//
// Verified here:
//   1. Every bundled SKILL.md parses with the app registry's front-matter
//      contract (name from front-matter or directory; description from
//      front-matter or the opening body line).
//   2. The combined name set (app builtins + bundled) has no duplicates after
//      the documented dedupe (an app builtin keeps its name).
//   3. The app loader sources the canonical path and dedupes by name; it does
//      not embed skill content.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { parseSkillMarkdown, NAME as SKILL_NAME, MAX_SKILL_CHARS } from "../../src/shared/agent/skills/core.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

// ---- 1. Every bundled SKILL.md satisfies the app registry contract ----------

const skillsRoot = path.join(repo, "mcp/skills");
const dirs = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
  .map((entry) => entry.name);

const bundled = [];
for (const id of dirs) {
  const entryPath = path.join(skillsRoot, id, "SKILL.md");
  const raw = readFileSync(entryPath, "utf8");
  const { meta, body } = parseSkillMarkdown(raw);
  const name = String(meta.name || id).toLowerCase();
  assert.match(name, SKILL_NAME, `bundled skill "${id}" must derive a registry-valid name`);
  const description =
    String(meta.description || "").trim() ||
    String(body || "")
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith("#")) ||
    "";
  assert.ok(description, `bundled skill "${id}" must derive a description`);
  assert.ok(body.length <= MAX_SKILL_CHARS, `bundled skill "${id}" exceeds the registry size cap`);
  bundled.push({ id, name, description });
}
assert.ok(bundled.length >= 7, `expected the 7 bundled design skills, got ${bundled.length}`);

// ---- 2. No duplicate names across app builtins + bundled --------------------

const appSkillsDir = path.join(repo, "src/ai/skills");
const appNames = readdirSync(appSkillsDir)
  .filter((file) => file.endsWith(".md"))
  .map((file) => parseSkillMarkdown(readFileSync(path.join(appSkillsDir, file), "utf8")).meta.name)
  .filter(Boolean);
assert.ok(appNames.length >= 10, `expected the app builtin skills, got ${appNames.length}`);

const bundledNames = bundled.map((skill) => skill.name);
const clashes = bundledNames.filter((name) => appNames.includes(name));
const effectiveBundled = bundledNames.filter((name) => !appNames.includes(name));
assert.deepEqual(
  new Set(effectiveBundled).size,
  effectiveBundled.length,
  "bundled skill names must be unique among themselves",
);
// Every name clash must be a documented app-variant (frontend-design), not an accident.
for (const clash of clashes) {
  assert.equal(clash, "frontend-design", `unexpected builtin/bundled name clash: ${clash}`);
}

// ---- 3. App loader wiring ---------------------------------------------------

const bundledLoader = source("src/ai/skillsBundled.js");
assert.match(
  bundledLoader,
  /import\.meta\.glob\("\.\.\/\.\.\/mcp\/skills\/\*\/SKILL\.md"/,
  "The app loader must read the canonical mcp/skills files (no copied content).",
);
assert.match(
  bundledLoader,
  /query: "\?raw"/,
  "The app loader must import the skill files as raw text.",
);
assert.match(
  bundledLoader,
  /meta\.name \|\| id/,
  "The app loader must fall back to the directory id when front-matter has no name.",
);

const builtinModule = source("src/ai/skillsBuiltin.js");
assert.match(
  builtinModule,
  /import \{ BUNDLED_DESIGN_SKILLS \} from "@\/ai\/skillsBundled"/,
  "The app builtin registry must include the bundled design skills.",
);
assert.match(
  builtinModule,
  /BUNDLED_DESIGN_SKILLS\.filter\(\(skill\) => !taken\.has\(skill\.name\)\)/,
  "The app builtin registry must dedupe bundled skills by name (app builtins keep their name).",
);

console.log(`OK: unified skills - ${bundled.length} canonical bundled skills parse for both agents; ${effectiveBundled.length} registered app-side (${clashes.length} documented app variant); no duplicate names.`);
