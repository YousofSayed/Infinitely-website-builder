// ---------------------------------------------------------------------------
// Motion handler enforcement (MCP server side)
// ---------------------------------------------------------------------------
// GSAP animations in Infinitely are BUILDER RECORDS, not hand-written code.
//
// The builder's Motion panel (src/components/Editor/Protos/Motion.jsx) owns
// motion creation: it stores a motion record in projectData.motions, stamps
// motion-id / main-motion-id on the target component, and regenerates the
// GSAP output (including the WordPress `script_for_wp` variant) itself.
//
// This module is the MCP server's hard gate. An agent that tries to author
// GSAP code directly - page JS, page HTML, global JS, Monaco edits, canvas
// proposals or a WordPress save-code payload - is REJECTED with
// MOTION_HANDLER_REQUIRED and is told to create the animation with
// inf_builder_feature_apply feature:'motion' instead.
//
// Allowed (and therefore NOT flagged):
//   - the builder's own generated motion scripts (MCP never writes those),
//   - approved library / asset installs (a dependency, not an animation),
//   - the `v-gsap` builder directive on a component (a mount hook),
//   - the motion feature payload itself (to_json / from_json / options_json).
// ---------------------------------------------------------------------------

export const MOTION_HANDLER_TOOL = "inf_builder_feature_apply";
export const MOTION_HANDLER_FEATURE = "motion";
export const MOTION_HANDLER_ERROR = "MOTION_HANDLER_REQUIRED";

const RAW_GSAP_PATTERNS = [
  {
    id: "gsap-api",
    label: "gsap API call",
    // gsap.to / gsap.fromTo / gsap.timeline / gsap.registerPlugin / ...
    // `gsap.min.js` is a file name, not an API call, so it is excluded.
    re: /\bgsap\s*\.\s*(?!min\.(?:js|mjs)\b)([A-Za-z_$][\w$]*)/g,
  },
  {
    id: "gsap-call",
    label: "gsap() call",
    re: /\bgsap\s*\(/g,
  },
  {
    id: "gsap-plugin",
    label: "GSAP plugin call",
    re: /\b(ScrollTrigger|SplitText|Flip|MotionPathPlugin|Draggable|InertiaPlugin|Observer)\s*\.\s*([A-Za-z_$][\w$]*)/g,
  },
  {
    id: "legacy-tween",
    label: "legacy GSAP Tween/Timeline API",
    re: /\b(TweenMax|TweenLite|TimelineMax|TimelineLite)\s*\./g,
  },
  {
    id: "splittext-new",
    label: "GSAP SplitText constructor",
    re: /\bnew\s+SplitText\b/g,
  },
  {
    id: "gsap-script",
    label: "hand-written GSAP <script> tag",
    re: /<script[^>]+src\s*=\s*["'][^"']*gsap[^"']*["']/gi,
  },
  {
    id: "gsap-import",
    label: "GSAP import/require",
    // import { gsap } from "gsap" / require("gsap") / import("gsap")
    re: /\b(?:import|require)\b[^;\n]*?["'][^"']*gsap[^"']*["']/gi,
  },
  {
    id: "gsap-cdn",
    label: "GSAP CDN URL",
    re: /https?:\/\/[^\s"'`)]*gsap[^\s"'`)]*/gi,
  },
];

// Parameter names that carry agent-authored source code.
const CONTENT_PARAM_KEYS = [
  "content",
  "html",
  "js",
  "css",
  "value",
  "code",
  "script",
  "text",
];

// Operations that are dependencies or builder records, not animation source.
// test.window.eval executes code INSIDE the built page for verification - the
// page legitimately contains GSAP there, and testing it is not authoring it.
const EXEMPT_OPS = new Set([
  "inf_library_install",
  "inf_assets_install",
  "inf_project_asset_install",
  "inf_builder_feature_apply",
  "test.window.eval",
]);

const MAX_FINDINGS = 12;

function lineOf(text, index) {
  let line = 1;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (text.charCodeAt(cursor) === 10) line += 1;
  }
  return line;
}

/**
 * Find raw GSAP usage in a text payload.
 * @param {unknown} text
 * @returns {{id: string, label: string, line: number, sample: string}[]}
 */
export function findRawGsapUsage(text) {
  if (typeof text !== "string" || !text) return [];
  const findings = [];
  for (const pattern of RAW_GSAP_PATTERNS) {
    pattern.re.lastIndex = 0;
    let match = pattern.re.exec(text);
    while (match) {
      findings.push({
        id: pattern.id,
        label: pattern.label,
        line: lineOf(text, match.index),
        sample: match[0].slice(0, 80),
      });
      if (findings.length >= MAX_FINDINGS) return findings;
      match = pattern.re.exec(text);
    }
  }
  return findings;
}

/**
 * Human-readable rejection message. It names the only supported path.
 */
export function motionHandlerMessage(findings, where) {
  const details = findings
    .slice(0, 5)
    .map((finding) => `line ${finding.line}: ${finding.label} ("${finding.sample}")`)
    .join(" | ");
  return (
    `${MOTION_HANDLER_ERROR}: ${where} contains raw GSAP code (${details}). ` +
    `GSAP animations in Infinitely are builder motion records, not hand-written scripts. ` +
    `Do NOT write GSAP calls, <script> tags, CDN links or gsap imports. ` +
    `Create the animation with ${MOTION_HANDLER_TOOL} feature:'${MOTION_HANDLER_FEATURE}' ` +
    `(args.operation:'create', args.target_id from inf_layers_tree, args.animations[] with ` +
    `selector / from_json / to_json / options_json), and read inf_project_settings_get first ` +
    `(disable_gsap_core, disable_gsap_scrollTrigger, disable_gsap_splitText). ` +
    `The Motion panel (Motion.jsx) stores the motion, regenerates the GSAP output and keeps ` +
    `WordPress in sync.`
  );
}

function motionError(message, details) {
  const error = new Error(message);
  error.code = MOTION_HANDLER_ERROR;
  if (details) error.details = details;
  return error;
}

/**
 * Throw when a payload contains raw GSAP code.
 * @param {unknown} content
 * @param {{where?: string, path?: string|null}} [options]
 */
export function assertMotionHandlerOnly(content, options = {}) {
  const findings = findRawGsapUsage(content);
  if (!findings.length) return { ok: true, findings: [] };
  const where = options.where || "the content";
  throw motionError(motionHandlerMessage(findings, where), {
    findings,
    path: options.path || null,
  });
}

function scanProposal(proposal, label) {
  if (!proposal || typeof proposal !== "object") return;
  const kind = String(proposal.kind || "canvas");
  const data = proposal.data && typeof proposal.data === "object" ? proposal.data : proposal;
  if (kind === "js") {
    assertMotionHandlerOnly(data.js, { where: `${label} (proposal kind:'js')` });
  } else if (kind === "file") {
    assertMotionHandlerOnly(data.after, { where: `${label} (proposal kind:'file')` });
  } else if (kind === "css") {
    assertMotionHandlerOnly(data.css, { where: `${label} (proposal kind:'css')` });
  }
}

/**
 * Guard every agent-authored string of a renderer write call.
 * @param {string} op bridge operation name
 * @param {Record<string, unknown>} params
 */
export function assertMotionHandlerOnlyInParams(op, params = {}) {
  if (!params || typeof params !== "object") return { ok: true, findings: [] };
  if (EXEMPT_OPS.has(op)) return { ok: true, findings: [] };

  for (const key of CONTENT_PARAM_KEYS) {
    const value = params[key];
    if (typeof value !== "string" || !value) continue;
    assertMotionHandlerOnly(value, { where: `${op} parameter "${key}"` });
  }

  // Canvas proposals carry their source inside `changes` / `proposal`.
  scanProposal(params.changes, `${op} parameter "changes"`);
  scanProposal(params.proposal, `${op} parameter "proposal"`);

  return { ok: true, findings: [] };
}

/**
 * Guard a WordPress save-code payload (meta + global).
 * @param {Record<string, unknown>} meta
 * @param {Record<string, unknown>} global
 */
export function assertMotionHandlerOnlyInWordPressPayload(meta, global) {
  const metaRecord = meta && typeof meta === "object" ? meta : {};
  const globalRecord = global && typeof global === "object" ? global : {};
  assertMotionHandlerOnly(metaRecord.js, { where: "inf_save_page_code meta.js" });
  assertMotionHandlerOnly(metaRecord.html, { where: "inf_save_page_code meta.html" });
  assertMotionHandlerOnly(metaRecord.css, { where: "inf_save_page_code meta.css" });
  assertMotionHandlerOnly(globalRecord.js, { where: "inf_save_page_code global.js" });
  assertMotionHandlerOnly(globalRecord.css, { where: "inf_save_page_code global.css" });
  return { ok: true, findings: [] };
}
