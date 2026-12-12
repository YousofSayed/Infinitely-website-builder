// Local defense-in-depth validation for the restricted PHP snippet subset.
// The backend validate endpoint is always attempted first by mutation tools;
// this runs as an additional gate. The backend remains authoritative.
export const SNIPPET_CODE_BYTES = 20000;
const MAX_CODE_BYTES = SNIPPET_CODE_BYTES;

const DENY_PATTERNS = [
  [/\b(?:eval|assert|create_function|call_user_func(?:_array)?)\s*\(/i, "Dynamic code execution is not allowed in snippets."],
  [/\b(?:include|include_once|require|require_once)\b/i, "File inclusion is not allowed in snippets."],
  [/\b(?:exec|shell_exec|system|passthru|proc_open|popen|pcntl_\w+|dl)\s*\(/i, "Process control functions are not allowed."],
  [/\b(?:curl_\w+|fsockopen|pfsockopen|stream_socket_\w+)\s*\(/i, "Raw network functions are not allowed."],
  [/\b(?:wp_remote_\w+|wp_safe_remote_\w+|fetch)\s*\(/i, "Outbound HTTP from snippets is not allowed."],
  [/\b(?:file_get_contents|file_put_contents|fopen|fwrite|fclose|unlink|rmdir|mkdir|rename|copy|move_uploaded_file|readfile|glob|scandir)\s*\(/i, "Filesystem operations are not allowed."],
  [/\b(?:update_option|add_option|delete_option|update_post_meta|delete_post_meta|wp_insert_post|wp_update_post|wp_delete_post|wp_insert_user|wp_update_user|wp_delete_user)\s*\(/i, "Snippets must not mutate site options, posts, or users."],
  [/\b(?:header|setcookie|mail)\s*\(/i, "Headers, cookies, and mail are not allowed in snippets."],
  [/\b(?:serialize|unserialize|maybe_unserialize)\s*\(/i, "Serialization is not allowed in snippets."],
  [/\b(?:get_option|get_user_meta|get_post_meta|get_the_ID|get_post|inf_build_context|apply_filters|do_action|print_r|var_dump|var_export)\s*\(/i, "Only functions from the site catalog are allowed; use the provided hook variables instead of WordPress data helpers."],
  [/\b(?:new\s+[A-Za-z_\\]|\bClosure\b|\bReflection\w+\b)/i, "Object construction and reflection are not allowed."],
  [/\$\$|\$\{/, "Variable variables and interpolated variable names are not allowed."],
  [/->|\?->/, "Object operators are not allowed; use scalar/array hook variables instead."],
  [/::/, "Static method calls are not allowed."],
  [/`/, "Shell-style backticks are not allowed."],
  [/\b(?:exit|die|goto)\b/i, "exit, die, and goto are not allowed."],
  [/\b(?:__DIR__|__FILE__|__CLASS__|__METHOD__|__FUNCTION__)\b/i, "Magic file/class constants are not allowed."],
  [/\$\_(?:GET|POST|SERVER|FILES|COOKIE|REQUEST|SESSION)\b|\bGLOBALS\b|\$this\b/i, "Superglobals, $GLOBALS, and $this are not allowed; use $params, $args, $context, or local variables created by assignment/foreach."],
];

const WARN_PATTERNS = [
  [/\becho\b/i, "Echo output is rendered directly; escape with esc_html()/esc_attr()."],
];

function stripStringsAndComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/#(?!\[)[^\n]*/g, "")
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

function delimiterIssues(code) {
  const stripped = stripStringsAndComments(code);
  const pairs = [
    ["{", "}"],
    ["(", ")"],
    ["[", "]"],
  ];
  const issues = [];
  for (const [open, close] of pairs) {
    let depth = 0;
    for (const char of stripped) {
      if (char === open) depth += 1;
      if (char === close) depth -= 1;
      if (depth < 0) break;
    }
    if (depth !== 0) issues.push(`Unbalanced '${open}${close}' in snippet code.`);
  }
  return issues;
}

/**
 * Pre-check a small, reviewable PHP subset. The backend token validator is authoritative.
 * Returns { valid, errors, warnings, source }.
 */
export function validateSnippetLocally(snippet = {}) {
  const errors = [];
  const warnings = [];
  const code = typeof snippet.code === "string" ? snippet.code : "";

  if (!code.trim()) errors.push("code is required.");
  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    errors.push(`code must be <= ${MAX_CODE_BYTES} bytes.`);
  }
  if (/<\?php|<\?=|<\?|\?>/i.test(code)) {
    errors.push("Do not include PHP tags; send only the PHP body.");
  }

  for (const [pattern, message] of DENY_PATTERNS) {
    if (pattern.test(code)) errors.push(message);
  }
  for (const [pattern, message] of WARN_PATTERNS) {
    if (pattern.test(code)) warnings.push(message);
  }
  errors.push(...delimiterIssues(code));

  if (snippet.is_filter && !/\breturn\b/i.test(code)) {
    warnings.push("is_filter=true snippets should explicitly return a value (or pass through $args[0]).");
  }
  if (snippet.hook && snippet.hook !== "manual" && !/^[A-Za-z_][\w.:-]*$/.test(snippet.hook)) {
    errors.push("hook must be an exact key from GET /snippets/catalog or 'manual'.");
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
    source: "local-restricted-php-subset",
  };
}
