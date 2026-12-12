// Tailwind CSS v4 sanity check (your builder loads /scripts/tailwindcss.v4.js when "Enable Tailwind" is on).
// Utilities that were REMOVED in v4 do nothing, so a model that still writes them (v3 habit) produces
// markup that silently looks wrong. Source: the official Tailwind v4 upgrade guide.

const REMOVED = [
  [/^(bg|text|border|divide|ring|placeholder)-opacity-\d+$/, (m) => `${m[1]}-opacity-* was removed in v4. Use an opacity modifier on the colour, e.g. bg-black/50.`],
  [/^flex-shrink(-\d+)?$/, () => "flex-shrink-* was renamed to shrink-* in v4."],
  [/^flex-grow(-\d+)?$/, () => "flex-grow-* was renamed to grow-* in v4."],
  [/^overflow-ellipsis$/, () => "overflow-ellipsis was renamed to text-ellipsis in v4."],
  [/^decoration-(slice|clone)$/, (m) => `decoration-${m[1]} was renamed to box-decoration-${m[1]} in v4.`],
];
const RENAMED = [
  [/^outline-none$/, () => "outline-none now means outline-style:none; use outline-hidden for the old behaviour."],
  [/^bg-gradient-to-(t|tr|r|br|b|bl|l|tl)$/, (m) => `bg-gradient-to-${m[1]} is now bg-linear-to-${m[1]} in v4.`],
  [/^(bg|text|border|fill|stroke|from|via|to|ring|outline|shadow|decoration|accent|caret)-\[--[\w-]+\]$/, (m) => `Use the v4 variable syntax ${m[1]}-(--name) instead of ${m[1]}-[--name].`],
];

function baseUtility(token) {
  let value = token.trim();
  const parts = value.split(/:(?![^\[]*\])/); // split variants, ignoring ":" inside [...]
  value = parts[parts.length - 1];
  value = value.replace(/^!/, "").replace(/!$/, "").replace(/^-/, "");
  return value;
}

export function classesIn(html) {
  const out = [];
  for (const match of String(html ?? "").matchAll(/\sclass\s*=\s*"([^"]*)"|\sclass\s*=\s*'([^']*)'/gi)) {
    const value = match[1] ?? match[2] ?? "";
    if (/\$\{|\{\{/.test(value)) continue;
    out.push(...value.split(/\s+/).filter(Boolean));
  }
  return [...new Set(out)];
}

export function lintTailwind(htmlOrClasses) {
  const classes = Array.isArray(htmlOrClasses) ? htmlOrClasses : classesIn(htmlOrClasses);
  const errors = [];
  const warnings = [];
  for (const token of classes) {
    const utility = baseUtility(token);
    for (const [pattern, message] of REMOVED) {
      const match = utility.match(pattern);
      if (match) errors.push(`Class "${token}": ${message(match)}`);
    }
    for (const [pattern, message] of RENAMED) {
      const match = utility.match(pattern);
      if (match) warnings.push(`Class "${token}": ${message(match)}`);
    }
  }
  return { errors: [...new Set(errors)].slice(0, 8), warnings: [...new Set(warnings)].slice(0, 8) };
}
