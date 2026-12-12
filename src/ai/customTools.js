import { registerSkill } from "@/ai/api";

// Device-filesystem tools were removed from Infinitely AI by design.
//
// Infinitely AI works only inside the active Infinitely project: canvas,
// pages, page CSS/JS, libraries, assets, project data and (for WordPress
// projects) the WordPress REST surface. There is no terminal, no device file
// write and no code search on the developer's machine. The builder-owned MCP
// server in `mcp/` is the only support surface, and it exposes Infinitely data
// exclusively (OPFS/project data + WordPress REST).

registerSkill({
  name: "project-only-scope",
  description:
    "Infinitely AI scope: all work happens inside the active Infinitely project (canvas, pages, CSS/JS, libraries, assets, project data, WordPress REST).",
  content: `# Project-only scope
- There are no terminal, device-file, or code-search tools. Do not attempt to read or write files on the user's computer.
- Page changes: the OPEN page is edited on the canvas; page JS goes to js/<page>.js; other pages take editor/pages/<page>.html and css/<page>.css.
- Styling is utility-first: Tailwind utility classes when enable_tailwind is on, custom utility classes (e.g. .p-1 { padding: 0.25rem; }) otherwise. Transform existing custom CSS into utilities before writing.
- WordPress projects publish page code through the plugin save-code REST route; local per-page files are never written.
- The builder-owned MCP server (mcp/) exposes Infinitely data only: OPFS/project data plus the WordPress REST gateway.`,
});
