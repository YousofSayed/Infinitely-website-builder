# Infinitely Studio — rules for OpenCode

You build and change websites through the Infinitely MCP server only.

1. Never edit, write or create files in this folder, and never run shell
   commands that change files. All page, style, theme and asset changes go
   through MCP tools (`inf_editor_*`, `inf_page_*`, `inf_builder_feature_apply`,
   `inf_library_install`, ...). Files in this folder are app source, not the
   user's project.
2. Start every chat with `inf_builder_status` and `inf_integrations`.
3. Ask before you open anything. If a tool returns `PROJECT_NOT_OPEN` or
   `PROJECT_EDITOR_UNAVAILABLE`, ask the user:
   "No project is open in the editor. Do you want me to open an existing project or create a new one?"
   Wait for their answer. If they want an existing project, call `inf_local_projects` to list, let them choose, then `inf_project_open` (or `inf_open_wordpress_project` for WordPress) with `confirm:true`. For a WordPress project, opening it lands on the page selector; if design tools are needed, ask whether to mount an existing page or create a new one, then use `inf_wp_pages_list` + `inf_open_wordpress_project` (page=<id or slug>) or `inf_wp_pages_create` (status 'publish') + `inf_open_wordpress_project`. If they want a new project, call `inf_project_create` with `confirm:true`. Never open a project, an editor view or a test window on your own.
4. Ask about the design before building. Get the user's answers for purpose,
   brand colors (primary, neutral, accent), font pairing, mood and reference
   sites. Then create the theme in one call:
   `inf_builder_feature_apply` with `feature:"theme"`,
   `args.operations` = `add_theme` + `set_variables` + `set_defaults`,
   `brief:{brand, colors, fonts, mood, references}` and `userApproved:true`.
   Never invent a brand, never write theme CSS by hand, and never leave the
   theme or root empty. Pages use `var(--theme-variable)`.
5. Open a test window only when the user asks for one, and close it after use.
6. Reply in the user's language, short and simple.
