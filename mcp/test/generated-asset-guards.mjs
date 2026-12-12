// Regression: builder-generated assets (css/infinitely-themes.css,
// css/fonts.css, css/inf-all-styles.css, inf-all-*-scripts.js, local.js) are
// OUTPUTS of builder config (themes/fonts features). No agent write path may
// produce them raw: a raw write desyncs the file from project data (Dexie) and
// the WordPress inf_config option - the exact "file written, nothing in the
// database" bug.
//
// The guard must exist on every layer a raw write can enter:
//   1. env.writeProjectFile (src/ai/env.js) - the single execution-level writer
//      every file/js proposal (BOTH agents) and custom tool flows through.
//   2. assertProposalArchitecture (src/desktop/mcpRendererBridge.js) - the
//      transport-level guard for editor.propose/applyChanges kind:"file".
//   3. The shared predicate itself (mcp/src/editor-paths.js) must list the
//      known generated assets.
// Plus: theme saves must never report success with nothing persisted
// (features.js saveThemes projectId guard + normal-mode rethrow), and a failed
// feature apply must attempt a compensating inf_config sync so Dexie and
// inf_config never stay diverged (mcpRendererBridge builderFeatureApply).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const editorPaths = source("mcp/src/editor-paths.js");
const env = source("src/ai/env.js");
const bridge = source("src/desktop/mcpRendererBridge.js");
const features = source("src/ai/features.js");

// 1. The shared predicate lists every known generated builder asset.
assert.match(
  editorPaths,
  /infinitely-themes\|fonts\|inf-all-styles/,
  "editor-paths.js must treat infinitely-themes.css / fonts.css / inf-all-styles.css as generated builder assets.",
);
assert.match(
  editorPaths,
  /inf-all-header-scripts\|inf-all-footer-scripts/,
  "editor-paths.js must treat inf-all-*-scripts.js as generated builder assets.",
);

// 2. Execution-level writer: env.writeProjectFile enforces the shared rules.
assert.match(
  env,
  /import \{[^}]*isGeneratedBuilderAssetPath[^}]*\} from "\.\.\/\.\.\/mcp\/src\/editor-paths\.js"/,
  "src/ai/env.js must import the shared generated-path predicates (one rule set, both agents).",
);
assert.match(
  env,
  /async writeProjectFile\([^)]*\) \{[^}]*isGeneratedBuilderAssetPath\(cleanPath\)/,
  "env.writeProjectFile must refuse builder-generated asset paths before touching OPFS.",
);
assert.match(
  env,
  /async writeProjectFile\([^)]*\) \{[\s\S]*?isGeneratedPagePath\(cleanPath\)/,
  "env.writeProjectFile must refuse generated page paths (canvas output) too.",
);

// 3. Transport-level guard: file proposals are path-checked in the bridge.
assert.match(
  bridge,
  /proposal\?\.kind === "file"[\s\S]{0,700}isGeneratedBuilderAssetPath\(rawPath\)/,
  "assertProposalArchitecture must reject kind:\"file\" proposals that target builder-generated assets.",
);
assert.match(
  bridge,
  /proposal\?\.kind === "file"[\s\S]{0,900}isGeneratedPagePath\(rawPath\)/,
  "assertProposalArchitecture must reject kind:\"file\" proposals that target generated page output.",
);

// 4. Theme saves persist project data for real: no silent swallow.
assert.match(
  features,
  /async function saveThemes\(env, projectData, nextThemes\) \{\s*const projectId = env\.projectId;\s*if \(!projectId\) throw/,
  "saveThemes must refuse to run without an active project id (a null id made Dexie throw and the failure was swallowed).",
);
assert.match(
  features,
  /savedLocally = true;[\s\S]{0,200}if \(!env\.isWordpress\(\) && !savedLocally\) \{\s*throw new Error\("Saving the theme in project data failed/,
  "saveThemes must rethrow when the normal-mode branch did not persist (doInNormalAsync swallows errors).",
);

// 5. A failed feature apply heals Dexie/inf_config divergence.
assert.match(
  bridge,
  /catch \(error\) \{[\s\S]{0,500}syncWordPressInfConfig\(getProjectId\(\), await getProjectData\(\), `builder feature apply failure \(\$\{featureName\}\)`\)[\s\S]{0,200}\} catch \{\}\s*throw error;/,
  "builderFeatureApply must attempt a compensating inf_config sync when feature.apply throws after a partial write.",
);

console.log("OK: generated builder assets are guarded on every agent write path; theme saves cannot report success without persisting.");
