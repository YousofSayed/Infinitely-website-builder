# WordPress REST Reference (Infinitely Studio)

This is an explanatory reference for the builder AI and humans. It describes the HTTP surface that has been observed in this repository and in the bundled plugin. It is **not** a substitute for live discovery: the connected WordPress site is authoritative.

## 1. Base paths

- WordPress REST root: `/wp-json`
- WordPress core namespace: `/wp-json/wp/v2/*`
- Infinitely plugin namespace: `/wp-json/infinitely-api/v1/*`
- One known misspelled compatibility namespace: `/wp-json/infinitley-api/v1/*` (note `infinitley`, not `infinitely`)

Full requests are `<site-origin>` + one of the paths above. For example, if the site is `https://example.test`, the token schema is `https://example.test/wp-json/infinitely-api/v1/get-tokens`.

## 2. Dynamic discovery is authoritative

Before calling an unfamiliar route, discover it:

- `GET /wp-json` — namespaces and top-level routes.
- `GET /wp-json/infinitely-api/v1` — Infinitely routes actually registered on this site.
- `GET /wp-json/wp/v2` — core post types and taxonomies.
- Read the route schema/methods from the discovery response. If a route is not listed, treat it as unavailable on that site.

**Do not invent routes.** A route being documented here does not guarantee it is enabled, permitted, or shaped the same way on the connected site. Do not silently “correct” the misspelled namespace; discover it first.

## 3. WordPress core (`wp/v2/*`)

Standard core endpoints may be available depending on the site and user permissions. Common examples:

| Method | Path | Purpose |
|---|---|---|
| GET | `/wp-json/wp/v2/pages` | Pages collection; supports `?slug=`, `?parent=`, `?per_page=`, `?page=` |
| GET | `/wp-json/wp/v2/posts` | Posts collection |
| GET | `/wp-json/wp/v2/media` | Media library collection |
| GET | `/wp-json/wp/v2/types` | Registered post types |
| GET | `/wp-json/wp/v2/taxonomies` | Registered taxonomies |
| GET | `/wp-json/wp/v2/categories`, `/wp-json/wp/v2/tags` | Terms collections |
| GET | `/wp-json/wp/v2/users` | Users (permission-dependent) |
| GET | `/wp-json/wp/v2/search` | Search results |

Core routes use standard WordPress authentication. The Infinitely plugin also exposes `inf_meta` as a REST field on builder post types (not on `inf_snippets`).

## 4. Infinitely plugin routes (`infinitely-api/v1/*`)

Most builder routes use a logged-in WordPress user with an Application Password (HTTP Basic) plus the plugin's allowed-origin gate. Exact auth and response shapes must be confirmed by discovery.

### 4.1 Tokens, rendering, queries, assets

| Method | Route (relative to `/wp-json/infinitely-api/v1`) | Purpose |
|---|---|---|
| GET | `/get-tokens` | Token schema for the picker. Params include `post_id`, `post_type`, `vars` (JSON scope-var array), `include_arrays`, `max_leaves` |
| POST | `/render-tokens` | Render a template string against the Infinitely context |
| POST | `/query` | Execute `WP_Query` args |
| GET | `/asset?slug=` | Return a stored file as base64 JSON (`success`, `mime`, `filename`, `data`) |

### 4.2 Posts, meta, options, settings

| Method | Route | Purpose |
|---|---|---|
| GET | `/get-posts` | Post collection with `post_type`, `post_id`, etc. |
| GET | `/posts-with-inf-meta` | Posts carrying Infinitely page metadata |
| GET | `/posts-all` | Broad post list for pickers |
| GET | `/all-post-types`, `/authors`, `/categories-all`, `/tags-all`, `/taxonomies-all`, `/terms-all` | Picker data |
| POST | `/insert-post`, `/insert-posts`, `/delete-posts` | Post mutations |
| GET / POST | `/meta/get` / `/meta/update` | Read / update post meta |
| GET / POST / PUT / DELETE | `/option/{name}` / `/option` / `/option` / `/option/{name}` | Read / create or update / update / delete an option |
| GET / POST | `/settings` / `/settings/update` | Read / update project settings |
| GET / POST | `/helmet/get` / `/helmet/update` | Read / update page head data |
| POST | `/save-code` | Save generated/editor code |

### 4.3 Editor and project structures

| Method | Route | Purpose |
|---|---|---|
| POST | `/editor/read` | Read editor state |
| GET | `/get-symbols`, `/get-blocks` | Symbols and blocks |
| POST | `/update-symbol`, `/update-symbols`, `/symbols/remove-references` | Symbol mutations |
| GET | `/render-template`, `/render-inf-components`, `/render-inf-components-tokens`, `/render-inf-components-template-tokens` | Render helpers |
| POST | `/media/by-slugs`, `/media/get-media-files-by-slugs`, `/media/update-content`, `/media/update-media-by-slugs`, `/media/delete-media-by-slugs`, `/media/upload`, `/upload/prepare`, `/upload/restore` | Media helpers (`media/upload` is multipart) |
| GET | `/media/get-all-files` | Media lookup |

### 4.4 WooCommerce add-on (only when active)

| Method | Route | Purpose |
|---|---|---|
| GET | `/cart` | Cart snapshot |
| POST | `/cart/add` | Add an item |
| PUT / DELETE | `/cart/{cart_item_key}` | Update quantity / remove an item |

### 4.5 Known misspelled route

`/wp-json/infinitley-api/v1/editor/write` is registered under the misspelled namespace `infinitley-api/v1`. Do not assume `/wp-json/infinitely-api/v1/editor/write` exists; confirm through discovery before using either spelling. Treat this as a compatibility anomaly, not a new namespace to copy from.

## 5. Snippets: route status and tools-only rule

Snippets are powerful PHP stored in the `inf_snippets` CPT with meta key `inf_meta`. Treat snippet work as admin-level power.

### Observed in bundled `infinitely-1.3.1.zip`

| Method | Route | Notes |
|---|---|---|
| GET / POST | `/snippets` | List / create |
| GET / PUT / DELETE | `/snippets/{id}` | Read / update / delete |
| POST | `/snippets/{id}/execute` | Execute by id |
| POST | `/snippets/execute` | Execute by name |

That bundled surface uses `inf_query_permission` (login + allowed origin), accepts arbitrary hook strings, stores raw `code`, and executes it with `eval()`. It does **not** ship `snippet-sandbox.php`.

### Target architecture only (verify on the installed site)

| Method | Route | Notes |
|---|---|---|
| GET | `/snippets/nonce` | Bootstrap `X-WP-Nonce` |
| GET | `/snippets/catalog` | Hook catalog with exact keys `type`, `is_filter`, `args`, `accepted_args`, `source`, `description` |
| POST | `/snippets/validate` | Validate code/hook before saving |
| — | `snippet-sandbox.php` | Token-based validation, temp-file executor, audit isolation; no `eval()` |

Do **not** present the hardened nonce/catalog/validate/sandbox behaviour as shipped merely because it is documented. Verify the installed plugin first.

### Tools-only rule

The local MCP tool `inf_wp_rest` does **not** expose snippet routes; use the dedicated snippet tools so nonce bootstrap and validation cannot be bypassed. In the builder AI, use the snippet skills/tools and the plugin markdown rather than guessing generic REST calls. Builder-generated snippet edits are proposals; the user still presses Apply.

## 6. There is no MCP endpoint in the plugin

The WordPress plugin exposes **HTTP REST routes only**. There is no MCP endpoint served by the plugin.

The external/local MCP server is a separate component (`mcp/`, with the desktop runtime in `desktop/utils/mcp.cjs`) and is an allowed extension of the builder. The desktop app exposes it on loopback HTTP and loopback HTTPS (self-signed certificate) and can create a temporary public HTTPS link through an account-free Cloudflare Quick Tunnel; every link still terminates at the builder-local server, not at WordPress. Every MCP request requires the session token. The local HTTPS link is for clients on the same computer that explicitly trust the certificate; cloud connectors still need the public HTTPS link. The server may call these REST routes under its own approval rules, but it does not turn the plugin into an MCP server and it does not replace the builder's context-first workflow.

## 7. Safe calling checklist

1. Discover routes and schemas on the connected site.
2. Read the current page, `inf_meta` (`before_save` preferred), token schema, relevant files, and plugin markdown before proposing changes.
3. Use only paths that were discovered or documented here; never guess a path or token.
4. Keep generated HTML/OPFS output read-only. Page edits belong on the canvas or in `editor/pages/<page>.html` through the editor page tools, never in `index.html` or `pages/*.html`.
5. Use dedicated snippet tools for snippets; never bypass nonce/validation with a generic REST call.
6. Report unavailable routes as unavailable instead of inventing fallbacks.
