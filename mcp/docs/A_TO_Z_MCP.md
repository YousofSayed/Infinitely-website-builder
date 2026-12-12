# Infinitely MCP — A-to-Z Developer Guide

## A. Architecture
- **Server**: `mcp/src/index.js` (stdio dev), plus in-app HTTP/HTTPS/tunnel endpoints.
- **Renderer bridge**: `src/desktop/mcpRendererBridge.js` dispatches MCP ops to the live GrapesJS editor.
- **Desktop bridge**: `desktop/utils/mcp-renderer-bridge.cjs` maps `inf_*` tool names to bridge ops and enforces timeouts.
- **Capabilities**: `mcp/src/editor-capabilities.json` defines op aliases, mutating/read-only ops, commands, panels, modals, dialogs, devices.
- **Rules/prompts**: `mcp/src/structure.js` (INFINITELY_RULES_DOC), `mcp/src/prompts.js`.
- **Guards**: `mcp/src/page-architecture-guard.js`, `mcp/src/editor-paths.js`, `mcp/src/project-settings-schema.js`.
- **Routing**: `mcp/src/storage-routing.js` — one table for normal vs WordPress paths; enforced in the renderer `writeProjectFile` choke point.
- **Validation**: `mcp/src/page-health.js` (page health scan core), `mcp/src/tailwind-migrate.js` (CSS → utility migration).
- **Device isolation**: no `inf_read_file` / `inf_write_file` / `inf_search_code` / `inf_run_command` exist; project files are reachable only through the renderer bridge.

## B. Builder (Canvas) Tools
- `inf_editor_capabilities`, `inf_editor_pages_list`, `inf_editor_page_source_get/set`, `inf_editor_page_save/create`, `inf_editor_state_get`, `inf_editor_command_list/run`, `inf_editor_selection_set`, `inf_editor_device_set`, `inf_editor_propose_changes`, `inf_editor_apply_changes`.
- Class/attribute tools: `inf_component_classes_set`, `inf_component_attributes_set`.
- CSS rules: `inf_styles_rule_get/set/remove`.
- Architecture: `inf_page_architecture_get/apply/validate`, `inf_page_helmet_get/set`, `inf_page_assets_write`, `inf_global_asset_write`.
- Validation: `inf_page_health_scan` (all pages or selected; guard codes + real JS/CSS syntax; counts + bytes/sha256, never source), `inf_css_audit` (project-wide legacy-CSS audit, `maxFiles`/`offset` paging, `includeMigration:true` for the migrated stylesheet), `inf_css_tailwind_migrate` (custom CSS → utility classes + optional HTML class application).

## C. Custom CSS Policy
- Read `enable_tailwind` first.
- Tailwind enabled: write Tailwind utility classes on elements; raw custom CSS blocked by default (`allowCustomCss:true` + reason only). Utility classes only (`.p-2 { padding: 0.5rem; }`), never legacy selectors.
- Tailwind disabled: custom CSS must be Tailwind-style utility classes, never legacy semantic selectors. Use `inf_css_legacy_scan` to audit/migrate.
- Site-wide utility CSS/JS: `global/global.css` or `global/global.js` via `inf_global_asset_write`.

## D. Deploy (Cloudflare)
- Real `*.pages.dev` resolved from Cloudflare project/deployment data, not guessed.
- `normalizeCloudflarePagesName()` strips URL/host/suffixes.
- `deploy:cloudflare:check` returns `subdomain` + `subdomainMismatch`.
- Deploy modal Check access auto-updates field; preflight blocks bad/mismatched names.

## E. Editor Paths & Guards
- Generated page paths blocked: `index.html`, `pages/*.html`, `html/*.html`, `editor/pages/*.html`.
- Generated builder assets blocked: `infinitely-themes.css`, `fonts.css`, `inf-all-styles.css`, `inf-all-header-scripts.js`, `inf-all-footer-scripts.js`, `local.js`.
- `global/global.css`, `global/global.js` are NOT generated; use `inf_global_asset_write`.
- Open-page `css/<page>.css` blocked; use canvas proposals.
- Storage routing authority (`mcp/src/storage-routing.js`): media belongs in `assets/<name>` (`ASSET_PATH_REQUIRED`), library folders have one legal shape (`LIBRARY_PATH_REQUIRED`), WordPress projects never write local per-page CSS/JS (`WORDPRESS_LOCAL_FILE_FORBIDDEN`), and caller-declared routes are enforced (`STORAGE_ROUTE_NOT_ALLOWED`).

## F. Feature Tools
- `inf_builder_features`, `inf_builder_feature_get/validate/apply`.
- Themes, fonts, queries, conditions, interactions, motions are config records.

## G. Global Assets
- `inf_global_asset_write` writes `global/global.css` or `global/global.js`.
- Global CSS must be utility classes only when Tailwind enabled.

## H. Helmet
- `inf_page_helmet_get/set` for title, description, author, keywords, robots, customMetaTags.

## I. Integrations
- `inf_integrations`, `inf_wp_*`, `inf_deploy_*`.

## J. JS Policy
- Page-only JS: `js/<page>.js`.
- Shared JS: `libs/js/header/<name>.js` or `libs/js/footer/<name>.js`.
- Site-wide JS: `global/global.js` via `inf_global_asset_write`.

## K. Keyframes
- `inf_keyframes_get/validate/apply/delete` — builder CSS records, not hand-written.

## L. Libraries
- `inf_libraries_list`, `inf_library_install` with content (normal projects).
- WordPress: use libraryInstaller modal path.

## M. MCP Server
- Token-protected, loopback-only HTTP/HTTPS + tunnel.
- Never expose token; mask as `token=REDACTED`.

## N. Navigation / Open Project
- `inf_project_open` accepts `project` and optional `page`.
- Waits for live editor for normal projects.
- Agents can open project/page without manual action.

## O. OPFS / File Writes
- `inf_opfs_read/write/list/delete` with guards.
- Never write generated paths.
- Assets install via `inf_assets_install` (normal projects; `assets/<name>` + project data `assets`); WordPress uses `inf_wp_media_upload`.
- Reads: full-file tools return complete content with warnings first (`SOURCE_CONTAINS_SECRET`, `LARGE_SOURCE` > 256 KB); only payloads above the 16 MiB transport budget return metadata + `offset/limit` paging guidance; peeks carry `PARTIAL_READ` and are never written back.

## P. Page Architecture
- `inf_page_architecture_get/apply/validate`.
- Canvas HTML is body fragment; no scripts, head tags, data-gjs-*, inline handlers.

## Q. Queries & Conditions
- WordPress only; use feature tools.

## R. Rules
- `infinitely://rules` resource exposes INFINITELY_RULES_DOC.

## S. Styling Enforcement
- Tailwind-first when enabled; custom utility classes (`.p-1 { padding: 0.25rem; }`) when disabled; legacy semantic selectors rejected in both modes on every CSS write path.
- Audit: `inf_css_audit` (per app type: `libs/css/*`, `global/global.css`, `css/<page>.css`, or WordPress post meta), then `inf_css_tailwind_migrate`, then apply classes; register the utility stylesheet via `inf_library_install` / `inf_global_asset_write`.
- 200+ pages/posts: sweep with `maxFiles`/`offset` following `nextOffset`, get one explicit batch-plan approval, then migrate page by page.

## T. Tailwind
- Browser-build v4; only active when enabled.
- Removed v3 utilities do nothing.

## U. UI Controls
- `inf_ui_control_list/tree/run/wait`, `inf_modal_*`, `inf_dialog_*`, `inf_panel_*`.

## V. Verification
- `inf_page_health_scan` (one low-token call for all pages), read tools, screenshots, integration audits.

## W. WordPress
- `inf_wp_*` typed tools; global gateway for others.
- No MCP endpoint in plugin.
- Page CSS/JS: `inf_page_assets_write` mirrors into project data (`current_inf_meta` / `currentEditingPage`); fresh `liveApproval:"PUBLISH NOW"` also publishes through the plugin `save-code` REST route (partial meta merges safely; `global:{}` is skipped).
- PHP scope: hook snippets only (restricted subset — no filesystem/network/process/classes/superglobals). Payment gateways cannot be created or installed via MCP; hosted/redirect flows + WooCommerce cart/token routes are the safe path.

## X. Extensions
- `inf_extension_scaffold/list`.

## Y. Symbols & Templates
- `inf_symbols_*`, `inf_templates_*`.

## Z. Zero Manual Input
- No terminal/credential/manual WordPress/project input for normal users.
- Destructive tools require `confirm:true`.
- Live changes require fresh `liveApproval:"PUBLISH NOW"`.
- Renderer write failure hard-stops.
