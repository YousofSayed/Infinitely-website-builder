// Regression: Tailwind/utility enforcement must be a hard write-time contract,
// not prompt advice. The paths that previously accepted raw CSS (CssComposer
// style rules, libs/css content, and libs/css OPFS writes) must reject raw CSS
// when enable_tailwind is true unless allowCustomCss:true plus a reason.
//
// Source-level checks: no app restart or live project is needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const source = (relative) => readFileSync(path.join(repo, relative), "utf8");
const countOf = (text, needle) => text.split(needle).length - 1;

const bridge = source("src/desktop/mcpRendererBridge.js");
const tools = source("mcp/src/renderer-tools.js");
const rules = source("mcp/src/structure.js");

// One shared gate, with actionable error codes.
assert.ok(
  bridge.includes("function assertTailwindCssWrite(params, action, extra = {})"),
  "The bridge must expose one shared Tailwind CSS write gate.",
);
assert.ok(bridge.includes('"TAILWIND_ENABLED_USE_CLASSES"'), "The gate must reject raw CSS with TAILWIND_ENABLED_USE_CLASSES.");
assert.ok(bridge.includes('"CUSTOM_CSS_REASON_REQUIRED"'), "allowCustomCss:true must require a reason.");
assert.ok(
  bridge.includes("if (!String(params.reason || \"\").trim())"),
  "A blank/whitespace reason must not satisfy allowCustomCss.",
);

// CssComposer style rules: `set` is gated, `remove` stays available for migration.
assert.ok(
  bridge.includes('assertTailwindCssWrite(params, "inf_styles_rule_set"'),
  "inf_styles_rule_set must be gated by the Tailwind contract.",
);
// Match the HANDLERS entry, not the earlier capability/alias tables that also
// contain the op name.
const handlerMatch = bridge.match(
  /"builder\.stylesRuleRun": (?:async )?\(params, ctx\) => \{/,
);
const handlerStart = handlerMatch ? handlerMatch.index : -1;
assert.ok(handlerStart >= 0, "builder.stylesRuleRun handler was not found.");
const styleMapping = bridge.slice(handlerStart, handlerStart + 3000);
assert.ok(
  styleMapping.indexOf("assertTailwindCssWrite") < styleMapping.indexOf("builderWrite(params, ctx, stylesRuleAction)"),
  "The style-rule guard must run before the write is persisted.",
);
assert.ok(
  styleMapping.includes('params.action === "set"'),
  "Only the set action should be gated; remove must stay possible for legacy migration.",
);

// Library CSS content and direct libs/css writes.
assert.ok(
  bridge.includes('assertTailwindCssWrite(params, "inf_library_install (CSS content)"'),
  "inf_library_install CSS content must be gated.",
);
assert.ok(
  bridge.includes('assertTailwindCssWrite(params, "inf_opfs_write (libs CSS)"'),
  "inf_opfs_write must not bypass the gate for libs/css/*.css.",
);
assert.ok(
  bridge.includes('assertPageArchitecture({ css: cssText, disallowLegacyCssSelectors: true }, "library")'),
  "Agent-authored library CSS must still be scanned for legacy selectors.",
);

// Tool schemas must expose the override and must not silently drop it.
assert.ok(
  countOf(tools, "allowCustomCss: z.boolean().optional()") >= 3,
  "inf_opfs_write, inf_library_install, and inf_styles_rule_set must expose allowCustomCss.",
);
assert.ok(
  tools.includes("const { confirm, ...params } = args;"),
  "inf_styles_rule_set must forward reason/allowCustomCss instead of stripping them.",
);
assert.ok(
  tools.includes("When enable_tailwind is true, CSS content is REJECTED"),
  "inf_library_install description must state the hard contract.",
);
assert.ok(
  tools.includes("When enable_tailwind is true this is raw custom CSS and is REJECTED"),
  "inf_styles_rule_set description must state the hard contract.",
);

// Agent rules must describe enforcement, not just a preference.
assert.ok(
  rules.includes("The bridge enforces this at write time for every CSS path"),
  "The agent rules must say the write-time contract is enforced.",
);
assert.ok(rules.includes("TAILWIND_ENABLED_USE_CLASSES"), "The agent rules must name the rejection code.");

console.log(
  "OK: Tailwind/utility enforcement is hard at every CSS write path, with allowCustomCss:true + reason as the only override.",
);
