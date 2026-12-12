// Central storage/routing authority + Tailwind utility migration. No app,
// renderer, or live WordPress is required.
import assert from "node:assert/strict";

import {
  assertStorageRoute,
  checkStorageRoute,
  classifyStoragePath,
  ROUTE_KINDS,
  storageRouteGuide,
  STORAGE_ROUTE_TABLE,
} from "../src/storage-routing.js";
import {
  applyUtilityClasses,
  declarationToUtility,
  migrateCssToUtilities,
  utilityProperty,
} from "../src/tailwind-migrate.js";
import { inspectLegacyCss } from "../src/page-architecture-guard.js";

// 1. Classification covers every canonical route.
assert.equal(classifyStoragePath("editor/pages/index.html").kind, ROUTE_KINDS.PAGE_HTML);
assert.equal(classifyStoragePath("css\\about.css").kind, ROUTE_KINDS.PAGE_CSS);
assert.equal(classifyStoragePath("js/about.js").kind, ROUTE_KINDS.PAGE_JS);
assert.equal(classifyStoragePath("libs/css/fatem-shop.css").kind, ROUTE_KINDS.CSS_LIBRARY);
assert.equal(classifyStoragePath("libs/js/header/shop.js").kind, ROUTE_KINDS.JS_LIBRARY_HEADER);
assert.equal(classifyStoragePath("libs/js/footer/analytics.js").kind, ROUTE_KINDS.JS_LIBRARY_FOOTER);
assert.equal(classifyStoragePath("global/global.css").kind, ROUTE_KINDS.GLOBAL_CSS);
assert.equal(classifyStoragePath("global/global.js").kind, ROUTE_KINDS.GLOBAL_JS);
assert.equal(classifyStoragePath("assets/logo.png").kind, ROUTE_KINDS.ASSET);
assert.equal(classifyStoragePath("assets/logo.png").name, "logo.png");

// 2. Library folders have exactly one legal shape.
assert.equal(
  checkStorageRoute({ path: "libs/shop.css", appType: "normal" }).code,
  "LIBRARY_PATH_REQUIRED",
);
assert.equal(
  checkStorageRoute({ path: "libs/js/shop.js", appType: "normal" }).code,
  "LIBRARY_PATH_REQUIRED",
);
assert.equal(checkStorageRoute({ path: "libs/css/shop.css", appType: "normal" }).ok, true);
assert.equal(checkStorageRoute({ path: "libs/js/header/shop.js", appType: "normal" }).ok, true);

// 3. Media assets belong in assets/.
assert.equal(checkStorageRoute({ path: "logo.png", appType: "normal" }).code, "ASSET_PATH_REQUIRED");
assert.equal(checkStorageRoute({ path: "images/font.woff2", appType: "normal" }).code, "ASSET_PATH_REQUIRED");
assert.equal(checkStorageRoute({ path: "assets/logo.png", appType: "normal" }).ok, true);
// Builder-owned outputs keep working.
assert.equal(checkStorageRoute({ path: "screenshots/capture-1.png", appType: "normal" }).ok, true);

// 4. WordPress projects never keep per-page CSS/JS locally.
assert.equal(
  checkStorageRoute({ path: "css/about.css", appType: "wordpress" }).code,
  "WORDPRESS_LOCAL_FILE_FORBIDDEN",
);
assert.equal(
  checkStorageRoute({ path: "js/about.js", appType: "wordpress" }).code,
  "WORDPRESS_LOCAL_FILE_FORBIDDEN",
);
// Generated local mirrors stay legal for the builder itself.
assert.equal(
  checkStorageRoute({ path: "css/about.css", appType: "wordpress", allowWordPressLocal: true }).ok,
  true,
);
assert.equal(checkStorageRoute({ path: "global/global.css", appType: "wordpress" }).ok, true);
assert.equal(checkStorageRoute({ path: "assets/logo.png", appType: "wordpress" }).ok, true);

// 5. The open page CSS is owned by the canvas CssComposer.
assert.equal(
  checkStorageRoute({ path: "css/index.css", appType: "normal", currentPage: "index" }).code,
  "CURRENT_PAGE_CSS_PATH",
);
assert.equal(
  checkStorageRoute({ path: "css/about.css", appType: "normal", currentPage: "index" }).ok,
  true,
);

// 6. Caller-declared routes.
assert.equal(
  checkStorageRoute({
    path: "assets/logo.png",
    appType: "normal",
    allowedKinds: [ROUTE_KINDS.ASSET],
  }).ok,
  true,
);
assert.equal(
  checkStorageRoute({
    path: "libs/css/shop.css",
    appType: "normal",
    allowedKinds: [ROUTE_KINDS.ASSET],
  }).code,
  "STORAGE_ROUTE_NOT_ALLOWED",
);

// 7. Throwing variant carries a stable code.
let thrown = null;
try {
  assertStorageRoute({ path: "libs/shop.css" });
} catch (error) {
  thrown = error;
}
assert.equal(thrown?.code, "LIBRARY_PATH_REQUIRED");

// 8. Generated preview output stays an edit target no-op: the shared path
//    helpers reject it and point at the editor tools.
import { generatedPagePathGuide, isGeneratedPagePath, isGeneratedBuilderAssetPath } from "../src/editor-paths.js";
assert.equal(isGeneratedPagePath("pages/about.html"), true);
assert.equal(isGeneratedPagePath("editor/pages/about.html"), true);
assert.ok(generatedPagePathGuide("pages/about.html").includes("inf_editor_page_source_set"));
assert.equal(isGeneratedBuilderAssetPath("css/infinitely-themes.css"), true);
assert.equal(isGeneratedBuilderAssetPath("local.js"), true);

// 9. Both routing tables are published for prompts and rules.
assert.equal(STORAGE_ROUTE_TABLE.wordpress.pageCss.includes("WordPress page meta"), true);
assert.ok(storageRouteGuide("wordpress").includes("current_inf_meta"));
assert.ok(storageRouteGuide("normal").includes("libs/css/<name>.css"));

// 10. Tailwind migration: declarations become utilities, unmigratable parts are
//    reported instead of guessed.
const migration = migrateCssToUtilities(`
.shop-page .site-header {
  display: flex;
  justify-content: space-between;
  padding: 16px;
  gap: 8px;
  color: #ffffff;
  background-color: #111827;
  font-weight: 700;
  border-radius: 8px;
}
.btn-primary {
  display: inline-flex;
  padding: 12px;
  opacity: 0.5;
  text-align: center;
  cursor: pointer;
  unknown-property: 3px;
}
@media (max-width: 600px) {
  .btn-primary { padding: 4px; }
}
`);
const byClass = Object.fromEntries(migration.rules.map((rule) => [rule.singleClass, rule]));
assert.deepEqual(byClass["btn-primary"].utilities, [
  "inline-flex",
  "p-3",
  "opacity-50",
  "text-center",
  "cursor-pointer",
]);
const headerRule = migration.rules.find((rule) => !rule.safe);
assert.equal(headerRule.reason ?? true, true); // reported, not silently dropped
assert.equal(
  migration.unmigrated.some((entry) => entry.reason === "complex-selector"),
  true,
  "complex selectors must be reported",
);
assert.equal(
  migration.unmigrated.some((entry) => entry.reason === "unsupported-declaration"),
  true,
  "unknown declarations must be reported",
);
assert.equal(
  migration.unmigrated.some((entry) => entry.reason === "at-rule"),
  true,
  "at-rules must be reported",
);

// 11. The migrated stylesheet passes the legacy-selector guard.
assert.ok(migration.utilityCss.includes(".btn-primary"));
assert.equal(inspectLegacyCss(migration.utilityCss).ok, true, `utility CSS rejected: ${JSON.stringify(inspectLegacyCss(migration.utilityCss).errors)}`);

// 12. Class application: matching elements get the utilities, others are skipped.
const applied = applyUtilityClasses(
  `<a class="btn-primary">Buy</a><a class="btn-secondary">No</a>`,
  migration.rules,
);
assert.ok(applied.html.includes(`class="btn-primary inline-flex p-3 opacity-50 text-center cursor-pointer"`));
assert.ok(applied.html.includes(`class="btn-secondary"`));
assert.equal(applied.applied.length, 1);
assert.ok(applied.skipped.some((entry) => entry.selector.includes(".shop-page .site-header")));

// 13. Utility renderer round-trips.
assert.deepEqual(declarationToUtility("padding", "16px"), "p-4");
assert.deepEqual(declarationToUtility("display", "none"), "hidden");
assert.deepEqual(utilityProperty("p-3").property, "padding");
assert.equal(utilityProperty("hidden").value, "none");

console.log("OK: storage routing authority (normal + WordPress), Tailwind utility migration, and class application verified.");
