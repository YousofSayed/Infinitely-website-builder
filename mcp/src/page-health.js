// Fast, low-token page health scan shared by the renderer bridge and the MCP
// test-suite.
//
// The scan runs inside the renderer so the page source never crosses the MCP
// transport per page. The result is a compact summary: counts, stable issue
// codes and byte/hash fingerprints. Full source is never included.
//
// Dependency-free on purpose: the JavaScript and CSS parsers are injected, so
// this module can be unit tested in plain Node without the Electron renderer.

import { inspectPageArchitecture } from "./page-architecture-guard.js";

export const DEFAULT_MAX_ISSUES_PER_PAGE = 5;
export const DEFAULT_MAX_TOTAL_ISSUES = 80;
export const DEFAULT_MAX_PAGES = 50;

export const SURFACES = Object.freeze(["html", "css", "js", "helmet"]);

function toIssue(issue, severity) {
  return {
    surface: issue.surface || "html",
    code: issue.code || "UNKNOWN",
    severity,
    line: Number.isFinite(issue.line) ? issue.line : null,
    message: String(issue.message || "").slice(0, 400),
    ...(issue.selector ? { selector: issue.selector } : {}),
  };
}

function countBySurface(issues) {
  const counts = { html: 0, css: 0, js: 0, helmet: 0 };
  for (const issue of issues) {
    if (counts[issue.surface] === undefined) counts[issue.surface] = 0;
    counts[issue.surface] += 1;
  }
  return counts;
}

/**
 * Build a JavaScript syntax parser from acorn's `parse`. Tries ES module syntax
 * first, then classic script, so `export function` page code is not mis-flagged.
 * @param {Function} parseAcorn
 */
export function createJsSyntaxParser(parseAcorn) {
  return (source, sourceType) => {
    try {
      parseAcorn(source, { ecmaVersion: "latest", sourceType });
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: {
          line: error?.loc?.line ?? null,
          message: error?.message || "JavaScript syntax error",
        },
      };
    }
  };
}

/**
 * Build a CSS syntax parser from css-tree's `parse`. css-tree parses
 * tolerantly, so parse errors are collected through onParseError and the file
 * is additionally checked for balanced braces (tolerant parsing silently
 * accepts unclosed blocks such as `.a { color: `).
 * @param {Function} parseCssTree
 */
export function createCssSyntaxParser(parseCssTree) {
  return (source) => {
    const text = String(source ?? "");
    if (!text.trim()) return { ok: true };
    const errors = [];
    const stripped = text
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, '""');
    let depth = 0;
    for (const char of stripped) {
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      if (depth < 0) {
        errors.push({ line: null, message: "Unbalanced '}' in CSS." });
        break;
      }
    }
    if (depth > 0 && errors.length === 0) {
      errors.push({ line: null, message: "Unclosed '{' in CSS (unbalanced braces)." });
    }
    if (typeof parseCssTree === "function") {
      try {
        parseCssTree(text, {
          positions: true,
          onParseError: (error) => {
            errors.push({
              line: error?.line ?? null,
              message: error?.rawMessage || error?.message || "CSS parse error",
            });
          },
        });
      } catch (error) {
        errors.push({ line: error?.line ?? null, message: error?.message || "CSS parse error" });
      }
    }
    if (errors.length) return { ok: false, error: errors[0] };
    return { ok: true };
  };
}

/**
 * Check one page's source with an injected JavaScript parser.
 * The parser receives (source, "module"|"script") and returns {ok, line, message}.
 */
export function checkJsSyntax(source, parseJs) {
  const text = String(source ?? "");
  if (!text.trim() || typeof parseJs !== "function") return { ok: true, skipped: !parseJs };
  const moduleResult = parseJs(text, "module");
  if (moduleResult?.ok) return { ok: true };
  const scriptResult = parseJs(text, "script");
  if (scriptResult?.ok) return { ok: true };
  const failure = moduleResult?.error || scriptResult?.error || moduleResult;
  return {
    ok: false,
    line: Number.isFinite(failure?.line) ? failure.line : null,
    message: String(failure?.message || "JavaScript syntax error").slice(0, 300),
  };
}

/**
 * Check one page's CSS with an injected CSS parser.
 * The parser receives (source) and returns {ok, line, message}.
 */
export function checkCssSyntax(source, parseCss) {
  const text = String(source ?? "");
  if (!text.trim() || typeof parseCss !== "function") return { ok: true, skipped: !parseCss };
  const result = parseCss(text);
  if (result?.ok) return { ok: true };
  const failure = result?.error || result;
  return {
    ok: false,
    line: Number.isFinite(failure?.line) ? failure.line : null,
    message: String(failure?.message || "CSS syntax error").slice(0, 300),
  };
}

/**
 * Scan one page. `html`, `css` and `js` are the stored sources; nothing is
 * written and no source text is returned.
 */
export function scanPageHealth(options = {}) {
  const {
    page,
    id = null,
    current = false,
    html = "",
    css = "",
    js = "",
    helmet = {},
    disallowLegacyCssSelectors = true,
    checkSyntax = true,
    parseJs = null,
    parseCss = null,
    bytes = {},
    sha256 = {},
  } = options;

  const report = inspectPageArchitecture({
    html,
    css,
    js,
    helmet,
    disallowLegacyCssSelectors: Boolean(disallowLegacyCssSelectors),
  });

  const errors = report.errors.map((issue) => toIssue(issue, "error"));
  const warnings = report.warnings.map((issue) => toIssue(issue, "warning"));

  const syntax = { js: "ok", css: "ok" };
  if (checkSyntax) {
    const jsResult = checkJsSyntax(js, parseJs);
    if (!jsResult.ok) {
      syntax.js = "error";
      errors.push({
        surface: "js",
        code: "JS_SYNTAX",
        severity: "error",
        line: jsResult.line,
        message: jsResult.message,
      });
    }
    const cssResult = checkCssSyntax(css, parseCss);
    if (!cssResult.ok) {
      syntax.css = "error";
      errors.push({
        surface: "css",
        code: "CSS_SYNTAX",
        severity: "error",
        line: cssResult.line,
        message: cssResult.message,
      });
    }
  }

  return {
    page,
    id,
    current: Boolean(current),
    ok: errors.length === 0,
    counts: { errors: errors.length, warnings: warnings.length },
    surfaces: countBySurface([...errors, ...warnings]),
    syntax,
    bytes: {
      html: Number(bytes.html || 0),
      css: Number(bytes.css || 0),
      js: Number(bytes.js || 0),
    },
    sha256: {
      html: sha256.html || null,
      css: sha256.css || null,
      js: sha256.js || null,
    },
    errors,
    warnings,
  };
}

/**
 * Aggregate page scans into a compact, bounded report.
 *
 * @param {object} options
 * @param {Array} options.pages scanned pages
 * @param {number} [options.maxIssuesPerPage]
 * @param {number} [options.maxTotalIssues]
 * @param {boolean} [options.includeCleanPages]
 * @param {"summary"|"issues"} [options.detail]
 */
export function aggregatePageHealth(options = {}) {
  const {
    pages = [],
    projectId = null,
    currentPageId = null,
    maxIssuesPerPage = DEFAULT_MAX_ISSUES_PER_PAGE,
    maxTotalIssues = DEFAULT_MAX_TOTAL_ISSUES,
    includeCleanPages = true,
    detail = "summary",
  } = options;

  const perPageLimit = Math.max(1, Math.min(20, Number(maxIssuesPerPage) || DEFAULT_MAX_ISSUES_PER_PAGE));
  const totalLimit = Math.max(1, Math.min(200, Number(maxTotalIssues) || DEFAULT_MAX_TOTAL_ISSUES));

  // Deterministic order: the open page first, then page name.
  const ordered = [...pages].sort((a, b) => {
    if (Boolean(a.current) !== Boolean(b.current)) return a.current ? -1 : 1;
    return String(a.page).localeCompare(String(b.page));
  });

  let budget = totalLimit;
  let omittedIssues = 0;
  let errorCount = 0;
  let warningCount = 0;
  const surfaceTotals = { html: 0, css: 0, js: 0, helmet: 0 };
  const out = [];

  for (const page of ordered) {
    errorCount += page.counts?.errors || 0;
    warningCount += page.counts?.warnings || 0;
    for (const [surface, count] of Object.entries(page.surfaces || {})) {
      surfaceTotals[surface] = (surfaceTotals[surface] || 0) + count;
    }
    const clean = (page.counts?.errors || 0) === 0 && (page.counts?.warnings || 0) === 0;
    if (clean && !includeCleanPages) continue;

    const entry = {
      page: page.page,
      id: page.id ?? null,
      current: Boolean(page.current),
      ok: page.ok,
      counts: page.counts,
      surfaces: page.surfaces,
      syntax: page.syntax,
      bytes: page.bytes,
      sha256: page.sha256,
    };

    if (detail === "issues") {
      const all = [...(page.errors || []), ...(page.warnings || [])];
      const kept = all.slice(0, Math.min(perPageLimit, budget));
      omittedIssues += all.length - kept.length;
      budget -= kept.length;
      entry.errors = kept.filter((issue) => issue.severity === "error");
      entry.warnings = kept.filter((issue) => issue.severity === "warning");
      if (all.length > kept.length) entry.omitted = all.length - kept.length;
    }
    out.push(entry);
  }

  return {
    ok: errorCount === 0,
    projectId,
    currentPageId,
    pageCount: pages.length,
    scanned: pages.length,
    errorCount,
    warningCount,
    surfaces: surfaceTotals,
    pages: out,
    omitted: { issues: omittedIssues },
    truncated: omittedIssues > 0,
    detail,
    note:
      "Compact page health summary. No page source is included; use bytes/sha256 to detect changes " +
      "and inf_editor_page_source_get for a complete single-page source.",
  };
}

export default {
  DEFAULT_MAX_ISSUES_PER_PAGE,
  DEFAULT_MAX_TOTAL_ISSUES,
  DEFAULT_MAX_PAGES,
  SURFACES,
  checkJsSyntax,
  checkCssSyntax,
  scanPageHealth,
  aggregatePageHealth,
};
