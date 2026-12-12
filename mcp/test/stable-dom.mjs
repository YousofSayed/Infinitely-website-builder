// Regression guard for explicit MCP control ids in builder-owned UI source.
// These ids are part of the stable control contract; they must not depend on
// visible labels, React useId(), array indexes, or generated record ids.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const requireFromRepo = createRequire(path.join(repo, "package.json"));

const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const expectAll = (relative, needles) => {
  const text = source(relative);
  for (const needle of needles) {
    assert.ok(text.includes(needle), `${relative} is missing stable id: ${needle}`);
  }
  return text;
};

// Custom modal scopes come from stable metadata, never from visible copy.
const customModals = expectAll("src/components/Editor/CustomModals.jsx", [
  'data-mcp-control="modal.close"',
  'modalData?.mcpId',
  'modalData?.id',
  'modalData?.modalId',
  'modalData?.name',
]);
assert.match(
  customModals,
  /const candidates = \[[\s\S]*?modalData\?\.mcpId[\s\S]*?modalData\?\.id[\s\S]*?modalData\?\.modalId[\s\S]*?modalData\?\.name[\s\S]*?\]/,
  "Modal scope candidates must be stable metadata.",
);
assert.doesNotMatch(customModals, /modalData\?\.title/, "Modal scope must not use a visible title.");

const modalMeta = source("src/plugins/cutomModal.jsx");
for (const id of [
  "filesManager",
  "pagesManager",
  "symbolCodeEditor",
  "libraryInstaller",
  "restApiModels",
  "customFontInstaller",
  "settings",
  "deploy",
  "pageHelmet",
  "codeManager",
  "fileEditor",
  "symbolsAndTemplates",
  "symbolsManager",
]) {
  assert.ok(modalMeta.includes(`id: "${id}"`), `Missing stable modal id: ${id}`);
}

// Creator modals are opened directly, so they carry their own stable ids.
expectAll("src/plugins/tools/createSymbolTool.jsx", ['mcpId: "symbolCreator"']);
expectAll("src/plugins/tools/createReusableCmpTool.jsx", ['mcpId: "templateCreator"']);
expectAll("src/plugins/tools/createDynamicTemplate.jsx", ['mcpId: "dynamicTemplateCreator"']);

expectAll("src/components/Editor/Modals/ReusableSympol.jsx", [
  'data-mcp-control="symbolCreator.name"',
  'data-mcp-control="symbolCreator.category"',
  'data-mcp-control="symbolCreator.save"',
]);
expectAll("src/components/Editor/Modals/ReusableCmb.jsx", [
  'data-mcp-control="templateCreator.name"',
  'data-mcp-control="templateCreator.save"',
]);
expectAll("src/components/Editor/Modals/DynamicTemplatesCreator.jsx", [
  'data-mcp-control="dynamicTemplateCreator.name"',
  'data-mcp-control="dynamicTemplateCreator.create"',
]);

// Record ids are sanitized from stable record keys, not from visible labels.
const symbolManager = expectAll("src/components/Editor/Protos/SymbolsAndTemplatesHandler.jsx", [
  'const mcpPrefix = type === "symbol" ? "symbolsManager" : "templatesManager";',
  'data-mcp-control={`${mcpPrefix}.search`}',
  'data-mcp-control={`${mcpPrefix}.deleteAll`}',
  'data-mcp-control={`${mcpPrefix}.exportAll`}',
  'data-mcp-control={`${mcpPrefix}.item.${mcpItemId(symbol)}.delete`}',
  'data-mcp-control={`${mcpPrefix}.item.${mcpItemId(symbol)}.export`}',
]);
assert.match(symbolManager, /getSymbolIdHandler\(symbol\)\?\.symbol_id/, "Symbol item ids must use stable record ids.");

expectAll("src/components/Editor/Modals/DynamicTemplatesManager.jsx", [
  'data-mcp-control="dynamicTemplatesManager.search"',
  'data-mcp-control="dynamicTemplatesManager.deleteAll"',
  'data-mcp-control="dynamicTemplatesManager.import"',
  'data-mcp-control="dynamicTemplatesManager.exportAll"',
  'data-mcp-control="dynamicTemplatesManager.importInput"',
  'data-mcp-control={`dynamicTemplatesManager.item.${mcpTemplateId(dm)}.edit`}',
  'data-mcp-control={`dynamicTemplatesManager.item.${mcpTemplateId(dm)}.delete`}',
  'data-mcp-control={`dynamicTemplatesManager.item.${mcpTemplateId(dm)}.export`}',
]);

// Pages, WordPress creation/selection, helmet, tokens, and toolbar controls.
expectAll("src/components/Editor/Modals/PagesManager.jsx", [
  'const mcpPageId = (page) =>',
  '"data-mcp-control": "pagesManager.search"',
  'data-mcp-control="pagesManager.createName"',
  'data-mcp-control="pagesManager.create"',
  'data-mcp-control="pagesManager.import"',
  'data-mcp-control="pagesManager.importInput"',
  'data-mcp-control={`pagesManager.page.${mcpPageId(page)}.delete`}',
  'data-mcp-control={`pagesManager.page.${mcpPageId(page)}.settings`}',
  'data-mcp-control={`pagesManager.page.${mcpPageId(page)}.export`}',
]);

expectAll("src/components/Editor/Modals/PageHelmetModal.jsx", [
  "pageHelmet.backToPages",
  "pageHelmet.title",
  "pageHelmet.author",
  "pageHelmet.siteIcon",
  "pageHelmet.siteIconInput",
  "pageHelmet.description",
  "pageHelmet.keywords",
  "pageHelmet.template",
  "pageHelmet.previewPostId",
  "pageHelmet.disableThemeStyle",
  "pageHelmet.customMetaTags",
  '"data-mcp-editor": "pageHelmet.customMetaTags"',
  "pageHelmet.save",
]);

expectAll("src/views/wordpress/WpSelect.jsx", [
  "wpSelect.template",
  "wpSelect.editTemplate",
  "wpSelect.createTemplate",
  "wpSelect.postType",
  "wpSelect.post",
  "wpSelect.editPost",
]);
expectAll("src/views/wordpress/WpCreate.jsx", [
  "wpCreate.postType",
  "wpCreate.template",
  "wpCreate.pageName",
  "wpCreate.createPost",
  "wpCreate.templateName",
  "wpCreate.createTemplate",
  "wpCreate.workspace",
  "wpCreate.select",
  "wpCreate.mode.",
]);
expectAll("src/components/Protos/TokenPicker.jsx", [
  'data-mcp-scope="tokenPicker"',
  'data-mcp-control="tokenPicker.header"',
  'data-mcp-control={`wpTokenPicker.token.${stableTokenKey}`}',
  'data-mcp-option=""',
  'data-mcp-value={tokenKey}',
  'data-mcp-label={tokenKey}',
]);

expectAll("src/components/Editor/Console.jsx", [
  'data-mcp-scope="console"',
  'data-mcp-control="console.filter.source.all"',
  'data-mcp-control="console.filter.source.editor"',
  'data-mcp-control="console.filter.source.preview"',
  'data-mcp-control="console.filter.level"',
  'data-mcp-control="console.clear"',
  'data-mcp-control="console.autoScroll"',
]);

expectAll("src/components/Editor/PagesSelector.jsx", [
  "const mcpPageOptionId = (item) =>",
  'data-mcp-control="pagesSelector.select"',
  "mcpOptionId={mcpPageOptionId}",
]);
expectAll("src/components/Editor/Protos/Select.jsx", [
  "mcpOptionId,",
  "mcpOptionId={mcpOptionId}",
]);
expectAll("src/components/Editor/Protos/Menu.jsx", [
  "mcpOptionId,",
  "data-mcp-control={explicitOptionId || undefined}",
]);

expectAll("src/components/Protos/AccordionItem.jsx", [
  "mcpControlId,",
  "mcpControlId={mcpControlId}",
]);
expectAll("src/components/Protos/DetailsNormal.jsx", [
  "mcpControlId,",
  "data-mcp-control={mcpControlId}",
]);

expectAll("src/components/Editor/TraitsAside.jsx", [
  'data-mcp-scope="traits"',
  'mcpControlId="traits.category.typeContent"',
  'mcpControlId="traits.category.props"',
  'mcpControlId="traits.category.traits"',
  'mcpControlId="traits.category.attributes"',
  'data-mcp-control="traits.typeContent.html"',
  'data-mcp-control="traits.typeContent.javascript"',
  'data-mcp-control="traits.typeContent.code"',
  '"data-mcp-editor": "traits.typeContent"',
  "data-mcp-control={`${traitId}.input`}",
  "data-mcp-control={`${traitId}.select`}",
  "data-mcp-control={`${traitId}.code`}",
  "data-mcp-control={`${traitId}.switch`}",
  "data-mcp-control={`traits.attribute.${mcpStableKey(key)}.input`}",
  'data-mcp-control="traits.attribute.new"',
  'data-mcp-control="traits.attribute.add"',
]);

expectAll("src/components/Editor/StyleAside.jsx", [
  'data-mcp-scope="styles"',
  "const stylePropId = (category, cssProp) =>",
  "mcpControlId={`style.category.${mcpStyleKey(key)}`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.input`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.select`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.color`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.direction`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.choice`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.function`}",
  "mcpControlId={`${stylePropId(key, cssProp)}.values`}",
  'data-mcp-control="styles.deleteRule"',
  'data-mcp-control="styles.copy"',
  'data-mcp-control="styles.paste"',
  'mcpControlId="styles.category.classes"',
  'mcpControlId="styles.category.states"',
]);
expectAll("src/components/Editor/Protos/Property.jsx", ["data-mcp-control={mcpControlId}"]);
expectAll("src/components/Editor/Protos/SelectStyle.jsx", ["data-mcp-control={mcpControlId}"]);
expectAll("src/components/Editor/Protos/Color.jsx", ["mcpControlId={mcpControlId}"]);
expectAll("src/components/Editor/Protos/ColorPicker.jsx", ["data-mcp-control={mcpControlId}"]);
expectAll("src/components/Editor/Protos/SidesInput.jsx", ["data-mcp-control={mcpControlId}"]);
expectAll("src/components/Editor/Protos/MultiChoice.jsx", ["data-mcp-option=\"\""]);
expectAll("src/components/Editor/Protos/MultiFunctionProp.jsx", [
  "mcpControlId ? `${mcpControlId}.select` : undefined",
]);
expectAll("src/components/Editor/Protos/AddMultiValuestoSingleProp.jsx", [
  "mcpControlId ? `${mcpControlId}.select` : undefined",
]);

// Generated GrapesJS toolbar <li> items must use the same fixed command ids
// exposed by inf_component_toolbar_run, not a hash of their visible labels.
const toolbar = expectAll("src/helpers/functions.jsx", [
  "const MCP_TOOLBAR_CONTROL_IDS = Object.freeze({",
  'if (mcpControlId) item.setAttribute("data-mcp-control", mcpControlId);',
]);
for (const id of [
  "componentToolbar.clone",
  "componentToolbar.mount",
  "componentToolbar.unmount",
  "componentToolbar.runMotion",
  "componentToolbar.killMotion",
  "componentToolbar.symbolCode",
  "componentToolbar.createSymbol",
  "componentToolbar.createTemplate",
  "componentToolbar.createDynamicTemplate",
]) {
  assert.ok(toolbar.includes(`"${id}"`), `Missing stable toolbar id: ${id}`);
}

// Named imports from renderer helpers must exist. A mismatch here only shows
// up at browser load time, so check it statically against the helper sources.
const rendererBridge = source("src/desktop/mcpRendererBridge.js");
const helperImportPattern = /import\s*\{([^}]*)\}\s*from\s*"@\/desktop\/(mcp[^"/]+)"/g;
let helperImports = 0;
for (const match of rendererBridge.matchAll(helperImportPattern)) {
  const names = match[1]
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => entry.split(/\s+as\s+/)[0].trim())
    .filter(Boolean);
  const helper = source(`src/desktop/${match[2]}.js`);
  for (const name of names) {
    const exported = new RegExp(
      `export\\s+(?:async\\s+)?(?:function|const|let|class)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`,
    );
    assert.match(helper, exported, `mcpRendererBridge imports missing export ${name} from ${match[2]}.js`);
    helperImports += 1;
  }
}
assert.ok(helperImports > 0, "Renderer helper imports were not discovered.");

// Renderer registration must survive HMR/reload/app sleep: failures are retryable,
// reconnect requests are listened for, and listeners are installed only once.
for (const needle of [
  "export async function mountMcpRendererBridge({ force = false } = {})",
  "if (!force && bridgeId) return true;",
  "if (mountPromise) return mountPromise;",
  "mountPromise = null;",
  "onReconnectRequest",
  "listenersInstalled",
]) {
  assert.ok(rendererBridge.includes(needle), `Renderer bridge lost stability guard: ${needle}`);
}
const preload = source("desktop/preload.cjs");
assert.match(preload, /onReconnectRequest[\s\S]*?"mcp:renderer:reconnect"/, "Preload does not expose reconnect requests.");
const mainBridge = source("desktop/utils/mcp-renderer-bridge.cjs");
for (const needle of [
  "async function ensureBridge()",
  'window.webContents.send("mcp:renderer:reconnect")',
  "await ensureBridge()",
  "was taken over by a new window",
]) {
  assert.ok(mainBridge.includes(needle), `Main bridge lost stability guard: ${needle}`);
}

// Parse every touched JSX file so an attribute edit cannot silently break a
// component. esbuild is an app dependency, so resolve it from the app root.
const esbuild = requireFromRepo("esbuild");
const jsxFiles = [
  "src/components/Editor/CustomModals.jsx",
  "src/components/Editor/GJEditor.jsx",
  "src/components/Editor/Modals/ReusableSympol.jsx",
  "src/components/Editor/Modals/ReusableCmb.jsx",
  "src/components/Editor/Modals/DynamicTemplatesCreator.jsx",
  "src/components/Editor/Modals/DynamicTemplatesManager.jsx",
  "src/components/Editor/Protos/SymbolsAndTemplatesHandler.jsx",
  "src/plugins/tools/createSymbolTool.jsx",
  "src/plugins/tools/createReusableCmpTool.jsx",
  "src/plugins/tools/createDynamicTemplate.jsx",
  "src/desktop/mcpRendererBridge.js",
  "src/helpers/functions.jsx",
  "src/components/Editor/Modals/PagesManager.jsx",
  "src/components/Editor/Modals/PageHelmetModal.jsx",
  "src/views/wordpress/WpSelect.jsx",
  "src/views/wordpress/WpCreate.jsx",
  "src/components/Protos/TokenPicker.jsx",
  "src/components/Editor/Console.jsx",
  "src/components/Editor/PagesSelector.jsx",
  "src/components/Editor/Protos/Select.jsx",
  "src/components/Editor/Protos/Menu.jsx",
  "src/components/Protos/AccordionItem.jsx",
  "src/components/Protos/DetailsNormal.jsx",
  "src/components/Editor/TraitsAside.jsx",
  "src/components/Editor/StyleAside.jsx",
  "src/components/Editor/Protos/Property.jsx",
  "src/components/Editor/Protos/SelectStyle.jsx",
  "src/components/Editor/Protos/Color.jsx",
  "src/components/Editor/Protos/ColorPicker.jsx",
  "src/components/Editor/Protos/SidesInput.jsx",
  "src/components/Editor/Protos/DirectionsModel.jsx",
  "src/components/Editor/Protos/MultiChoice.jsx",
  "src/components/Editor/Protos/MultiFunctionProp.jsx",
  "src/components/Editor/Protos/AddMultiValuestoSingleProp.jsx",
];
for (const file of jsxFiles) {
  esbuild.transformSync(source(file), { loader: "jsx", jsx: "automatic" });
}

console.log(`OK: stable MCP control ids and JSX syntax verified across ${jsxFiles.length} app files.`);
