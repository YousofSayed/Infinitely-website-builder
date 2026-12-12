import { parse as parseCss } from "css-tree";

// Everything the model produces is untrusted. These checks decide what may be proposed at all
// (errors block the proposal and are sent back to the model so it can correct itself) and what
// the user is warned about (warnings show on the proposal card).

const ATTR_URL = /\b(?:href|src|action|formaction|xlink:href|data)\s*=\s*(["']?)\s*javascript:/i;

export function analyzeHtml(html) {
  const text = String(html ?? "");
  const errors = [];
  const warnings = [];
  if (/<script[\s>]/i.test(text)) errors.push("<script> tags are not allowed in HTML. Use apply_js_changes for page JavaScript or apply_interaction for events.");
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(text)) errors.push("Inline event handler attributes (onclick=...) are not allowed. Use apply_interaction instead.");
  if (ATTR_URL.test(text)) errors.push("javascript: URLs are not allowed.");
  if (/\ssrcdoc\s*=/i.test(text)) errors.push("srcdoc attributes are not allowed.");
  if (/<(object|embed|base)[\s>]/i.test(text)) errors.push("<object>, <embed> and <base> are not allowed.");
  if (/<meta[^>]+http-equiv\s*=\s*["']?refresh/i.test(text)) errors.push("Meta refresh redirects are not allowed.");
  if (/<style[\s>]/i.test(text)) warnings.push("Inline <style> blocks are not managed by the builder. Prefer apply_css_changes.");
  const iframes = [...text.matchAll(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  iframes.forEach((src) => warnings.push(`Embeds an external page: ${src}`));
  const insecure = [...text.matchAll(/\s(?:src|href)\s*=\s*["'](http:\/\/[^"']+)["']/gi)].map((match) => match[1]);
  insecure.forEach((url) => warnings.push(`Uses an insecure http:// URL: ${url}`));
  return { errors, warnings };
}

export function validateCss(css) {
  const text = String(css ?? "");
  const errors = [];
  const warnings = [];
  let depth = 0;
  for (const char of text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, '""')) {
    if (char === "{") depth++;
    if (char === "}") depth--;
    if (depth < 0) break;
  }
  if (depth !== 0) errors.push("Unbalanced braces in CSS. The output may have been cut off.");
  try {
    parseCss(text, {
      positions: true,
      onParseError: (error) => errors.push(`CSS parse error at line ${error.line}: ${error.message}`),
    });
  } catch (error) {
    errors.push(`CSS parse error: ${error.message}`);
  }
  if (/expression\s*\(|behavior\s*:|-moz-binding|javascript:/i.test(text)) errors.push("Unsafe CSS (expression, behavior, -moz-binding or javascript:).");
  const imports = [...text.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)/gi)].map((match) => match[1]);
  imports.forEach((url) => warnings.push(`Imports an external stylesheet: ${url}`));
  return { errors: errors.slice(0, 6), warnings };
}

const BLOCKED_JS = [
  [/(?<![\w$.])(?:window\.)?(?:parent|top)\s*[.\[]/, "References window.parent/window.top (the page must not reach the builder)."],
  [/(?<![\w$])window\s*\.\s*(?:parent|top)\b/, "References window.parent/window.top (the page must not reach the builder)."],
  [/\.\s*electron\b|\bwindow\.electron\b|\belectronApi\b|\.claim\s*\(/, "References the desktop app API."],
];
const WARN_JS = [
  [/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|document\s*\.\s*cookie/, "Stores data in the visitor's browser."],
  [/\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource/, "Makes network requests."],
  [/\beval\s*\(|new\s+Function\s*\(/, "Uses eval / new Function."],
  [/document\s*\.\s*write\s*\(/, "Uses document.write."],
  [/\bpostMessage\s*\(/, "Uses postMessage."],
];

export function validateJs(js) {
  const text = String(js ?? "");
  const errors = [];
  const warnings = [];
  try {
    // Parse only: constructing a Function does not run it.
    new Function(text);
  } catch (error) {
    errors.push(`JavaScript syntax error: ${error.message}`);
  }
  for (const [pattern, message] of BLOCKED_JS) if (pattern.test(text)) errors.push(message);
  for (const [pattern, message] of WARN_JS) if (pattern.test(text)) warnings.push(message);
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

export function validateJsonText(value, label = "value") {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return { value: parsed, error: null };
  } catch (error) {
    return { value: null, error: `${label} is not valid JSON: ${error.message}` };
  }
}

// Paths the AI may touch inside a project: relative, no traversal, text files only.
const TEXT_EXT = /\.(html?|css|js|mjs|cjs|json|md|txt|svg|xml|vue|jsx?|tsx?|scss|less)$/i;
export function validateProjectPath(path) {
  const value = String(path ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!value) return { error: "Path is empty." };
  if (value.split("/").some((part) => part === ".." || part === "")) return { error: "Path must be relative and cannot contain '..'." };
  if (value.length > 300) return { error: "Path is too long." };
  return { path: value, isText: TEXT_EXT.test(value) };
}
