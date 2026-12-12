// Petite Vue auto-animate guidance must stay grounded in the shipped runtime.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { DIRECTIVE_CATALOG } from "../../src/desktop/mcpBuilderRecords.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const skill = source("src/ai/skills/petite-vue.md");
assert.ok(skill.includes('Write `v-auto-animate="true"` on the **container whose direct children change**'));
assert.ok(skill.includes("Do not put it on each repeated child"));
assert.ok(skill.includes("never send it through `update_attributes`"));
assert.ok(skill.includes("the directive requires petite-vue to be enabled"));

const architecture = source("src/ai/skills/petite-vue-architecture.md");
assert.ok(architecture.includes('<ul v-scope="listState()" v-auto-animate="true">'));
assert.ok(architecture.includes("never send it through `update_attributes`"));

const workflow = source("src/ai/skills/infinitely-workflow.md");
assert.ok(workflow.includes("the auto-animate runtime (always loaded)"));
assert.ok(workflow.includes("The `v-auto-animate` directive still requires petite-vue"));

const aiPrompt = source("src/ai/prompt.js");
assert.ok(aiPrompt.includes('write v-auto-animate="true" in the HTML on the container whose direct children change'));
assert.ok(aiPrompt.includes("do not use update_attributes for v-* attributes"));

const toolbox = source("src/ai/toolbox.js");
assert.ok(toolbox.includes("The auto-animate runtime is always loaded, but v-auto-animate still requires petite-vue"));

const structure = source("mcp/src/structure.js");
assert.ok(structure.includes('write \\`v-auto-animate="true"\\` in the HTML on the container whose direct children change'));
assert.ok(structure.includes("not \\`update_attributes\\`"));
assert.ok(structure.includes("petite-vue must be enabled"));

const prompts = source("mcp/src/prompts.js");
assert.ok(prompts.includes("never use it through \\`update_attributes\\`"));
assert.ok(prompts.includes("the runtime is always loaded, but petite-vue must be enabled"));

const CONFLICT_WARNING = "v-auto-animate can accept keyframs and can cause conflicts with some cases";
for (const file of [
  "src/ai/skills/petite-vue.md",
  "src/ai/skills/petite-vue-architecture.md",
  "src/ai/skills/infinitely-workflow.md",
  "src/ai/prompt.js",
  "mcp/src/structure.js",
  "mcp/src/prompts.js",
]) {
  assert.ok(source(file).includes(CONFLICT_WARNING), `${file} must warn about auto-animate keyframe conflicts.`);
}

const entry = DIRECTIVE_CATALOG.find((item) => item.directive === "v-auto-animate");
assert.ok(entry, "MCP directive catalog must expose v-auto-animate.");
assert.match(entry.description, /value "true"/);
assert.match(entry.description, /inf_directives_set/);

const runtime = source("public/scripts/petite-vue-animated.js");
assert.ok(runtime.includes("app.directive('auto-animate'"));
assert.ok(runtime.includes("hasOwn(config, 'duration')"));
assert.ok(!runtime.includes("console.log('config of auto animate"));
assert.ok(!runtime.includes("registerAnimatedDirectives"));

for (const file of [
  "public/docs/builder/commands.md",
  "public/docs/builder/infinitely.md",
  "public/implements/petite-vue-animated.md",
]) {
  const text = source(file);
  assert.ok(text.includes('v-auto-animate="true"'), `${file} must document the real directive value.`);
  assert.ok(text.includes("direct children"), `${file} must document the container rule.`);
}

console.log("OK: v-auto-animate is documented as a container directive and wired into both AI and MCP guidance.");
