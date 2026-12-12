// Infinitely workflow prompts exposed through MCP as OpenCode commands.
import { z } from "zod";

function promptText(text) {
  return {
    messages: [
      {
        role: "user",
        content: { type: "text", text },
      },
    ],
  };
}

export function registerPrompts(server) {
  server.registerPrompt(
    "infinitely_explain_structure",
    {
      title: "Explain Infinitely structure",
      description: "Explain the builder, WordPress plugin, hooks, and REST layout before making changes.",
      argsSchema: {
        focus: z
          .string()
          .optional()
          .describe("Optional area to emphasize: builder, plugin, hooks, endpoints, or snippets."),
      },
    },
    ({ focus }) =>
      promptText(
        [
          "Explain the Infinitely architecture for this task.",
          "First read infinitely://structure/builder and infinitely://structure/plugin, then infinitely://rules, infinitely://hooks and infinitely://endpoints.",
          "Use public/docs via inf_list_docs / inf_read_doc when more detail is needed.",
          focus ? `Focus especially on: ${focus}.` : "",
          "Do not invent hooks or REST endpoints. State that the WordPress plugin is REST-only (no MCP endpoint), and that this local MCP server runs over stdio, loopback HTTP, loopback HTTPS on fixed ports 54606/54607 (remembered if occupied), and a public HTTPS tunnel (fixed when a free local token is configured, otherwise temporary) with renderer bridge tools and integration-specific gateways. Every link requires the session token, which is encrypted locally so the fixed public URL stays the same across app restarts. The in-app server starts in any normal, WordPress, or future-integration project; use inf_integrations to discover what is saved on the active project and inf_local_projects / inf_project_open (or the inf_list_projects alias) to discover and switch workspace projects; never use inf_get_project or inf_open_project for that, because those are legacy WordPress inf_config tools that require a saved connection. WordPress REST tools apply only when that project has a saved WordPress connection. Never ask the user for credentials, URLs, .env files, or terminal commands. There is no mcpVault.cjs; hardened snippet behavior is target architecture unless verified in the bundled zip.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  );

  server.registerPrompt(
    "infinitely_build_feature",
    {
      title: "Build an Infinitely feature",
      description: "Plan and implement a builder or WordPress-backed feature safely.",
      argsSchema: {
        feature: z.string().min(1).describe("Feature to build."),
        target: z
          .string()
          .optional()
          .describe("Optional target: builder, wordpress, snippet, or docs."),
      },
    },
    ({ feature, target }) =>
      promptText(
        [
          `Feature: ${feature}`,
          target ? `Target area: ${target}` : "",
          "1. Project gate is forced: every tool call needs an open project with its editor available, and a blocked call returns PROJECT_NOT_OPEN - ask the user 'No project is open. Do you want me to open an existing project or create a new one?', wait for their answer, then act: open an existing one with inf_local_projects + inf_project_open (confirm:true) (or inf_open_wordpress_project for WordPress) or create one with inf_project_create (confirm:true), then run the original tool again. If the user left the project editor, the call returns PROJECT_EDITOR_UNAVAILABLE and nothing changes: the gate never opens the project or its editor itself. Ask the user to open the project or open/create a different one, wait for their answer, then call inf_project_open (confirm:true) (or, for WordPress, mount a page with inf_open_wordpress_project after listing/creating pages) and run the original tool again; if it still fails, report it and stop. Then start with inf_builder_status and inf_integrations, then inf_builder_suites (or read infinitely://builder/suites), inf_builder_suite_run for one-suite planning, infinitely://builder/gaps for uncovered surfaces, and inf_get_context_pack (or read infinitely://workflow/context-first) before editing. Use inf_local_projects (query/appType filters) to discover workspace projects. inf_project_open (confirm:true) switches to a different project: it closes the currently open project first (the editor is unmounted through the workspace), then navigates into the target editor view and waits for the live canvas on normal projects. Do NOT reopen a project that inf_status already shows as active; that call is now a no-op and is unnecessary. inf_project_create (confirm:true) creates a normal project AND opens it - the previous project is closed and the new one becomes active - so do not call inf_project_open again afterwards; pass open:false to create without switching. inf_project_rename / inf_project_delete and the inf_project_recoveries tools give full workspace control. inf_app_reload (confirm:true) is available only when a fresh renderer state is genuinely needed. Read infinitely://structure/builder and infinitely://rules; read infinitely://structure/plugin only when WordPress work applies. Reply in the user's language, briefly and concretely.",
          "2. Understand the active project's data, tokens, and current page (before_save preferred) from those tools. Read included plugin markdown only when available. The MCP has NO device-filesystem read/write/search/command tools: never try to read the repository, /d/code projects, or any local folder. Use inf_opfs_list / inf_opfs_read only for the active project's OPFS/project files, and the typed editor/library/assets tools for changes. File reads return the COMPLETE content - never masked, never clipped. Credential-like or very large files carry a warnings[] entry placed FIRST in the result: surface it to the user and let them decide. Only content too large for the transport itself returns metadata + offset/limit paging guidance instead. Bounded offset/limit peeks carry a PARTIAL_READ warning: never write a partial read back. For normal projects, inf_project_share creates or reuses a temporary public HTTPS link for the whole generated site (all pages) with no token; builder saves refresh that same URL in place, while refresh:true rotates it, so use inf_project_share_status to check it and never use it for WordPress projects. Never ask the user for credentials or environment variables.",
          "Reuse rule: when the same component will repeat, use a symbol for identical linked copies that must update globally; use a dynamic template when the same component/layout repeats with different content, data, tokens, or behavior. Discover existing records with inf_symbols_list / inf_templates_list, create from the selected source component, dry-run first, then execute with dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW'. inf_templates_* are builder dynamic templates, not WordPress page templates.",
          "Write-path rule: call inf_project_settings_get and inf_libraries_list first. If Tailwind is enabled, write Tailwind utility classes on elements; raw custom CSS is blocked by default unless allowCustomCss:true plus reason, and must be Tailwind-style utility classes (.p-2 { padding: 0.5rem; }). If Tailwind is disabled, custom CSS must be Tailwind-style utility classes, never legacy semantic selectors (.header .logo {}). Use inf_css_legacy_scan to audit/migrate. Site-wide utility CSS/JS belongs in global/global.css or global/global.js via inf_global_asset_write. Apply visual HTML/CSS to the currently open page with inf_editor_propose_changes / inf_editor_apply_changes kind:'canvas' or 'css'; for another page while the user edits the current canvas, write editor/pages/<other>.html with inf_editor_page_source_set and css/<other>.css/js/<other>.js with inf_page_assets_write or inf_page_architecture_apply. Never raw-write generated css/index.css, index.html, or editor/pages/<page>.html with OPFS tools, and never raw-write the open page's css/<page>.css; do not run inf_editor_page_save after final asset writes. Agent CSS belongs in libs/css/<name>.css and agent JS in libs/js/header/<name>.js or libs/js/footer/<name>.js, registered with inf_library_install using content on normal projects; on WordPress use libraryInstaller -> LibraryUploader -> JsLibrary.executeInstall -> wp_upload_file -> db.projects.update -> wp_update_option('inf_config'), not inf_wp_media_upload alone; page-only JS may use js/<current_page>.js with an optional editor-only reload. Scope lock: the currently open page is the only default target — never switch, open, or target another page to write the current page's content, and never use non-open page writes (they require allowOtherPage:true and are only for pages the user named) to bypass canvas CSS sanitization for the open page. SPA routes/views such as product detail, cart, checkout, or \"single product\" are NOT builder pages; build them inside the current page's canvas HTML/JS and do not call inf_editor_page_create for them. Only create a builder page when the user explicitly asks for a new page, and give a reason.",
          "3. Before any visual UI build, call inf_project_settings_get and inf_libraries_list, then ask the user once whether Tailwind CSS should be enabled for this project. DESIGN SYSTEM FIRST (enforced): ASK the user about brand/purpose/audience, primary + neutral + accent colors, font pairing, mood, and references; then create the theme in ONE inf_builder_feature_apply feature:'theme' call (add_theme + set_variables with --names + set_defaults) passing brief:{colors, fonts, mood, references, brand} from the USER's answers plus userApproved:true; reference var(--theme-variable) everywhere instead of hard-coded colors (raw colors in CSS are rejected with THEME_VARIABLE_REQUIRED; the design system must exist before page writes - DESIGN_SYSTEM_REQUIRED). If the user wants a library installed, use inf_library_install with dryRun:true first, then dryRun:false and confirm:true; normal projects can download the Blob into OPFS and update project data, while WordPress projects must open modal libraryInstaller, discover the hidden file input and Install button with inf_ui_control_list, upload with inf_ui_control_run action upload, click Install, then verify with inf_libraries_list; this runs JsLibrary.executeInstall -> wp_upload_file -> db.projects.update -> wp_update_option('inf_config')', and inf_wp_media_upload alone is only a media upload. For publishing, use inf_deploy_status first, then inf_deploy_github with dryRun:true; a live publish needs dryRun:false, confirm:true, and fresh liveApproval:'PUBLISH NOW', and never accepts a token. Dropbox is not exposed to MCP. For user-added features, use inf_extension_scaffold with dryRun:true, then dryRun:false and confirm:true, edit the generated source, restart, and verify with inf_extension_list; read infinitely://docs/builder/extensions for the exact MCP, AI tool, AI skill, and stable modal-control contracts. Never pass executable code or secret arguments into a tool call. If they say no or do not answer, use plain CSS with theme variables; never assume Tailwind is active. For a strong UI result, first write a compact visual plan (layout and grid breaks, type scale, palette, spacing rhythm, hover/focus/disabled states, responsive behavior, accessibility, and purposeful motion), then implement it in the correct builder layers and verify it visually. Use a stunning-UI standard: clear visual direction, one memorable focal point, restrained color/surfaces, consistent type hierarchy, real copy, and no generic AI-template clichés. For animated lists, grids, cards, filters, notifications, or reordering, write \`v-auto-animate=\"true\"\` in the HTML on the container whose direct children change; the runtime is always loaded, but petite-vue must be enabled, and never use it through \`update_attributes\`. v-auto-animate can accept keyframs and can cause conflicts with some cases; do not stack it on elements with existing keyframe/scroll animations, and remove it if animation conflicts appear. Follow existing builder patterns (React/Vite/Electron; WP calls live in src/Apps/wordpress/functions.jsx and src/queries/). Renderer state comes from the renderer bridge tools, not from direct filesystem writes to OPFS. For editor/UI work, call inf_editor_capabilities and the relevant list tool first; run one discovered suite at a time with inf_builder_suite_run (dryRun:true first for a resolved plan) when a suite fits; to press buttons or drive visible editor controls, call inf_ui_control_list (or inf_ui_tree_read for hierarchy), identify the open modal with inf_modal_active_get, use inf_ui_control_wait for async appearance, and act only on returned ids with inf_ui_control_run (confirm:true for mutations, including file uploads). For Monaco source, call inf_code_editor_list, read the full value with inf_code_editor_get, change it only with inf_code_editor_set, and persist through inf_code_editor_save so the owning modal owns the write; saves require confirm:true plus fresh liveApproval:'PUBLISH NOW' because owning modals may write to live WordPress. Use inf_console_read / inf_console_clear for the console feed, inf_editor_device_custom_set / inf_editor_zoom_set for preview state, and inf_component_toolbar_run for a selected component's builder toolbar commands. Page edits must use inf_page_architecture_apply / inf_editor_page_source_set (or the canvas proposal tools), never generated preview files; after inf_project_open, apply changes to the open page so the user sees the canvas update live. If inf_builder_status or a page write reports editorReady:false / EDITOR_NOT_READY, call inf_project_open again and retry the write once; the MCP bridge now discovers the live canvas automatically. Never tell the end user to open the canvas manually, offer a downloadable HTML file, or ask them to paste code. Builder config work (themes, fonts, queries, conditions, interactions, motions) must use inf_builder_feature_get / validate / apply; generated css/infinitely-themes.css and css/fonts.css are never write targets; interaction and motion lifecycle changes use args.operation with the stable ids from feature_get, never hand-written CSS or raw GSAP files. Animation keyframes must use inf_keyframes_get / validate / apply / delete with the builder record shape; keyframe apply/delete need dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW', and CSS files are never OPFS write targets. Symbols and dynamic templates use inf_symbols_list/create/update/insert/delete and inf_templates_list/create/delete over builder-owned records; never supply raw HTML or OPFS paths, and give the same dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW' for writes. Use inf_directives_catalog / inf_directives_validate / inf_directives_set for petite-vue directives, inf_traits_get/set for registered trait values, inf_layers_tree/move/selectable and inf_blocks_list/search/insert for structured canvas records, and inf_builder_data_get for bounded redacted builder records. Use inf_styles_rule_get/set/remove (or inf_styles_rule_run) only through CssComposer and only after a target has an inf-class-name. Install a font by exact family/variant from the builder catalog (use inf_builder_feature_get with feature:\"font\" and query:\"family\") or exact https URL, then verify the font appears in project config. The renderer adds no-drop only to genuine decorative spacers; empty no-drop placeholders are rejected.",
          "4. Use Infinitely hooks/routes from infinitely://hooks and infinitely://endpoints; never invent them. Use the universal WordPress gateway only for projects with a saved WordPress connection. Prefer typed inf_wp_tokens_get / inf_wp_settings_* / inf_wp_pages_* / inf_wp_media_* / inf_wp_cart_* tools for those fixed surfaces; they accept no arbitrary route. Use inf_rest_model_* for saved REST model records and call inf_wp_global_regenerate / inf_wp_media_upload only through the builder's own live paths. Use inf_wp_pages_select/export/import and inf_wp_helmet_get/publish for page lifecycle and helmet; select only needs confirm:true, every live write needs fresh liveApproval:'PUBLISH NOW'. Dedicated inf_snippet_* tools are for snippets. For WordPress token insertion, discover both the target field and wpTokenPicker.token.* option with inf_ui_control_list; use inf_ui_control_run with action fillToken, the discovered field id, a bare tokenKey, and confirm:true. fillToken only works inside inf-tokens-container, refuses inf-tokens-ignore, and preserves caret/native input events; never type raw token values into secret fields.",
          "5. Validate proposals and builder features before saving. Never clear the page or stylesheet to 'start over' and stream a shorter replacement: keep existing HTML/CSS intact, patch in place, and continue unfinished work in separate validated proposals so a truncated stream cannot erase the user's content. All writes need confirm:true; builder feature apply, REST model writes, inf_wp_global_regenerate, inf_wp_media_upload and live site-state mutations additionally need dryRun:false where declared and fresh liveApproval:'PUBLISH NOW'; publish/deploy also needs fresh liveApproval:'PUBLISH NOW' from the user. If a renderer write fails, stop and report the exact error; do not fall back to generated files or manual paste instructions.",
          "Motion rule (enforced by this server): every GSAP animation MUST be created through inf_builder_feature_apply feature:'motion' - the same handler the Motion builder panel uses. Raw GSAP in any agent-authored payload (page JS, page HTML, global JS, Monaco edits, canvas proposals, and the WordPress inf_save_page_code payload) is rejected with MOTION_HANDLER_REQUIRED before the write reaches the builder: gsap.* calls, ScrollTrigger/SplitText/Flip plugin calls, TweenMax/TweenLite, hand-written <script src=...gsap...> tags, gsap imports and gsap CDN URLs. Do not try to work around it - check inf_project_settings_get (disable_gsap_*), read inf_builder_feature_get(feature:'motion') for existing motions, then apply the motion record with args.operation:'create', args.target_id:<component id from inf_layers_tree> and args.animations:[{selector:'self', from_json, to_json, options_json}]. The builder stores the record, stamps motion-id on the component and regenerates the GSAP output (WordPress included) itself.",
          "6. Verify with read tools and screenshots (and integration audit tools when gateway calls were made); then summarize changes and verification.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  );

  server.registerPrompt(
    "infinitely_write_snippet",
    {
      title: "Write an Infinitely snippet",
      description: "Draft, validate, and save a snippet using the restricted PHP subset and backend catalog.",
      argsSchema: {
        goal: z.string().min(1).describe("What the snippet should accomplish."),
        hook: z.string().optional().describe("Preferred hook key from GET /snippets/catalog; defaults to manual."),
      },
    },
    ({ goal, hook }) =>
      promptText(
        [
          `Snippet goal: ${goal}`,
          `Preferred hook: ${hook ?? "manual"}`,
          "Read infinitely://schemas/snippet and infinitely://snippets/rules first.",
          "Call inf_snippets_catalog and choose an exact hook key from its hooks map. Use keys type, is_filter, args, accepted_args, source, and description; do not invent name/mode fields.",
          "Write only the restricted PHP subset: assignments, echo with escaping, return, if/else, switch, foreach, and only functions listed in the site catalog. Ordinary local variables created by assignment or foreach are allowed, e.g. $labels[] = esc_html($title); or foreach ($args as $k => $v) { ... }. The catalog safety array confirms this.",
          "Still forbidden: any function not in the catalog, get_option/get_post_meta/get_the_ID/get_post/inf_build_context/apply_filters/do_action, object operators (-> and ?->), filesystem, network, process, dynamic-code, superglobals ($_GET/$_POST/$_SERVER/...), $GLOBALS, and $this.",
          "For is_filter=true snippets, return a value (or $args[0]). For manual snippets, use $params. Never echo secrets.",
          "The MCP client bootstraps X-WP-Nonce from GET /snippets/nonce and sends it on every other snippet route. Call inf_snippet_validate before inf_snippet_create or inf_snippet_update, using the same nonce, then save with confirm:true. Do not try inf_wp_request or inf_wp_rest for snippet routes; they are deliberately denied. Hardened snippet behavior is target architecture unless verified in the bundled zip, and the plugin has no MCP endpoint.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  );

  server.registerPrompt(
    "infinitely_open_project",
    {
      title: "Open an Infinitely project",
      description: "Activate a project by name, load its context, then do the requested task.",
      argsSchema: {
        project: z.string().min(1).describe("Project name or numeric id from inf_config."),
        task: z.string().optional().describe("What to build or change after opening the project."),
      },
    },
    ({ project, task }) =>
      promptText(
        [
          `Open Infinitely project: ${project}`,
          task ? `Then do this task: ${task}` : "",
          "1. If a specific project name/id is provided, call inf_open_project first. Otherwise use the active builder project.",
          "2. If inf_open_project returns candidates or not found, ask the user to choose instead of guessing.",
          "3. Call inf_builder_status and inf_integrations, then inf_get_context_pack to load project data, current page state, bounded files, and integration context. WordPress project tools are used only when a WordPress connection is saved on that project.",
          "4. Use inf_get_structure and inf_read_doc for the area involved in the task; use inf_get_page_code when deeper page state is needed.",
          "5. Use renderer bridge tools (inf_builder_status, inf_editor_*, inf_panel_*, inf_modal_*, inf_dialog_*, inf_ui_action_*, inf_ui_control_*, inf_opfs_*, inf_project_*) for renderer state; read output is read-only context. Call inf_editor_capabilities before driving GrapesJS commands, panels, modals, dialogs, or header/canvas actions; call inf_ui_control_list or inf_ui_tree_read before clicking or filling visible controls, identify the open modal with inf_modal_active_get, then use only returned ids. Monaco editors use inf_code_editor_list / inf_code_editor_get / inf_code_editor_set / inf_code_editor_save (modal-owned persistence; save also needs liveApproval:'PUBLISH NOW'). Console and focused preview state use inf_console_read / inf_console_clear / inf_editor_device_custom_set / inf_editor_zoom_set / inf_component_toolbar_run. Builder config features use inf_builder_features / inf_builder_feature_get / inf_builder_feature_validate / inf_builder_feature_apply; generated theme/font CSS is never a write target.",
          "6. Use inf_integrations to see what is saved on the active project. Use the universal WordPress gateway only when a WordPress connection exists; prefer the typed inf_wp_* tools for tokens/settings/pages/media/cart, and use dedicated inf_snippet_* tools for snippets. Never ask for credentials or terminal setup.",
          "7. Writes need confirm:true. Option/meta writes, page-code saves, snippet mutations/execution, builder feature apply, live site-state changes, and live-looking UI controls also need fresh liveApproval:'PUBLISH NOW'; builder feature apply needs dryRun:false. Stdio, loopback HTTP/HTTPS, and the public HTTPS tunnel expose the same surfaces; there is no mcpVault.cjs. A failed renderer write is a hard stop: report it, never substitute generated files or client-only instructions. Never delete existing HTML/CSS and rewrite it as one streamed proposal; patch in place and finish the remainder in separate validated proposals.",
          "8. Verify and summarize what changed, including redactions and any unresolved gaps.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  );

  server.registerPrompt(
    "infinitely_context_first_implement",
    {
      title: "Context-first implementation",
      description: "Run the eight-step context-first workflow: context pack → tokens/page/files → plugin markdown → task → plan → targeted search → implement → verify.",
      argsSchema: {
        task: z.string().min(1).describe("Task to implement after loading context."),
        project: z.string().optional().describe("Optional project name or id; defaults to the active builder project."),
        postId: z.number().int().positive().optional().describe("Optional current page id."),
      },
    },
    ({ task, project, postId }) =>
      promptText(
        [
          `Task: ${task}`,
          project ? `Project: ${project}` : "Project: active builder project.",
          postId ? `Current page id: ${postId}` : "",
          "1. Call inf_builder_status and inf_integrations first, then inf_get_context_pack using active project/current page defaults and the optional overrides above. The server works in normal, WordPress, and future-integration projects; never ask the user for credentials or environment variables, and continue with builder/editor work when an integration is absent.",
          "2. Understand the active project's data, tokens, and current page state from those tools when available; before_save is preferred over saved.",
          "3. Read plugin markdown references included in the pack only when WordPress work applies (PLUGIN_ARCHITECTURE.md, INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md, and wordpress-rest-reference.md if present). Hardened snippet behavior is target architecture unless verified in the bundled zip; the plugin has no MCP endpoint.",
          "4. Read this task and its constraints before choosing an implementation path. For visual UI work, call inf_project_settings_get and inf_libraries_list, ask the user once whether Tailwind CSS should be enabled, and plan layout, type scale, palette, spacing, states, responsive behavior, accessibility, and motion before writing; default to plain CSS with theme variables if the user declines or does not answer. DESIGN SYSTEM FIRST (enforced): ask the user about brand/purpose, primary + neutral + accent colors, font pairing, mood, and references; create the theme in ONE inf_builder_feature_apply feature:'theme' call (add_theme + set_variables with --names + set_defaults) passing brief:{colors, fonts, mood, references, brand} from the USER's answers plus userApproved:true - the server rejects invented brands (DESIGN_BRIEF_REQUIRED). Reference var(--theme-variable) everywhere; hard-coded colors in CSS are rejected (THEME_VARIABLE_REQUIRED). Hold a stunning-UI bar: clear direction, strong hierarchy, one memorable focal point, restrained palette/surfaces, accessible states, and no generic AI-template clichés. Follow infinitely://rules for grounding, selection freshness, petite-vue, design, and completion.",
          "4a. Reuse rule: for repeated identical components use a symbol; for the same component/layout with different content, data, tokens, or behavior use a dynamic template. Check inf_symbols_list / inf_templates_list first, select the source component, dry-run, then execute with dryRun:false, confirm:true and fresh liveApproval:'PUBLISH NOW'. inf_templates_* are builder dynamic templates, not WordPress page templates.",
          "4b. Write-path rule: check Tailwind through inf_project_settings_get / inf_libraries_list; use Tailwind utility classes on elements when enabled; raw custom CSS is blocked by default unless allowCustomCss:true plus reason, and must be Tailwind-style utility classes (.p-2 { padding: 0.5rem; }). If Tailwind is disabled, custom CSS must be Tailwind-style utility classes, never legacy semantic selectors (.header .logo {}). Use inf_css_legacy_scan to audit/migrate. Site-wide utility CSS/JS belongs in global/global.css or global/global.js via inf_global_asset_write. Apply visual HTML/CSS to the open page through editor proposals/APIs, not raw css/index.css or open-page css/<page>.css writes; non-open pages may use inf_editor_page_source_set for editor/pages/<page>.html and inf_page_assets_write/inf_page_architecture_apply for css/<page>.css. Register agent CSS in libs/css/<name>.css and agent JS in libs/js/header|footer/<name>.js with inf_library_install using content on normal projects; on WordPress use the libraryInstaller path that uploads media and updates project data/inf_config, not inf_wp_media_upload alone. Page-only JS may use js/<current_page>.js. Never call inf_editor_page_save after final asset writes. Scope lock: the open page is the only default target — never switch or target another page to write the current page, and never use non-open page writes (they require allowOtherPage:true and are only for pages the user explicitly named) to bypass canvas sanitization. SPA routes/views (product detail, cart, checkout, \"single product\") are NOT builder pages: build them inside the current page's canvas HTML/JS and do not call inf_editor_page_create for them; only create a page when the user explicitly asks and give a reason.",
          "5. Plan before editing: name the exact files, renderer ops, builder feature ops, editor capability ids, and WordPress routes you intend to use. Page edits belong on the canvas or in editor/pages/<page>.html; theme/font/config changes belong in builder config features, never in generated CSS or preview files.",
          "6. Read product docs with inf_read_doc only when needed. For project data, search nothing on the device: use inf_opfs_list / inf_opfs_read, inf_editor_pages_list, or inf_wp_discover_routes / inf_wp_route_schema. Call inf_editor_capabilities and the relevant list tool before driving editor UI.",
          "7. Implement with renderer bridge tools and builder config features. Use the universal WordPress gateway only when the active project has a saved WordPress connection; prefer typed inf_wp_* tools for fixed surfaces, and use snippets only through dedicated inf_snippet_* tools. All writes need confirm:true; option/meta writes, page-code saves, snippet mutations/execution, builder feature apply (with dryRun:false), live-state mutations, publish/deploy, and live-looking UI controls need fresh liveApproval:'PUBLISH NOW'. Stdio, loopback HTTP/HTTPS, and the public HTTPS tunnel expose the same surfaces; there is no mcpVault.cjs. On a renderer write failure, stop and report it; never fall back to generated files.",
          "8. Verify by re-reading context/state, capturing a screenshot when useful, inspecting integration audit tools when used, and summarizing changes, redactions, and any unresolved gaps. Generated HTML/OPFS output is read-only context.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
  );

  return [
    "infinitely_explain_structure",
    "infinitely_build_feature",
    "infinitely_write_snippet",
    "infinitely_open_project",
    "infinitely_context_first_implement",
  ];
}
