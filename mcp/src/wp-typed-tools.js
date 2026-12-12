// Typed WordPress tools for surfaces that were previously only reachable by
// composing generic REST calls. Every endpoint here is a hard-coded constant:
// an agent can never steer a request to an arbitrary route, and every response
// passes through the shared recursive redactor before it reaches the client.
//
// Read tools are read-only context. Every mutation has a dry-run, require
// confirm:true, and additionally require fresh liveApproval:"PUBLISH NOW"
// because these routes change live site state.

import { z } from "zod";
import { loadConfig } from "./config.js";
import { WordPressClient } from "./wp-client.js";
import { WP_ROUTES } from "./wordpress-contract.js";
import {
  requireConfirm,
  jsonResult,
  redactSecrets,
  redactTextSecrets,
  withToolErrors,
} from "./util.js";
import { requireLiveApproval } from "./approval.js";
import { inspectHelmetTags } from "./page-architecture-guard.js";
import { callRenderer } from "./renderer-tools.js";

const register = (toolRegistry, name, description, inputSchema, handler, meta) =>
  toolRegistry.registerTool({ name, description, inputSchema, execute: handler, meta: { group: "wordpress", ...(meta || {}) } });

async function newClient() {
  const state = await loadConfig();
  return new WordPressClient(state.config);
}

const dryRunSchema = z.boolean().default(false);
const confirmSchema = z.boolean().optional();
const liveApprovalSchema = z.string().max(40).optional();
const reasonSchema = z.string().max(1000).optional();
const postIdSchema = z.union([z.number().int().nonnegative(), z.string().min(1).max(100)]);
const slugSchema = z.string().min(1).max(200).regex(/^[^\s/\\]+$/, "Invalid media slug.");
const MAX_JSON_BODY_BYTES = 512 * 1024;
const MAX_VARS_BYTES = 32 * 1024;
const MAX_IMPORT_ITEMS = 50;

// The bundled plugin decodes several request params from JSON strings. Sending
// objects directly silently fails WordPress REST param validation, so every
// plugin payload is serialized here and bounded before it can reach the site.
function stringifyParam(value, label, maxBytes = MAX_JSON_BODY_BYTES) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    throw new Error(`${label} could not be serialized to JSON.`);
  }
  if (typeof text !== "string" || text.length === 0) {
    throw new Error(`${label} must contain JSON data.`);
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new Error(`${label} exceeds the ${maxBytes}-byte MCP limit.`);
  }
  return text;
}

// delete-posts and helmet routes use absint(); a slug would silently become 0.
function normalizePostId(value, label = "post id") {
  const raw = typeof value === "string" ? value.trim() : value;
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw > 0) return raw;
  if (typeof raw === "string" && /^\d+$/.test(raw)) {
    const id = Number(raw);
    if (Number.isSafeInteger(id) && id > 0) return id;
  }
  throw new Error(
    `${label} must be a positive numeric WordPress id. Slugs are not supported by the bundled plugin; resolve one with inf_wp_pages_list first.`,
  );
}

function normalizePostRecord(post) {
  if (!post || typeof post !== "object" || Array.isArray(post)) return post;
  const id = post.ID ?? post.id ?? post.post_id;
  return { ...post, ...(id === undefined ? {} : { postId: String(id) }) };
}

function filterPostRecords(records, { postType, search } = {}) {
  const needle = search ? search.trim().toLowerCase() : "";
  const type = postType ? postType.trim().toLowerCase() : "";
  return records.filter((post) => {
    if (!post || typeof post !== "object") return false;
    if (type && String(post.post_type ?? post.type ?? "").toLowerCase() !== type) return false;
    if (!needle) return true;
    return ["title", "name", "slug", "post_name", "post_type", "type", "postId", "ID", "id"]
      .some((key) => post[key] !== undefined && String(post[key]).toLowerCase().includes(needle));
  }).map(normalizePostRecord);
}

// The bundled get-posts/posts-with-inf-meta routes ignore search and, on the
// latter, post_type. Filtering here keeps the typed tool honest without ever
// steering a request to an arbitrary endpoint.
function normalizePostList(response, filters) {
  if (Array.isArray(response)) return filterPostRecords(response, filters);
  if (response && typeof response === "object" && Array.isArray(response.data)) {
    const data = filterPostRecords(response.data, filters);
    return { ...response, data, total: data.length };
  }
  return response;
}

const tokenVarSchema = z
  .object({
    name: z.string().min(1).max(120).regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "Invalid token variable name."),
    query: z.record(z.unknown()).optional(),
    query_id: z.string().min(1).max(120).optional(),
    pagination_query_id: z.string().min(1).max(120).optional(),
    // ssr_url/ssr_body/ssr_headers are deliberately not exposed: the plugin's
    // SSR resolver performs a server-side fetch from caller-controlled input.
    source: z.string().min(3).max(500).regex(/^\{\{[\s\S]+\}\}$/, "source must be a {{path}} expression.").optional(),
    index: z.string().min(1).max(120).regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "Invalid index name.").optional(),
    data: z.unknown().optional(),
  })
  .strict();

function serializeTokenVars(vars) {
  let parsed = vars;
  if (typeof vars === "string") {
    try {
      parsed = JSON.parse(vars);
    } catch {
      throw new Error("vars JSON string is invalid.");
    }
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 80) {
    throw new Error("vars must be an array of 1 to 80 token variable objects.");
  }
  const validated = z.array(tokenVarSchema).max(80).parse(parsed);
  return stringifyParam(validated, "vars", MAX_VARS_BYTES);
}

const helmetSchema = z
  .object({
    title: z.string().max(300).optional(),
    description: z.string().max(4000).optional(),
    author: z.union([z.string().max(100), z.number().int().nonnegative()]).optional(),
    keywords: z.string().max(1000).optional(),
    robots: z.string().max(200).optional(),
    template: z.string().max(200).optional(),
    logo: z.string().max(2000).nullable().optional(),
    preview_post_id: postIdSchema.optional(),
    is_maintainance: z.boolean().optional(),
    inf_meta_disable_theme_style: z.boolean().optional(),
    customMetaTags: z.string().max(64 * 1024).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "At least one helmet field is required.");

function validateHelmet(helmet) {
  if (helmet.customMetaTags !== undefined) {
    const report = inspectHelmetTags(helmet.customMetaTags);
    if (!report.ok) {
      throw new Error(
        `helmet.customMetaTags rejected: ${report.errors.map((issue) => issue.message).join(" | ")}`,
      );
    }
  }
  if (helmet.author !== undefined && typeof helmet.author === "string" && !/^\d+$/.test(helmet.author)) {
    throw new Error("helmet.author must be a numeric WordPress user id.");
  }
  return helmet;
}

async function runRendererSelect(postId) {
  const explicit = `pagesSelector.page.${postId}`;
  const list = async () => {
    const outcome = await callRenderer("inf_ui_control_list", {});
    if (!outcome.ok) throw new Error(outcome.error.message);
    return outcome.result?.controls ?? [];
  };
  const byId = (controls, id) => controls.find((control) => control.id === `id:${id}`) ?? null;

  const before = await list();
  if (!byId(before, "pagesSelector.select")) {
    throw new Error(
      "pagesSelector.select is not visible. Open the Pages selector in Infinitely Studio and retry.",
    );
  }
  const open = await callRenderer("inf_ui_control_run", {
    id: "id:pagesSelector.select",
    action: "click",
    confirm: true,
  });
  if (!open.ok) throw new Error(open.error.message);

  const after = await list();
  const option = byId(after, explicit);
  if (!option) {
    throw new Error(
      `Stable control ${explicit} is not visible after opening the Pages selector. Select a listed page with inf_ui_control_list instead.`,
    );
  }
  const chosen = await callRenderer("inf_ui_control_run", {
    id: option.id,
    action: "click",
    confirm: true,
  });
  if (!chosen.ok) throw new Error(chosen.error.message);
  return chosen.result;
}

const postItemSchema = z
  .object({
    postType: z.string().min(1).max(80),
    title: z.string().min(1).max(300),
    slug: z.string().min(1).max(200).regex(/^[^\s/\\]+$/, "Invalid post slug.").optional(),
    content: z.string().max(2 * 1024 * 1024).optional(),
    excerpt: z.string().max(4000).optional(),
    status: z.enum(["draft", "publish"]).default("draft"),
    template: z.string().max(200).optional(),
    meta: z.record(z.unknown()).optional(),
  })
  .strict();

function buildPostItem(args) {
  const post = {
    post_title: args.title,
    post_type: args.postType,
    post_status: args.status ?? "draft",
    ...(args.slug ? { post_name: args.slug } : {}),
    ...(args.content !== undefined ? { post_content: args.content } : {}),
    ...(args.excerpt !== undefined ? { post_excerpt: args.excerpt } : {}),
  };
  const meta = {
    ...(args.template ? { inf_template_type: args.template } : {}),
    ...(args.meta ?? {}),
  };
  if (meta.inf_meta === undefined) meta.inf_meta = {};
  return { post, meta };
}

function readResult(response, meta = {}) {
  return jsonResult({
    ...meta,
    response: redactSecrets(response),
    note: meta.note ?? "Read-only context. Token live values, secrets, and generated HTML are redacted and are not authoritative source.",
  });
}

function planResult(tool, endpoint, method, patch, reason) {
  return jsonResult({
    tool,
    dryRun: true,
    method,
    endpoint,
    plannedBody: redactSecrets(patch),
    reason: reason ? redactTextSecrets(reason) : null,
    note: "Plan only. No WordPress request was made. Verify the live target before confirming.",
  });
}

async function liveWrite({ tool, endpoint, method, args, patch, reason, label }) {
  if (args.dryRun) return planResult(tool, endpoint, method, patch, reason);
  requireConfirm(args);
  requireLiveApproval(
    { liveApproval: args.liveApproval },
    true,
    `${label} (${method} ${endpoint})`,
  );
  const client = await newClient();
  const response = await client.request(method, endpoint, { body: patch });
  return jsonResult({
    tool,
    method,
    endpoint,
    dryRun: false,
    confirm: true,
    liveApprovalUsed: true,
    reason: reason ? redactTextSecrets(reason) : null,
    response: redactSecrets(response),
    note: "Live WordPress write completed. Verify with a read tool after the operation.",
  });
}

// WordPress core settings: url is read-only, and no credential or secret option
// can be reached through this whitelist.
const WP_SETTING_KEYS = Object.freeze([
  "title",
  "description",
  "email",
  "timezone",
  "date_format",
  "time_format",
  "start_of_week",
  "language",
  "use_smilies",
  "default_category",
  "default_post_format",
  "show_on_front",
  "page_on_front",
  "page_for_posts",
  "posts_per_page",
  "posts_per_rss",
  "rss_use_excerpt",
  "default_ping_status",
  "default_comment_status",
  "permalink_structure",
  "category_base",
  "tag_base",
  "thumbnail_size_w",
  "thumbnail_size_h",
  "thumbnail_crop",
  "medium_size_w",
  "medium_size_h",
  "medium_large_size_w",
  "medium_large_size_h",
  "large_size_w",
  "large_size_h",
  "post_for_template_preview",
]);
const WP_SETTING_KEY_SET = new Set(WP_SETTING_KEYS);

function validateSettingsPatch(values) {
  const patch = {};
  for (const [key, value] of Object.entries(values)) {
    if (!WP_SETTING_KEY_SET.has(key)) {
      throw new Error(`Setting '${key}' is not an allowed key. Call inf_wp_settings_get for valid keys.`);
    }
    if (typeof value === "object" && value !== null) {
      throw new Error(`Setting '${key}' must be a scalar value.`);
    }
    patch[key] = value;
  }
  if (!Object.keys(patch).length) throw new Error("At least one allowed setting is required.");
  return patch;
}

export function registerWpTypedTools(toolRegistry) {
  register(
    toolRegistry,
    "inf_wp_tokens_get",
    "Read WordPress token groups for one post through the allowlisted get-tokens route. vars must be an array of scope-variable objects ({name, query|query_id|pagination_query_id|source|index|data}) or a JSON string of that array; SSR URL variables are not accepted. Token live values are always redacted; use the token key in a template, never the resolved value.",
    {
      postId: postIdSchema,
      postType: z.string().min(1).max(80).optional(),
      vars: z.union([z.array(tokenVarSchema).max(80), z.string().max(MAX_VARS_BYTES)]).optional(),
      includeArrays: z.boolean().default(true),
      maxLeaves: z.number().int().min(1).max(5000).default(5000),
    },
    async ({ postId, postType, vars, includeArrays, maxLeaves }) => {
      const params = {
        post_id: normalizePostId(postId),
        include_arrays: includeArrays,
        max_leaves: maxLeaves,
        ...(postType ? { post_type: postType } : {}),
        ...(vars === undefined ? {} : { vars: serializeTokenVars(vars) }),
      };
      return readResult(
        await (await newClient()).request("GET", WP_ROUTES.config.getTokens, { params }),
        { tool: "inf_wp_tokens_get", postId, postType: postType ?? null },
      );
    },
  );

  register(
    toolRegistry,
    "inf_wp_settings_get",
    "Read allowlisted WordPress core settings through the settings route. Read-only context; url is reported but can never be changed by inf_wp_settings_update.",
    {},
    async () => readResult(await (await newClient()).request("GET", WP_ROUTES.config.settings, {}), {
      tool: "inf_wp_settings_get",
      allowedKeys: WP_SETTING_KEYS,
    }),
  );

  register(
    toolRegistry,
    "inf_wp_settings_update",
    "Update allowlisted WordPress core settings. Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW' because it changes live site state.",
    {
      values: z
        .record(z.union([z.string().max(2000), z.number(), z.boolean()]))
        .refine((value) => Object.keys(value).length > 0, "At least one setting is required."),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_settings_update",
        endpoint: WP_ROUTES.config.settingsUpdate,
        method: "POST",
        args,
        // The plugin reads the nested `settings` param, not a flat body.
        patch: { settings: validateSettingsPatch(args.values) },
        reason: args.reason,
        label: "WordPress settings update",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_pages_list",
    "List WordPress posts/templates that can be edited with Infinitely. Use source 'infMeta' for builder-enabled items and 'allPosts' for discovery. The bundled plugin ignores search/post_type on some routes, so both filters are applied by MCP; every returned item gains a string postId.",
    {
      source: z.enum(["infMeta", "allPosts"]).default("infMeta"),
      postType: z.string().min(1).max(80).optional(),
      search: z.string().max(120).optional(),
    },
    async ({ source, postType, search }) => {
      const endpoint = source === "allPosts" ? WP_ROUTES.pages.getPosts : WP_ROUTES.pages.postsWithInfMeta;
      const response = await (await newClient()).request("GET", endpoint, {});
      return readResult(normalizePostList(response, { postType, search }), {
        tool: "inf_wp_pages_list",
        source,
        endpoint,
        filters: { postType: postType ?? null, search: search ?? null },
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_pages_create",
    "Create a WordPress post or inf_template through the plugin's insert-posts route with stringified post/meta. Use dryRun:true first. Creation is a live publish, so it requires confirm:true and fresh liveApproval:'PUBLISH NOW'; status defaults to draft to avoid accidental publishing. To edit the new item in Infinitely Studio afterwards, create it with status 'publish' (or publish it later), then call inf_open_wordpress_project with page set to the returned slug or id.",
    {
      ...postItemSchema.shape,
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_pages_create",
        endpoint: WP_ROUTES.pages.insertPosts,
        method: "POST",
        args,
        patch: { posts: stringifyParam([buildPostItem(args)], "posts") },
        reason: args.reason,
        label: "WordPress item creation",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_pages_delete",
    "Delete WordPress items by positive numeric id. The bundled plugin applies absint() to ids, so slugs are rejected instead of becoming id 0. Set force:false to move items to trash. Use dryRun:true first. Destructive and live: requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      ids: z.array(postIdSchema).min(1).max(100),
      force: z.boolean().default(true),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_pages_delete",
        endpoint: WP_ROUTES.pages.deletePosts,
        method: "POST",
        args,
        patch: {
          ids: stringifyParam(args.ids.map((id) => normalizePostId(id, "delete id")), "ids"),
          force: args.force,
        },
        reason: args.reason,
        label: "WordPress item deletion",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_pages_select",
    "Switch an already-mounted Infinitely Studio editor to another listed WordPress page by numeric id. Uses only discovered stable UI ids (pagesSelector.select and pagesSelector.page.<id>), never selectors or scripts. The editor must already be open on a WordPress page for this to work; to mount a page from the selector or after creating one, use inf_open_wordpress_project instead. Changes editor state only; requires confirm:true. No liveApproval is needed because nothing is published.",
    {
      postId: postIdSchema,
      reason: reasonSchema,
      confirm: confirmSchema,
    },
    async (args) => {
      requireConfirm(args);
      const postId = normalizePostId(args.postId);
      const result = await runRendererSelect(postId);
      return jsonResult({
        tool: "inf_wp_pages_select",
        postId,
        result: redactSecrets(result),
        reason: args.reason ? redactTextSecrets(args.reason) : null,
        note: "Editor page selection changed. Verify with inf_editor_get_page after the operation.",
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_pages_export",
    "Export one WordPress item as the exact normalized JSON document shape used by the builder's Pages Manager export. Read-only; no file download or live write is performed, and generated HTML is never treated as source.",
    {
      postId: postIdSchema,
    },
    async ({ postId }) => {
      const id = normalizePostId(postId);
      const response = await (await newClient()).request("GET", "get-posts", {
        params: { post_id: id },
      });
      const document = normalizePostRecord(response?.data ?? response);
      return readResult(document, {
        tool: "inf_wp_pages_export",
        postId: id,
        note: "Read-only export document. Store it yourself if needed; MCP does not download files.",
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_pages_import",
    "Import up to 50 WordPress items through the plugin's insert-posts route with stringified posts. This mirrors Pages Manager import but defaults to draft instead of publish. Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      items: z.array(postItemSchema).min(1).max(MAX_IMPORT_ITEMS),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_pages_import",
        endpoint: WP_ROUTES.pages.insertPosts,
        method: "POST",
        args,
        patch: { posts: stringifyParam(args.items.map(buildPostItem), "posts") },
        reason: args.reason,
        label: "WordPress item import",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_helmet_get",
    "Read the live WordPress helmet (inf_helmet, template, preview_post_id, theme-style flag, logo reference) for one post through the allowlisted helmet/get route. Read-only context; binary files are never fetched.",
    {
      postId: postIdSchema,
    },
    async ({ postId }) => {
      const id = normalizePostId(postId);
      return readResult(
        await (await newClient()).request("GET", WP_ROUTES.config.helmetGet, { params: { post_id: id } }),
        { tool: "inf_wp_helmet_get", postId: id },
      );
    },
  );

  register(
    toolRegistry,
    "inf_wp_helmet_publish",
    "Publish a validated helmet to live WordPress through the builder's helmet/update route. customMetaTags must be a string and is checked with the same architecture guard used by page helmet writes; no binary/token arguments are accepted. Read the current helmet first and send a complete replacement. Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      postId: postIdSchema,
      helmet: helmetSchema,
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_helmet_publish",
        endpoint: WP_ROUTES.config.helmetUpdate,
        method: "POST",
        args,
        patch: {
          post_id: normalizePostId(args.postId),
          helmet: stringifyParam(validateHelmet(args.helmet), "helmet"),
        },
        reason: args.reason,
        label: "WordPress helmet publish",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_media_list",
    "List WordPress media files through the allowlisted media/get-all-files route. Read-only context; file metadata and URLs are redacted of secret-looking keys.",
    {},
    async () => readResult(await (await newClient()).request("GET", WP_ROUTES.media.getAllFiles, {}), {
      tool: "inf_wp_media_list",
    }),
  );

  register(
    toolRegistry,
    "inf_wp_media_get",
    "Fetch media records by slug through the read-only media/by-slugs route. This POST is a lookup, not a mutation, so it needs no approval.",
    {
      slugs: z.array(slugSchema).min(1).max(100),
    },
    async ({ slugs }) =>
      readResult(
        await (await newClient()).request("POST", WP_ROUTES.media.bySlugs, { body: { slugs } }),
        { tool: "inf_wp_media_get", slugs },
      ),
  );

  register(
    toolRegistry,
    "inf_wp_media_update",
    "Update WordPress media files through the plugin's exact payload shape. mode:'content' maps media id to text content (files_content); mode:'files' maps slug to text content (files). Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      mode: z.enum(["content", "files"]).default("content"),
      files: z
        .record(slugSchema, z.string().max(20000))
        .refine((value) => Object.keys(value).length > 0, "At least one media id or slug is required."),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) => {
      const mode = args.mode === "files" ? "files" : "content";
      const patch = mode === "content"
        ? { files_content: args.files }
        : { files: args.files };
      return liveWrite({
        tool: "inf_wp_media_update",
        endpoint: mode === "content" ? WP_ROUTES.media.updateContent : WP_ROUTES.media.updateMediaBySlugs,
        method: "POST",
        args,
        patch,
        reason: args.reason,
        label: "WordPress media update",
      });
    },
  );

  register(
    toolRegistry,
    "inf_wp_media_delete",
    "Delete WordPress media by slug. Use dryRun:true first. Destructive and live: requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      slugs: z.array(slugSchema).min(1).max(100),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_media_delete",
        endpoint: WP_ROUTES.media.deleteMediaBySlugs,
        method: "POST",
        args,
        patch: { slugs: args.slugs },
        reason: args.reason,
        label: "WordPress media deletion",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_cart_get",
    "Read the current WooCommerce cart through the allowlisted cart route. Read-only context; no checkout or purchase action is available.",
    {},
    async () => readResult(await (await newClient()).request("GET", WP_ROUTES.commerce.get, {}), {
      tool: "inf_wp_cart_get",
    }),
  );

  register(
    toolRegistry,
    "inf_wp_cart_add",
    "Add a product to the WooCommerce cart. Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW'. No checkout is performed.",
    {
      productId: z.number().int().positive(),
      quantity: z.number().int().positive().max(100).default(1),
      variationId: z.number().int().positive().optional(),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) =>
      liveWrite({
        tool: "inf_wp_cart_add",
        endpoint: WP_ROUTES.commerce.add,
        method: "POST",
        args,
        patch: {
          product_id: args.productId,
          quantity: args.quantity,
          ...(args.variationId ? { variation_id: args.variationId } : {}),
        },
        reason: args.reason,
        label: "WooCommerce cart add",
      }),
  );

  register(
    toolRegistry,
    "inf_wp_cart_remove",
    "Remove an item from the WooCommerce cart by cart item key. Use dryRun:true first. Requires confirm:true and fresh liveApproval:'PUBLISH NOW'.",
    {
      cartItemKey: z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/, "Invalid cart item key."),
      dryRun: dryRunSchema,
      confirm: confirmSchema,
      liveApproval: liveApprovalSchema,
      reason: reasonSchema,
    },
    async (args) => {
      if (args.dryRun) {
        return planResult(
          "inf_wp_cart_remove",
          `cart/${args.cartItemKey}`,
          "DELETE",
          {},
          args.reason,
        );
      }
      requireConfirm(args);
      requireLiveApproval(
        { liveApproval: args.liveApproval },
        true,
        `WooCommerce cart removal (DELETE cart/${args.cartItemKey})`,
      );
      const response = await (await newClient()).request(
        "DELETE",
        `cart/${args.cartItemKey}`,
        {},
      );
      return jsonResult({
        tool: "inf_wp_cart_remove",
        method: "DELETE",
        endpoint: `cart/${args.cartItemKey}`,
        response: redactSecrets(response),
        note: "Cart mutation completed. Verify with inf_wp_cart_get after the operation.",
      });
    },
  );
}

export const WP_TYPED_TOOL_NAMES = Object.freeze([
  "inf_wp_tokens_get",
  "inf_wp_settings_get",
  "inf_wp_settings_update",
  "inf_wp_pages_list",
  "inf_wp_pages_create",
  "inf_wp_pages_delete",
  "inf_wp_pages_select",
  "inf_wp_pages_export",
  "inf_wp_pages_import",
  "inf_wp_helmet_get",
  "inf_wp_helmet_publish",
  "inf_wp_media_list",
  "inf_wp_media_get",
  "inf_wp_media_update",
  "inf_wp_media_delete",
  "inf_wp_cart_get",
  "inf_wp_cart_add",
  "inf_wp_cart_remove",
]);

// Pure helpers are exported for offline regression tests; no live client is
// constructed when they are used.
export { filterPostRecords, normalizePostId, normalizePostList, serializeTokenVars, validateHelmet };
