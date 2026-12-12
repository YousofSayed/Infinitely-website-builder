// Shared result/formatting helpers. Nothing here writes to stdout directly;
// the MCP transport owns stdout, and application diagnostics use stderr only.

// Default byte cap for ordinary tool JSON (status, list responses, errors).
// File-read tools use FILE_OUTPUT_BYTES below because returning the complete
// contents of editor/pages/*.html, js/*.js, or libs/css/*.css is the whole
// point of those tools; a 64 KB cap makes write-back unsafe (see the
// `js/index.js` truncation bug fixed in this layer).
export const MAX_OUTPUT_BYTES = 64 * 1024;

// File-read budget. Reads never throw for being large and never clip: the
// serialized result is returned complete up to this transport budget, and a
// file whose serialized form would exceed it returns metadata + paging
// guidance instead (no partial content, no throw).
export const FILE_OUTPUT_BYTES = 16 * 1024 * 1024;

export function truncateText(value, maxBytes = MAX_OUTPUT_BYTES) {
  const text = String(value ?? "");
  const buffer = Buffer.from(text, "utf8");
  if (buffer.length <= maxBytes) return text;
  const kept = buffer.subarray(0, maxBytes).toString("utf8");
  return `${kept}\n[truncated ${buffer.length - maxBytes} bytes by infinitely-mcp]`;
}

export class OutputTooLargeError extends Error {
  constructor(maxBytes, actualBytes) {
    super(
      `Tool result is ${actualBytes} bytes, which exceeds the ${maxBytes}-byte MCP output limit. Narrow the request or read the file in smaller pieces; an incomplete result is never returned.`,
    );
    this.name = "OutputTooLargeError";
    this.code = "OUTPUT_TOO_LARGE";
    this.maxBytes = maxBytes;
    this.actualBytes = actualBytes;
  }
}

export function jsonResult(value, maxBytes = MAX_OUTPUT_BYTES, options = {}) {
  let text;
  try {
    text = JSON.stringify(value, null, 2);
  } catch (error) {
    text = `[infinitely-mcp] could not serialize result: ${error.message}`;
  }
  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes > maxBytes) {
    if (options.strict === true) throw new OutputTooLargeError(maxBytes, bytes);
    return {
      content: [{ type: "text", text: truncateText(text, maxBytes) }],
    };
  }
  return {
    content: [{ type: "text", text }],
  };
}

/**
 * File-read JSON result. Uses the file-output budget and never truncates and
 * never throws for size: callers get the complete file, or - only when the
 * serialized form would exceed the transport budget itself - metadata plus
 * offset/limit paging guidance. Secrets and very large files surface as
 * warnings on the payload; the user decides what to do with complete content.
 */
export function fileJsonResult(value, options = {}) {
  const maxBytes = options.maxBytes || FILE_OUTPUT_BYTES;
  let text;
  try {
    text = JSON.stringify(value, null, 2);
  } catch (error) {
    text = `[infinitely-mcp] could not serialize result: ${error.message}`;
  }
  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes <= maxBytes) {
    return { content: [{ type: "text", text }] };
  }
  const summary = {
    warning: "FILE_TOO_LARGE_FOR_TRANSPORT",
    message:
      `The serialized result is ${bytes} bytes, above the ${maxBytes}-byte transport budget. ` +
      "Nothing was clipped and nothing was thrown away; the content itself cannot cross the transport at once.",
    ...(value && typeof value === "object" && value.path ? { path: value.path } : {}),
    ...(value && typeof value === "object" && value.bytes ? { bytes: value.bytes } : {}),
    ...(value && typeof value === "object" && value.totalLines ? { totalLines: value.totalLines } : {}),
    guidance:
      "Re-read with offset/limit peeks (they stay well under the budget) and work from the fingerprints " +
      "(bytes/sha256). Read-only peeks never get written back: write complete sources only.",
  };
  return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
}

export function errorResult(error) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: truncateText(`[infinitely-mcp] ${redactTextSecrets(message)}`, 8192),
      },
    ],
  };
}

export async function withToolErrors(handler, args) {
  try {
    return await handler(args);
  } catch (error) {
    return errorResult(error);
  }
}

export function requireConfirm(args, field = "confirm") {
  if (args?.[field] !== true) {
    throw new Error(`${field}: true is required for this mutating operation.`);
  }
}

// live_value is the resolved value of a WordPress token; it is never safe to
// return to an MCP client even though the token key itself is not a secret.
const SENSITIVE_KEY = /(pass|password|secret|token|authorization|api[_-]?key|nonce|cookie|live_value)/i;

const SENSITIVE_TEXT_PATTERNS = [
  /("?(?:pass|password|secret|token|authorization|api[_-]?key|nonce|cookie|live_value)"?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}]+)/gi,
  /\b(Basic\s+)[A-Za-z0-9+/=]+/gi,
  /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
];

/** Redact secret-looking values in error strings before they reach the client. */
export function redactTextSecrets(value) {
  let text = String(value ?? "");
  for (const pattern of SENSITIVE_TEXT_PATTERNS) {
    text = text.replace(pattern, (match, prefix) => `${prefix}[redacted]`);
  }
  return text;
}

/** Recursively redact values stored under secret-looking keys. Never logs. */
export function redactSecrets(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return "[circular]";
  seen.add(value);

  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, seen));

  const output = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : redactSecrets(item, seen);
  }
  return output;
}

export function redactedJsonResult(value, maxBytes = MAX_OUTPUT_BYTES) {
  return jsonResult(redactSecrets(value), maxBytes);
}
