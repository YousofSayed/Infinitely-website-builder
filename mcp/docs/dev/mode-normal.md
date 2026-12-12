# DEV ONLY — MCP behavior in NORMAL mode (local OPFS projects)

This document is developer documentation. It is deliberately NOT under `public/docs`
(the surface `inf_read_doc` exposes to agents) and must never be published or
exposed through MCP resources.

Normal mode = a project whose `appType` is `normal` (`app_type` ≠ `wordpress`).
The local OPFS project folder is the single source of truth. WordPress REST is
never contacted.

---

## 1. Storage model (what exists and who owns it)

| Surface | Path | Owner / write path |
| --- | --- | --- |
| Open page HTML | canvas (GrapesJS) → `editor/pages/<page>.html` | Editor API only (`inf_editor_apply_changes`, `inf_editor_propose_changes`, `inf_editor_page_source_set`) |
| Non-open page HTML | `editor/pages/<page>.html` | `inf_editor_page_source_set`, `inf_page_architecture_apply` |
| Open page CSS | canvas CssComposer (generated on save) | Canvas CSS proposals only — raw `css/<page>.css` writes to the open page are rejected (`CURRENT_PAGE_CSS_PATH`) |
| Non-open page CSS | `css/<page>.css` | `inf_page_assets_write`, `inf_page_architecture_apply` (need `allowOtherPage:true`) |
| Page JS (all pages) | `js/<page>.js` | `inf_page_assets_write` (open + non-open) |
| CSS libraries | `libs/css/<name>.css` + project data `cssLibs` | `inf_library_install` (content or url) |
| JS libraries | `libs/js/header|footer/<name>.js` + `jsHeaderLibs` / `jsFooterLibs` | `inf_library_install` |
| Site-wide assets | `global/global.css`, `global/global.js` | `inf_global_asset_write` |
| Media/assets | `assets/<name>` + project data `assets` | `inf_assets_install` |
| Themes/fonts/queries/conditions/motions/keyframes | project data config records | Builder feature tools (`inf_builder_feature_*`, `inf_keyframes_*`) — never hand-written files |
| Generated output | `index.html`, `pages/*.html`, `css/index.css`, preview CSS, `local.js` | Read-only context; writes rejected (`GENERATED_PAGE_PATH` / `GENERATED_BUILDER_ASSET_PATH`) |
| Theme variables | project data `themes` → generated `css/infinitely-themes.css` (`:root { --... }`) | `inf_builder_feature_apply feature:'theme'` — never hand-written files |

## 1c. Theme + design-system contract (enforced)

1. **Ask the user first** — brand/purpose, primary + neutral + accent colors,
   font pairing, mood, references. The server rejects theme creation without
   `brief:{colors, fonts, mood, references, brand}` (`DESIGN_BRIEF_REQUIRED`)
   and `userApproved:true` (`USER_APPROVAL_REQUIRED`).
2. **One apply creates theme + variables + default** — `add_theme` +
   `set_variables` (`--names`) + `set_defaults`; a shell theme is rejected by
   the validator. `set_defaults` mirrors the ThemesBuilder UI: the default
   theme (and its default mode) get `is_default`, which is what makes
   `buildThemesCss` emit `:root { --... }`.
3. **CSS uses `var(--...)`** — page CSS, global CSS, library CSS and canvas
   style rules reject hard-coded colors (`THEME_VARIABLE_REQUIRED`,
   escape hatch `allowRawColors:true` + reason). The scanner
   (`inspectThemeVariables` in `mcp/src/page-architecture-guard.js`) ignores
   custom-property definitions, `var()` fallbacks, `url()` payloads and
   quoted strings, and allows `transparent`/`inherit`/`currentColor`.
4. **No theme, no page** — page HTML/CSS/JS writes and canvas style rules
   require the design system (`DESIGN_SYSTEM_REQUIRED`); skipping needs
   `designSystemConfirmed:true` + reason.

The enforcement lives in one place: `mcp/src/storage-routing.js`
(`checkStorageRoute`) called from the renderer's `writeProjectFile` choke
point. Error codes: `LIBRARY_PATH_REQUIRED`, `ASSET_PATH_REQUIRED`,
`CURRENT_PAGE_CSS_PATH`, `STORAGE_ROUTE_NOT_ALLOWED`
(`WORDPRESS_LOCAL_FILE_FORBIDDEN` never fires here).

## 1a. Motion handler contract (enforced by the MCP server)

GSAP animations are builder **motion records**, never hand-written code. The
gate lives in `mcp/src/motion-guard.js` and runs in `writeOp`
(`mcp/src/renderer-tools.js`) for every renderer write, plus on the WordPress
`inf_save_page_code` payload (`mcp/src/tools.js`).

| Raw GSAP | Result |
| --- | --- |
| `gsap.to/from/fromTo/timeline/set/registerPlugin/utils…` | `MOTION_HANDLER_REQUIRED` |
| `ScrollTrigger.create`, `SplitText.create`, `Flip.*`, `TweenMax.*`, `TweenLite.*` | `MOTION_HANDLER_REQUIRED` |
| `<script src="…gsap…">`, `import … from "gsap"`, `require("gsap")`, GSAP CDN URLs | `MOTION_HANDLER_REQUIRED` |
| `v-gsap` directive, `motion-id` / `main-motion-id` attributes | allowed |
| `inf_library_install` / `inf_assets_install` content | allowed (dependency, not animation) |

The only supported path: `inf_builder_feature_get(feature:"motion")` →
`inf_builder_feature_apply(feature:"motion", args.operation:"create",
args.target_id:<component id>, args.animations:[{selector, from_json, to_json,
options_json}], liveApproval:"PUBLISH NOW")`. The builder stores the record,
stamps `motion-id` on the component and regenerates the GSAP output itself.

## 1b. Project switching

`inf_project_create` (confirm:true) creates a normal project **and opens it**;
`inf_project_open` (confirm:true) switches to an existing one. The switch order
in `src/desktop/mcpRendererBridge.js` is fixed:

1. close the current project (navigate to `/workspace` → the old editor, canvas
   and component tree unmount),
2. bind the new project (`localStorage` ids, OPFS binding, MCP session),
3. open the new project (navigate to the editor route → `Editor.jsx` remounts and
   runs `opfs.init` → worker `initOPFS` → component load).

The old canvas is therefore never mounted together with the new one and can
never write into the new project's storage. `waitForMountedEditor` waits for the
**new** canvas (a connected wrapper) before the call returns.

## 2. What an agent task looks like (normal mode)

Example: *"redesign the hero section of the homepage and add a contact button"*.

1. **Read state** — `inf_builder_status` (active project, editor ready),
   `inf_get_context_pack`, `inf_editor_pages_list`, `inf_page_architecture_get`
   (complete canvas source + page CSS/JS + helmet + libraries).
2. **Plan** — identify canvas ops vs CSS utilities vs JS.
3. **Validate before writing (optional but cheap)** — `inf_page_health_scan`
   (one call, all pages: guard codes + real JS/CSS syntax, counts + fingerprints,
   no source text).
4. **Edit the open page through the canvas** — `inf_editor_apply_changes`
   (canvas HTML ops) and `kind:'css'` proposals for styles. Tailwind on →
   Tailwind utility classes on elements; Tailwind off → custom utility classes
   (`.p-1 { padding: 0.25rem; }`). Page JS goes to `js/<page>.js` via
   `inf_page_assets_write` (no `allowOtherPage` needed for the open page's JS).
5. **Shared code** — reusable CSS/JS through `inf_library_install`
   (`libs/css/...`, `libs/js/header|footer/...`), site-wide through
   `inf_global_asset_write`.
6. **Verify** — `inf_page_health_scan` again (compare counts/`sha256`),
   `inf_css_legacy_scan` for any hand-written CSS, `inf_build_page` for the
   generated preview.

Example: *"migrate the old fatem-shop stylesheet"* →

1. `inf_css_audit` `includeMigration:true` — per-file legacy selector counts and
   the migrated utility stylesheet.
2. `inf_css_tailwind_migrate` with the CSS (and optionally the HTML) — utility
   classes per selector + migrated markup.
3. Apply classes to elements (`inf_component_classes_set` /
   `inf_editor_apply_changes`), register the utility CSS via
   `inf_library_install` (Tailwind gate: `allowCustomCss:true` + reason, and the
   legacy-selector guard must pass).

## 3. Approval model

- `confirm:true` — every renderer write (pages, OPFS, libraries, assets).
- No `liveApproval` concept: nothing leaves the device. No publish, deploy,
  tunnel, or WordPress calls exist in normal mode.
- `dryRun:true` default for installs (`inf_library_install`,
  `inf_assets_install`).

## 4. Reads

- Full-file tools (`inf_editor_page_source_get`, `inf_opfs_read`,
  `inf_page_architecture_get`, `inf_code_editor_get`, `inf_editor_get_page`,
  `inf_build_page`) return the complete content, warnings first
  (`SOURCE_CONTAINS_SECRET`, `LARGE_SOURCE` > 256 KB). No masking, no clipping.
- Only content whose serialized form exceeds the 16 MiB transport budget returns
  metadata + `offset/limit` paging guidance (`FILE_TOO_LARGE_FOR_TRANSPORT`).
- Bounded peeks (`limit`) carry `PARTIAL_READ` — never written back.

## 5. Server-side PHP & payments (scope)

Normal projects are static sites: there is no PHP runtime and no server, so a
"PHP handler" or a server-side payment integration is **not possible** and the
agent must say so plainly (rule: never create a separate app/server). What the
agent CAN offer:

- Hosted/redirect payment flows that need no server: Stripe Payment Links,
  PayPal hosted buttons, provider-hosted checkout scripts registered as JS
  libraries (`libs/js/footer/<name>.js` via `inf_library_install`).
- Forms posting to an external endpoint from the visitor's browser (page JS;
  network use is allowed and warned about by the guard).
- Recommend creating a WordPress project when real server code is required.

## 6. Very large projects (200+ pages, all custom CSS)

`inf_css_audit` pages deterministically: `maxFiles` (page size, default 24,
cap 40) + `offset`, and every result carries `total`, `scanned`, `offset` and
`nextOffset` (null when finished). The agent's contract:

1. Sweep: loop `inf_css_audit { includeMigration:true }` following `nextOffset`
   until it is null; keep the per-file `legacyCount`s.
2. Plan: summarize which pages/files carry the most legacy selectors and get
   ONE explicit user approval for the batch plan (per-write `confirm:true`
   still applies to every page write).
3. Migrate page by page: audit batch → `inf_css_tailwind_migrate` (CSS + HTML)
   → apply classes → `inf_page_assets_write` for non-open pages / canvas for
   the open page. Never write a page the user did not approve in the plan.
4. Verify between batches with `inf_page_health_scan` (bytes/sha256
   fingerprints prove movement) and report progress with counts.
5. In practice the heavy CSS should land in a shared `libs/css/<name>.css`
   utility stylesheet so per-page CSS shrinks instead of being duplicated.

## 7. Device isolation

No tool in normal mode (or any mode) reads the developer's filesystem: no
`read_file`, `write_file`, `search_code`, `run_command`, no Node scripts. The
only inputs are the renderer bridge (OPFS/project data), bounded product docs
(`public/docs` via `inf_read_doc`), and typed tool arguments.

## 8. Registration map (where to change what)

| Change | File |
| --- | --- |
| Route table / guards | `mcp/src/storage-routing.js` |
| Guard rules (HTML/CSS/JS/helmet) | `mcp/src/page-architecture-guard.js` |
| Tailwind gate | `src/desktop/mcpRendererBridge.js` → `assertTailwindCssWrite` |
| Renderer ops | `src/desktop/mcpRendererBridge.js` + `mcp/src/editor-capabilities.json` |
| MCP tool schemas | `mcp/src/renderer-tools.js` |
| Agent rules | `mcp/src/structure.js`, `mcp/src/prompts.js` |
| CSS → utilities migration | `mcp/src/tailwind-migrate.js` |
| Health scan / audit core | `mcp/src/page-health.js` |
