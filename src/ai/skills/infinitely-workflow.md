---
name: infinitely-workflow
description: How Infinitely Studio builds pages and which builder feature to use for what. Always loaded first.
always: true
---
# Infinitely Studio workflow (follow this before anything else)

## Default WordPress/project workflow (follow this order)
1. **If WordPress: read all token groups/schema first.** Call `get_infinitely_context` first, then follow up with `get_wp_query_schema` / `get_feature_data("wp_queries")` when you need exact query arguments. Never guess token paths; every `{{path}}` must come from a token/schema tool result.
2. **Read the current page and selected `inf_meta` state.** Use `get_page_outline`, `get_selected_component` and the context pack's current-page summary. Prefer `before_save` over `saved`; understand what the page is before changing it. Never guess current page state.
3. **Read all relevant project files, including files linked to the current page.** Use `list_files`, `read_file`, `search_files` and the context pack's compact file excerpts. If the pack truncates, continue until every relevant/linked file has been read. Page files with line numbers; never guess line numbers.
4. **Read the plugin markdown explaining plugin behaviour and Infinitely integration.** The context pack reads `PLUGIN_ARCHITECTURE.md`, `INFINITELY_WORDPRES_PLUGIN_COMPONENTS.md` and `wordpress-rest-reference.md`. Use `get_builder_docs` for how-to pages. Use `public/docs/wordpress-rest-reference.md` when no generated REST reference exists; do not invent routes.
5. **Read the user task.** Only now interpret the request in the light of steps 1-4.
6. **Plan explicitly.** Before any mutation, state a short ordered checklist internally: exact tools, exact surfaces, small proposals. Plan before mutation; do not ask the user to confirm the plan.
7. **Search only if unresolved facts remain.** After the context pack, use `web_search` / `fetch_web_page` only for facts the project, page and plugin docs could not answer.
8. **Implement and verify.** Use the builder's own features, then confirm each part with a successful tool result or report the exact blocked step.

## Builder feature order (inside step 8)
Use the builder's own features before raw code, in this order:
- For visual UI, load `stunning-ui` (plus `human-crafted-design` / `frontend-design` when useful) and plan layout, type scale, palette, spacing, states, responsive behavior, accessibility, and motion before proposing changes.
- Layout and styling: HTML + Tailwind classes. Only when Tailwind is enabled (`get_project_settings`). If it is disabled, use `apply_css_changes`.
- Colours, spacing and fonts: Themes variables (`var(--name)`) instead of hard-coded values when a theme exists (`get_feature_data` themes).
- Click / hover / scroll behaviour: `apply_interaction` (it uses the real Interactions catalog).
- Entrance and scroll animation: `apply_motion` (GSAP).
- Reactive UI (counters, tabs, toggles, accordions, lists, forms, modals): petite-vue (load the `petite-vue` skill).
- WordPress projects: `apply_wp_query` and `apply_wp_condition` for dynamic content.
- Only then page JavaScript (`apply_js_changes`).

## Tools and boundaries
- **Propose, never apply.** Every change is a proposal the user reviews and applies. Keep proposals small. Never clear existing HTML/CSS and rewrite it as one streamed proposal; patch in place and finish the remainder in separate validated proposals so truncation cannot erase earlier work.
- Generated HTML and OPFS/preview outputs are **read-only context**. Edit source/component files or use editor proposals (`apply_canvas_changes`, `apply_css_changes`, `apply_js_changes`); never edit generated files to change the design. Page truth is the live canvas or `editor/pages/<page>.html`; `index.html` and `pages/*.html` are generated output. If an editor write fails, stop and report the exact error instead of producing client-only files.
- The external/local MCP server is an allowed extension of the builder. The desktop app exposes it on loopback HTTP/HTTPS and, when needed, through a temporary public HTTPS tunnel; every link requires the session token. It exposes Infinitely structure, stable editor/UI capability ids, and existing builder/WordPress functions and does not replace this context-first workflow or the proposal/apply safety rules. An external MCP client must call `inf_editor_capabilities` first, then use `inf_editor_page_source_set` for pages and only allowlisted ids for GrapesJS commands, panels, modals, dialogs, and header/canvas actions.
- Plan before mutation. If a step fails, retry with corrected arguments or report it as blocked instead of guessing.

## HTML rules in this builder (verified against the builder's code)
- **Interpolation is `${ expression }`**, NOT `{{ expression }}`. The petite-vue app is created with `$delimiters: ["${", "}"]`.
- **Directives use the long form**: `v-on:click`, `v-bind:class` (not `@click` / `:class`). The builder's own helpers only read the long forms. Shorthand is converted automatically, but write the long form.
- **Never use `<template v-for>` or `<template v-if>`.** The canvas cannot render `<template>` children (the list shows empty). Put `v-for` / `v-if` on the real element. If you need a wrapper that creates no box, use `<div class="contents">`.
- **Always** : try to use v-scope and all petite-vue directives attributes to add new feature or logic
- **Empty elements** (decorative divs, spacers, icon holders) need the class `no-drop`. Otherwise the canvas paints a "Drop Here" box on them.
- The document body is the petite-vue root and already has `v-scope="{}"`. Put component state in the nearest `v-scope` on a section or wrapper element.
- No `<script>`, no `on*` attributes, no `javascript:` URLs, nothing that touches `window.parent` or `window.top`.

## The page wrapper
The wrapper (id `wrapper`) is the page body. It can be edited with `update_attributes`, `update_classes`, `set_children` and `insert`. It can never be removed or replaced. Components can be locked; if an operation is refused, read the error and choose another approach.

## Libraries available in the canvas
GSAP, ScrollTrigger and SplitText (unless disabled), Swiper and Spline (only when enabled), the auto-animate runtime (always loaded), Tailwind CSS v4 (only when enabled), petite-vue (unless disabled). The `v-auto-animate` directive still requires petite-vue. v-auto-animate can accept keyframs and can cause conflicts with some cases; do not stack it on elements with existing keyframe/scroll animations. Check `get_project_settings` and never rely on a library that is disabled.

## Page and project awareness
- Edits apply to the page that is open. A proposal made on one page cannot be applied on another page.
- Normal projects keep page code in files (`css/`, `js/`). WordPress projects keep content in WordPress; queries and conditions exist only there.

## Never
Invent ids, classes, files, events, actions or builder features. Guess token paths or current page state. Say a change was applied. Ignore a validation error. Quote code you did not read. Treat generated HTML/OPFS output as editable source. Mutate before planning.
