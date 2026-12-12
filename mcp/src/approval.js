// Shared destructive-approval rules. No credentials or request values are
// included in error messages; callers add an operation label only.

export const LIVE_APPROVAL_PHRASE = "PUBLISH NOW";

export const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Non-persistent routes that may be POSTed with confirm:true alone. Everything
 * else that mutates live WordPress state needs fresh liveApproval. This list is
 * intentionally small and explicit; do not add CRUD routes to it.
 */
export const READ_LIKE_POST_PATTERNS = [
  /^infinitely-api\/v1\/(?:render-tokens|query|render-template|render-inf-components(?:-tokens|-template-tokens)?|editor\/read)$/i,
  /^wp\/v2\/(?:types|statuses|taxonomies|search)$/i,
];

export function normalizedRoutePath(value) {
  return String(value ?? "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

export function isReadLikeRestRoute(method, path) {
  if (!MUTATING_METHODS.has(String(method).toUpperCase())) return false;
  const route = normalizedRoutePath(path);
  return READ_LIKE_POST_PATTERNS.some((pattern) => pattern.test(route));
}

export function restRouteNeedsLiveApproval(method, path) {
  return MUTATING_METHODS.has(String(method).toUpperCase()) && !isReadLikeRestRoute(method, path);
}

// A discovered UI control can publish or sync live state even though the MCP
// operation itself looks local. Classify from stable discovered metadata only;
// never from a CSS selector, script, or hidden field.
const MUTATING_UI_ACTIONS = new Set([
  "click",
  "toggle",
  "fill",
  "select",
  "selectoption",
  "check",
  "uncheck",
  "key",
  "upload",
]);

const LIVE_UI_CONTROL_PATTERN =
  /\b(publish|deploy|push|upload|sync|connect|install|import|save|store|submit|apply|migrate|upgrade|purchase|pay)\b/i;

export function uiControlNeedsLiveApproval(args) {
  if (!args || !MUTATING_UI_ACTIONS.has(String(args.action ?? "").toLowerCase())) return false;
  const text = [args.id, args.label, args.scope, args.value, args.optionValue, args.optionLabel]
    .filter(Boolean)
    .join(" ");
  return LIVE_UI_CONTROL_PATTERN.test(text);
}

/**
 * Fresh, explicit approval for live publish/deploy operations. A plain
 * confirm:true is not enough here; the caller must provide the exact phrase
 * supplied by the user for this operation. The operation label intentionally
 * omits params/body values so secrets cannot be echoed in an error.
 */
export function requireLiveApproval(args, needsApproval, operation) {
  if (!needsApproval) return;
  if (args?.liveApproval !== LIVE_APPROVAL_PHRASE) {
    throw new Error(
      `Fresh explicit approval is required before ${operation}. Set liveApproval:"${LIVE_APPROVAL_PHRASE}" only after the user approves this specific live operation.`,
    );
  }
}
