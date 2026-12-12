// Shared page-path rules for MCP editor tools and the renderer bridge.
// Generated preview output is never an edit target: page changes must go
// through the canvas or the editor source file under editor/pages/.

const PAGE_NAME = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const GENERATED_PAGE_PATH =
  /^(?:index\.html|(?:pages|html)\/[^/]+\.html|editor\/pages\/[^/]+\.html)$/i;

// These files are outputs generated from builder config. Agents must change the
// config through the feature tools; hand-authored CSS here is silently lost on
// the next builder save and is the source of the "theme file with no config" bug.
const GENERATED_BUILDER_ASSET_PATH =
  /^(?:(?:css\/)?(?:infinitely-themes|fonts|inf-all-styles)\.css|(?:js\/|global\/)?(?:inf-all-header-scripts|inf-all-footer-scripts)\.js|local\.js)$/i;

// Global site-wide assets. They are not CssComposer-generated; agents may write
// them intentionally for styles/scripts that must apply across all pages.
export const GLOBAL_CSS_PATH = "global/global.css";
export const GLOBAL_JS_PATH = "global/global.js";
const GLOBAL_ASSET_PATH = /^global\/(?:global\.css|global\.js)$/i;

// Page CSS is generated from the canvas CssComposer for the page that is open.
// Raw writes to the open page's css/<page>.css are lost on the next builder save
// and can overwrite the live share's css/index.css. Non-open pages may be
// authored through the dedicated page asset/architecture tools; shared CSS
// belongs in libs/css/<name>.css registered in project data.
const PAGE_CSS_PATH = /^css\/[^/]+\.css$/i;

export function normalizePageName(value) {
  const name = String(value ?? "").trim().toLowerCase();
  if (!PAGE_NAME.test(name)) {
    throw new Error(
      "Invalid page name. Use a lowercase name such as index, about, or contact-us.",
    );
  }
  return name;
}

export function editorPagePath(page) {
  return `editor/pages/${normalizePageName(page)}.html`;
}

export function previewPagePath(page) {
  const name = normalizePageName(page);
  return name === "index" ? "index.html" : `pages/${name}.html`;
}

export function isGeneratedPagePath(relativePath) {
  return GENERATED_PAGE_PATH.test(String(relativePath ?? "").replace(/\\/g, "/"));
}

export function generatedPagePathGuide(relativePath) {
  return (
    `Refusing to write generated page output "${relativePath}". ` +
    "Use inf_editor_page_source_set for editor/pages/<page>.html or the canvas, " +
    "or inf_editor_page_create to add a page."
  );
}

export function isGeneratedBuilderAssetPath(relativePath) {
  return GENERATED_BUILDER_ASSET_PATH.test(String(relativePath ?? "").replace(/\\/g, "/"));
}

export function isGlobalAssetPath(relativePath) {
  return GLOBAL_ASSET_PATH.test(String(relativePath ?? "").replace(/\\/g, "/"));
}

export function globalAssetPathGuide(relativePath) {
  return (
    `Use inf_global_asset_write for "${relativePath}". ` +
    "Site-wide CSS belongs in global/global.css and site-wide JS in global/global.js. " +
    "Global CSS must use Tailwind-style utility classes (e.g. .p-2 { padding: 0.5rem; }), not legacy semantic/descendant selectors."
  );
}

export function generatedBuilderAssetPathGuide(relativePath) {
  return (
    `Refusing to write generated builder asset "${relativePath}". ` +
    "This file is built from project config. Use inf_builder_feature_apply " +
    "with feature theme/font, or the corresponding builder panel, so the config " +
    "and generated CSS stay in sync."
  );
}

export function isPageCssPath(relativePath) {
  return PAGE_CSS_PATH.test(String(relativePath ?? "").replace(/\\/g, "/"));
}

export function pageCssPathGuide(relativePath) {
  return (
    `Refusing to write page CSS "${relativePath}" with a generic OPFS write. ` +
    "Use inf_page_assets_write or inf_page_architecture_apply for a non-open page, " +
    "inf_editor_propose_changes/inf_editor_apply_changes kind:'css' for the open page, " +
    "or inf_library_install with content for shared libs/css/<name>.css registered in project data."
  );
}

export function currentPageCssPathGuide(relativePath) {
  return (
    `Refusing to write page CSS "${relativePath}" for the currently open page. ` +
    "The canvas CssComposer regenerates this file on save. Apply visual styles with " +
    "inf_editor_propose_changes/inf_editor_apply_changes kind:'css' on the open page. " +
    "Raw css/<page>.css writes are allowed only for non-open pages through " +
    "inf_page_assets_write or inf_page_architecture_apply; shared CSS belongs in libs/css/<name>.css."
  );
}

export function otherPageWriteGuide(page, currentPage) {
  return (
    `Refusing to write to page "${page}" while "${currentPage}" is the open canvas. ` +
    "Non-open page writes require allowOtherPage:true and are only for pages the user explicitly named. " +
    "Do NOT use this to bypass canvas CSS sanitization for the open page. " +
    "For the open page, use inf_editor_propose_changes/inf_editor_apply_changes (kind:'canvas' or 'css'). " +
    "For genuinely different pages, set allowOtherPage:true and explain the target page in reason."
  );
}
