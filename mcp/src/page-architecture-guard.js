// Shared guard for the Infinitely page architecture. Canvas HTML is a body
// fragment; reusable behavior belongs in libs/js/header|footer/<name>.js; head tags belong in the page
// helmet. This module is deliberately dependency-free so MCP and the Electron
// renderer use exactly the same rules.

const MAX_ISSUES_PER_RULE = 5;

const HTML_ERRORS = [
  {
    code: "INLINE_SCRIPT",
    message: "Inline <script> is not allowed in canvas HTML. Put reusable logic in libs/js/header/<name>.js or libs/js/footer/<name>.js and register it in project libraries; page-only logic may use js/<page>.js.",
    pattern: /<\s*\/?\s*script\b/i,
  },
  {
    code: "HEAD_TAG_IN_CANVAS",
    message: "Head tags such as <meta>, <title>, and <link> belong in the page helmet, not in canvas HTML.",
    pattern: /<\s*(?:meta|title|link)\b/i,
  },
  {
    code: "GRAPESJS_INTERNALS",
    message: "GrapesJS internals such as data-gjs-* must not be written into page source. Write clean builder markup and let the canvas own its metadata.",
    pattern: /\bdata-gjs(?:[-:]|\b)/i,
  },
  {
    code: "INLINE_EVENT_HANDLER",
    message: "Inline on* attributes are not allowed. Use long-form petite-vue bindings such as v-on:click=\"handler()\" in a v-scope region.",
    pattern: /<[^>]*\son[a-z]+\s*=/i,
  },
  {
    code: "DOCUMENT_WRAPPER",
    message: "Page source is a body fragment. Do not include <!doctype>, <html>, <head>, or <body>; the builder owns the document wrapper and the helmet owns head tags.",
    pattern: /<\s*!doctype\b|<\s*\/?\s*(?:html|head|body)\b/i,
  },
  {
    code: "JAVASCRIPT_URL",
    message: "javascript: URLs are not allowed in canvas HTML. Use a petite-vue handler in libs/js/header|footer/<name>.js or page-only js/<page>.js.",
    pattern: /javascript\s*:/i,
  },
  {
    code: "SRCDOC_ATTRIBUTE",
    message: "srcdoc is not allowed in canvas HTML.",
    pattern: /<[^>]*\bsrcdoc\s*=/i,
  },
  {
    code: "DANGEROUS_EMBED",
    message: "<object>, <embed>, and <base> are not allowed in canvas HTML.",
    pattern: /<\s*(?:object|embed|base)\b/i,
  },
  {
    code: "META_REFRESH",
    message: "Head tags belong in the page helmet, and meta refresh is not allowed.",
    pattern: /<\s*meta\b[^>]*http-equiv\s*=\s*["']?refresh/i,
  },
];

const HTML_WARNINGS = [
  {
    code: "INLINE_STYLE_TAG",
    message: "Prefer the page CSS file or builder styles over an inline <style> tag.",
    pattern: /<\s*\/?\s*style\b/i,
  },
  {
    code: "INLINE_IFRAME",
    message: "External iframes need review; prefer builder blocks and token-driven WordPress content.",
    pattern: /<\s*iframe\b/i,
  },
  {
    code: "INSECURE_URL",
    message: "Avoid insecure http:// URLs in page source.",
    pattern: /\bhttp:\/\//i,
  },
];

const JS_ERRORS = [
  {
    code: "PARENT_FRAME_ACCESS",
    message: "Page JS must not touch window.parent or window.top.",
    pattern: /\bwindow\s*\.\s*(?:parent|top)\b|\b(?:parent|top)\s*\.\s*(?:document|location|postMessage)\b/i,
  },
  {
    code: "DESKTOP_API_ACCESS",
    message: "Page JS must not touch desktop APIs, window.electron, require, or process.",
    pattern: /\bwindow\s*\.\s*(?:electron|require|process)\b|\belectronApi\b|\b__INFINITY(?:_MCP_RENDERER_BRIDGE__)?\b/i,
  },
  {
    code: "DYNAMIC_CODE",
    message: "Page JS must not use eval or new Function.",
    pattern: /\beval\s*\(|\bnew\s+Function\s*\(/i,
  },
  {
    code: "DOCUMENT_WRITE",
    message: "Page JS must not use document.write.",
    pattern: /\bdocument\s*\.\s*write(?:ln)?\s*\(/i,
  },
  {
    code: "HTML_SCRIPT_TAG",
    message: "Page JS is already a script; do not embed <script> tags in it.",
    pattern: /<\s*\/?\s*script\b/i,
  },
];

const JS_WARNINGS = [
  {
    code: "LONG_INLINE_LOGIC",
    message: "Keep fetch, timers, and multi-step logic in named functions; markup should only call short methods.",
    pattern: /\b(?:fetch|setTimeout|setInterval|XMLHttpRequest)\s*\(/i,
  },
  {
    code: "HARDCODED_URL",
    message: "Do not hardcode absolute site URLs in page JS. Read them from project settings, builder data, or builder tokens.",
    pattern: /\bhttps?:\/\//i,
  },
  {
    code: "BROWSER_STORAGE",
    message: "Browser storage is discouraged; keep state in v-scope or the active project.",
    pattern: /\b(?:localStorage|sessionStorage)\b/i,
  },
  {
    code: "POST_MESSAGE",
    message: "postMessage is discouraged in page JS.",
    pattern: /\bpostMessage\s*\(/i,
  },
];

const CSS_ERRORS = [
  {
    code: "UNSAFE_CSS",
    message: "Unsafe CSS such as expression(), behavior:, -moz-binding, or javascript: URLs is not allowed.",
    pattern: /expression\s*\(|\bbehavior\s*:|-moz-binding|javascript\s*:/i,
  },
  {
    code: "SCRIPT_TAG_IN_CSS",
    message: "CSS must not contain HTML script tags.",
    pattern: /<\s*\/?\s*script\b/i,
  },
];

const UTILITY_CLASS_SELECTOR = /^\.([_a-zA-Z0-9-]|\\.)+(\\:[_a-zA-Z0-9-]+)*(::?[_a-zA-Z0-9-]+(\([^\)]*\))?)*$/;

function stripCssComments(css) {
  return String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
}

function splitCssSelectors(selectorList) {
  const parts = [];
  let current = "";
  let paren = 0;
  let bracket = 0;
  let quote = "";
  let escape = false;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    current += ch;
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") paren += 1;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket += 1;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    else if (ch === "," && paren === 0 && bracket === 0) {
      parts.push(current.slice(0, -1).trim());
      current = "";
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts.filter(Boolean);
}

function findMatchingBrace(css, openIndex) {
  let depth = 0;
  let quote = "";
  let escape = false;
  for (let i = openIndex; i < css.length; i += 1) {
    const ch = css[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function walkCssBlocks(css, visitor, offset = 0) {
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) break;
    const close = findMatchingBrace(css, open);
    if (close === -1) break;
    const prelude = css.slice(i, open).trim();
    const body = css.slice(open + 1, close);
    const line = lineOf(stripCssComments(String(css)), open) + lineOf(String(css), 0) - 1;
    const absoluteLine = lineOf(css, open);
    visitor({ prelude, body, line: absoluteLine, offset: offset + open });
    const at = prelude.toLowerCase();
    if (/^@(media|supports|container|layer|scope|document|starting-style)\b/.test(at)) {
      walkCssBlocks(body, visitor, offset + open + 1);
    }
    i = close + 1;
  }
}

function isAllowedAtRule(prelude) {
  return /^@(keyframes|font-face|property|page|charset|import)\b/i.test(prelude);
}

function isLegacySelector(selector) {
  const s = String(selector || "").trim();
  if (!s) return false;
  if (s === ":root" || s === "html" || s === "body") return false;
  if (UTILITY_CLASS_SELECTOR.test(s)) return false;
  // Single utility class with Tailwind-like variants/escapes already covered; reject
  // descendant/combinator/id/tag/attribute selectors as legacy/non-utility.
  if (/^[.#]?[a-zA-Z0-9_-]/.test(s) && /[\s>+~]/.test(s.replace(/\([^)]*\)/g, ""))) return true;
  if (/^#/.test(s)) return true;
  if (/^[a-zA-Z][a-zA-Z0-9-]*/.test(s)) return true;
  if (/^\*/.test(s)) return true;
  if (/^\[/.test(s)) return true;
  if (/^\./.test(s)) {
    // .class is utility; .class[attr], .class .child, .class>.child, .class#id are legacy.
    if (/[\s>+~#]/.test(s.replace(/\([^)]*\)/g, ""))) return true;
    if (/\[[^\]]+\]/.test(s)) return true;
    // multiple classes without being a single utility-like token (.a.b) - treat as legacy/compound
    const classParts = s.match(/\.[_a-zA-Z0-9-\\:]+/g) || [];
    if (classParts.length > 1) return true;
    return !UTILITY_CLASS_SELECTOR.test(s);
  }
  return true;
}

export function inspectLegacyCss(css) {
  const source = stripCssComments(String(css ?? ""));
  const errors = [];
  const warnings = [];
  walkCssBlocks(source, ({ prelude, line }) => {
    if (!prelude) return;
    if (prelude.startsWith("@")) {
      if (isAllowedAtRule(prelude)) return;
      if (/^@(media|supports|container|layer|scope|document|starting-style)\b/i.test(prelude)) return;
      return;
    }
    for (const selector of splitCssSelectors(prelude)) {
      if (isLegacySelector(selector)) {
        errors.push({
          code: "LEGACY_CSS_SELECTOR",
          message: `Legacy/semantic selector "${selector}" is not allowed. Use Tailwind-style utility classes (for example .p-2 { padding: 0.5rem; }) and apply classes to elements.`,
          line,
          selector,
        });
        if (errors.length >= MAX_ISSUES_PER_RULE * 3) return;
      }
    }
  });
  return { ok: errors.length === 0, errors, warnings };
}

const CSS_WARNINGS = [
  {
    code: "REMOTE_IMPORT",
    message: "Prefer the builder library surface over remote CSS @import.",
    pattern: /@import\s+(?:url\s*\()?\s*["']?https?:/i,
  },
  {
    code: "INSECURE_URL",
    message: "Avoid insecure http:// URLs in page CSS.",
    pattern: /\bhttp:\/\//i,
  },
];

const HELMET_ERRORS = [
  {
    code: "SCRIPT_IN_HELMET",
    message: "The page helmet holds head metadata only. Put scripts in libs/js/header/<name>.js or libs/js/footer/<name>.js and register them in project libraries.",
    pattern: /<\s*\/?\s*script\b/i,
  },
  {
    code: "STYLESHEET_IN_HELMET",
    message: "CSS does NOT belong in helmet.customMetaTags. Install CSS libraries with inf_library_install (libs/css/<name>.css) or inf_global_asset_write; customMetaTags is for other head tags only (canonical, OG/Twitter, preconnect, theme-color, verification, ...). It must never carry <link rel=stylesheet>, <style>, <script>, title, meta description, meta author or meta keywords - those have their own helmet fields.",
    pattern: /<\s*link\b[^>]*rel\s*=\s*["']?stylesheet|<\s*\/?\s*style\b/i,
  },
  {
    code: "INLINE_EVENT_HANDLER",
    message: "Inline on* attributes are not allowed in helmet tags.",
    pattern: /<[^>]*\son[a-z]+\s*=/i,
  },
  {
    code: "JAVASCRIPT_URL",
    message: "javascript: URLs are not allowed in helmet tags.",
    pattern: /javascript\s*:/i,
  },
  {
    code: "META_REFRESH",
    message: "Meta refresh is not allowed.",
    pattern: /<\s*meta\b[^>]*http-equiv\s*=\s*["']?refresh/i,
  },
];

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

// ---------------------------------------------------------------------------
// Theme variable contract: colors in agent-authored CSS must come from the
// project theme (:root variables in project data), not hard-coded literals.
// The theme itself (css/infinitely-themes.css) is builder-generated and is
// never written through these tools, so every raw color below is a mistake.
// ---------------------------------------------------------------------------

const RAW_COLOR_PATTERN = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|lab|lch|oklab|oklch|color|color-mix|light-dark)\s*\(|\b(?:white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|pink|brown|cyan|magenta|violet|indigo|turquoise|gold)\b(?![\w-])/gi;
const COLOR_SAFE_KEYWORDS = new Set([
  "transparent",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "currentcolor",
  "none",
  "auto",
]);

// Replace a balanced `name( ... )` span with spaces so var() fallbacks and
// url() payloads never produce false positives. Other parenthesized
// expressions (rgb(...), color-mix(...), ...) keep their parens so the color
// scan still sees them.
function neutralizeFunction(text, name) {
  const opener = new RegExp(`\\b${name}\\s*\\(`, "gi");
  let out = "";
  let cursor = 0;
  for (const match of text.matchAll(opener)) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    let end = -1;
    for (let i = open; i < text.length; i += 1) {
      if (text[i] === "(") depth += 1;
      else if (text[i] === ")") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    out += text.slice(cursor, match.index) + " ".repeat(end - match.index + 1);
    cursor = end + 1;
  }
  return out + text.slice(cursor);
}

function stripQuotedStrings(text) {
  let out = "";
  let quote = "";
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = "";
      out += " ";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += " ";
      continue;
    }
    out += ch;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Theme tokens are project DATA, not CSS. A theme is created/updated only
// through feature:'theme' (projectData.themes -> generated
// css/infinitely-themes.css, and the WordPress inf_config option). A
// `:root`/`html`/`body`/`[data-theme]`/`[data-mode]` block that redefines
// custom properties in ANY agent-authored CSS file is always a bypass: it
// drifts from project data and never reaches the Themes panel or inf_config.
// ---------------------------------------------------------------------------

const THEME_ROOT_SELECTOR = /(?:^|[,\s>+~])(?::root|html|body\b)(?=\s*[,{:.#\[>+~]|\s|$)/i;
const THEME_MODE_SELECTOR = /\[\s*data-(?:theme|mode)\b/i;
const CUSTOM_PROPERTY_DEFINITION = /--[A-Za-z0-9_-]+\s*:/;

export function inspectThemeDefinitions(css) {
  const source = stripCssComments(String(css ?? ""));
  if (!source.trim()) return { ok: true, errors: [], warnings: [] };
  const errors = [];
  const ruleStart = /([^{}]*)\{/g;
  for (const match of source.matchAll(ruleStart)) {
    const selector = String(match[1] ?? "").trim();
    if (!selector) continue;
    if (selector.startsWith("@")) continue;
    const isThemeScope = THEME_ROOT_SELECTOR.test(selector) || THEME_MODE_SELECTOR.test(selector);
    if (!isThemeScope) continue;
    const open = (match.index ?? 0) + match[0].length;
    const close = source.indexOf("}", open);
    const body = source.slice(open, close === -1 ? undefined : close);
    if (!CUSTOM_PROPERTY_DEFINITION.test(body)) continue;
    const token = body.match(/--[A-Za-z0-9_-]+/)?.[0] || "--var";
    errors.push({
      code: "THEME_CSS_FORBIDDEN",
      message: `Theme tokens (${token}) in "${selector.slice(0, 80)}" must NOT be written in CSS. Theme variables are project data: create/update them with inf_builder_feature_apply feature:'theme' (operations add_theme + set_variables scoped to the theme name + set_defaults). The builder generates css/infinitely-themes.css and, on WordPress, saves the same data to the inf_config option. Remove this block and use var(--name) in your own rules.`,
      line: lineOf(source, match.index ?? 0),
      selector: selector.slice(0, 120),
      sample: token,
    });
    if (errors.length >= MAX_ISSUES_PER_RULE) break;
  }
  return { ok: errors.length === 0, errors, warnings: [] };
}

/**
 * Colors in agent-authored CSS must reference the project theme variables.
 * Custom property definitions (--x: #hex) ARE the variable system and are
 * allowed; var(...) fallbacks, url(...) payloads and quoted strings are not
 * user-facing colors and are ignored. Theme-scope token blocks
 * (:root/[data-theme]/html/body) are rejected separately with
 * THEME_CSS_FORBIDDEN.
 */
export function inspectThemeVariables(css) {
  const source = stripCssComments(String(css ?? ""));
  if (!source.trim()) return { ok: true, errors: [], warnings: [] };
  const errors = [...inspectThemeDefinitions(css).errors];
  const warnings = [];

  // Split into declarations on top-level `;`, `{`, `}` boundaries.
  const segments = [];
  let start = 0;
  let paren = 0;
  let quote = "";
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") paren += 1;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (paren === 0 && (ch === ";" || ch === "{" || ch === "}")) {
      segments.push({ text: source.slice(start, i), offset: start });
      start = i + 1;
    }
  }
  segments.push({ text: source.slice(start), offset: start });

  for (const segment of segments) {
    const colon = segment.text.indexOf(":");
    if (colon === -1) continue;
    const property = segment.text.slice(0, colon).trim().toLowerCase();
    if (!property || property.startsWith("--")) continue; // variable definitions are the system
    if (property.startsWith("@") || property === "content") continue;
    let value = segment.text.slice(colon + 1);
    if (COLOR_SAFE_KEYWORDS.has(value.trim().toLowerCase())) continue;
    // Strip var(...) fallbacks, url(...) payloads and quoted strings before
    // scanning; functional color notations keep their parens.
    let clean = value;
    for (;;) {
      const next = neutralizeFunction(neutralizeFunction(clean, "var"), "url");
      if (next === clean) break;
      clean = next;
    }
    clean = stripQuotedStrings(clean);
    RAW_COLOR_PATTERN.lastIndex = 0;
    const match = RAW_COLOR_PATTERN.exec(clean);
    if (!match) continue;
    errors.push({
      code: "THEME_VARIABLE_REQUIRED",
      message: `Hard-coded color "${match[0]}" in "${property}" is not allowed. Use a theme variable (var(--color-...) from inf_builder_feature_get feature:'theme'); add missing variables with inf_builder_feature_apply feature:'theme'. If a raw color is truly required, pass allowRawColors:true with a reason.`,
      line: lineOf(source, segment.offset + colon),
      sample: match[0],
    });
    if (errors.length >= MAX_ISSUES_PER_RULE * 3) break;
  }
  return { ok: errors.length === 0, errors, warnings };
}

const EMPTY_ELEMENT = /<([a-z][a-z0-9-]*)\b([^>]*)>\s*<\/\1>/gi;

function inspectEmptyElements(html) {
  const source = String(html ?? "");
  const errors = [];
  for (const match of source.matchAll(EMPTY_ELEMENT)) {
    const attrs = match[2] || "";
    const hasId = /\bid\s*=/i.test(attrs);
    const hasNoDrop = /\bclass\s*=\s*(["'])[^"']*\bno-drop\b[^"']*\1/i.test(attrs);
    const bound = /\bv-(?:text|html|if|show|for)\b/i.test(attrs);
    if (!hasId && !hasNoDrop) continue;
    if (bound) continue;
    const line = lineOf(source, match.index ?? 0);
    if (hasId) {
      errors.push({
        code: "EMPTY_DYNAMIC_PLACEHOLDER",
        message: "An empty element with an id is a placeholder, not finished architecture. Render its value with ${ expression }, v-text, v-html, or v-if in the nearest v-scope.",
        line,
      });
    } else {
      errors.push({
        code: "EMPTY_NO_DROP_ELEMENT",
        message: "An empty element with class=\"no-drop\" is not finished page architecture. Bind content with petite-vue or remove it; the renderer adds no-drop automatically for genuine decorative spacers.",
        line,
      });
    }
  }
  return { errors };
}

function scan(text, rules) {
  const source = String(text ?? "");
  const issues = [];
  for (const rule of rules) {
    let count = 0;
    const pattern = new RegExp(
      rule.pattern.source,
      rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`,
    );
    for (const match of source.matchAll(pattern)) {
      if (count >= MAX_ISSUES_PER_RULE) break;
      issues.push({
        code: rule.code,
        message: rule.message,
        line: lineOf(source, match.index ?? 0),
      });
      count += 1;
    }
  }
  return issues;
}

export function inspectPageHtml(html) {
  const errors = scan(html, HTML_ERRORS);
  const warnings = scan(html, HTML_WARNINGS);
  const empty = inspectEmptyElements(html);
  return {
    ok: errors.length === 0 && empty.errors.length === 0,
    errors: [...errors, ...empty.errors],
    warnings,
  };
}

export function inspectPageJs(js) {
  const errors = scan(js, JS_ERRORS);
  const warnings = scan(js, JS_WARNINGS);
  return { ok: errors.length === 0, errors, warnings };
}

export function inspectPageCss(css, options = {}) {
  const errors = scan(css, CSS_ERRORS);
  const warnings = scan(css, CSS_WARNINGS);
  if (options.disallowLegacySelectors) {
    const legacy = inspectLegacyCss(css);
    errors.push(...legacy.errors);
    warnings.push(...legacy.warnings);
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function inspectHelmetTags(tags) {
  if (tags === undefined || tags === null || tags === "") {
    return { ok: true, errors: [], warnings: [] };
  }
  if (typeof tags !== "string") {
    return {
      ok: false,
      errors: [{ code: "INVALID_CUSTOM_META", message: "helmet.customMetaTags must be a string." }],
      warnings: [],
    };
  }
  const errors = scan(tags, HELMET_ERRORS);
  const warnings = scan(tags, HTML_WARNINGS.filter((rule) => rule.code !== "INSECURE_URL"));
  return { ok: errors.length === 0, errors, warnings };
}

export function inspectPageArchitecture({ html, css, js, helmet = {}, disallowLegacyCssSelectors = false } = {}) {
  const htmlReport = inspectPageHtml(html);
  const cssReport = inspectPageCss(css, { disallowLegacySelectors: disallowLegacyCssSelectors });
  cssReport.errors.push(...inspectThemeDefinitions(css).errors);
  if (cssReport.errors.length) cssReport.ok = false;
  const jsReport = inspectPageJs(js);
  const helmetTags = helmet && typeof helmet === "object" ? helmet.customMetaTags : "";
  const helmetReport = inspectHelmetTags(helmetTags);
  const errors = [
    ...htmlReport.errors.map((issue) => ({ surface: "html", ...issue })),
    ...cssReport.errors.map((issue) => ({ surface: "css", ...issue })),
    ...jsReport.errors.map((issue) => ({ surface: "js", ...issue })),
    ...helmetReport.errors.map((issue) => ({ surface: "helmet", ...issue })),
  ];
  const warnings = [
    ...htmlReport.warnings.map((issue) => ({ surface: "html", ...issue })),
    ...cssReport.warnings.map((issue) => ({ surface: "css", ...issue })),
    ...jsReport.warnings.map((issue) => ({ surface: "js", ...issue })),
    ...helmetReport.warnings.map((issue) => ({ surface: "helmet", ...issue })),
  ];
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    rules: {
      canvas: "body fragment only; no <script>, head tags, data-gjs-*, inline on*, empty placeholders, or javascript: URLs",
      behavior: "libs/js/header/<name>.js or libs/js/footer/<name>.js with named functions and petite-vue v-scope calls; page-only js/<page>.js is optional; site-wide JS belongs in global/global.js",
      styles: "Tailwind-first: when Tailwind is enabled use Tailwind classes on elements. Custom CSS must be Tailwind-style utility classes (e.g. .p-2{padding:0.5rem}), never legacy semantic selectors (.header .logo{}). Open page: canvas/CssComposer proposals; non-open page: css/<page>.css via dedicated tools; shared CSS: libs/css/<name>.css; site-wide utility CSS: global/global.css.",
      head: "page helmet for title, description, author, keywords, robots, and customMetaTags",
    },
  };
}

export function assertPageArchitecture(value, surface = "page") {
  const report = inspectPageArchitecture(value);
  if (report.ok) return report;
  const lines = report.errors.map(
    (issue) => `${issue.surface ?? surface} line ${issue.line ?? "?"}: ${issue.message}`,
  );
  const error = new Error(`Infinitely page architecture rejected: ${lines.join(" | ")}`);
  error.code = "PAGE_ARCHITECTURE_REJECTED";
  error.details = report;
  throw error;
}

export default {
  assertPageArchitecture,
  inspectHelmetTags,
  inspectLegacyCss,
  inspectPageArchitecture,
  inspectPageCss,
  inspectPageHtml,
  inspectPageJs,
};
