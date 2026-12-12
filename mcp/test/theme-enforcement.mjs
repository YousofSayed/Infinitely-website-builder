// Regression: theme/design-system enforcement and WordPress inf_config sync.
//
// 1. The agent must ASK the user for identity (colors, fonts, mood,
//    references) before creating a theme: feature:'theme' creation requires a
//    design brief (DESIGN_BRIEF_REQUIRED) + userApproved:true.
// 2. A created theme must carry variables and a default so its variables are
//    emitted as :root CSS variables in css/infinitely-themes.css.
// 3. Agent-authored CSS must use theme variables: hard-coded colors are
//    rejected with THEME_VARIABLE_REQUIRED (allowRawColors:true + reason is
//    the only escape).
// 4. Every project-data save on a WordPress project must reach inf_config.
//
// Source-level + unit checks: no app, browser or live project is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { inspectThemeDefinitions, inspectThemeVariables } from "../src/page-architecture-guard.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");

const bridge = source("src/desktop/mcpRendererBridge.js");
const features = source("src/ai/features.js");
const guard = source("mcp/src/page-architecture-guard.js");
const tools = source("mcp/src/renderer-tools.js");
const rules = source("mcp/src/structure.js");
const prompts = source("mcp/src/prompts.js");

// ---------------------------------------------------------------------------
// 1. Theme variables must emit :root CSS variables
// ---------------------------------------------------------------------------
// set_defaults must mirror ThemesBuilder: only the default theme gets
// is_default, and only is_default themes emit ":root { --... }" in
// css/infinitely-themes.css. Variables themselves are stored in project data
// (themes.[scope].root_categories[].vars).
assert.ok(
  features.includes("theme.is_default = isDefaultTheme;"),
  "set_defaults must mark the default theme is_default (otherwise no :root variables are emitted).",
);
assert.ok(
  features.includes("themes.default_mode = defaultMode;") &&
    features.includes("theme.modes[modeName].is_default = modeName === defaultMode;"),
  "set_defaults must also mark the default mode is_default, like the ThemesBuilder UI.",
);
assert.ok(
  features.includes('if (op.op !== "add_theme") continue;') &&
    features.includes("Add a set_variables operation in the same apply"),
  "add_theme must require a set_variables operation in the same apply.",
);
assert.ok(
  features.includes("Add a set_defaults operation"),
  "add_theme must require a set_defaults operation so the theme becomes :root.",
);
assert.ok(
  features.includes("variables must use --names"),
  "Theme variables must be forced to --names.",
);

// ---------------------------------------------------------------------------
// 3. CSS must use theme variables
// ---------------------------------------------------------------------------
const rejected = inspectThemeVariables(`
  .p-2 { padding: 0.5rem; }
  .btn { color: #0ea5e9; }
  .card { background: rgb(255 255 255 / 0.4); }
  .hero { color: white; }
`);
assert.equal(rejected.ok, false, "Hard-coded colors must be rejected.");
assert.ok(rejected.errors.every((issue) => issue.code === "THEME_VARIABLE_REQUIRED"));
assert.ok(rejected.errors.length >= 3, "hex, functional and named colors must all be flagged.");
assert.ok(
  guard.includes("export function inspectThemeVariables(css)"),
  "The theme-variable scanner must live in the shared dependency-free guard.",
);

const allowed = inspectThemeVariables(`
  .p-2 { padding: 0.5rem; }
  .btn { color: var(--color-primary); background: var(--color-surface, transparent); }
  .icon { --icon-size: #123; stroke: currentColor; }
  .ghost { color: inherit; border-color: transparent; }
  .art { background-image: url("data:image/svg+xml,#fff"); content: "black friday"; }
`);
assert.equal(allowed.ok, true, "Theme variables, var() fallbacks, custom properties, url() payloads, quoted strings and CSS-safe keywords must be allowed.");

// ---------------------------------------------------------------------------
// 3b. Theme token blocks are rejected in every CSS file (THEME_CSS_FORBIDDEN)
// ---------------------------------------------------------------------------
const themeBlock = inspectThemeDefinitions(`
  /* Theme: THUNDERS */
  :root,
  [data-theme="thunders"] {
    --color-primary: #D7FF36;
    --color-background: #111111;
  }
`);
assert.equal(themeBlock.ok, false, "A :root / [data-theme] token block must be rejected.");
assert.ok(themeBlock.errors.every((issue) => issue.code === "THEME_CSS_FORBIDDEN"));
assert.equal(
  inspectThemeDefinitions(`:root { --color-primary: #fff; }`).ok,
  false,
  ":root token blocks must be rejected on their own.",
);
assert.equal(
  inspectThemeDefinitions(`[data-theme="dark"] { --surface: #000; }`).ok,
  false,
  "[data-theme] token blocks must be rejected.",
);
assert.equal(
  inspectThemeDefinitions(`.btn { color: var(--color-primary); } .icon { --size: 1rem; }`).ok,
  true,
  "Consuming theme variables and class-scoped custom properties must stay allowed.",
);
assert.equal(
  inspectThemeVariables(`[data-theme="thunders"] { --color-primary: #D7FF36; }`).ok,
  false,
  "The shared CSS gate must report the theme block too.",
);
assert.ok(
  guard.includes("export function inspectThemeDefinitions(css)"),
  "Theme definition rejection must live in the shared dependency-free guard.",
);
assert.ok(bridge.includes("report.errors[0]?.code"), "The bridge must surface the guard's exact rejection code.");
assert.ok(rules.includes("THEME_CSS_FORBIDDEN"), "The agent rules must name THEME_CSS_FORBIDDEN.");

// ---------------------------------------------------------------------------
// 4. The bridge enforces the contract at every CSS surface
// ---------------------------------------------------------------------------
assert.ok(bridge.includes("function assertThemeVariableCss("), "The bridge must expose one shared raw-color gate.");
assert.ok(bridge.includes("function assertCssUsesThemeVariables("), "The bridge must expose the CSS theme-variable gate.");
assert.ok(bridge.includes('"THEME_VARIABLE_REQUIRED"'), "The gate must reject raw colors with THEME_VARIABLE_REQUIRED.");
assert.ok(bridge.includes('"RAW_COLOR_REASON_REQUIRED"'), "allowRawColors:true must require a reason.");
for (const surface of [
  "inf_page_assets_write (page CSS)",
  "inf_page_architecture_apply (page CSS)",
  "inf_global_asset_write (global CSS)",
  "inf_library_install (CSS content)",
  "inf_styles_rule_set (declarations)",
]) {
  assert.ok(
    bridge.includes(`assertCssUsesThemeVariables(`) && bridge.includes(`"${surface}"`),
    `The ${surface} path must run the theme-variable gate.`,
  );
}

// Design system required before page work (HTML, CSS and JS).
const archStart = bridge.indexOf("async function pageArchitectureApply(params, ctx) {");
const archBody = bridge.slice(archStart, archStart + 2600);
assert.ok(
  archBody.includes("assertDesignSystem(projectData, params, page)") &&
    archBody.includes("String(params.css ?? \"\").trim()") &&
    archBody.includes("String(params.js ?? \"\").trim()"),
  "Page HTML, CSS and JS writes must all require the design system.",
);
const sourceStart = bridge.indexOf("async function editorPageSourceSet(params, ctx) {");
assert.ok(
  bridge.slice(sourceStart, sourceStart + 1200).includes("assertDesignSystem("),
  "Whole-page HTML writes must require the design system.",
);
const ruleStart = bridge.indexOf('"builder.stylesRuleRun": async (params, ctx) => {');
assert.ok(
  bridge.slice(ruleStart, ruleStart + 1400).includes("assertDesignSystem("),
  "Canvas style-rule writes must require the design system.",
);
assert.ok(
  bridge.includes('"DESIGN_SYSTEM_SKIP_REASON_REQUIRED"'),
  "Skipping the design system must require a reason from the user.",
);

// ---------------------------------------------------------------------------
// 5. The design brief forces the agent to ask the user
// ---------------------------------------------------------------------------
assert.ok(bridge.includes("function assertThemeDesignBrief("), "The bridge must gate theme creation behind a design brief.");
assert.ok(bridge.includes('"DESIGN_BRIEF_REQUIRED"'), "Theme creation without a brief must fail with DESIGN_BRIEF_REQUIRED.");
assert.ok(bridge.includes("assertThemeDesignBrief(params, context.projectData)"), "The brief gate must run before the feature validator.");
assert.ok(
  tools.includes("brief: z") && tools.includes("userApproved: z"),
  "inf_builder_feature_apply must expose brief and userApproved.",
);
assert.ok(
  tools.includes("THEME contract (enforced)"),
  "inf_builder_feature_apply must document the theme contract.",
);
assert.ok(rules.includes("DESIGN_BRIEF_REQUIRED"), "The agent rules must name the brief requirement.");
assert.ok(rules.includes("Design system first (ENFORCED, not advice)"), "The agent rules must state the design system is enforced.");
assert.ok(rules.includes("THEME_VARIABLE_REQUIRED"), "The agent rules must name the raw-color rejection code.");
assert.ok(
  prompts.includes("DESIGN SYSTEM FIRST (enforced)"),
  "The prompts must tell agents to ask for identity first.",
);

// ---------------------------------------------------------------------------
// 6. Every project-data save reaches inf_config on WordPress
// ---------------------------------------------------------------------------
assert.ok(
  bridge.includes("async function syncWordPressInfConfig("),
  "The bridge must expose one inf_config sync helper.",
);
assert.ok(bridge.includes('"WORDPRESS_CONFIG_SYNC_FAILED"'), "A failed inf_config merge must fail the write.");
assert.ok(
  bridge.includes("currentEditingPage: {}") && bridge.includes("current_inf_meta: {}"),
  "The sync payload must match the builder's own publish shape.",
);
assert.ok(
  bridge.includes("wp_update_option({") && bridge.includes('optionName: "inf_config"'),
  "The sync must use the builder's wp_update_option path.",
);
for (const callSite of [
  "syncWordPressInfConfig(projectId, data, \"store\")",
  "syncWordPressInfConfig(projectId, await getProjectData(), \"page assets write\")",
  "syncWordPressInfConfig(projectId, data, \"page architecture apply\")",
  "builder feature apply (${featureName})",
  '"project settings patch"',
]) {
  assert.ok(bridge.includes(callSite), `inf_config sync call site missing: ${callSite}`);
}
assert.ok(
  bridge.includes("wordpressConfigSynced: configSync.synced"),
  "Write results must report whether inf_config was synced.",
);

console.log(
  "OK: theme creation requires the user's design brief, themes carry :root variables in project data, CSS must use theme variables, and every project-data save merges into WordPress inf_config.",
);
