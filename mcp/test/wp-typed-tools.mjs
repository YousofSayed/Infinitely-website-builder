// Typed WordPress tool checks. No app, renderer, or live WordPress site is
// required: every path exercised here fails a gate before any network call.
import assert from "node:assert/strict";

import { redactSecrets, withToolErrors } from "../src/util.js";
import { createToolRegistry, recordingServer } from "../../src/shared/agent/registry.js";
import {
  filterPostRecords,
  normalizePostId,
  normalizePostList,
  registerWpTypedTools,
  serializeTokenVars,
  validateHelmet,
  WP_TYPED_TOOL_NAMES,
} from "../src/wp-typed-tools.js";

const toolRegistry = createToolRegistry();
registerWpTypedTools(toolRegistry);
const stub = recordingServer();
toolRegistry.materialize(stub, {
  wrap: (handler) => (args) => withToolErrors(handler, args),
});
const handlers = stub.handlers;

assert.equal(handlers.size, WP_TYPED_TOOL_NAMES.length);
for (const name of WP_TYPED_TOOL_NAMES) {
  assert.ok(handlers.has(name), `Missing typed WordPress tool: ${name}`);
}

const call = async (name, args = {}) => {
  const result = await handlers.get(name).handler(args);
  return {
    failed: result?.isError === true,
    text: result?.content?.[0]?.text || "",
  };
};

// No typed tool accepts a caller-supplied route: every endpoint is a constant.
for (const name of WP_TYPED_TOOL_NAMES) {
  const fields = handlers.get(name).metadata.inputSchema ?? {};
  assert.equal(fields.path, undefined, `${name} must not accept an arbitrary path.`);
  assert.equal(fields.endpoint, undefined, `${name} must not accept an arbitrary endpoint.`);
  assert.equal(fields.method, undefined, `${name} must not accept an arbitrary method.`);
}

// Token live values are redacted everywhere, including nested token groups.
const redacted = redactSecrets({
  groups: [{ key: "post_title", live_value: "secret-title", children: [{ live_value: "hidden" }] }],
  app_password: "do-not-echo",
});
assert.equal(redacted.groups[0].live_value, "[redacted]");
assert.equal(redacted.groups[0].children[0].live_value, "[redacted]");
assert.equal(redacted.app_password, "[redacted]");

// Every live mutation needs confirm and the exact fresh approval phrase.
for (const [name, args, phrase] of [
  ["inf_wp_settings_update", { values: { title: "x" } }, "WordPress settings update"],
  ["inf_wp_pages_create", { postType: "post", title: "x" }, "WordPress item creation"],
  ["inf_wp_pages_delete", { ids: [1] }, "WordPress item deletion"],
  ["inf_wp_pages_import", { items: [{ postType: "post", title: "x" }] }, "WordPress item import"],
  ["inf_wp_helmet_publish", { postId: 1, helmet: { title: "x" } }, "WordPress helmet publish"],
  ["inf_wp_media_update", { files: { "12": "body" } }, "WordPress media update"],
  ["inf_wp_media_delete", { slugs: ["a"] }, "WordPress media deletion"],
  ["inf_wp_cart_add", { productId: 1 }, "WooCommerce cart add"],
  ["inf_wp_cart_remove", { cartItemKey: "abc123" }, "WooCommerce cart removal"],
]) {
  const unconfirmed = await call(name, args);
  assert.equal(unconfirmed.failed, true, `${name} accepted a call without confirm:true.`);
  assert.match(unconfirmed.text, /confirm:\s*true/);

  const unapproved = await call(name, { ...args, confirm: true });
  assert.equal(unapproved.failed, true, `${name} accepted a call without live approval.`);
  assert.match(unapproved.text, /PUBLISH NOW/);
  assert.ok(unapproved.text.includes(phrase), `${name} did not name the operation.`);
}

// dryRun is a true plan: no confirmation is needed and nothing is sent.
const plan = await call("inf_wp_settings_update", {
  values: { title: "Planned", posts_per_page: 10 },
  dryRun: true,
});
assert.equal(plan.failed, false, `Settings dry run failed: ${plan.text}`);
const planJson = JSON.parse(plan.text);
assert.equal(planJson.dryRun, true);
assert.equal(planJson.endpoint, "settings/update");
assert.deepEqual(planJson.plannedBody, {
  settings: { title: "Planned", posts_per_page: 10 },
});

// Settings keys are whitelisted; url is read-only and unknown keys are refused.
const badSetting = await call("inf_wp_settings_update", {
  values: { url: "https://attacker.invalid" },
  dryRun: true,
});
assert.equal(badSetting.failed, true, "url must not be an updatable setting.");
assert.match(badSetting.text, /not an allowed key/);

const unknownSetting = await call("inf_wp_settings_update", {
  values: { app_password: "secret" },
  dryRun: true,
});
assert.equal(unknownSetting.failed, true, "Unknown setting keys must be refused.");
assert.doesNotMatch(unknownSetting.text, /secret/);

// Media slugs cannot smuggle traversal or route separators. Schemas are
// enforced by the MCP server before a handler runs, so validate them directly.
const slugSchema = handlers.get("inf_wp_media_delete").metadata.inputSchema.slugs;
assert.equal(slugSchema.safeParse(["../secret"]).success, false, "Unsafe media slug was accepted.");
assert.equal(slugSchema.safeParse(["valid-slug"]).success, true);

// The bundled plugin expects files_content for media ids and files for slugs.
const updateByContent = JSON.parse(
  (await call("inf_wp_media_update", { files: { "12": "body" }, dryRun: true })).text,
);
assert.equal(updateByContent.endpoint, "media/update-content");
assert.deepEqual(updateByContent.plannedBody, { files_content: { "12": "body" } });
const updateBySlug = JSON.parse(
  (await call("inf_wp_media_update", { mode: "files", files: { "logo.svg": "<svg></svg>" }, dryRun: true })).text,
);
assert.equal(updateBySlug.endpoint, "media/update-media-by-slugs");
assert.deepEqual(updateBySlug.plannedBody, { files: { "logo.svg": "<svg></svg>" } });

// Plugin-exact payloads: insert-posts expects a JSON string of {post, meta}.
const createPlan = JSON.parse(
  (await call("inf_wp_pages_create", {
    postType: "page",
    title: "About",
    template: "wp-page",
    status: "draft",
    dryRun: true,
  })).text,
);
assert.equal(createPlan.endpoint, "insert-posts");
const createdPosts = JSON.parse(createPlan.plannedBody.posts);
assert.equal(createdPosts.length, 1);
assert.equal(createdPosts[0].post.post_title, "About");
assert.equal(createdPosts[0].post.post_status, "draft");
assert.equal(createdPosts[0].meta.inf_template_type, "wp-page");
assert.deepEqual(createdPosts[0].meta.inf_meta, {});

// delete-posts expects stringified numeric ids and an explicit force flag.
const deletePlan = JSON.parse(
  (await call("inf_wp_pages_delete", { ids: ["12", 13], force: false, dryRun: true })).text,
);
assert.equal(deletePlan.endpoint, "delete-posts");
assert.deepEqual(JSON.parse(deletePlan.plannedBody.ids), [12, 13]);
assert.equal(deletePlan.plannedBody.force, false);
assert.throws(() => normalizePostId("about"), /positive numeric WordPress id/);

// The bundled routes ignore search (and post_type on posts-with-inf-meta).
const posts = [
  { ID: 7, title: "About", post_type: "page" },
  { ID: 8, title: "Another post", post_type: "post" },
];
assert.deepEqual(filterPostRecords(posts, { postType: "page", search: "about" }).map((p) => p.ID), [7]);
const listed = normalizePostList({ success: true, data: posts, total: 2 }, { search: "another" });
assert.equal(listed.data.length, 1);
assert.equal(listed.data[0].postId, "8");
assert.equal(listed.total, 1);

// get-tokens vars are scope-variable objects, never a list of bare strings.
const varsSchema = handlers.get("inf_wp_tokens_get").metadata.inputSchema.vars;
assert.equal(varsSchema.safeParse(["post_title"]).success, false);
assert.equal(varsSchema.safeParse([{ name: "posts", query: { post_type: "post" } }]).success, true);
assert.deepEqual(JSON.parse(serializeTokenVars([{ name: "posts", query: { post_type: "post" } }])), [
  { name: "posts", query: { post_type: "post" } },
]);
assert.throws(() => serializeTokenVars([{ name: "x", ssr_url: "https://example.invalid/api" }]));

// Helmet publishing validates customMetaTags with the architecture guard.
const helmetPlan = JSON.parse(
  (await call("inf_wp_helmet_publish", {
    postId: 7,
    helmet: { title: "Title", customMetaTags: '<meta name="x" content="y">' },
    dryRun: true,
  })).text,
);
assert.equal(helmetPlan.endpoint, "helmet/update");
assert.deepEqual(JSON.parse(helmetPlan.plannedBody.helmet), {
  title: "Title",
  customMetaTags: '<meta name="x" content="y">',
});
assert.throws(() => validateHelmet({ customMetaTags: "<script>alert(1)</script>" }), /rejected/);

// Selecting a page needs confirm but is not a live publish.
const selectUnconfirmed = await call("inf_wp_pages_select", { postId: 7 });
assert.equal(selectUnconfirmed.failed, true);
assert.match(selectUnconfirmed.text, /confirm:\s*true/);
const selectConfirmed = await call("inf_wp_pages_select", { postId: 7, confirm: true });
assert.equal(selectConfirmed.failed, true, "No renderer bridge should be available in this test.");
assert.doesNotMatch(selectConfirmed.text, /PUBLISH NOW/);
assert.match(selectConfirmed.text, /Renderer bridge is not ready/);

console.log(
  `OK: ${WP_TYPED_TOOL_NAMES.length} typed WordPress tools; plugin-exact stringified payloads, id normalization, client filters, scoped vars, helmet guard, dry-run, confirm/live gates, and live_value redaction verified.`,
);
