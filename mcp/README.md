# Infinitely Local MCP Server

A local MCP server for the Infinitely website builder at
`D:\code projects\Infinitely-website-builder`. It supports three access modes:

- **Inside the desktop app:** a token-protected Streamable HTTP endpoint bound
  to `127.0.0.1`, a loopback-only HTTPS endpoint with a stable self-signed
  certificate, and a public HTTPS tunnel — fixed when a free local token is
  saved, otherwise an account-free temporary tunnel — all started automatically
  on app load and visible from the workspace **MCP** panel.
- **For source-level development only:** stdio via `mcp/src/index.js`, used by
  `mcp/start-mcp.ps1`. This mode has no renderer bridge and no active project
  context; normal users should use the in-app HTTPS/local links below.

No HTTP MCP endpoint is added to the WordPress plugin, and the plugin is never
edited or deployed by this package.

Developer documentation: see `mcp/docs/A_TO_Z_MCP.md` for an A-to-Z reference
of MCP tools, paths, guards, styling policy, and deploy behavior. Mode-specific
behavior (storage model, task flows, PHP/payment scope, large-project
migration) lives in `mcp/docs/dev/mode-normal.md` and
`mcp/docs/dev/mode-wordpress.md` — both are dev-only and intentionally outside
`public/docs`, so `inf_read_doc` never exposes them to agents.

Bundled design skills: `mcp/skills/` contains real upstream AI design skills
(UI UX Pro Max, Anthropic Frontend Design, Impeccable, Emil Kowalski animation
skills, Vercel Web Interface Guidelines) pinned by commit SHA with licenses and
provenance in `mcp/skills/PROVENANCE.md`. Agents discover them with
`inf_design_skills_list`, get the task workflow with `inf_design_workflow`, and
read full instructions with `inf_skill_read` (or the `infinitely://skills/{path}`
resource — the compatibility path for clients without Skills-Extension support).
See `mcp/docs/dev/design-skills.md`.

## Fastest start — inside the app

1. Launch Infinitely Studio — the MCP server starts automatically on app load
   and binds to the active project's saved data. No terminal or credentials.
2. In the workspace, click the **MCP** button to open the server panel and see
   the current local/public links.
3. For a cloud MCP connector that requires public HTTPS, click **Copy HTTPS
   link** and paste the URL into that client's custom connector field.
4. For a local client that can trust a self-signed certificate, click **Copy
   local HTTPS** and **Copy cert**. For a plain local client, click **Copy local
   link** instead.
5. Keep Infinitely Studio open with the MCP server running while the client uses it.

By default the public HTTPS link is an account-free Cloudflare Quick Tunnel to
the loopback MCP server: `https://<random>.trycloudflare.com/mcp?token=...`. It is
created automatically by the bundled `cloudflared` binary; there is no Cloudflare
login, tunnel token, DNS setup, terminal, `.env`, or credential form.

For a fixed hostname with no domain purchase, open the workspace **MCP** panel
and save a free ngrok authtoken once under **Free fixed HTTPS**. No card or paid
plan is required. Saving or removing that token, and rotating the MCP link token,
now restarts the MCP server automatically so the new tunnel/link takes effect
without a manual server restart. The token is encrypted in the app's local
user-data vault; if ngrok is already installed on the machine, its token is
detected automatically.
The app then uses the free account's assigned hostname, for example
`https://<assigned>.ngrok-free.app/mcp?token=...`. The MCP access token is also
encrypted in local user data, so the full copied URL stays the same across app
restarts instead of forcing Claude Desktop or Qwen Desktop to be reconfigured.
Free ngrok accounts may only use one static **dev domain**. The app therefore
never passes `--url` for a random host (the free plan rejects that with
`ERR_NGROK_313`); it lets ngrok select the account's dev domain automatically.
When the same hostname is returned on two consecutive runs, the app marks it
permanent and pins only that verified dev domain. If the account has not claimed
its free dev domain yet, ngrok issues a new random host each run; the MCP panel
shows **Temporary host** and a **Claim free permanent domain** button that opens
`https://dashboard.ngrok.com/domains`. Claiming it once is free, needs no card,
and makes the link permanent. If ngrok later refuses a pinned dev domain, the app
drops it, starts once with the automatic dev domain, and remembers the result; it
never silently leaves a dead URL in the dialog.
The Cloudflare Quick Tunnel is **not removed**: it keeps running beside the fixed
ngrok URL and is shown as a separate copyable temporary link in the MCP panel.
Use **Rotate MCP link token** in the dialog if you ever need to invalidate an old
link. If a hosted connector shows the free-plan warning page, add the static
header `ngrok-skip-browser-warning: 1` alongside the bearer token. Only the
loopback MCP port is forwarded; heavy files, builds, OPFS, and previews stay on
the local machine.

The app waits until the HTTPS link is reachable before enabling the copy button,
and the dialog can retry the tunnel if the network is temporarily unavailable.
The local link remains a private `http://127.0.0.1:<port>/mcp?token=...` URL for
clients running on the same computer. The local HTTPS link is
`https://localhost:<port>/mcp?token=...` (the listener still binds only to
`127.0.0.1`); it uses a stable self-signed server certificate that the client
must explicitly trust. It does not replace the public tunnel for cloud connectors.

The local listeners use fixed loopback ports: HTTP `54606` and HTTPS `54607`.
If one is already occupied, the next free port is chosen once, remembered in
local user data, and reused on later runs; the public tunnel always targets the
active HTTP port. The port file contains no token or project data.

The UI shows only masked links, and routine status calls never return the real
token. Every request still requires that token, including requests through the
public HTTPS tunnel. The tunnel forwards only to the loopback port and dies with
the MCP session; the HTTP server is never bound to a public interface.

### Public tunnel limits

A Quick Tunnel is deliberately temporary: the hostname changes on every run, it
has no uptime guarantee, Cloudflare allows about 200 in-flight requests before
returning `429`, and it does not support SSE. Some hosted MCP connectors also
reject `trycloudflare.com` hostnames before sending any request. There is no
published bandwidth quota, but this mode is for development/evaluation, not a
permanent connector URL.

The free fixed-link mode is designed for MCP control traffic, not for moving
whole projects across the internet. The free ngrok plan currently includes one
assigned dev hostname, up to three online endpoints, 20,000 HTTP requests and
1 GB of transfer per month; that is far beyond normal tool-call traffic because
files and builds stay local. No free fixed hostname is literally unlimited, and
the URL still stops working when Infinitely Studio is closed. If you later own a
domain, a Cloudflare named tunnel can provide a branded hostname. The default
mode stays zero-input and does not ask for credentials.

The server is available in every project: normal builder projects, WordPress
projects, and future integrations. Call `inf_builder_status` and
`inf_integrations` first to discover the active project and what is saved on it.
Integration-specific tools (for example the WordPress REST gateway) apply only
when that integration is saved on the active project; workspace, builder, editor,
page source, screenshot, OPFS, store/load, and context tools work in all projects.
Agents can discover, open, create, rename, delete, export, import, and restore
workspace projects with `inf_local_projects` and the `inf_project_*` tools; all
project mutations require `confirm:true`. Never ask the user for a site URL,
username, password, `.env` file, or terminal command.

When writing canvas HTML, keep it a clean body fragment with `v-scope` and
long-form petite-vue directives. The renderer adds `class="no-drop"` only to
genuine empty decorative spacers so the editor does not paint a "Drop Here"
box; hand-written empty `no-drop` placeholders are rejected by the architecture
guard.

The complete builder surface is published as a table at
`infinitely://builder/suites` and by `inf_builder_suites`. Each feature is a
named, validated suite over allowlisted renderer operations. Discover the table,
then run suites one at a time with `inf_builder_suite_run` (`dryRun:true` gives
the exact resolved steps). Write suites need `confirm:true`; external/live
suites also need `liveApproval:"PUBLISH NOW"`. Surfaces with no safe typed path
are published at `infinitely://builder/gaps`; do not fake them with selectors,
scripts, unallowlisted commands, or generated-file writes. The same registry
covers WordPress tokens/traits/media/settings/pages, REST models, global asset
regeneration, the bundled-plugin snippet security mismatch, and WooCommerce cart
routes.

Builder config is the source of truth. Use `inf_builder_features`,
`inf_builder_feature_get`, `inf_builder_feature_validate`, and
`inf_builder_feature_apply` for themes, fonts, WordPress queries/conditions,
interactions, and motions. Interaction and motion records expose stable ids so
`operation:"create|update|delete|clone|instance|unlink_instance"` can manage the
whole lifecycle through the same builder validators and save paths as the in-app
AI; builder-owned CSS/GSAP output is regenerated from config.
`css/infinitely-themes.css`, `css/fonts.css`, `css/inf-all-styles.css`,
`inf-all-header-scripts.js`, `inf-all-footer-scripts.js`, `global/global.css`,
`global/global.js`, and `local.js` are generated outputs and
are rejected by OPFS/file write tools. For a font, call `inf_builder_feature_get` with `feature:"font"` and
`query:"family"` to find exact builder-catalog families/variants, install through
`inf_builder_feature_validate` + `inf_builder_feature_apply`, and verify it in
project config; writing only a family name in markup is not an install.

## Design system and theme variables (enforced)

The design system is the project's theme in project data
(`projectData.themes`), and its variables are emitted as `:root { --... }`
CSS variables in the builder-generated `css/infinitely-themes.css`
(`[data-theme]`/`:root[data-mode]` for non-default themes/modes).

- **Ask first.** Theme creation requires the user's answers:
  `inf_builder_feature_apply feature:'theme'` with
  `brief:{colors, fonts, mood, references, brand}` and `userApproved:true`.
  Without them the server rejects the apply (`DESIGN_BRIEF_REQUIRED`,
  `USER_APPROVAL_REQUIRED`) - the agent may not invent a brand.
- **One apply.** Create the theme with `args.operations` = `add_theme` +
  `set_variables` (real `--names`) + `set_defaults`. A theme without
  variables or defaults is rejected by the validator, because only a default
  theme with variables produces `:root` variables.
- **CSS uses the variables.** Page CSS, global CSS, library CSS and canvas
  style rules must reference `var(--color-...)`; hard-coded colors are
  rejected with `THEME_VARIABLE_REQUIRED`. The only escape is
  `allowRawColors:true` plus a reason.
- **No theme, no page.** Page HTML, CSS and JS writes require the design
  system (`DESIGN_SYSTEM_REQUIRED`); skipping it needs
  `designSystemConfirmed:true` plus a reason
  (`DESIGN_SYSTEM_SKIP_REASON_REQUIRED`).

## WordPress inf_config sync (enforced)

On WordPress projects the option `inf_config` is the server-side copy of the
project data - the plugin renders from it. Every project-data save through
the bridge therefore merges the updated project record into `inf_config`
with the same payload the builder's own publish flow uses
(`currentEditingPage`/`current_inf_meta` stripped):

- `inf_project_store` (every builder save),
- `inf_page_architecture_apply`,
- `inf_page_assets_write` (project-data mirror),
- `inf_project_settings_patch`,
- `inf_builder_feature_apply` (themes, fonts, queries, conditions,
  interactions, motions).

A failed merge fails the write with `WORDPRESS_CONFIG_SYNC_FAILED` so the
builder and the live site can never diverge silently. Do not edit
`inf_config` through raw REST calls.

GSAP animations are **forced through the Motion handler**. Every animation must
be created with `inf_builder_feature_apply` `feature:"motion"` - the same handler
the Motion builder panel (`Motion.jsx`) uses - and the server enforces it: raw
GSAP in any agent-authored payload (page JS, page HTML, global JS, Monaco edits,
canvas proposals, and the WordPress `inf_save_page_code` payload) is rejected
with `MOTION_HANDLER_REQUIRED` before the write reaches the builder. Blocked
content includes `gsap.*` calls (`gsap.to`, `gsap.fromTo`, `gsap.timeline`,
`gsap.registerPlugin`, `gsap.utils`), `ScrollTrigger`/`SplitText`/`Flip` plugin
calls, `TweenMax`/`TweenLite`, hand-written `<script src="...gsap...">` tags,
GSAP imports and GSAP CDN URLs. The builder stores the motion record, stamps
`motion-id` on the component and regenerates the GSAP output (including the
WordPress variant) itself.

Animation keyframes are typed CSS records too: discover exact name/path pairs with
`inf_keyframes_get`, dry-run with `inf_keyframes_validate` (steps are
`{ values:["0%","100%"], declarations:[{ property, value }] }`), then use
`inf_keyframes_apply` / `inf_keyframes_delete` with `dryRun:false`,
`confirm:true`, and fresh `liveApproval:"PUBLISH NOW"`. They go through the
builder's `keyframesGetterWorker` save/remove commands; builder-managed CSS is
never hand-written through OPFS.

Before styling or adding behavior, call `inf_project_settings_get` and
`inf_libraries_list`. If Tailwind is enabled, write Tailwind utility classes in
canvas HTML and add custom CSS only where utilities/theme variables cannot express
the result. Apply visual HTML/CSS to the currently open page through
`inf_editor_propose_changes` / `inf_editor_apply_changes` with `kind:"canvas"` or
`kind:"css"`. For a non-open page, while the user keeps editing the current canvas,
write `editor/pages/<other>.html` with `inf_editor_page_source_set` and
`css/<other>.css` / `js/<other>.js` with `inf_page_assets_write` or
`inf_page_architecture_apply`. Never raw-write generated `css/index.css`, and never
raw-write the open page's `css/<page>.css`. Agent shared CSS belongs in
`libs/css/<name>.css` and agent JS in
`libs/js/header/<name>.js` or `libs/js/footer/<name>.js`, registered with
`inf_library_install` using `content`; page-only JS may use
`js/<current_page>.js`. Never call `inf_editor_page_save` after final asset
writes because the builder regenerates preview CSS from the canvas.

For WordPress projects, `inf_library_install` is rejected and
`inf_wp_media_upload` only creates media attachments. To persist a CSS/JS
library, open modal `libraryInstaller`, discover the hidden file input and row
Install button with `inf_ui_control_list`, upload with `inf_ui_control_run`
action `upload`, then click Install. That builder path runs
`LibraryUploader` → `JsLibrary.executeInstall()` → `wp_upload_file()` →
`db.projects.update()` on `cssLibs`/`jsHeaderLibs`/`jsFooterLibs` →
`wp_update_option({ optionName: "inf_config" })`. Verify with
`inf_libraries_list`.

When a component repeats, choose the right reusable record first: a symbol is for
the same finished component used multiple times with identical structure, content
and behavior and linked global updates; a dynamic template is for the same
component/layout reused with different content, data/tokens, or behavior as
independent variants. Symbols and dynamic templates use builder-owned records only.
Discover stable ids with `inf_symbols_list` / `inf_templates_list`; create, rename,
insert instances, delete symbols, and create/delete templates with the matching
`inf_symbols_*` / `inf_templates_*` tools. Both create tools use the currently
selected canvas component; no raw HTML, arbitrary OPFS paths or generated asset
paths are accepted. Every write needs `dryRun:false`, `confirm:true` and fresh
`liveApproval:"PUBLISH NOW"`. `inf_templates_*` manage builder dynamic templates,
not WordPress page templates; use `inf_wp_pages_create` for a WordPress post or
`inf_template` item. Symbol source code continues to use the `symbolCodeEditor`
owner through `inf_code_editor_get/set/save`.

The full Infinitely AI rule set is sent in the MCP `initialize` instructions and
is also available as `infinitely://rules`. It covers grounding and evidence,
selection freshness, small confirmed writes, petite-vue `${ }` interpolation and
long-form directives, no-drop, page-truth/OPFS boundaries, feature order,
interactions, motion, Tailwind v4, frontend/human-crafted design, WordPress
queries/conditions, security validation, and Arabic/English tone. Prompts such
as `infinitely_build_feature` and `infinitely_context_first_implement` tell
agents to read it before editing.

Saved connection details are read from the active project automatically and held
only in memory for the MCP session. No password or MCP token is written into an
MCP client config.

The server and tunnel run in the Electron main process and stop when the app
quits or you press Stop. They are included in `npm run electron:build:app` and
need no separate Node installation. The bundled Windows binary is
`cloudflared` 2026.11.2, SHA-256
`555b46c85582461d189cac30d14ad05480d612613801be9f110b8ce08c5b2113`.

For source-level development only, `mcp/.env` and `mcp/start-mcp.ps1` still work.
They are not the normal-user path and are never required by the in-app server.

## Install

Dependencies are installed inside this nested package:

```sh
cd "D:\code projects\Infinitely-website-builder\mcp"
npm install
npm test
```

## Connect a remote MCP client

Use the in-app MCP dialog. It provides one generic link for any Streamable HTTP
client: `http://127.0.0.1:<port>/mcp?token=...` locally,
`https://localhost:<port>/mcp?token=...` with an explicitly trusted local
certificate, or the public HTTPS tunnel for hosted connectors — fixed when a
free token is saved, otherwise `https://<random>.trycloudflare.com/mcp?token=...`.
The same endpoint and token work for Claude
Desktop, OpenCode, Qwen, and any other MCP client that supports Streamable HTTP;
there is no client-specific config writer, Claude-only setup, `.env`, or
terminal step. Use **Copy link** in the dialog to place the real URL on the
clipboard; status calls always mask it.

If a client rejects the loopback URL, use the public HTTPS link. If it rejects
the temporary Quick Tunnel hostname, save a free fixed-link token in the MCP
panel to get a stable HTTPS hostname without buying a domain. If you later own a
domain, an authenticated Cloudflare Tunnel can provide a branded hostname.

`inf_status` reports presence and discovery hints only, never secrets. In-app
sessions set `INFINITY_MCP_IGNORE_FILE_CONFIG=1` so a stale disk config from
another project can never be mixed with the active builder project.

### Source-level development (advanced)

`mcp/.env` and `mcp/config.json` are developer fallbacks for running the stdio
server without the desktop app. They do not supply the renderer bridge or active
project context and are never advertised to agents. `inf_status` reports
presence only and never echoes secrets.

## Tools

Read-only / connection:

- `inf_status`, `inf_get_structure`, `inf_list_docs`, `inf_read_doc`
- `inf_list_projects` (workspace alias of `inf_local_projects`; no WordPress
  connection needed), `inf_local_projects`, `inf_project_open` (confirm:true)
- Legacy WordPress-only: `inf_open_project`, `inf_get_project`, `inf_list_pages`,
  `inf_get_page_code`
- `inf_snippets_catalog`, `inf_snippets_list`, `inf_snippet_validate`
- Integration discovery: `inf_integrations` (redacted, works for normal,
  WordPress, and future-integration projects)
- Workspace: `inf_local_projects` (optional `query` / `appType` filters),
  `inf_project_get_state`, `inf_project_recoveries`, `inf_project_export`
- Renderer context: `inf_builder_status`, `inf_builder_suites`, `inf_editor_get_page`,
  `inf_editor_get_selection`, `inf_build_page`, `inf_opfs_list`,
  `inf_opfs_read`, `inf_project_get_state`, `inf_capture_screenshot` (saving or
  thumbnail updates require `confirm: true`)
- Page validation: `inf_page_architecture_get`, `inf_page_architecture_validate`,
  `inf_page_health_scan` (all-pages guard + real JS/CSS syntax checks in one
  low-token call), `inf_css_audit` (project-wide legacy-CSS audit with
  `maxFiles`/`offset` paging and optional per-file migration preview),
  `inf_css_tailwind_migrate` (converts custom CSS into utility classes and can
  apply them to HTML), `inf_css_legacy_scan`
- Editor discovery: `inf_editor_capabilities`, `inf_editor_pages_list`,
  `inf_editor_page_source_get`, `inf_editor_state_get`,
  `inf_editor_command_list`, `inf_panel_list`, `inf_modal_list`,
  `inf_modal_active_get`, `inf_dialog_list`, `inf_ui_action_list`,
  `inf_ui_control_list`, `inf_ui_tree_read`, `inf_ui_control_wait`,
  `inf_code_editor_list`, `inf_code_editor_get`, `inf_console_read`
- Typed builder records: `inf_directives_catalog`,
  `inf_directives_validate`, `inf_traits_get`, `inf_layers_tree`,
  `inf_blocks_list`, `inf_blocks_search`, `inf_builder_data_get`,
  `inf_styles_rule_get`, `inf_rest_model_list`, `inf_rest_model_get`
- Typed WordPress: `inf_wp_tokens_get`, `inf_wp_settings_get`,
  `inf_wp_pages_list`, `inf_wp_pages_export`, `inf_wp_helmet_get`,
  `inf_wp_media_list`, `inf_wp_media_get`, `inf_wp_cart_get`

  `inf_wp_pages_list` applies `search`/`postType` filters locally because the
  bundled plugin ignores them on some routes, and adds a string `postId` to
  every item. `inf_wp_tokens_get` takes scope variables as objects
  (`{name, query|query_id|pagination_query_id|source|index|data}`), never bare
  strings or SSR URL variables.

Mutating (all require `confirm: true`):

- `inf_wp_rest` for mutating methods
- Typed WordPress mutations: `inf_wp_settings_update`, `inf_wp_pages_create`,
  `inf_wp_pages_delete`, `inf_wp_pages_import`, `inf_wp_helmet_publish`,
  `inf_wp_media_update`, `inf_wp_media_delete`, `inf_wp_cart_add`,
  `inf_wp_cart_remove` (all require `confirm:true` and fresh
  `liveApproval:"PUBLISH NOW"`; `dryRun:true` plans without any network call)
- `inf_wp_pages_select` changes the open editor page through discovered stable
  UI ids; it needs `confirm:true` but no live approval because it does not
  publish anything. Page switches use one bounded load path and do not repeat
  the unsaved-changes dialog, so confirming cannot leave the editor behind an
  infinite loader.
- Animated lists use `v-auto-animate="true"` on the container whose direct
  children change, but v-auto-animate can accept keyframs and can cause
  conflicts with some cases; avoid combining it with existing keyframe/scroll
  animations.
- `inf_save_project_meta`, `inf_update_option`, `inf_save_page_code`
- `inf_snippet_create`, `inf_snippet_update`, `inf_snippet_delete`,
  `inf_snippet_execute` (all require `confirm:true` and fresh
  `liveApproval:"PUBLISH NOW"` because they change live WordPress state)
- Page/asset writes: `inf_page_assets_write` (page JS always `js/<page>.js`;
  CSS only for non-open pages; WordPress stores page code in project data and
  publishes through the plugin `save-code` REST route with fresh
  `liveApproval:"PUBLISH NOW"`), `inf_page_architecture_apply`,
  `inf_global_asset_write` (site-wide `global/global.css|js`), `inf_assets_install`
  (normal projects: `assets/<name>` + project data `assets`; WordPress projects
  use `inf_wp_media_upload`), `inf_page_helmet_set`,
  `inf_page_architecture_get`/`apply`
- Workspace writes: `inf_app_reload`, `inf_project_open`, `inf_project_create`,
  `inf_project_rename`, `inf_project_delete`, `inf_project_recover`,
  `inf_project_recovery_delete`
- Builder suites: `inf_builder_suite_run` (`dryRun:true` is read-only; write suites need `confirm:true`, external/live suites also need `liveApproval:"PUBLISH NOW"`)
- Renderer writes: `inf_editor_apply_changes`, `inf_opfs_write`,
  `inf_opfs_delete`, `inf_project_store`, `inf_project_export`,
  `inf_project_load`
- Editor page tools: `inf_editor_page_source_set`, `inf_editor_page_save`,
  `inf_editor_page_create`
- Editor UI tools: `inf_editor_command_run`, `inf_editor_selection_set`,
  `inf_editor_device_set`, `inf_panel_set`, `inf_modal_open`,
  `inf_modal_close`, `inf_dialog_open`, `inf_dialog_close`,
  `inf_ui_action_run`, `inf_ui_control_run`, `inf_code_editor_set`,
  `inf_console_clear`, `inf_editor_device_custom_set`, `inf_editor_zoom_set`,
  `inf_component_toolbar_run`
- Typed builder records: `inf_traits_set`, `inf_directives_set`,
  `inf_layers_move`, `inf_layers_selectable`, `inf_blocks_insert`,
  `inf_styles_rule_set`, `inf_styles_rule_remove`,
  `inf_styles_rule_run` (non-`get` actions)
- REST model records: `inf_rest_model_create`, `inf_rest_model_update`,
  `inf_rest_model_delete`, `inf_rest_model_response_clear` (all require
  `dryRun:false` and `confirm:true`)
- Live WordPress renderer paths: `inf_wp_global_regenerate`,
  `inf_wp_media_upload` (require `confirm:true` even for dry runs, and
  `dryRun:false` plus fresh `liveApproval:"PUBLISH NOW"` to execute)

`inf_ui_control_list` discovers visible buttons, links, inputs, selects,
checkboxes, tabs, menu options, and editable fields. `inf_ui_tree_read` adds a
bounded hierarchy for context, `inf_modal_active_get` identifies the open modal,
and `inf_ui_control_run` acts only on discovered ids (`click`, `toggle`, `fill`,
`fillToken`, `select`, `selectOption`, `check`, `uncheck`, `focus`, `hover`,
`scrollIntoView`, `key`, `upload`, `read`). `fillToken` takes a discovered field
id and a bare `tokenKey`, inserts `{{tokenKey}}` only inside
`inf-tokens-container`, refuses `inf-tokens-ignore`, and preserves caret and
native input events. `inf_ui_control_wait` polls for
async visibility, enabled state, value, or text. `focus`, `read`, `hover`,
and `scrollIntoView` are read-only; all other control actions require
`confirm: true`, including bounded base64 uploads to discovered file inputs. Controls whose discovered id/label indicates a publish, deploy, upload, sync, save, or apply action also require fresh `liveApproval:"PUBLISH NOW"`. Monaco editors are discovered with `inf_code_editor_list`, read in full with
`inf_code_editor_get`, and changed as complete values with `inf_code_editor_set`
(`confirm: true`). Persistence uses `inf_code_editor_save` through the owning
modal and requires `confirm: true` plus fresh `liveApproval:"PUBLISH NOW"`.
The console feed is read with `inf_console_read` and cleared
with `inf_console_clear` (`confirm: true`). Custom preview device, absolute
zoom, and component toolbar commands use `inf_editor_device_custom_set`,
`inf_editor_zoom_set`, and `inf_component_toolbar_run` (`confirm: true`). No
tool accepts CSS selectors, scripts, atom names, hidden secret fields, or
arbitrary commands.

Page edits must target the live canvas or `editor/pages/<page>.html`.
`index.html`, `pages/*.html`, `html/*.html`, and `editor/pages/*.html` are
rejected by the generic file writers; generated preview output is read-only.
`inf_build_page` is read-only and no longer writes preview files. If a renderer
write fails, the client must stop and report the exact error, not fall back to
generated files or manual paste instructions.

For a visible agent edit while you are in the workspace, call
`inf_project_open` with `confirm: true`; it activates the project, navigates
into the editor view, waits for the live canvas on normal projects, and rebinds
the session. When another project is already open, the switch is atomic: the
current project is closed first (its editor is unmounted through the workspace)
and the target project is opened afterwards, so the two are never mounted at the
same time and the old canvas can never write into the new project's storage.
`inf_project_create` with `confirm: true` creates a normal project **and opens
it** (the previous project is closed and the new one becomes active); pass
`open: false` to create without switching. Then call
`inf_editor_page_source_set` (or `inf_editor_apply_changes`) on the open page,
and the canvas updates immediately. `inf_app_reload` with `confirm: true` is a
last resort for genuinely stale renderer state: the MCP reply is sent first,
then the renderer reloads. Do not reload after ordinary editor writes.

`inf_wp_rest` deliberately excludes snippet routes so validation and nonce
handling cannot be bypassed; use the dedicated `inf_snippet_*` tools instead.
Typed WordPress tools are preferred over the generic gateway for their fixed
surfaces: they accept no arbitrary route or method, redact token live values,
and require `dryRun` → `confirm:true` → fresh `liveApproval:"PUBLISH NOW"` before
any live mutation. Reads return redacted context only.

## Testing environment for agents (built-in Electron test windows)

Many MCP clients have no integrated browser, so an agent that just built a
page had no way to verify the generated output. The builder ships its own
testing environment - sandboxed Electron windows that load the **built page
output** (what a visitor actually gets; normal projects serve the generated
page from the app origin, WordPress projects the selected live page):

- `inf_test_window_open` (confirm:true) - open the window (max 4; optional
  size, `show`, `devtools:true`);
- `inf_test_window_console` - console messages + failed loads (missing
  css/js/images, runtime JS errors);
- `inf_test_window_dom` - bounded markup checks (exists? visible? text?
  rect? attributes?);
- `inf_test_window_eval` - custom JSON-safe assertions inside the page
  (confirm:true; bounded output; hard timeout);
- `inf_test_window_screenshot` - bounded base64 PNG/JPEG proof;
- `inf_test_window_resize` - breakpoint checks;
- `inf_test_window_close` / `inf_test_window_list`.

The windows are plain viewers: no preload, no node, sandbox on, no editor,
and **no license/activation surface** - they cannot bypass or force
activation, they only render what was already built. Every channel goes
through the desktop's secure IPC handler and every read is bounded.

Device-filesystem tools do not exist: there is no `inf_read_file`,
`inf_write_file`, `inf_search_code`, or `inf_run_command`. Project files are
reachable only through the renderer bridge (OPFS/project data) and the typed
editor/library/assets tools; docs paths are confined to `public/docs`.

Reads never mask and never clip: full-file tools (`inf_editor_page_source_get`,
`inf_opfs_read`, `inf_page_architecture_get`, `inf_code_editor_get`,
`inf_editor_get_page`, `inf_build_page`) return the complete content with
safety warnings placed first (`SOURCE_CONTAINS_SECRET`, `LARGE_SOURCE` for
files above 256 KB). Only a payload whose serialized form exceeds the 16 MiB
transport budget returns metadata plus `offset/limit` paging guidance instead
of content. Bounded peeks carry a `PARTIAL_READ` warning and must never be
written back. Ordinary aggregate tools stay bounded at about 64 KB.

## Self-service extensions (JS APIs)

Users can add features by creating reviewed JS/Markdown files:

- **MCP tool:** `mcp/extensions/<name>.mjs` exporting `spec` with `run(args, ctx)`.
- **Infinitely AI tool:** `src/ai/extensions/<name>.js` using `registerTool(...)` or exporting `tool/tools`.
- **AI skill:** `src/ai/extensions/skills/<name>.md`.

MCP never executes code passed in tool arguments. Use `inf_extension_scaffold` with `dryRun:true`, then `confirm:true` to create starter files; edit the generated code, restart Infinitely Studio/MCP, and verify with `inf_extension_list`. Secret-looking argument names are rejected. Write/live extensions require `confirm:true`; live extensions also require fresh `liveApproval:"PUBLISH NOW"`.

## Snippet behavior

Snippet routes use admin Basic auth plus a nonce. The client bootstraps with
nonce-free `GET /snippets/nonce` and sends `X-WP-Nonce` on **every** other
snippet route, including catalog, list, validate, execute, and mutations. The
same cached nonce is used for validate + create/update.

- `inf_snippets_catalog` returns the backend catalog with exact hook keys:
  `type`, `is_filter`, `args`, `accepted_args`, `source`, `description`.
- Non-manual hooks take `is_filter` and `accepted_args` from the catalog.
- `inf_snippet_create` / `inf_snippet_update` always call
  `POST /snippets/validate` first and block on validation errors.
- Restricted PHP subset: ordinary local variables created by assignment or
  `foreach` are allowed (for example `$labels[] = ...` or
  `foreach ($args as $k => $v)`). Superglobals, `$GLOBALS`, `$this`, filesystem,
  network, process, and dynamic-code constructs remain blocked. The backend
  catalog `safety` array is authoritative.

## Resources and prompts

Resources:

- `infinitely://structure/builder`
- `infinitely://structure/plugin`
- `infinitely://hooks`
- `infinitely://endpoints`
- `infinitely://schemas/snippet`
- `infinitely://snippets/rules`
- `infinitely://docs/{path}` (path-encoded relative paths under `public/docs`)

Prompts become OpenCode commands:

- `/infinitely:infinitely_explain_structure`
- `/infinitely:infinitely_build_feature`
- `/infinitely:infinitely_write_snippet`
- `/infinitely:infinitely_open_project`
- `/infinitely:infinitely_context_first_implement`

## Live publish/deploy approval

A plain `confirm:true` is not enough for a live site-state change. The gate is
explicit, not keyword-based:

- `inf_wp_rest`: mutating calls to options, meta updates, settings, save-code,
  helmet updates, post insert/delete/update, symbol updates, media, uploads,
  and cart routes require `liveApproval: "PUBLISH NOW"`. Read/render routes stay
  confirm-only.
- `inf_page_assets_write` on WordPress projects: publishing page CSS/JS through
  the plugin `save-code` route requires fresh `liveApproval:"PUBLISH NOW"`;
  without it the code is stored in project data only.

Ask the user for fresh approval for that specific operation every time; never
reuse an earlier approval. Error messages never echo params or body values.

## Verification

```sh
cd "D:\code projects\Infinitely-website-builder\mcp"
npm test
npm audit
```

`test/smoke.mjs` starts the server over stdio, completes the initialize
handshake, verifies the advertised tools, prompts, resources, and resource
templates, checks `inf_status` redaction, confirms the device-filesystem tools
(`inf_read_file`, `inf_write_file`, `inf_search_code`, `inf_run_command`) are
absent, that generated preview paths are rejected by `inf_opfs_write`, that
editor writes require `confirm:true`, and that the snippet local-variable rule
is present in the rules resource.

`test/editor-tools.mjs` verifies manifest parity across MCP tools, the Electron
main allowlist, and the renderer risk lists; it also checks confirm gates for
every mutating editor tool and rejection of generated preview paths.

`test/snippets.mjs` runs a local mock WordPress backend and proves that
`GET /snippets/nonce` is called exactly once without a nonce header, that every
other snippet route carries `X-WP-Nonce` plus Basic auth, that catalog
`is_filter`/`accepted_args` are applied, that validate runs before create, that
a validation failure blocks the write, that delete requires `confirm:true`, and
that `inf_wp_rest` cannot bypass the snippet flow.

`test/wp-typed-tools.mjs` verifies the typed WordPress surface: fixed endpoints,
`dryRun` planning, `confirm:true` plus exact `liveApproval:"PUBLISH NOW"` gates,
the core setting whitelist, media-slug validation, and recursive redaction of
`live_value` token secrets.

`test/page-health.mjs`, `test/storage-routing.mjs`, and
`test/full-file-reads.mjs` verify the page health scan (guard codes, real
JS/CSS syntax, aggregation bounds, current-page-first ordering), the storage
routing authority (normal + WordPress routes, asset/library guards), Tailwind
utility migration, and the never-mask/never-clip read guarantees.

`test/renderer-gap-tools.mjs` verifies the added console/device/zoom/toolbar/
Monaco-read tools: confirm gates, schema bounds, renderer capability count under
100, and main-process bridge aliases.

No live WordPress deployment or plugin change is performed.
