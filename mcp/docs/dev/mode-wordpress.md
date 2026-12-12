# DEV ONLY — MCP behavior in WORDPRESS mode (WordPress-connected projects)

Developer documentation. NOT under `public/docs` (the surface `inf_read_doc`
exposes to agents) and never exposed through MCP resources.

WordPress mode = a project whose `appType` is `wordpress` with a saved WP
connection in project data (`wp_meta`). The WordPress site (plugin
`infinitely-api/v1` REST routes) plus project data are the source of truth.
Local OPFS holds only mirrors and generated output.

---

## 1. Where content lives (verified against `wordpress-plugin/infinitely-1.3.1.zip`)

| Content | Storage | Read path | Write path |
| --- | --- | --- | --- |
| Page HTML | post meta `inf_meta[save_state].html` | `inf_wp_pages_export`, `posts-with-inf-meta`, editor canvas after select | `wp_save_code` (REST `save-code`), `inf_page_architecture_apply` + publish |
| Page CSS/JS | post meta `inf_meta[save_state].css/.js` | same as above | `inf_page_assets_write` (project data mirror) + `liveApproval:'PUBLISH NOW'` → `save-code` REST |
| Helmet | post meta `inf_helmet` (+ core post fields) | `inf_wp_helmet_get` | `inf_wp_helmet_publish` |
| Global CSS/JS | WP media attachments slug `global-css` / `global-js`; local mirrors `global.css`, `global.js` at OPFS root | `inf_wp_global_*`, code manager | `inf_wp_global_regenerate` (fresh `liveApproval`) / code manager save |
| Libraries | WP media + `inf_config` option (`cssLibs`, `jsHeaderLibs`, `jsFooterLibs`) | `inf_libraries_list` | libraryInstaller modal path only (`inf_library_install` is blocked: `WORDPRESS_LIBRARY_INSTALL_UNSUPPORTED`) |
| Media/assets | WP media library | `inf_wp_media_list/get` | `inf_wp_media_upload` (+ typed update/delete) |
| Tokens | `inf_config` / token meta | `inf_wp_tokens_get` | token tools + `fillToken` UI action |
| Queries / conditions | `inf_config` | `inf_builder_feature_get` | `inf_builder_feature_apply` (never hand-patch `inf_config`) |
| Snippets | plugin snippets table | `inf_snippets_list` | `inf_snippet_*` (validate-before-write, nonce bootstrap) |
| Page selection | localStorage `wp_page_config` (`{id, link, ...}`) | `inf_editor_get_page` | `inf_wp_pages_select` |

`save_code.php` semantics relied on by the MCP:
- `meta` keys are **merged** per save_state (`$post_meta[$save_state][$key] = $value`),
  so a partial payload (e.g. only `css`/`js`) never wipes `html`.
- `global` is written only when non-empty — the MCP always sends `global: {}`
  from `inf_page_assets_write` so globals are never overwritten there.

## 2. Page code flow for an agent (WordPress)

*"Update the shop page styling and JS"*

1. **Select/read** — `inf_wp_pages_list` → `inf_wp_pages_select` (confirm) if a
   different page is needed; `inf_wp_pages_export` or
   `inf_page_architecture_get` for the current state.
2. **Style on the canvas** — open page HTML/CSS still goes through the editor
   canvas/API (same as normal mode; Tailwind/utility rules identical).
3. **Page CSS/JS** — `inf_page_assets_write`:
   - Always mirrors into project data (`current_inf_meta[save_state]`,
     `currentEditingPage`) — same shape the WordPress code manager persists.
     No local `css/<page>.css` / `js/<page>.js` is created
     (`WORDPRESS_LOCAL_FILE_FORBIDDEN` guards generic OPFS writes).
   - With fresh `liveApproval:'PUBLISH NOW'` (+ `confirm:true`) the renderer
     also calls `wp_save_code({ post_id, meta: { html, css, js }, global: {},
     save_state })` → REST `save-code`, and returns
     `wordpressPublished: true` with `postId` / `postLink`.
   - Without it, the result says `wordpressPublished: false` and tells the
     agent the publish is pending.
4. **Verify** — `inf_wp_pages_export` (server truth),
   `inf_page_health_scan` (local mirror), `inf_wp_audit` for gateway calls.

### Motion in WordPress mode

GSAP animations are still created through the Motion handler only:
`inf_builder_feature_apply` `feature:"motion"`. The builder stores the motion
record in project data and regenerates the WordPress variant
(`script_for_wp` + `isWordpress` flag) itself, so nothing has to be hand
written into the page payload.

The same server-side gate applies to the live publish path: raw GSAP in the
`inf_save_page_code` payload (`meta.js`, `meta.html`, `meta.css`, `global.js`)
is rejected with `MOTION_HANDLER_REQUIRED` before the REST call is made
(`mcp/src/motion-guard.js`).

### inf_config sync (enforced)

On WordPress projects the plugin renders from the `inf_config` option, so the
bridge keeps it in lockstep with project data. Every project-data save
merges the full record into `inf_config` (with `currentEditingPage` /
`current_inf_meta` stripped, exactly like the builder's publish flow):

- `inf_project_store` (every builder save),
- `inf_page_architecture_apply`, `inf_page_assets_write` (page-code mirror),
- `inf_project_settings_patch`,
- `inf_builder_feature_apply` (themes, fonts, queries, conditions,
  interactions, motions — theme/font applies already merged into `inf_config`
  themselves; the extra merge is idempotent).

A failed merge fails the write (`WORDPRESS_CONFIG_SYNC_FAILED`), so the
builder and the live site cannot diverge silently.

## 3. CSS audit in WordPress mode (`inf_css_audit`)

The audit audits the **real** WordPress CSS surfaces, not local files:

- **Page CSS**: renderer op `page.cssAudit` calls
  `wp_get_posts_with_inf_meta({ projectId })` (REST `posts-with-inf-meta`,
  read-only) and audits `inf_meta[save_state].css` per post
  (`origin: "wordpress-meta"`, entries keyed `wordpress:post-<ID>`).
- **Global CSS**: local OPFS mirrors `global.css` (WP-mode root file the code
  manager syncs) and `global/global.css` when present
  (`origin: "global"`).
- **Libraries**: `cssLibs` entries with a local `libs/css/...` mirror are read
  from OPFS; library files that live only in WP media are visible through
  `inf_libraries_list` / `inf_wp_media_*` and are not fetched by the audit.
- Migration write-back: `inf_css_tailwind_migrate` produces the utility CSS;
  applying it publishes through `inf_page_assets_write` (meta) / libraryInstaller
  (libs) — never by writing local files.

If the REST read fails, the audit degrades gracefully: the entry gets
`readError` and everything else still audits (per-page isolation, same design
as `inf_page_health_scan`).

## 4. Approval model

- `confirm:true` — every write.
- **Fresh `liveApproval: "PUBLISH NOW"`** — every live WordPress mutation:
  page publish, helmet publish, media upload/update/delete, options, snippets,
  feature applies that touch `inf_config`, `inf_wp_global_regenerate`.
- `inf_wp_pages_select` needs only `confirm` (editor state change, not live).
- Every REST mutation goes through the typed tools (plugin-exact stringified
  payloads) or the audited universal gateway (`inf_wp_discover_routes` →
  `inf_wp_route_schema` → `inf_wp_request` with `inf_wp_audit`); snippet REST
  routes are excluded from the generic wrapper.

## 5. Server-side PHP & payments (scope)

WordPress mode allows PHP **only** as hook snippets through the dedicated
`inf_snippet_*` tools, in the restricted subset documented in
`infinitely://snippets/rules` (backend validates with `token_get_all()`):

- Allowed: assignments, escaped `echo`, `return`, `if/elseif/else`, `switch`,
  `foreach`, arrays, `isset/empty/??`, and ONLY functions from the site catalog.
  Hook variables (`$post_id`, `$post`, `$context`, `$args`, `$params`) are
  injected by the backend.
- Forbidden: filesystem/curl/socket/HTTP functions, process control,
  `include/require`, classes, object operators (`->`), static calls,
  superglobals, option/post/user mutations, `header()/setcookie()/mail()`,
  `eval`, dynamic calls, `while/for` loops, `try/catch`.

Consequences for payment work:

- A snippet **cannot** call a payment API server-side (no HTTP functions) and
  **cannot** host a webhook handler as a class → a real payment gateway plugin
  is out of MCP scope. The agent states this and the user installs the gateway
  plugin themselves.
- What the agent CAN do: hosted/redirect flows in the canvas (Stripe Payment
  Links, PayPal buttons via a registered library), WooCommerce cart/token
  routes (`cart`, `cart/add`, `cart/<id>` in the typed allowlist), and
  snippet-driven checkout HTML customization on WooCommerce hooks from the
  site catalog (e.g. echoing escaped markup on checkout hooks).

## 6. Very large projects (200+ pages/posts, all custom CSS)

- `page.cssAudit` fetches `posts-with-inf-meta` once (read-only REST) and pages
  deterministically over the result: `maxFiles` (default 24, cap 40) +
  `offset`; every result carries `total`, `offset`, `nextOffset`.
- The agent sweeps batches following `nextOffset`, summarizes per-post
  `legacyCount`s, gets ONE explicit user approval for the batch plan, then
  migrates post by post: `inf_css_tailwind_migrate` → apply classes →
  `inf_page_assets_write` (project data mirror; `liveApproval:'PUBLISH NOW'`
  publishes that post). Verification between batches via `inf_page_health_scan`
  (local mirror) and `inf_wp_pages_export` (server truth).
- Per-post publishes each carry fresh approval; the agent reports progress with
  counts and never bulk-publishes without the approved plan.

## 7. What does NOT exist in WordPress mode

- `inf_library_install` (blocked; use the libraryInstaller modal path:
  `inf_modal_open` → `libraryInstaller` → `inf_ui_control_run` upload → Install
  → verify with `inf_libraries_list`).
- Local per-page files (`css/<page>.css`, `js/<page>.js` writes rejected).
- Local asset installs (`inf_assets_install` →
  `WORDPRESS_ASSET_INSTALL_UNSUPPORTED`; use `inf_wp_media_upload`).
- The temporary public share link (`inf_project_share` is normal-projects only).

## 8. Failure isolation

Read tools never fail wholesale because one surface is unreadable: page health
scan and CSS audit return per-page/per-file `readError` entries. Renderer-side
REST reads degrade the same way. Live mutations fail closed: wrong/missing
`liveApproval` → structured error, no network call.

## 9. Integration metadata

A leftover `incomplete:true` WordPress integration on a `normal` project is
harmless metadata. WordPress behavior is driven by the active project's
`appType === "wordpress"` + saved connection, nothing else.
