# Infinitely Studio — Overview

## What Is Infinitely Studio?

Infinitely Studio is a **visual website builder** that lets you design, build, and publish websites using a drag-and-drop editor — no coding required. It works as both a **desktop application**  and a **Progressive Web App (PWA)** in your browser, so you can build anywhere.

Under the hood, Infinitely Studio uses a powerful visual editing engine, local file storage, and background workers to deliver a fast, offline-capable, and fully-featured building experience.

---

## Supported Platforms

| Platform | How to Access |
|---|---|
| **Desktop App** | Download and install the Electron application for Windows, macOS, or Linux. |
| **Web App (PWA)** | Open Infinitely Studio in any modern browser. Install it as a PWA for an app-like experience. |

Both platforms share the same features and editing experience.

---

## Two Project Types

Infinitely Studio supports two ways of working:

### Normal Project

A fully local project. Everything — pages, assets, styles, scripts, fonts, and settings — is stored on your device.

- Create pages visually.
- Add animations, interactions, and custom code.
- Export your site as a ZIP file.
- Share your project via a temporary link.
- Sync with Dropbox for backup and collaboration.

### WordPress Project

Connect Infinitely Studio to a WordPress site and use it as your visual editor on top of WordPress.

- Connect using your WordPress site URL and credentials.
- Edit WordPress pages and posts visually.
- Publish changes directly back to WordPress.
- Sync reusable components (Symbols, Templates, Blocks) with your WordPress site.
- Use WordPress data (posts, taxonomies, meta fields) as dynamic content.

---

## Core Capabilities

### Visual Drag-and-Drop Editor

Build pages by dragging components onto the canvas. Resize, rearrange, and style everything visually. No HTML or CSS knowledge is required.

### Pages

Create and manage multiple pages within a single project. Each page can have its own layout, styles, SEO metadata, and scripts.

### Symbols

Create reusable components. Place a Symbol on any page, and update it once to change it everywhere.

### Templates & Blocks

Save sections or full layouts as Templates. Use Blocks for smaller, reusable pieces of content. Both can be shared across pages and synced with WordPress.

### Motions & Animations

Add scroll-triggered and event-driven animations powered by GSAP. Control timing, easing, targets, and scroll positions visually.

### Interactions

Attach interactive behaviors to elements — click handlers, hover effects, enter/leave view events, and more — without writing JavaScript.

### Themes

Define color palettes and design tokens as Themes. Switch between themes and modes (e.g., light/dark) across your entire project.

### Fonts

Use Google Fonts or upload custom font files. Fonts are managed per project and applied through the visual editor.

### Libraries

Add external JavaScript or CSS libraries to your project. Choose whether they load in the header or footer, and whether they come from a CDN or are stored locally.

### Custom Code

For advanced users, Infinitely Studio provides:

- **Code Manager** — edit project-level JavaScript and CSS directly.
- **CSS Editor** — write custom CSS beyond what visual controls offer.
- **REST API Models** — configure external API integrations.

### SEO & Page Settings

Each page includes a **Helmet** panel for setting:

- Page title
- Meta description
- Open Graph tags
- Canonical URL
- Template type (for WordPress)
- Preview post selection

### Preview

See your site as end users will see it. Preview supports two save states:

- **Before Save** — see your latest unsaved edits.
- **Saved** — see the last saved version.

### Responsive Design

Switch between desktop, tablet, and mobile viewports while editing. Styles adapt per breakpoint.

### AI Builder

Infinitely Studio includes an **AI Builder** panel for chat and builder workflows. In Builder mode, the AI can read your project through tools and propose validated canvas/CSS/JS changes for review. For visual UI work, it should follow a strong design bar (clear hierarchy, type scale, spacing rhythm, restrained palette, responsive layout, accessible states, purposeful motion) and avoid generic AI-template clichés. Built-in skills include `stunning-ui`, `human-crafted-design`, and `frontend-design`.

AI changes are applied as small, validated proposals. The AI should not clear a page or stylesheet and rewrite it as one large streamed replacement; long tasks continue as incremental patches.

### MCP Server & Extensions

The desktop app can run a local, token-protected MCP server and expose copyable local/public links from the workspace **MCP** panel. This lets external MCP clients use Infinitely tools while the app is open. Saving/removing a free fixed HTTPS token or rotating the MCP link token restarts the server automatically so the new link takes effect. You can also add your own features by JS file:

- **MCP tool:** `mcp/extensions/<name>.mjs` exporting `spec` with `run(args, ctx)`.
- **Infinitely AI tool:** `src/ai/extensions/<name>.js` using `registerTool(...)`.
- **AI skill:** `src/ai/extensions/skills/<name>.md`.

Use `inf_extension_scaffold` to generate starter files, edit the JS/Markdown, restart, and verify with `inf_extension_list`. MCP never executes code passed as a tool argument. The exposed tools operate only on the active Infinitely project (pages, libraries, assets, project data, and WordPress REST for WordPress projects) — there are no tools for reading or writing your computer's files, running terminal commands, or searching your disk. Validation tools such as a page health scan and a project-wide CSS audit let agents check every page and transform legacy custom CSS into utility classes before writing.

---

## How Your Project Is Stored

Infinitely Studio uses a secure, built-in system called **Infinitely Storage** to keep your work safe, fast, and organized. 

| Storage Category | What It Holds |
|---|---|
| **Project Data** | Your site structure, pages, reusable symbols, animations, interactions, themes, AI chats, and project settings. |
| **Project Files** | Your actual design assets — HTML pages, CSS stylesheets, JavaScript files, uploaded images, custom fonts, and external libraries. |

### 🔒 Privacy First
Everything is stored **100% locally** on your device via Infinitely Storage. No data ever leaves your machine or touches external servers unless you explicitly choose to:
- Publish to a connected WordPress site.
- Export your project as a file.
- Sync your project to a cloud service like Dropbox.

---

## General Workflow

1. **Create a project** — choose Normal or WordPress.
2. **Add pages** — create one or more pages.
3. **Design visually** — drag components, adjust styles, set responsive behavior.
4. **Add content** — text, images, videos, embeds, dynamic data.
5. **Enhance** — add animations, interactions, themes, fonts, libraries.
6. **Preview** — check your work in a real browser preview.
7. **Save** — save your progress at any time.
8. **Publish or Export** — publish to WordPress, export as ZIP, or share a link.

---

## What You Can Build

- Landing pages
- Marketing sites
- Portfolios
- Blog layouts (with WordPress)
- E-commerce page layouts (with WordPress/WooCommerce)
- Dynamic content-driven sites
- Animated, interactive experiences
- Multi-page websites

---

## Key Concepts at a Glance

| Term | Meaning |
|---|---|
| **Workspace** | The project list screen where you create, open, and manage projects. |
| **Canvas** | The visual editing area where you build your page. |
| **Symbol** | A reusable component that updates everywhere it is used. |
| **Template** | A saved layout or section you can insert into any page. |
| **Block** | A smaller reusable piece of content. |
| **Motion** | A GSAP-powered animation attached to elements. |
| **Interaction** | An event-driven behavior (click, hover, scroll, etc.). |
| **Theme** | A set of design tokens (colors, variables) applied globally. |
| **Helmet** | SEO and metadata settings for a page. |


---

## Next Steps

- [Getting Started](./getting-started.md)
- [Workspace & Project Management](./workspace.md)
- [The Editor Interface](./header-toolbar.md)
- [Building Pages](./getting-started.md)
- [Symbols, Templates & Blocks](./symbols-templates-manager.md)
- [Animations & Interactions](./interactions.md)
- [AI Builder (Beta)](./ai-builder.md)
- [Extending AI and MCP](./extensions.md)
- [WordPress Integration](./wordpress-content.md)
- [WordPress Code Snippets Builder](./wordpress-code-snippets.md)
- [Publishing & Exporting](./getting-started.md)