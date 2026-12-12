// Bundled design-skills registry + tools: provenance, safe reads, traversal
// protection, compatibility resources, and tool registration. No app, no
// renderer, no live WordPress required.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  SKILLS,
  SKILLS_ROOT,
  MAX_SKILL_FILE_BYTES,
  listSkills,
  readSkill,
  resolveSkillFile,
  getWorkflow,
  listWorkflowTasks,
  getSkill,
} from "../src/skills-registry.js";
import { registerDesignSkillsTools } from "../src/design-skills-tools.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import { withToolErrors } from "../src/util.js";
import { registerResources } from "../src/resources.js";

const here = path.dirname(fileURLToPath(import.meta.url));

// 1. Every bundled skill exists on disk with real upstream content.
assert.ok(SKILLS.length >= 7, `expected at least 7 bundled skills, got ${SKILLS.length}`);
const onDisk = await fs.readdir(SKILLS_ROOT);
for (const skill of SKILLS) {
  assert.ok(onDisk.includes(skill.id), `missing skill directory: ${skill.id}`);
  const stat = await fs.stat(path.join(SKILLS_ROOT, skill.id, skill.entry));
  assert.ok(stat.isFile(), `${skill.id} entry missing: ${skill.entry}`);
  assert.ok(skill.source.repository.startsWith("https://github.com/"), `${skill.id} provenance repo`);
  assert.match(skill.source.commit, /^[0-9a-f]{40}$/, `${skill.id} pinned sha`);
  assert.ok(skill.source.installedAt, `${skill.id} install date`);
  assert.ok(skill.license.spdx, `${skill.id} license spdx`);
  assert.ok(skill.license.url, `${skill.id} license url`);
}

// 2. Frontmatter of upstream SKILL.md files is preserved (not rewritten).
const listed = await listSkills();
const frontendEntry = listed.find((skill) => skill.id === "frontend-design");
assert.equal(frontendEntry.frontmatterName, "frontend-design", "upstream frontmatter name preserved");
assert.ok(frontendEntry.frontmatterDescription.includes("aesthetic direction"), "upstream frontmatter description preserved");

// 3. Every bundled file is within the read cap and is a text type.
let largest = 0;
for (const skill of listed) {
  for (const file of skill.files) {
    largest = Math.max(largest, file.bytes);
    assert.ok(file.bytes <= MAX_SKILL_FILE_BYTES, `${skill.id}/${file.path} exceeds the read cap`);
  }
}
assert.ok(largest > 10_000, `bundled skills look too small: ${largest} bytes total largest file`);

// 4. Complete skill instruction retrieval.
const impeccable = await readSkill("impeccable");
assert.ok(impeccable.text.includes("# Impeccable") || impeccable.text.length > 5000, "impeccable SKILL.md content");
assert.equal(impeccable.path, "SKILL.md");
const impeccableRef = await readSkill("impeccable", "reference/critique-rubric.md");
assert.ok(impeccableRef.bytes > 10_000, "supporting reference file readable");

// 5. Path traversal / escape / invalid inputs are rejected.
for (const attempt of [
  ["frontend-design", "../LICENSE"],
  ["frontend-design", "..\\LICENSE"],
  ["frontend-design", "../../package.json"],
  ["frontend-design", "/etc/passwd"],
  ["frontend-design", "sub/../../../escape.md"],
  ["../outside", "SKILL.md"],
  ["not-a-skill", "SKILL.md"],
]) {
  await assert.rejects(
    () => resolveSkillFile(attempt[0], attempt[1]),
    (error) => ["INVALID_SKILL_ID", "INVALID_SKILL_PATH", "SKILL_PATH_ESCAPE", "SKILL_NOT_FOUND"].includes(error.code),
    `expected rejection for ${attempt[0]}:${attempt[1]}`,
  );
}
await assert.rejects(
  () => resolveSkillFile("frontend-design", "does-not-exist.md"),
  (error) => error.code === "SKILL_FILE_NOT_FOUND",
);

// 6. Symlink escape protection (create a real symlink when the OS allows it).
const symlinkProbeDir = await fs.mkdtemp(path.join(os.tmpdir(), "inf-skills-"));
try {
  const secret = path.join(symlinkProbeDir, "secret.txt");
  await fs.writeFile(secret, "top secret");
  const linkPath = path.join(SKILLS_ROOT, "frontend-design", "innocent-name.md");
  let symlinkCreated = false;
  try {
    await fs.symlink(secret, linkPath, "file");
    symlinkCreated = true;
  } catch {
    // Windows without privileges: skip the live symlink assertion.
  }
  if (symlinkCreated) {
    await assert.rejects(
      () => resolveSkillFile("frontend-design", "innocent-name.md"),
      (error) => error.code === "SKILL_PATH_ESCAPE",
      "symlink escape must be rejected",
    );
    await fs.unlink(linkPath);
  }
} finally {
  await fs.rm(symlinkProbeDir, { recursive: true, force: true });
}

// 7. Workflow: phases, core skills, task coverage, unknown task handling.
const website = getWorkflow("website");
assert.equal(website.ok, true);
assert.deepEqual(website.coreSkills, ["design-intelligence", "art-direction"]);
assert.ok(website.requiredSkills.includes("ui-ux-pro-max"));
assert.ok(website.requiredSkills.includes("frontend-design"));
assert.ok(website.requiredSkills.includes("impeccable"));
assert.ok(website.requiredSkills.includes("web-interface-guidelines"));
const motion = getWorkflow("animations");
assert.ok(motion.requiredSkills.includes("animate"));
assert.ok(motion.requiredSkills.includes("animation-performance"));
assert.equal(getWorkflow("nope").ok, false);
assert.ok(listWorkflowTasks().length >= 10, "workflow task coverage");

// 8. Tools register and behave (list / workflow / read + gates).
const toolRegistry = createToolRegistry();
registerDesignSkillsTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const registered = stub.handlers;
for (const name of ["inf_design_skills_list", "inf_design_workflow", "inf_skill_read"]) {
  assert.ok(registered.has(name), `missing tool: ${name}`);
}
const listResult = JSON.parse((await registered.get("inf_design_skills_list").handler({})).content[0].text);
assert.equal(listResult.count, SKILLS.length);
assert.ok(listResult.workflowTasks.length >= 10);
const workflowResult = JSON.parse(
  (await registered.get("inf_design_workflow").handler({ task: "landing-page" })).content[0].text,
);
assert.equal(workflowResult.task, "landing-page");
assert.ok(workflowResult.skills.length >= 2);
const readResult = JSON.parse(
  (await registered.get("inf_skill_read").handler({ skill: "animate" })).content[0].text,
);
assert.equal(readResult.skill, "animate");
assert.ok(readResult.text.includes("Animation") || readResult.text.length > 3000);
const badRead = await registered.get("inf_skill_read").handler({ skill: "frontend-design", path: "../x.md" });
assert.equal(badRead.isError, true);
assert.match(badRead.content[0].text, /INVALID_SKILL_PATH/);

// 9. Compatibility resources: catalog + per-skill reads + traversal rejection.
const namedResources = new Map();
const resources = {
  registerResource(name, templateOrUri, metadata, handler) {
    namedResources.set(name, { templateOrUri, metadata, handler });
  },
};
registerResources(resources);
assert.ok(namedResources.has("infinitely-skill"), "skills resource registered");
const skillTemplate = namedResources.get("infinitely-skill");
const catalog = await skillTemplate.handler(
  { toString: () => "infinitely://skills/catalog" },
  { path: "catalog" },
);
assert.ok(catalog.contents[0].text.includes("ui-ux-pro-max"));
assert.ok(catalog.contents[0].text.includes("Apache-2.0"));
const skillDoc = await skillTemplate.handler(
  { toString: () => "infinitely://skills/frontend-design" },
  { path: "frontend-design" },
);
assert.ok(skillDoc.contents[0].text.length > 3000);
const skillFile = await skillTemplate.handler(
  { toString: () => "infinitely://skills/animation-performance/SKILL.md" },
  { path: "animation-performance/SKILL.md" },
);
assert.ok(skillFile.contents[0].text.length > 3000);
await assert.rejects(
  () => skillTemplate.handler({ toString: () => "infinitely://skills/../x" }, { path: "../x" }),
  (error) => ["INVALID_SKILL_ID", "INVALID_SKILL_PATH", "SKILL_PATH_ESCAPE"].includes(error.code),
);

// 10. Existing tool names are not shadowed.
assert.ok(!registered.has("inf_opfs_write"));
assert.ok(!registered.has("inf_design_skills_read"));

console.log(
  `OK: ${SKILLS.length} design skills bundled with provenance/licenses, safe reads (traversal+symlink), workflow (${listWorkflowTasks().length} tasks), 3 tools, compatibility resources, largest file ${largest} bytes.`,
);
