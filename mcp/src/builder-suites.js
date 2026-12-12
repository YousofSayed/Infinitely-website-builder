// Named, validated workflows over the existing renderer bridge.
//
// A suite NEVER introduces a new bridge operation. It composes already-allowlisted
// inf_* operations, so every step keeps the same id validation, redaction,
// confirm gate, and generated-file guard as the underlying tool. Agents can
// discover the whole builder by suite id instead of guessing UI controls.

import editorCapabilities from "./editor-capabilities.json" with { type: "json" };

const MUTATING_EDITOR_TOOLS = new Set(
  Object.entries(editorCapabilities.ops)
    .filter(([, op]) => editorCapabilities.mutatingOps.includes(op))
    .map(([tool]) => tool),
);

const MUTATING_DOMAIN_TOOLS = new Set([
  "inf_app_reload",
  "inf_builder_feature_apply",
  "inf_capture_screenshot",
  "inf_editor_apply_changes",
  "inf_editor_propose_changes",
  "inf_page_architecture_apply",
  "inf_page_assets_write",
  "inf_page_helmet_set",
  "inf_project_create",
  "inf_project_delete",
  "inf_project_load",
  "inf_project_open",
  "inf_project_recover",
  "inf_project_recovery_delete",
  "inf_project_rename",
  "inf_project_settings_patch",
  "inf_project_store",
  "inf_opfs_delete",
  "inf_opfs_write",
]);

// Explicit live-risk suites are marked on the suite itself. Opening a modal or
// exporting a local project is not a live publish; external share actions are.
const LIVE_SUITES = new Set();

const input = (name, options = {}) => ({
  name,
  type: options.type || "string",
  enum: options.enum || null,
  required: options.required !== false,
  description: options.description || "",
});

const panel = (id, panelId, title) => ({
  id,
  title,
  group: "panel",
  summary: `Open or focus the ${title} panel through the stable builder panel id.`,
  inputs: [],
  steps: [{ op: "inf_panel_set", params: { panel: panelId, mode: "open" } }],
});

const modal = (id, modalId, title) => ({
  id,
  title,
  group: "modal",
  summary: `Open the ${title} modal through its stable builder id.`,
  inputs: [],
  steps: [{ op: "inf_modal_open", params: { modal: modalId } }],
});

const dialog = (id, dialogId, title) => ({
  id,
  title,
  group: "dialog",
  summary: `Open the ${title} app dialog through its stable id.`,
  inputs: [],
  steps: [{ op: "inf_dialog_open", params: { dialog: dialogId } }],
});

const action = (id, actionId, title, risk = "write") => ({
  id,
  title,
  group: "action",
  risk: risk === "external" || risk === "destructive" ? (risk === "external" ? "external" : "write") : risk,
  summary: `Run the stable ${title} UI action and return its result.`,
  inputs: [],
  steps: [{ op: "inf_ui_action_run", params: { action: actionId } }],
});

const BASE_SUITES = [
  // -------------------------------------------------------------------------
  // Read/inspect suites
  // -------------------------------------------------------------------------
  {
    id: "editor.inspect",
    title: "Inspect editor state and capabilities",
    group: "editor",
    summary: "Read renderer readiness, active project, live editor state, and every stable capability.",
    inputs: [],
    steps: [
      { op: "inf_builder_status" },
      { op: "inf_editor_state_get" },
      { op: "inf_editor_capabilities" },
    ],
  },
  {
    id: "editor.pages",
    title: "List editor pages",
    group: "editor",
    summary: "List builder pages from the open project.",
    inputs: [],
    steps: [{ op: "inf_editor_pages_list" }],
  },
  {
    id: "editor.page.source",
    title: "Read a page canvas source",
    group: "editor",
    summary: "Read the authoritative canvas body fragment for one page.",
    inputs: [input("page")],
    steps: [{ op: "inf_editor_page_source_get", params: { page: "${page}" } }],
  },
  {
    id: "editor.page.architecture",
    title: "Read full page architecture",
    group: "editor",
    summary: "Read canvas, CSS/JS, helmet, libraries, and allowlisted settings for one page.",
    inputs: [input("page")],
    steps: [{ op: "inf_page_architecture_get", params: { page: "${page}" } }],
  },
  {
    id: "editor.page.helmet",
    title: "Read page head metadata",
    group: "editor",
    summary: "Read helmet fields without opening a modal.",
    inputs: [input("page")],
    steps: [{ op: "inf_page_helmet_get", params: { page: "${page}" } }],
  },
  {
    id: "editor.libraries",
    title: "Read project/page libraries",
    group: "editor",
    summary: "List css, jsHeader, and jsFooter library descriptors.",
    inputs: [input("page")],
    steps: [{ op: "inf_libraries_list", params: { page: "${page}" } }],
  },
  {
    id: "editor.selection",
    title: "Read current selection",
    group: "editor",
    summary: "Read the current canvas selection outline.",
    inputs: [],
    steps: [{ op: "inf_editor_get_selection" }],
  },
  {
    id: "project.settings",
    title: "Read allowlisted project settings",
    group: "project",
    summary: "Read safe boolean projectSetting keys; credentials and wp_meta are never returned.",
    inputs: [],
    steps: [{ op: "inf_project_settings_get" }],
  },
  {
    id: "project.state",
    title: "Read project state",
    group: "project",
    summary: "Read the active project's builder state.",
    inputs: [],
    steps: [{ op: "inf_project_get_state" }],
  },
  {
    id: "project.files",
    title: "List project source files",
    group: "project",
    summary: "List OPFS source files. Generated output is read-only context.",
    inputs: [
      input("path", { required: false, description: "Project-relative directory." }),
      input("recursive", { type: "boolean", required: false }),
    ],
    defaults: { path: ".", recursive: false },
    steps: [{
      op: "inf_opfs_list",
      params: { path: "${path}", recursive: "${recursive}" },
    }],
  },
  {
    id: "code.editors",
    title: "List Monaco editors",
    group: "code",
    summary: "Discover stable Monaco editor ids before reading or replacing whole values.",
    inputs: [],
    steps: [{ op: "inf_code_editor_list" }],
  },
  {
    id: "symbols.discover",
    title: "Discover builder symbols",
    group: "symbols",
    summary: "List bounded symbol metadata, builder-owned paths and current-page instance counts before any symbol write.",
    inputs: [],
    steps: [{ op: "inf_symbols_list" }],
    persistence: "Read-only through the builder project record layer.",
  },
  {
    id: "templates.discover",
    title: "Discover dynamic templates",
    group: "templates",
    summary: "List bounded dynamic template metadata without copying blob bodies into MCP output.",
    inputs: [],
    steps: [{ op: "inf_templates_list" }],
    persistence: "Read-only through projectData.dynamicTemplates.",
  },
  {
    id: "ui.discover",
    title: "Discover all stable UI surfaces",
    group: "ui",
    summary: "List panels, modals, dialogs, actions, and controls in one read-only pass.",
    inputs: [],
    steps: [
      { op: "inf_panel_list" },
      { op: "inf_modal_list" },
      { op: "inf_dialog_list" },
      { op: "inf_ui_action_list" },
    ],
  },
  {
    id: "ui.controls",
    title: "Read visible controls",
    group: "ui",
    summary: "Read the visible control list and hierarchy after opening the relevant surface.",
    inputs: [],
    steps: [
      { op: "inf_ui_control_list" },
      { op: "inf_ui_tree_read" },
    ],
  },
  {
    id: "ui.activeModal",
    title: "Identify active custom modal",
    group: "ui",
    summary: "Read the stable id, title, and command of the currently open custom modal.",
    inputs: [],
    steps: [{ op: "inf_modal_active_get" }],
  },

  // -------------------------------------------------------------------------
  // Builder config suites (config-first; generated CSS is never a write target)
  // -------------------------------------------------------------------------
  {
    id: "config.features",
    title: "List builder config features",
    group: "config",
    summary: "Read the config features MCP may validate/apply through the builder's own FEATURES save path.",
    inputs: [],
    steps: [{ op: "inf_builder_features" }],
  },
  {
    id: "config.feature.get",
    title: "Read one builder config feature",
    group: "config",
    summary: "Read current records/ids for one feature before validate or apply. Use the dedicated feature tools for writes.",
    inputs: [input("feature", { enum: ["theme", "font", "wp_query", "wp_condition", "interaction", "motion"] })],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "${feature}" } }],
  },
  {
    id: "config.font.catalog",
    title: "Search the builder font catalog",
    group: "config",
    summary: "Find exact Google Fonts families/variants through the builder catalog, never by guessing a family name.",
    inputs: [input("query")],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "font", query: "${query}" } }],
  },
  {
    id: "config.theme.get",
    title: "Read theme config",
    group: "config",
    summary: "Read normalized themes, variables, modes, and defaults before validating a theme change.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "theme" } }],
  },
  {
    id: "config.font.get",
    title: "Read installed fonts",
    group: "config",
    summary: "Read current font config before installing or removing fonts.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "font" } }],
  },
  {
    id: "config.wp_query.get",
    title: "Read WordPress query config",
    group: "config",
    summary: "Read saved WordPress queries and their real ids before changing the canvas or a query record.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "wp_query" } }],
  },
  {
    id: "config.wp_condition.get",
    title: "Read WordPress condition config",
    group: "config",
    summary: "Read saved conditions and operators before binding an Inf If element.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "wp_condition" } }],
  },
  {
    id: "config.interaction.get",
    title: "Read interaction config",
    group: "config",
    summary: "Read saved interactions and their target ids before creating or inspecting bindings.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "interaction" } }],
  },
  {
    id: "config.motion.get",
    title: "Read motion config",
    group: "config",
    summary: "Read saved GSAP motions and instances before creating or inspecting animations.",
    inputs: [],
    steps: [{ op: "inf_builder_feature_get", params: { feature: "motion" } }],
  },

  // -------------------------------------------------------------------------
  // Pages and editing suites
  // -------------------------------------------------------------------------
  modal("page.manager.open", "pagesManager", "Pages Manager"),
  modal("page.helmet.open", "pageHelmet", "Page Helmet"),
  modal("code.manager.open", "codeManager", "Code Manager"),
  modal("file.editor.open", "fileEditor", "File Editor"),
  modal("files.manager.open", "filesManager", "Files/Media Manager"),
  modal("library.installer.open", "libraryInstaller", "Library Installer"),
  modal("fonts.installer.open", "customFontInstaller", "Font Installer"),
  modal("settings.open", "settings", "Project Settings"),
  modal("deploy.open", "deploy", "Deploy Panel"),
  modal("symbols.open", "symbolsAndTemplates", "Symbols and Templates Manager"),
  modal("symbols.manager.open", "symbolsManager", "Symbols Manager"),
  modal("rest.models.open", "restApiModels", "REST API Models"),
  modal("symbol.code.open", "symbolCodeEditor", "Symbol Code Editor"),
  panel("theme.panel.open", "themesBuilder", "Themes Builder"),
  panel("layers.open", "layers", "Layers"),
  panel("styles.open", "styling", "Styles"),
  panel("traits.open", "traits", "Traits"),
  panel("commands.aside.open", "commands", "Directives/Commands"),
  panel("interactions.open", "interactions", "Interactions"),
  panel("motion.open", "motion", "GSAP Motion"),
  panel("animations.open", "animationsBuilder", "CSS Animations"),
  panel("wordpress.panel.open", "wordpress", "WordPress"),
  panel("wordpress.settings.open", "wordpress.wpSettings", "WordPress settings view"),
  panel("wordpress.queries.open", "wordpress.wpQueriesBuilder", "WordPress queries builder"),
  panel("wordpress.conditions.open", "wordpress.wpConditionsBuilder", "WordPress conditions builder"),
  panel("wordpress.snippets.open", "wordpress.wpCodeSnippetsBuilder", "WordPress code snippets builder"),
  panel("themes.builder.open", "themesBuilder.themesBuilder", "Themes builder view"),
  panel("ai.builder.view.open", "aiBuilder.aiBuilder", "AI builder view"),
  panel("console.view.open", "console.console", "Console view"),
  panel("ai.builder.open", "aiBuilder", "AI Builder"),
  panel("console.open", "console", "Console"),
  dialog("dialog.mcpServer", "mcpServer", "MCP Server"),
  dialog("dialog.license", "licenseActivation", "License Activation"),
  dialog("dialog.update", "update", "Update"),
  dialog("dialog.planLimit", "planLimit", "Plan Limit"),
  dialog("dialog.createSite", "createSite", "Create Site"),
  dialog("dialog.wpTokens", "wpTokensPicker", "WordPress Token Picker"),
  {
    id: "page.create",
    title: "Create a builder page",
    group: "page",
    summary: "Create editor/pages/<name>.html, css/<name>.css, and js/<name>.js through the builder convention.",
    inputs: [input("page")],
    steps: [{ op: "inf_editor_page_create", params: { page: "${page}" } }],
  },
  {
    id: "page.save",
    title: "Save the open page",
    group: "page",
    summary: "Store the currently open page through the builder's save path.",
    inputs: [],
    steps: [{ op: "inf_editor_page_save" }],
  },
  {
    id: "page.select",
    title: "Switch the open page",
    group: "page",
    summary: "Run the allowlisted select:page command after discovering a page id.",
    inputs: [input("pageId")],
    steps: [{ op: "inf_editor_command_run", params: { command: "select:page", options: { pageId: "${pageId}" } } }],
  },
  {
    id: "editor.select",
    title: "Select a canvas component",
    group: "editor",
    summary: "Select a stable component id on the live canvas.",
    inputs: [input("id")],
    steps: [{ op: "inf_editor_selection_set", params: { id: "${id}" } }],
  },
  {
    id: "editor.device",
    title: "Set the preview device",
    group: "editor",
    summary: "Switch between desktop, tablet, and mobile preview presets.",
    inputs: [input("device", { enum: ["desktop", "tablet", "mobile"] })],
    steps: [{ op: "inf_editor_device_set", params: { device: "${device}" } }],
  },
  {
    id: "editor.command",
    title: "Run an allowlisted editor command",
    group: "editor",
    summary: "Run one command from inf_editor_command_list; arbitrary command ids are rejected downstream.",
    inputs: [input("command")],
    steps: [{ op: "inf_editor_command_run", params: { command: "${command}" } }],
  },
  action("canvas.undo", "canvas.undo", "Canvas undo"),
  action("canvas.redo", "canvas.redo", "Canvas redo"),
  action("canvas.clear", "canvas.clear", "Canvas clear"),
  action("canvas.reload", "canvas.reload", "Canvas reload"),
  action("canvas.outline", "canvas.outline", "Canvas outline"),
  action("canvas.quickView", "canvas.quickView", "Canvas quick view"),
  action("canvas.runMotions", "canvas.runMotions", "Run all GSAP motions"),
  action("canvas.killMotions", "canvas.killMotions", "Kill all GSAP motions"),
  action("preview.toggle", "header.previewMode", "Preview mode"),
  action("frontend.open", "header.showInFrontend", "Show in frontend", "external"),
  action("project.share", "header.share", "Share project", "external"),
  action("project.export", "header.export", "Export project", "external"),
  action("project.save", "header.save", "Save project"),
  action("blocks.open", "header.addBlocks", "Add Blocks"),
  action("workspace.back", "nav.outToProjects", "Back to workspace"),
  {
    id: "modal.close",
    title: "Close the active editor modal",
    group: "ui",
    summary: "Close the active custom modal through the stable close operation.",
    inputs: [],
    steps: [{ op: "inf_modal_close" }],
  },
  {
    id: "dialog.close",
    title: "Close an app dialog",
    group: "ui",
    summary: "Close an allowlisted app-level dialog.",
    inputs: [input("dialog")],
    steps: [{ op: "inf_dialog_close", params: { dialog: "${dialog}" } }],
  },
  {
    id: "build.page",
    title: "Build the current page",
    group: "build",
    summary: "Build generated page output from authoritative builder source without editing generated files.",
    inputs: [],
    steps: [{ op: "inf_build_page" }],
  },
  {
    id: "app.reload",
    title: "Reload Studio",
    group: "app",
    summary: "Reload the renderer after the MCP result is delivered; verify state with editor.inspect afterward.",
    inputs: [],
    steps: [{ op: "inf_app_reload" }],
  },
];

// Every stable header/canvas/nav action is exposed one-by-one. These generated
// suites never invent an id: the ids come from the same manifest that drives
// the renderer bridge.
for (const { id, label, risk } of editorCapabilities.uiActions) {
  BASE_SUITES.push(
    action(
      `ui.${id}`,
      id,
      label,
      risk === "external" ? "external" : "write",
    ),
  );
}

export const BUILDER_SUITES = Object.freeze(BASE_SUITES);

const BY_ID = new Map(BUILDER_SUITES.map((suite) => [suite.id, suite]));

const PERSISTENCE_BY_GROUP = {
  config: "builder config via FEATURES validators/appliers; generated CSS is rebuilt by the builder",
  editor: "live GrapesJS editor state; persist through the builder store/save path",
  page: "open page via canvas; non-open editor/pages/<page>.html and css/<page>.css/js/<page>.js via dedicated page tools, plus IDB/WP page record; shared CSS/JS uses registered libs/",
  project: "Workspace IDB project row and OPFS project tree",
  code: "Monaco editor model; use the owning builder save path for persistence",
  build: "generated page output only; generated files are never edit targets",
  ui: "Recoil/app UI state only; no source or integration write",
  dialog: "Recoil/app dialog state only; no source or integration write",
  modal: "Recoil custom-modal state only; no source or integration write",
  panel: "Recoil panel/route state only; no source or integration write",
  action: "stable builder action; external actions may have their own app-side effect",
  app: "renderer lifecycle only",
};

export function suitePersistence(suite) {
  return PERSISTENCE_BY_GROUP[suite.group] || "builder-owned state";
}

export function listBuilderSuites() {
  return BUILDER_SUITES.map((suite) => ({
    id: suite.id,
    title: suite.title,
    group: suite.group,
    risk: suiteRisk(suite),
    persistence: suitePersistence(suite),
    summary: suite.summary,
    steps: suite.steps.length,
    inputs: suite.inputs.map((item) => ({ ...item })),
  }));
}

export function getBuilderSuite(value) {
  const id = String(value ?? "");
  const suite = BY_ID.get(id);
  if (!suite) {
    throw new Error(
      `Unknown builder suite "${id}". Call inf_builder_suites for valid ids.`,
    );
  }
  return suite;
}

export function suiteRisk(suite) {
  if (LIVE_SUITES.has(suite.id) || suite.risk === "live") return "live";
  if (suite.risk === "external") return "external";
  if (suite.risk === "read") return "read";
  if (suite.steps.some((step) => MUTATING_EDITOR_TOOLS.has(step.op) || MUTATING_DOMAIN_TOOLS.has(step.op))) {
    return "write";
  }
  return "read";
}

export function suiteStepOps(suite) {
  return suite.steps.map((step) => step.op);
}

const SUITE_OP_SET = new Set([
  ...Object.keys(editorCapabilities.ops),
  ...Object.values(editorCapabilities.ops),
  ...MUTATING_DOMAIN_TOOLS,
  "inf_builder_status",
  "inf_builder_features",
  "inf_builder_feature_get",
  "inf_builder_feature_validate",
  "inf_builder_feature_apply",
  "inf_integrations",
  "inf_local_projects",
  "inf_capture_screenshot",
  "inf_editor_get_page",
  "inf_editor_get_selection",
  "inf_editor_propose_changes",
  "inf_editor_apply_changes",
  "inf_page_architecture_get",
  "inf_page_architecture_apply",
  "inf_page_helmet_get",
  "inf_page_helmet_set",
  "inf_project_settings_get",
  "inf_project_settings_patch",
  "inf_project_recoveries",
  "inf_project_get_state",
  "inf_project_export",
  "inf_project_load",
  "inf_opfs_list",
  "inf_opfs_read",
  "inf_opfs_write",
  "inf_opfs_delete",
  "inf_page_assets_write",
  "inf_libraries_list",
  "inf_library_install",
  "inf_build_page",
  "inf_code_editor_list",
  "inf_code_editor_set",
]);

const SECRET_INPUT_NAME = /pass|password|secret|token|authorization|api[_-]?key|cookie|nonce|wp_meta/i;
const SUITE_INPUT_REF = /^\$\{([A-Za-z][A-Za-z0-9_]*)\}$/;

export function validateSuiteCatalog() {
  const ids = new Set();
  for (const suite of BUILDER_SUITES) {
    if (ids.has(suite.id)) throw new Error(`Duplicate builder suite id: ${suite.id}`);
    ids.add(suite.id);
    if (!suite.title || !suite.summary || !Array.isArray(suite.steps) || !suite.steps.length) {
      throw new Error(`Incomplete builder suite: ${suite.id}`);
    }
    const declared = new Set(suite.inputs.map((item) => item.name));
    for (const item of suite.inputs) {
      if (SECRET_INPUT_NAME.test(item.name)) {
        throw new Error(`Secret-like suite input is forbidden: ${suite.id}.${item.name}`);
      }
    }
    for (const step of suite.steps) {
      if (!SUITE_OP_SET.has(step.op)) {
        throw new Error(`Unknown renderer op in suite ${suite.id}: ${step.op}`);
      }
      const refs = JSON.stringify(step.params ?? {}).match(/\$\{[A-Za-z][A-Za-z0-9_]*\}/g) || [];
      for (const ref of refs) {
        const name = ref.slice(2, -1);
        if (!declared.has(name)) {
          throw new Error(`Undeclared suite input ${name} in ${suite.id}.`);
        }
      }
    }
  }
  return BUILDER_SUITES.length;
}

export function builderSuitesDoc() {
  const rows = listBuilderSuites().map((suite) => {
    const inputs = suite.inputs.length
      ? suite.inputs.map((item) => `${item.name}${item.required ? "" : "?"}`).join(", ")
      : "—";
    return `| \`${suite.id}\` | ${suite.group} | ${suite.risk} | ${suite.title} | ${inputs} | ${suite.steps} | ${suite.persistence} |`;
  });
  return `# Infinitely builder feature suite table

Use \`inf_builder_suites\` to list this table at runtime and \`inf_builder_suite_run\`
to execute one suite. A suite is a named, validated workflow built only from
already-allowlisted renderer operations. It never introduces selectors, scripts,
raw command strings, or new bridge endpoints.

Risk: \`read\` needs no approval; \`write\` needs \`confirm:true\`; \`external\` and
\`live\` need \`confirm:true\` plus fresh \`liveApproval:"PUBLISH NOW"\`. Use
\`dryRun:true\` to see the exact resolved steps before any renderer call.

| Suite id | Group | Risk | Builder feature | Inputs | Steps | How the builder persists it |
| --- | --- | --- | --- | --- | ---: | --- |
${rows.join("\n")}

Surfaces with no safe typed path are listed in \`infinitely://builder/gaps\`.
Do not fake them with selectors, scripts, generated files, or raw commands.
`.trim();
}

// Audited surfaces that cannot be safely automated by the current suite layer.
// They are published explicitly so agents report a real gap instead of driving
// unstable DOM ids or hand-writing builder-owned output.
export const BUILDER_GAPS = Object.freeze([
  {
    id: "component.toolbar",
    surface: "Custom component toolbars: clone, title, icon, PV mount/unmount, symbol code, per-component GSAP run/kill, symbol/template creation.",
    today: "inf_component_toolbar_run exposes fixed tool ids through the renderer's registered-command allowlist, and generated toolbar <li> items now carry matching data-mcp-control ids.",
    needed: "Add any newly registered toolbar command to both the fixed allowlist and MCP_TOOLBAR_CONTROL_IDS; no arbitrary command names or label-derived ids.",
    gate: "confirm:true for clone/mount/unmount/symbol edits; runtime run/kill stays policy-gated; no liveApproval.",
    sources: "src/plugins/tools/*Tool.jsx, src/helpers/functions.jsx, mcp/src/editor-capabilities.json",
  },
  {
    id: "traits.commands",
    surface: "Traits aside and Commands/directives aside, including callback, media, custom traits and v-for/v-if directive editors.",
    today: "inf_traits_get/set plus inf_directives_catalog/validate/set use builder trait models and the fixed directive catalog; generic canvas attributes still reject v-*, @ and :. TraitsAside now emits stable ids for trait inputs, selects, switches, add-property entries, category toggles and attributes.",
    needed: "Add stable ids to the remaining directive editor controls in Commands.jsx; linked-symbol instance propagation still needs a typed instance tool.",
    gate: "confirm:true; directive changes affect runtime petite-vue and linked symbols; no liveApproval for local edits.",
    sources: "src/components/Editor/TraitsAside.jsx, src/components/Editor/Commands.jsx, src/constants/cmds.js, src/ai/canvas.js",
  },
  {
    id: "layers.blocks",
    surface: "Layers tree reorder/nest/selectable and Add Blocks search/drag/insert.",
    today: "inf_layers_tree/move/selectable and inf_blocks_list/search/insert use GrapesJS layer/block records with normalized stable ids.",
    needed: "Emit explicit data-mcp-control ids on block cards and layer switch buttons; WordPress-backed block reloads need a typed refresh tool.",
    gate: "confirm:true for tree/insert changes; WP-backed block reloads follow the WordPress gateway gates.",
    sources: "src/components/Editor/Protos/Layers.jsx, src/components/Editor/Protos/Layer.jsx, src/components/Editor/Blocks.jsx",
  },
  {
    id: "symbols.templates",
    surface: "Symbols and templates managers, creation, code editing, delete/unlink and instance updates.",
    today: "inf_symbols_list/create/update/insert/delete and inf_templates_list/create/delete use the builder's own store, worker and WordPress routes; symbol source code still uses inf_code_editor_get/set/save with the symbolCodeEditor owner.",
    needed: "Live verification of symbol/template writes on a WordPress project, explicit data-mcp-control ids on manager cards, and a typed template-to-command insertion path (dynamicTemplateId) if agents need to apply templates inside WP command params.",
    gate: "dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW' for all writes; deleteAllSymbolsById keeps native unlink/delete intent, and generated assets stay builder-owned.",
    sources: "src/desktop/mcpSymbols.js, src/components/Editor/Modals/ReusableSympol.jsx, src/components/Editor/Modals/DynamicTemplatesCreator.jsx, src/components/Editor/Protos/SymbolsAndTemplatesHandler.jsx",
  },
  {
    id: "keyframes",
    surface: "Animation builder CSS keyframe records and iframe save lifecycle.",
    today: "inf_keyframes_get/validate/apply/delete use the builder's css-module record shape and keyframesGetterWorker commands; animations.open and Monaco source tools remain available for inspection. The animation builder has no Monaco owner, so codeEditor save hooks do not apply to keyframe steps.",
    needed: "Live verification that update/delete propagation matches the on-canvas save flow for global and WordPress CSS destinations; emit data-mcp-control ids on the animation builder step buttons if direct UI driving is needed.",
    gate: "dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW' for apply/delete because the builder worker may sync CSS to WordPress; builder-managed CSS is never hand-written via OPFS.",
    sources: "src/desktop/mcpKeyframes.js, src/components/Editor/AnimationsBuilder.jsx, src/components/Editor/Iframe.jsx",
  },
  {
    id: "interactions.motion.lifecycle",
    surface: "Interaction and motion update/delete/copy/clone/instance/controller actions.",
    today: "inf_builder_feature_validate/apply now expose typed create, update, delete, clone/copy, instance and unlink_instance operations for interactions and motions; records include stable main/event/instance ids, and panel open plus run/kill suites remain available.",
    needed: "Live verification of clone/instance propagation on a WordPress project and explicit data-mcp-control ids on remaining panel controls; no selector-driven writes are exposed.",
    gate: "dryRun:false then confirm:true plus fresh liveApproval:'PUBLISH NOW' for every lifecycle write because builder saves may sync live WordPress config.",
    sources: "src/ai/features.js, src/ai/env.js, src/components/Editor/Interactions.jsx, src/components/Editor/Protos/Motion.jsx",
  },
  {
    id: "styles.selector.bookkeeping",
    surface: "Selector, media condition and infcls-* class bookkeeping in the Styles builder.",
    today: "inf_styles_rule_get/set/remove use CssComposer with a discovered inf-class-name selector, media arguments and safe CSS values; StyleAside now emits stable ids for every CSS property input, select, color, direction, choice, function and multi-value control. Raw CSS proposal still bypasses that bookkeeping.",
    needed: "Add a typed first-style tool that creates the infcls-* class and inf-class-name attribute exactly like useSetClassForCurrentEl; live verification of the class bookkeeping is still pending.",
    gate: "confirm:true for style writes; theme/font generated CSS remains config-only.",
    sources: "src/components/Editor/StyleAside.jsx, src/hooks/useSetclassForCurrentEl.jsx, src/ai/canvas.js",
  },
  {
    id: "console.device.zoom",
    surface: "Console log read/filter/clear, custom device width/height/media condition, and absolute zoom.",
    today: "inf_console_read/clear, inf_editor_device_custom_set and inf_editor_zoom_set are registered over a bounded console mirror and DeviceManager/zoom APIs. Console filters, clear and auto-scroll now carry stable data-mcp-control ids.",
    needed: "Verify DeviceManager add/remove against the installed GrapesJS build and emit stable ids on the remaining header device controls.",
    gate: "Reads need no approval; clears/sets need confirm:true; no liveApproval.",
    sources: "src/components/Editor/Console.jsx, src/components/Editor/EditorHeader.jsx, src/desktop/mcpRendererBridge.js",
  },
  {
    id: "code.editor.persistence",
    surface: "Full Monaco value read and persistence through the owning modal save path.",
    today: "inf_code_editor_get/list/set/save cover full reads and modal-owned saves for codeManager, fileEditor, symbolCodeEditor and the REST API response editor.",
    needed: "Live verification of the symbol save path on a WordPress project; no raw file or OPFS write is exposed for these owners.",
    gate: "confirm:true for writes plus fresh liveApproval:'PUBLISH NOW' for save because owning modals may persist to live WordPress; whole-value overwrite must follow a fresh read.",
    sources: "src/desktop/mcpCodeEditorRegistry.js, src/components/Editor/Modals/CodeManagerSharedModal.jsx, src/components/Editor/Modals/FileEditorModal.jsx, src/components/Editor/Modals/SymbolCodeEditor.jsx, src/components/Editor/Modals/RestAPIModels.jsx",
  },
  {
    id: "helmet.extended.fields",
    surface: "Page helmet logo/icon, WP template, preview_post_id and inf_meta_disable_theme_style fields.",
    today: "inf_page_helmet_get/set cover local text fields and guarded customMetaTags; inf_wp_helmet_get/publish add a typed live helmet/get and helmet/update path with the same customMetaTags guard, stringified helmet payload, dry-run and fresh liveApproval. Binary uploads are not accepted.",
    needed: "Verify the helmet publish path against a live WordPress site; binary logo/icon uploads remain builder UI only.",
    gate: "confirm:true for local fields; live WP publish needs liveApproval:'PUBLISH NOW'.",
    sources: "src/components/Editor/Modals/PageHelmetModal.jsx, src/desktop/mcpRendererBridge.js",
  },
  {
    id: "stable.dom.ids",
    surface: "Remaining block cards, header device controls and directive editor controls.",
    today: "Fixed scopes and explicit ids now cover custom modals, symbol/template creators and managers, dynamic templates, toolbar items, Pages Manager, PagesSelector, Page Helmet, WP Select/Create, WP token picker, Console, TraitsAside and StyleAside; mcp/test/stable-dom.mjs guards them and parses every touched JSX file. Trait, CSS property, Monaco and token-field workflows use stable metadata-derived ids. Page switching uses one page-switch load flag, skips the duplicate save dialog, dedupes loading warnings, and bounds every storeEnd wait so OK cannot leave an infinite loader.",
    needed: "Emit explicit data-mcp-control ids on the remaining block cards, header device controls and Commands.jsx directive editors; never invent selectors from markup or change scope with visible titles.",
    gate: "No new MCP gate; this is an app-source stability fix.",
    sources: "src/components/Editor/**, src/plugins/tools/**, src/helpers/functions.jsx, mcp/test/stable-dom.mjs",
  },
  {
    id: "wp.tokens",
    surface: "WordPress token picker: get-tokens groups, {{key}} insertion, inf-tokens-container and inf-tokens-ignore rules.",
    today: "inf_wp_tokens_get reads redacted token groups with plugin-exact query params; vars are scope-variable objects or a bounded JSON string and ssr_url variables are refused. dialog.wpTokens opens the picker. Stable wpTokenPicker.token.* ids and inf_ui_control_run with action fillToken insert a bounded {{key}} into a discovered field, preserve caret/native input events, refuse inf-tokens-ignore and reject fields outside inf-tokens-container.",
    needed: "Live verification of token insertion on a WordPress project; token keys must remain public names, never secret values.",
    gate: "Token reads ungated but redacted; insertion/edit confirm:true; live-value execution follows live gates.",
    sources: "src/components/Protos/TokenPicker.jsx, src/components/Protos/wordpress/WpTokenPickers.jsx, mcp/src/tools.js",
  },
  {
    id: "wp.traits",
    surface: "WordPress traits: Inf Query, Inf For, Inf SSR, Inf Pagination and Inf If bindings.",
    today: "inf_traits_get/set and inf_directives_catalog/validate/set use trait models and the fixed directive catalog; generic canvas attributes still reject directive forms.",
    needed: "Typed Inf Query/For/SSR/Pagination/If validators with query/condition reference validation and SSR secret redaction; linked-symbol instance propagation remains separate.",
    gate: "confirm:true for local edits; executing live write endpoints additionally needs liveApproval:'PUBLISH NOW'.",
    sources: "src/components/Editor/TraitsAside.jsx, src/ai/canvas.js, public/docs/builder/infinitely.md",
  },
  {
    id: "wp.media",
    surface: "WordPress media upload and media library CRUD: upload/prepare, multipart media/upload, upload/restore, media/get-all-files, slug/content/delete routes.",
    today: "inf_wp_media_list/get/update/delete plus inf_wp_media_upload use fixed endpoints and the builder's exact prepare -> multipart -> restore flow; generic inf_wp_request still denies multipart routes. inf_wp_media_upload alone does not persist libraries: use libraryInstaller -> LibraryUploader -> JsLibrary.executeInstall -> wp_upload_file -> db.projects.update -> wp_update_option('inf_config').",
    needed: "Verify the deployed plugin's permission callbacks and response schema; stable control ids on Media Manager are still app-source work.",
    gate: "confirm:true plus liveApproval:'PUBLISH NOW' for uploads and media mutations; base64 bytes, auth headers and URLs are redacted.",
    sources: "src/Apps/wordpress/functions.jsx, src/components/Editor/Modals/MediaManagerModel.jsx, mcp/src/wp-gateway.js",
  },
  {
    id: "wp.rest.models",
    surface: "REST API Models modal and Monaco response editor; models can hold arbitrary URLs, headers, bodies and secrets.",
    today: "inf_rest_model_list/get/create/update/delete/response_clear save bounded, redacted records through the builder project store; the builder's own Refresh control is still the fetch path.",
    needed: "A gateway-backed refresh that clears only the selected response and enforces URL/credential policy; MCP deliberately does not perform arbitrary external fetches.",
    gate: "Model edits need dryRun:false and confirm:true; any future external fetch additionally needs liveApproval:'PUBLISH NOW'.",
    sources: "src/components/Editor/Modals/RestAPIModels.jsx, src/desktop/mcpCodeEditorRegistry.js, mcp/src/wp-gateway.js",
  },
  {
    id: "wp.pages.lifecycle",
    surface: "WordPress Select/Create/Pages Manager lifecycle: select existing post/template, create post/template, export/import JSON, delete, publish-by-default.",
    today: "inf_wp_pages_list/create/delete/select/export/import are typed with fixed endpoints, plugin-exact stringified post/meta/ids payloads, local search/post_type filtering, string postId normalization, dry-run and approval gates. select uses only discovered stable pagesSelector ids and needs confirm:true, not live approval.",
    needed: "Live verification of insert-posts/delete-posts and page switching on a WordPress project remains outstanding; PagesSelector page options and Pages Manager delete/settings/export actions already use stable ids, list-card selection itself is still UI-only, and the MCP/UI page-switch loader path has source-level regression checks but has not been reloaded into a running app in this batch.",
    gate: "Reads ungated or confirm:true for UI state; insert/delete/publish confirm:true plus liveApproval:'PUBLISH NOW'.",
    sources: "src/views/WpSelect.jsx, src/views/WpCreate.jsx, src/components/Editor/Modals/PagesManager.jsx",
  },
  {
    id: "wp.settings",
    surface: "WordPress settings builder: grouped core settings, permalink/category/tag bases, image sizes, reading and discussion options.",
    today: "inf_wp_settings_get/update use a fixed key whitelist, reject url and credential keys, wrap updates in the plugin's required nested settings param, and return redacted dry-run plans.",
    needed: "Add a before/after diff view and stable ids for grouped setting controls; live verification against the deployed plugin is still required.",
    gate: "Update confirm:true plus liveApproval:'PUBLISH NOW'.",
    sources: "src/components/Protos/wordpress/WpSettings.jsx, mcp/src/tools.js",
  },
  {
    id: "wp.global.regenerate",
    surface: "Builder-owned global CSS/JS regeneration: inf-all-* scripts, css/inf-all-styles.css, css/fonts.css, css/infinitely-themes.css, global files and local.js.",
    today: "inf_wp_global_regenerate calls the builder's wp_update_main_global_files worker path with dry-run, confirm and live approval; generated paths are rejected by write guards.",
    needed: "Verify the regenerated config and uploaded file list on a live WordPress project; no raw OPFS write path is exposed.",
    gate: "confirm:true plus liveApproval:'PUBLISH NOW'; redact paths and config values.",
    sources: "src/ai/env.js, src/ai/features.js, mcp/src/editor-paths.js",
  },
  {
    id: "wp.plugin.snippets.security",
    surface: "Bundled plugin 1.3.0/1.3.1 snippet implementation versus hardened target docs: /snippets/nonce, /snippets/validate, /snippets/catalog, token_get_all, arbitrary hooks, eval().",
    today: "MCP dedicated snippet tools implement the hardened target and deny generic REST snippet routes; the deployed plugin cannot be trusted from the bundled zip.",
    needed: "Harden and deploy the WordPress plugin; verify routes/catalog on the live site. This is not an MCP tool workaround.",
    gate: "Dedicated snippet writes/execution confirm:true plus liveApproval:'PUBLISH NOW'; live plugin deployment requires the same fresh approval.",
    sources: "wordpress-plugin/infinitely-1.3.1.zip, public/docs/builder/wordpress-code-snippets.md, mcp/src/wp-gateway.js",
  },
  {
    id: "wp.woocommerce.cart",
    surface: "WooCommerce cart REST routes: cart, cart/add, cart/{cart_item_key}.",
    today: "inf_wp_cart_get/add/remove are typed with fixed endpoints, dry-run, confirm and live approval gates. The bundled plugin's cart permission callback requires a valid X-WP-Nonce rather than only Application Password auth.",
    needed: "Provide a builder-owned nonce path or verify against a site where wpApiSettings.nonce is available; until then treat the cart tools as unproven against plugin 1.3.1. Keep discovery-only REST for any additional cart route.",
    gate: "confirm:true plus liveApproval:'PUBLISH NOW' for cart mutations; redact all responses.",
    sources: "wordpress-plugin/infinitely-1.3.1.zip, mcp/src/tools.js, mcp/src/wp-gateway.js",
  },
]);

export function validateGapCatalog() {
  const ids = new Set();
  for (const gap of BUILDER_GAPS) {
    if (ids.has(gap.id)) throw new Error(`Duplicate builder gap id: ${gap.id}`);
    ids.add(gap.id);
    if (!gap.surface || !gap.today || !gap.needed || !gap.gate || !gap.sources) {
      throw new Error(`Incomplete builder gap: ${gap.id}`);
    }
  }
  return BUILDER_GAPS.length;
}

export function builderGapsDoc() {
  const rows = BUILDER_GAPS.map((gap) =>
    `| \`${gap.id}\` | ${gap.surface} | ${gap.today} | ${gap.needed} | ${gap.gate} | ${gap.sources} |`,
  );
  return `# Infinitely builder coverage gaps

These surfaces were audited but have no safe typed MCP execution path yet. Open
suites may reveal the surface; they do not prove the feature was changed. Do not
use CSS selectors, scripts, raw unallowlisted commands, or generated-file writes
to work around a row below. Report the gap and use the named need as the next
dedicated tool to build.

| Gap id | Surface | Safe MCP today | Needed dedicated tool or source fix | Gate | Sources |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}
`.trim();
}

const PLACEHOLDER = /\$\{([A-Za-z][A-Za-z0-9_]*)\}/g;

export function validateSuiteInputs(suite, supplied = {}) {
  const values = supplied && typeof supplied === "object" && !Array.isArray(supplied) ? supplied : {};
  if (Object.keys(values).length > 20) throw new Error("Too many suite inputs (max 20).");
  const declared = new Map(suite.inputs.map((item) => [item.name, item]));
  const output = suite.defaults && typeof suite.defaults === "object" && !Array.isArray(suite.defaults)
    ? { ...suite.defaults }
    : {};

  for (const [key, value] of Object.entries(values)) {
    if (!declared.has(key)) throw new Error(`Unknown input "${key}" for suite "${suite.id}".`);
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      throw new Error(`Input "${key}" must be a string, number, or boolean.`);
    }
    if (typeof value === "string" && value.length > 2000) {
      throw new Error(`Input "${key}" is too long (max 2000 characters).`);
    }
    if (/\u0000/.test(String(value))) throw new Error(`Input "${key}" contains an invalid character.`);
    output[key] = value;
  }

  for (const spec of suite.inputs) {
    if (spec.required && !Object.prototype.hasOwnProperty.call(output, spec.name)) {
      throw new Error(`Missing required input "${spec.name}" for suite "${suite.id}".`);
    }
    if (!Object.prototype.hasOwnProperty.call(output, spec.name)) continue;
    const value = output[spec.name];
    if (spec.type === "number" && typeof value !== "number") {
      throw new Error(`Input "${spec.name}" must be a number.`);
    }
    if (spec.type === "boolean" && typeof value !== "boolean") {
      throw new Error(`Input "${spec.name}" must be a boolean.`);
    }
    if (spec.type === "string" && typeof value !== "string") {
      throw new Error(`Input "${spec.name}" must be a string.`);
    }
    if (spec.enum && !spec.enum.includes(String(value))) {
      throw new Error(`Input "${spec.name}" must be one of: ${spec.enum.join(", ")}.`);
    }
  }
  return output;
}

function missingOptionalPlaceholder(value, inputs, suite) {
  if (typeof value !== "string") return false;
  const match = value.match(SUITE_INPUT_REF);
  if (!match || Object.prototype.hasOwnProperty.call(inputs, match[1])) return false;
  return Boolean(suite?.inputs?.some((item) => item.name === match[1] && item.required === false));
}

export function resolveSuiteParams(params, inputs, suite) {
  if (params == null) return {};
  const resolve = (value) => {
    if (typeof value === "string") {
      return value.replace(PLACEHOLDER, (match, key) => {
        if (!Object.prototype.hasOwnProperty.call(inputs, key)) {
          throw new Error(`Suite input "${key}" was not supplied.`);
        }
        return String(inputs[key]);
      });
    }
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([, item]) => !missingOptionalPlaceholder(item, inputs, suite))
          .map(([key, item]) => [key, resolve(item)]),
      );
    }
    return value;
  };
  return resolve(params);
}
