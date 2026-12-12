// Central storage/routing authority for Infinitely projects.
//
// One table decides where every kind of project file belongs, for both app
// types, so the MCP tools, the renderer bridge and the agent rules cannot drift
// apart. Nothing else in the codebase may invent a different path shape.
//
// normal project (local OPFS is the source of truth)
//   page HTML      editor/pages/<page>.html      canvas is authoritative for the OPEN page
//   page CSS       css/<page>.css                 NON-open pages only; open page = canvas CssComposer
//   page JS        js/<page>.js
//   CSS library    libs/css/<name>.css            + project data cssLibs
//   JS library     libs/js/header/<name>.js       + project data jsHeaderLibs
//                  libs/js/footer/<name>.js       + project data jsFooterLibs
//   global assets  global/global.css | global/global.js
//   assets         assets/<name>                  + project data assets
//
// wordpress project (WordPress REST + project data are the source of truth)
//   page HTML/CSS/JS  -> WordPress page meta through wp_save_code / REST, mirrored
//                        into project data (current_inf_meta / currentEditingPage)
//   local OPFS        -> global/global.css, global/global.js, local.js (generated),
//                        assets/ (uploads), and generated preview output only
//
// The module is dependency-free so MCP (node) and the Electron renderer use the
// exact same rules.

export const ROUTE_KINDS = Object.freeze({
  PAGE_HTML: "page-html",
  PAGE_CSS: "page-css",
  PAGE_JS: "page-js",
  CSS_LIBRARY: "css-library",
  JS_LIBRARY_HEADER: "js-library-header",
  JS_LIBRARY_FOOTER: "js-library-footer",
  GLOBAL_CSS: "global-css",
  GLOBAL_JS: "global-js",
  ASSET: "asset",
  OTHER: "other",
});

export const STORAGE_ROUTE_TABLE = Object.freeze({
  normal: {
    pageHtml: "editor/pages/<page>.html",
    pageCss: "css/<page>.css",
    pageJs: "js/<page>.js",
    cssLibrary: "libs/css/<name>.css",
    jsLibraryHeader: "libs/js/header/<name>.js",
    jsLibraryFooter: "libs/js/footer/<name>.js",
    globalCss: "global/global.css",
    globalJs: "global/global.js",
    asset: "assets/<name>",
    projectData: "cssLibs / jsHeaderLibs / jsFooterLibs / assets",
  },
  wordpress: {
    pageHtml: "WordPress page meta + project data (no local per-page file)",
    pageCss: "WordPress page meta + project data (no local per-page file)",
    pageJs: "WordPress page meta + project data (local.js only)",
    cssLibrary: "WordPress media + inf_config cssLibs (via libraryInstaller modal)",
    jsLibraryHeader: "WordPress media + inf_config jsHeaderLibs (via libraryInstaller modal)",
    jsLibraryFooter: "WordPress media + inf_config jsFooterLibs (via libraryInstaller modal)",
    globalCss: "global/global.css (local) + inf_config global",
    globalJs: "global/global.js (local) + inf_config global",
    asset: "assets/<name> (local upload) or WordPress media",
    projectData: "inf_config + current_inf_meta + currentEditingPage",
  },
});

// Folders owned by the builder/runtime. Agent-authored media inside them is
// never an "asset install" target, so the asset guard stays out of the way.
const BUILDER_OWNED_ROOTS = [
  "editor",
  "libs",
  "css",
  "js",
  "global",
  "assets",
  "posts",
  "ai",
  "node_modules",
  "fonts",
  "blocks",
  "screenshots",
  "recovery",
  "recoveries",
  "tmp",
  "temp",
  "export",
  "exports",
  "cache",
];

const ASSET_EXTENSIONS =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|tiff?|woff2?|ttf|otf|eot|mp4|webm|ogv|mov|mp3|wav|ogg|flac|pdf|zip|tar|gz|json|csv|xlsx?|docx?)$/i;

const PAGE_HTML_PATH = /^editor\/pages\/([a-z0-9][a-z0-9_-]{0,79})\.html$/i;
const PAGE_CSS_PATH = /^css\/([a-z0-9][a-z0-9_-]{0,79})\.css$/i;
const PAGE_JS_PATH = /^js\/([a-z0-9][a-z0-9_-]{0,79})\.js$/i;
const CSS_LIBRARY_PATH = /^libs\/css\/([^/]+)\.css$/i;
const JS_LIBRARY_HEADER_PATH = /^libs\/js\/header\/([^/]+)\.js$/i;
const JS_LIBRARY_FOOTER_PATH = /^libs\/js\/footer\/([^/]+)\.js$/i;
const ASSET_PATH = /^assets\/([^/]+)$/i;

export function normalizeRelativePath(value) {
  return String(value ?? "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "");
}

/**
 * Classify a project-relative path into its canonical route kind.
 * @param {string} relativePath
 * @returns {{path:string, kind:string, page:string|null, name:string|null}}
 */
export function classifyStoragePath(relativePath) {
  const path = normalizeRelativePath(relativePath);
  let match = path.match(PAGE_HTML_PATH);
  if (match) return { path, kind: ROUTE_KINDS.PAGE_HTML, page: match[1], name: null };
  match = path.match(PAGE_CSS_PATH);
  if (match) return { path, kind: ROUTE_KINDS.PAGE_CSS, page: match[1], name: null };
  match = path.match(PAGE_JS_PATH);
  if (match) return { path, kind: ROUTE_KINDS.PAGE_JS, page: match[1], name: null };
  match = path.match(CSS_LIBRARY_PATH);
  if (match) return { path, kind: ROUTE_KINDS.CSS_LIBRARY, page: null, name: match[1] };
  match = path.match(JS_LIBRARY_HEADER_PATH);
  if (match) return { path, kind: ROUTE_KINDS.JS_LIBRARY_HEADER, page: null, name: match[1] };
  match = path.match(JS_LIBRARY_FOOTER_PATH);
  if (match) return { path, kind: ROUTE_KINDS.JS_LIBRARY_FOOTER, page: null, name: match[1] };
  if (/^global\/global\.css$/i.test(path)) {
    return { path, kind: ROUTE_KINDS.GLOBAL_CSS, page: null, name: "global.css" };
  }
  if (/^global\/global\.js$/i.test(path)) {
    return { path, kind: ROUTE_KINDS.GLOBAL_JS, page: null, name: "global.js" };
  }
  match = path.match(ASSET_PATH);
  if (match) return { path, kind: ROUTE_KINDS.ASSET, page: null, name: match[1] };
  return { path, kind: ROUTE_KINDS.OTHER, page: null, name: null };
}

export function storageRouteGuide(appType = "normal") {
  const table = STORAGE_ROUTE_TABLE[appType === "wordpress" ? "wordpress" : "normal"];
  if (appType === "wordpress") {
    return (
      "WordPress project routing: page HTML/CSS/JS live in WordPress page meta and project data " +
      "(current_inf_meta / currentEditingPage), not in local per-page files. Local OPFS keeps only " +
      "global/global.css, global/global.js, local.js, assets/ and generated preview output. " +
      "CSS libraries belong in libs/css/<name>.css registered in inf_config cssLibs; JS libraries in " +
      "libs/js/header/<name>.js (jsHeaderLibs) or libs/js/footer/<name>.js (jsFooterLibs). " +
      "Assets belong in assets/ and are listed in project data assets."
    );
  }
  return (
    "Normal project routing: page HTML -> editor/pages/<page>.html; non-open page CSS -> css/<page>.css; " +
    "page JS -> js/<page>.js; CSS libraries -> libs/css/<name>.css (cssLibs); JS libraries -> " +
    "libs/js/header/<name>.js (jsHeaderLibs) or libs/js/footer/<name>.js (jsFooterLibs); global assets -> " +
    "global/global.css and global/global.js; media/assets -> assets/ (project data assets). " +
    "The OPEN page is edited through the canvas (inf_editor_apply_changes / inf_editor_propose_changes); " +
    `Raw css/<page>.css writes are allowed only for non-open pages. Current table: ${JSON.stringify(table)}`
  );
}

function failure(code, message, details = {}) {
  return { ok: false, code, message, details };
}

/**
 * Check a project-relative path against the canonical routing table.
 * Returns {ok:true} or {ok:false, code, message, details}.
 *
 * @param {object} options
 * @param {string} options.path
 * @param {"normal"|"wordpress"} [options.appType]
 * @param {string[]} [options.allowedKinds] kinds the caller is allowed to write
 * @param {string} [options.purpose] human readable purpose for the error message
 * @param {string} [options.currentPage]
 * @param {boolean} [options.allowWordPressLocal] internal WordPress paths (generated files)
 */
export function checkStorageRoute(options = {}) {
  const {
    path: rawPath,
    appType = "normal",
    allowedKinds = null,
    purpose = "this write",
    currentPage = null,
    allowWordPressLocal = false,
  } = options;
  const info = classifyStoragePath(rawPath);
  const isWordPress = String(appType).toLowerCase() === "wordpress";

  if (!info.path) {
    return failure("STORAGE_ROUTE_INVALID", `Refusing ${purpose}: the project path is empty.`, { path: info.path });
  }

  // 1. Library folders have exactly one legal shape each.
  if (/^libs\//i.test(info.path)) {
    const legal =
      info.kind === ROUTE_KINDS.CSS_LIBRARY ||
      info.kind === ROUTE_KINDS.JS_LIBRARY_HEADER ||
      info.kind === ROUTE_KINDS.JS_LIBRARY_FOOTER;
    if (!legal) {
      return failure(
        "LIBRARY_PATH_REQUIRED",
        `Refusing ${purpose} for "${info.path}". CSS libraries belong in libs/css/<name>.css; ` +
          "JS libraries belong in libs/js/header/<name>.js or libs/js/footer/<name>.js. " +
          "Use inf_library_install so project data (cssLibs / jsHeaderLibs / jsFooterLibs) stays in sync.",
        { path: info.path, kind: info.kind },
      );
    }
  }

  // 2. Media/assets belong in assets/ (project data assets list).
  const extension = info.path.slice(info.path.lastIndexOf("."));
  const root = info.path.split("/")[0]?.toLowerCase() || "";
  const isMedia = ASSET_EXTENSIONS.test(extension) && !BUILDER_OWNED_ROOTS.includes(root);
  if (isMedia && info.kind !== ROUTE_KINDS.ASSET) {
    return failure(
      "ASSET_PATH_REQUIRED",
      `Refusing ${purpose} for "${info.path}". Project assets belong in assets/<name> and must be listed in ` +
        "project data assets. Use inf_assets_install (normal) or inf_wp_media_upload (WordPress).",
      { path: info.path, kind: info.kind },
    );
  }

  // 3. WordPress projects keep page code in WordPress + project data.
  if (
    isWordPress &&
    !allowWordPressLocal &&
    (info.kind === ROUTE_KINDS.PAGE_CSS || info.kind === ROUTE_KINDS.PAGE_JS)
  ) {
    return failure(
      "WORDPRESS_LOCAL_FILE_FORBIDDEN",
      `Refusing ${purpose} for "${info.path}". This is a WordPress project: page CSS/JS belong in WordPress page ` +
        "meta and project data (current_inf_meta / currentEditingPage), not in local per-page files. " +
        "Local OPFS is limited to global/global.css, global/global.js, local.js, assets/ and generated output.",
      { path: info.path, kind: info.kind },
    );
  }

  // 4. The open page CSS is owned by the canvas CssComposer.
  if (info.kind === ROUTE_KINDS.PAGE_CSS && currentPage && info.page === currentPage) {
    return failure(
      "CURRENT_PAGE_CSS_PATH",
      `Refusing ${purpose} for "${info.path}". The open page ("${currentPage}") is styled through the canvas ` +
        "CssComposer (inf_editor_propose_changes / inf_editor_apply_changes kind:'css'). Raw css/<page>.css " +
        "writes are only for non-open pages via inf_page_assets_write / inf_page_architecture_apply.",
      { path: info.path, page: info.page, currentPage },
    );
  }

  // 5. Caller-declared route restriction.
  if (Array.isArray(allowedKinds) && allowedKinds.length && !allowedKinds.includes(info.kind)) {
    return failure(
      "STORAGE_ROUTE_NOT_ALLOWED",
      `Refusing ${purpose} for "${info.path}". Allowed routes here: ${allowedKinds.join(", ")}. ` +
        storageRouteGuide(appType),
      { path: info.path, kind: info.kind, allowedKinds },
    );
  }

  return { ok: true, kind: info.kind, path: info.path, page: info.page, name: info.name };
}

/**
 * Throwing variant for callers that want a plain Error with a stable code.
 * @param {object} options see checkStorageRoute
 */
export function assertStorageRoute(options = {}) {
  const result = checkStorageRoute(options);
  if (result.ok) return result;
  const error = new Error(`[${result.code}] ${result.message}`);
  error.code = result.code;
  error.details = result.details;
  throw error;
}

export default {
  ROUTE_KINDS,
  STORAGE_ROUTE_TABLE,
  normalizeRelativePath,
  classifyStoragePath,
  checkStorageRoute,
  assertStorageRoute,
  storageRouteGuide,
};
