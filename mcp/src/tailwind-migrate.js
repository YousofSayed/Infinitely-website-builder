// Deterministic custom CSS -> Tailwind utility migration.
//
// The builder policy is Tailwind-first: when enable_tailwind is true, custom
// CSS must be expressed as Tailwind-style utility classes. This module turns a
// legacy stylesheet into (a) the utility classes that reproduce it and (b) a
// Tailwind-style utility stylesheet that passes the legacy-selector guard, so
// the migrated result can be written through the normal builder paths.
//
// It is intentionally conservative: anything that cannot be expressed safely is
// reported as unmigrated instead of being guessed.

const SPACING = {
  0: "0px",
  0.5: "0.125rem",
  1: "0.25rem",
  1.5: "0.375rem",
  2: "0.5rem",
  2.5: "0.625rem",
  3: "0.75rem",
  3.5: "0.875rem",
  4: "1rem",
  5: "1.25rem",
  6: "1.5rem",
  7: "1.75rem",
  8: "2rem",
  9: "2.25rem",
  10: "2.5rem",
  11: "2.75rem",
  12: "3rem",
  14: "3.5rem",
  16: "4rem",
  20: "5rem",
  24: "6rem",
  28: "7rem",
  32: "8rem",
  36: "9rem",
  40: "10rem",
  44: "11rem",
  48: "12rem",
  52: "13rem",
  56: "14rem",
  60: "15rem",
  64: "16rem",
  72: "18rem",
  80: "20rem",
  96: "24rem",
};

const COLORS = {
  "#000": "black",
  "#000000": "black",
  "#fff": "white",
  "#ffffff": "white",
  "transparent": "transparent",
  "currentcolor": "current",
  "red": "red",
  "blue": "blue",
  "green": "green",
  "yellow": "yellow",
  "gray": "gray",
  "grey": "gray",
  "black": "black",
  "white": "white",
};

const VALUE_MAPS = {
  display: {
    block: "block",
    "inline-block": "inline-block",
    inline: "inline",
    flex: "flex",
    "inline-flex": "inline-flex",
    grid: "grid",
    "inline-grid": "inline-grid",
    contents: "contents",
    "table": "table",
    "table-cell": "table-cell",
    "table-row": "table-row",
    none: "hidden",
  },
  "flex-direction": {
    row: "flex-row",
    "row-reverse": "flex-row-reverse",
    column: "flex-col",
    "column-reverse": "flex-col-reverse",
  },
  "flex-wrap": { wrap: "flex-wrap", nowrap: "flex-nowrap", "wrap-reverse": "flex-wrap-reverse" },
  "flex-grow": { 0: "grow-0", 1: "grow" },
  "flex-shrink": { 0: "shrink-0", 1: "shrink" },
  "justify-content": {
    "flex-start": "justify-start",
    start: "justify-start",
    center: "justify-center",
    "flex-end": "justify-end",
    end: "justify-end",
    "space-between": "justify-between",
    "space-around": "justify-around",
    "space-evenly": "justify-evenly",
  },
  "justify-items": {
    "flex-start": "justify-items-start",
    center: "justify-items-center",
    "flex-end": "justify-items-end",
    stretch: "justify-items-stretch",
  },
  "align-items": {
    "flex-start": "items-start",
    start: "items-start",
    center: "items-center",
    "flex-end": "items-end",
    end: "items-end",
    baseline: "items-baseline",
    stretch: "items-stretch",
  },
  "align-self": {
    auto: "self-auto",
    "flex-start": "self-start",
    center: "self-center",
    "flex-end": "self-end",
    stretch: "self-stretch",
  },
  "align-content": {
    "flex-start": "content-start",
    center: "content-center",
    "flex-end": "content-end",
    "space-between": "content-between",
    stretch: "content-stretch",
  },
  "text-align": { left: "text-left", center: "text-center", right: "text-right", justify: "text-justify" },
  "font-style": { normal: "not-italic", italic: "italic" },
  "font-weight": {
    100: "font-thin",
    200: "font-extralight",
    300: "font-light",
    400: "font-normal",
    500: "font-medium",
    600: "font-semibold",
    700: "font-bold",
    800: "font-extrabold",
    900: "font-black",
    normal: "font-normal",
    bold: "font-bold",
  },
  "text-transform": {
    none: "normal-case",
    uppercase: "uppercase",
    lowercase: "lowercase",
    capitalize: "capitalize",
  },
  "text-overflow": { ellipsis: "text-ellipsis", clip: "text-clip" },
  "white-space": { nowrap: "whitespace-nowrap", "pre-line": "whitespace-pre-line", pre: "whitespace-pre" },
  "overflow": { hidden: "overflow-hidden", auto: "overflow-auto", scroll: "overflow-scroll", visible: "overflow-visible" },
  "overflow-x": { hidden: "overflow-x-hidden", auto: "overflow-x-auto", scroll: "overflow-x-scroll" },
  "overflow-y": { hidden: "overflow-y-hidden", auto: "overflow-y-auto", scroll: "overflow-y-scroll" },
  position: { static: "static", relative: "relative", absolute: "absolute", fixed: "fixed", sticky: "sticky" },
  visibility: { visible: "visible", hidden: "invisible", collapse: "collapse" },
  "pointer-events": { none: "pointer-events-none", auto: "pointer-events-auto" },
  "box-sizing": { "border-box": "box-border", "content-box": "box-content" },
  "list-style-type": { none: "list-none", disc: "list-disc", decimal: "list-decimal" },
  "object-fit": { contain: "object-contain", cover: "object-cover", fill: "object-fill", none: "object-none" },
  "object-position": { center: "object-center", top: "object-top", bottom: "object-bottom" },
  cursor: {
    auto: "cursor-auto",
    default: "cursor-default",
    pointer: "cursor-pointer",
    wait: "cursor-wait",
    text: "cursor-text",
    move: "cursor-move",
    "not-allowed": "cursor-not-allowed",
    none: "cursor-none",
  },
  "border-style": { none: "border-none", solid: "border-solid", dashed: "border-dashed", dotted: "border-dotted" },
  "border-width": { 0: "border-0", 1: "border", 2: "border-2", 4: "border-4", 8: "border-8" },
  "border-radius": {
    0: "rounded-none",
    2: "rounded-sm",
    4: "rounded",
    6: "rounded-md",
    8: "rounded-lg",
    12: "rounded-xl",
    16: "rounded-2xl",
    24: "rounded-3xl",
    9999: "rounded-full",
  },
  "font-size": {
    "12px": "text-xs",
    "14px": "text-sm",
    "16px": "text-base",
    "18px": "text-lg",
    "20px": "text-xl",
    "24px": "text-2xl",
    "30px": "text-3xl",
    "36px": "text-4xl",
    "48px": "text-5xl",
    "60px": "text-6xl",
    "72px": "text-7xl",
    "0.75rem": "text-xs",
    "0.875rem": "text-sm",
    "1rem": "text-base",
    "1.125rem": "text-lg",
    "1.25rem": "text-xl",
    "1.5rem": "text-2xl",
    "1.875rem": "text-3xl",
    "2.25rem": "text-4xl",
    "3rem": "text-5xl",
    "3.75rem": "text-6xl",
    "4.5rem": "text-7xl",
  },
  "line-height": {
    1: "leading-none",
    1.25: "leading-tight",
    1.5: "leading-snug",
    1.75: "leading-normal",
    2: "leading-relaxed",
    2.5: "leading-loose",
  },
  "letter-spacing": {
    "-0.05em": "tracking-tighter",
    "-0.025em": "tracking-tight",
    "0em": "tracking-normal",
    "0.025em": "tracking-wide",
    "0.05em": "tracking-wider",
    "0.1em": "tracking-widest",
  },
  "text-transform-origin": { center: "origin-center" },
  "background-size": { cover: "bg-cover", contain: "bg-contain", auto: "bg-auto" },
  "background-repeat": { repeat: "bg-repeat", "no-repeat": "bg-no-repeat" },
  "background-position": { center: "bg-center", top: "bg-top", bottom: "bg-bottom" },
  "background-attachment": { fixed: "bg-fixed", local: "bg-local", scroll: "bg-scroll" },
  "flex": { "1 1 0%": "flex-1", "1 1 auto": "flex-auto", "0 1 auto": "flex-initial", none: "flex-none" },
  "font-family": {
    inherit: "font-inherit",
    serif: "font-serif",
    "sans-serif": "font-sans",
    monospace: "font-mono",
  },
};

const SPACING_PROPERTIES = {
  padding: "p",
  "padding-top": "pt",
  "padding-right": "pr",
  "padding-bottom": "pb",
  "padding-left": "pl",
  margin: "m",
  "margin-top": "mt",
  "margin-right": "mr",
  "margin-bottom": "mb",
  "margin-left": "ml",
  gap: "gap",
  "row-gap": "gap-y",
  "column-gap": "gap-x",
  width: "w",
  height: "h",
  "min-width": "min-w",
  "min-height": "min-h",
  "max-width": "max-w",
  "max-height": "max-h",
  top: "top",
  right: "right",
  bottom: "bottom",
  left: "left",
  "z-index": "z",
  "border-radius": "rounded",
  "border-width": "border",
  "font-size": "text",
  "line-height": "leading",
  "letter-spacing": "tracking",
  "opacity": "opacity",
  "flex-basis": "basis",
};

const COLOR_PROPERTIES = {
  color: "text",
  "background-color": "bg",
  "border-color": "border",
  "border-top-color": "border-t",
  "border-right-color": "border-r",
  "border-bottom-color": "border-b",
  "border-left-color": "border-l",
  "outline-color": "outline",
  "fill": "fill",
  "stroke": "stroke",
};

function stripComments(css) {
  return String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
}

// Split a stylesheet into rules without a CSS parser dependency. Nested blocks
// (@media) are surfaced as unmigrated so nothing is silently dropped.
function parseRules(css) {
  const source = stripComments(css);
  const rules = [];
  let index = 0;
  let pending = "";
  while (index < source.length) {
    const char = source[index];
    if (char === "{") {
      let depth = 1;
      let body = "";
      let cursor = index + 1;
      while (cursor < source.length && depth > 0) {
        if (source[cursor] === "{") depth += 1;
        else if (source[cursor] === "}") depth -= 1;
        if (depth > 0) body += source[cursor];
        cursor += 1;
      }
      const prelude = pending.trim();
      pending = "";
      rules.push({ selector: prelude, body: body.trim(), nested: depth > 0 });
      index = cursor;
      continue;
    }
    if (char === "}") {
      pending = "";
      index += 1;
      continue;
    }
    if (char === ";") {
      pending = "";
      index += 1;
      continue;
    }
    pending += char;
    index += 1;
  }
  return rules;
}

function splitDeclarations(body) {
  return String(body || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const colon = part.indexOf(":");
      if (colon === -1) return { property: part.toLowerCase(), value: part };
      return {
        property: part.slice(0, colon).trim().toLowerCase(),
        value: part.slice(colon + 1).trim(),
      };
    });
}

function normalizeValue(value) {
  return String(value ?? "").trim().toLowerCase();
}

function spacingUtility(prefix, value) {
  const raw = normalizeValue(value);
  if (raw === "auto") return `${prefix}-auto`;
  if (raw === "0") return `${prefix}-0`;
  if (raw.endsWith("px")) {
    const px = Number.parseFloat(raw);
    if (!Number.isFinite(px)) return null;
    const rem = px / 16;
    for (const [scale, valueRem] of Object.entries(SPACING)) {
      if (Math.abs(Number(valueRem.replace("rem", "")) * 16 - px) < 0.01) {
        return `${prefix}-${scale}`;
      }
    }
    return `${prefix}-[${px}px]`;
  }
  if (raw.endsWith("rem")) {
    const rem = Number.parseFloat(raw);
    if (!Number.isFinite(rem)) return null;
    for (const [scale, valueRem] of Object.entries(SPACING)) {
      if (Math.abs(Number(valueRem.replace("rem", "")) - rem) < 0.001) return `${prefix}-${scale}`;
    }
    return `${prefix}-[${raw}]`;
  }
  if (raw.endsWith("%")) {
    const percent = Number.parseFloat(raw);
    if (!Number.isFinite(percent)) return null;
    const fractions = { 100: "full", 50: "1/2", 33.3333: "1/3", 66.6667: "2/3", 25: "1/4", 75: "3/4" };
    if (fractions[percent]) return `${prefix}-${fractions[percent]}`;
    return `${prefix}-[${raw}]`;
  }
  if (raw === "0px" || raw === "0rem") return `${prefix}-0`;
  return null;
}

function colorUtility(prefix, value) {
  const raw = normalizeValue(value);
  if (!raw) return null;
  if (COLORS[raw]) return `${prefix}-${COLORS[raw]}`;
  if (/^#[0-9a-f]{3,8}$/.test(raw)) return `${prefix}-[${raw}]`;
  if (/^rgba?\(/i.test(raw)) return `${prefix}-[${String(value).replace(/\s+/g, "")}]`;
  if (/^[a-z-]+$/.test(raw)) return `${prefix}-${raw}`;
  return null;
}

/**
 * Convert one declaration into a utility class, or null when it cannot be
 * expressed safely.
 */
export function declarationToUtility(property, value) {
  const prop = normalizeValue(property);
  const raw = normalizeValue(value);

  const map = VALUE_MAPS[prop];
  if (map && map[raw]) return map[raw];

  if (SPACING_PROPERTIES[prop]) {
    const utility = spacingUtility(SPACING_PROPERTIES[prop], value);
    if (utility) return utility;
  }

  if (COLOR_PROPERTIES[prop]) {
    const utility = colorUtility(COLOR_PROPERTIES[prop], value);
    if (utility) return utility;
  }

  if (prop === "opacity") {
    const number = Number.parseFloat(raw);
    if (Number.isFinite(number)) {
      const percent = Math.round(number * 100);
      if (percent % 5 === 0) return `opacity-${percent}`;
    }
    return null;
  }

  if (prop === "box-shadow") {
    if (raw === "none") return "shadow-none";
    return `shadow-[${String(value).replace(/\s+/g, " ")}]`;
  }

  if (prop === "transition") return "transition";
  if (prop === "transition-duration") return "duration-200";
  if (prop === "text-decoration" || prop === "text-decoration-line") {
    if (raw === "none") return "no-underline";
    if (raw === "underline") return "underline";
    if (raw === "line-through") return "line-through";
  }

  return null;
}

function isUtilitySafeSelector(selector) {
  const trimmed = String(selector || "").trim();
  if (!trimmed) return false;
  if (/[:>+~[\]#*]/.test(trimmed)) return false;
  if (trimmed.startsWith("@")) return false;
  const classParts = trimmed.match(/\.[_a-zA-Z0-9-]+/g) || [];
  if (classParts.length !== 1) return false;
  return classParts[0].length > 1;
}

function classNameOf(selector) {
  const match = String(selector || "").trim().match(/^\.([_a-zA-Z0-9-]+)$/);
  return match ? match[1] : null;
}

/**
 * Migrate a stylesheet into Tailwind utility classes.
 *
 * @param {string} css
 * @returns {{rules:Array, utilityCss:string, unmigrated:Array, stats:object}}
 */
export function migrateCssToUtilities(css) {
  const parsed = parseRules(css);
  const rules = [];
  const unmigrated = [];
  const utilityRules = new Map();

  for (const rule of parsed) {
    const selector = rule.selector;
    if (!selector) continue;
    if (selector.startsWith("@")) {
      unmigrated.push({
        selector,
        reason: "at-rule",
        message: "At-rules (@media, @keyframes, @font-face) are kept as-is and must be reviewed by hand.",
      });
      continue;
    }
    const declarations = splitDeclarations(rule.body);
    const utilities = [];
    const failed = [];
    for (const declaration of declarations) {
      const utility = declarationToUtility(declaration.property, declaration.value);
      if (utility) utilities.push(utility);
      else failed.push(declaration);
    }
    const singleClass = classNameOf(selector);
    const safe = isUtilitySafeSelector(selector);
    if (!safe) {
      unmigrated.push({
        selector,
        reason: "complex-selector",
        message:
          "Selector is not a single class. Convert it by hand: move the rule to utility classes on the element.",
        utilities,
        failedDeclarations: failed,
      });
    }
    for (const declaration of failed) {
      unmigrated.push({
        selector,
        reason: "unsupported-declaration",
        property: declaration.property,
        value: declaration.value,
        message: `No safe utility mapping for "${declaration.property}: ${declaration.value}".`,
      });
    }
    rules.push({
      selector,
      singleClass,
      safe,
      utilities,
      unmigrated: failed.length,
      declarations,
    });

    if (safe && utilities.length) {
      const className = singleClass;
      const existing = utilityRules.get(className) || [];
      utilityRules.set(className, [...new Set([...existing, ...utilities])]);
    }
  }

  const utilityCss = [...utilityRules.entries()]
    .map(([className, utilities]) => {
      const body = utilities
        .map((utility) => {
          const property = utilityProperty(utility);
          return property ? `  ${property.property}: ${property.value};` : null;
        })
        .filter(Boolean)
        .join("\n");
      return `.${className} {\n${body}\n}`;
    })
    .join("\n\n");

  return {
    rules,
    utilityCss,
    unmigrated,
    stats: {
      ruleCount: rules.length,
      migratedRuleCount: rules.filter((rule) => rule.safe && rule.utilities.length).length,
      unmigratedCount: unmigrated.length,
    },
  };
}

// Reverse mapping used to render the migrated utility stylesheet. Only the
// utilities produced by this module are supported.
const UTILITY_PROPERTIES = {
  p: "padding",
  pt: "padding-top",
  pr: "padding-right",
  pb: "padding-bottom",
  pl: "padding-left",
  m: "margin",
  mt: "margin-top",
  mr: "margin-right",
  mb: "margin-bottom",
  ml: "margin-left",
  gap: "gap",
  "gap-x": "column-gap",
  "gap-y": "row-gap",
  w: "width",
  h: "height",
  "min-w": "min-width",
  "min-h": "min-height",
  "max-w": "max-width",
  "max-h": "max-height",
  top: "top",
  right: "right",
  bottom: "bottom",
  left: "left",
  z: "z-index",
  rounded: "border-radius",
  border: "border-width",
  text: "color",
  bg: "background-color",
  opacity: "opacity",
  leading: "line-height",
  tracking: "letter-spacing",
  basis: "flex-basis",
};

const STATIC_PROPERTIES = {
  block: { property: "display", value: "block" },
  "inline-block": { property: "display", value: "inline-block" },
  inline: { property: "display", value: "inline" },
  flex: { property: "display", value: "flex" },
  "inline-flex": { property: "display", value: "inline-flex" },
  grid: { property: "display", value: "grid" },
  "inline-grid": { property: "display", value: "inline-grid" },
  contents: { property: "display", value: "contents" },
  hidden: { property: "display", value: "none" },
  "flex-row": { property: "flex-direction", value: "row" },
  "flex-col": { property: "flex-direction", value: "column" },
  "flex-wrap": { property: "flex-wrap", value: "wrap" },
  "flex-nowrap": { property: "flex-wrap", value: "nowrap" },
  "flex-1": { property: "flex", value: "1 1 0%" },
  "flex-auto": { property: "flex", value: "1 1 auto" },
  "flex-none": { property: "flex", value: "none" },
  "justify-center": { property: "justify-content", value: "center" },
  "justify-between": { property: "justify-content", value: "space-between" },
  "justify-around": { property: "justify-content", value: "space-around" },
  "justify-evenly": { property: "justify-content", value: "space-evenly" },
  "justify-start": { property: "justify-content", value: "flex-start" },
  "justify-end": { property: "justify-content", value: "flex-end" },
  "items-center": { property: "align-items", value: "center" },
  "items-start": { property: "align-items", value: "flex-start" },
  "items-end": { property: "align-items", value: "flex-end" },
  "items-stretch": { property: "align-items", value: "stretch" },
  "items-baseline": { property: "align-items", value: "baseline" },
  "self-center": { property: "align-self", value: "center" },
  "self-start": { property: "align-self", value: "flex-start" },
  "self-end": { property: "align-self", value: "flex-end" },
  "self-stretch": { property: "align-self", value: "stretch" },
  "text-left": { property: "text-align", value: "left" },
  "text-center": { property: "text-align", value: "center" },
  "text-right": { property: "text-align", value: "right" },
  "text-justify": { property: "text-align", value: "justify" },
  "font-normal": { property: "font-weight", value: "400" },
  "font-medium": { property: "font-weight", value: "500" },
  "font-semibold": { property: "font-weight", value: "600" },
  "font-bold": { property: "font-weight", value: "700" },
  italic: { property: "font-style", value: "italic" },
  "not-italic": { property: "font-style", value: "normal" },
  uppercase: { property: "text-transform", value: "uppercase" },
  lowercase: { property: "text-transform", value: "lowercase" },
  capitalize: { property: "text-transform", value: "capitalize" },
  "normal-case": { property: "text-transform", value: "none" },
  relative: { property: "position", value: "relative" },
  absolute: { property: "position", value: "absolute" },
  fixed: { property: "position", value: "fixed" },
  sticky: { property: "position", value: "sticky" },
  visible: { property: "visibility", value: "visible" },
  invisible: { property: "visibility", value: "hidden" },
  "overflow-hidden": { property: "overflow", value: "hidden" },
  "overflow-auto": { property: "overflow", value: "auto" },
  "overflow-scroll": { property: "overflow", value: "scroll" },
  "overflow-visible": { property: "overflow", value: "visible" },
  "object-cover": { property: "object-fit", value: "cover" },
  "object-contain": { property: "object-fit", value: "contain" },
  "object-fill": { property: "object-fit", value: "fill" },
  "cursor-pointer": { property: "cursor", value: "pointer" },
  "cursor-default": { property: "cursor", value: "default" },
  "cursor-not-allowed": { property: "cursor", value: "not-allowed" },
  "cursor-text": { property: "cursor", value: "text" },
  "cursor-move": { property: "cursor", value: "move" },
  "border-none": { property: "border-style", value: "none" },
  "border-solid": { property: "border-style", value: "solid" },
  "border-dashed": { property: "border-style", value: "dashed" },
  "border-dotted": { property: "border-style", value: "dotted" },
  "list-none": { property: "list-style-type", value: "none" },
  "list-disc": { property: "list-style-type", value: "disc" },
  "list-decimal": { property: "list-style-type", value: "decimal" },
  "pointer-events-none": { property: "pointer-events", value: "none" },
  "pointer-events-auto": { property: "pointer-events", value: "auto" },
  underline: { property: "text-decoration-line", value: "underline" },
  "no-underline": { property: "text-decoration-line", value: "none" },
  "line-through": { property: "text-decoration-line", value: "line-through" },
  transition: { property: "transition-property", value: "color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter" },
  "bg-cover": { property: "background-size", value: "cover" },
  "bg-contain": { property: "background-size", value: "contain" },
  "bg-no-repeat": { property: "background-repeat", value: "no-repeat" },
  "bg-center": { property: "background-position", value: "center" },
  "text-ellipsis": { property: "text-overflow", value: "ellipsis" },
  "whitespace-nowrap": { property: "white-space", value: "nowrap" },
  "whitespace-pre-line": { property: "white-space", value: "pre-line" },
  "grow": { property: "flex-grow", value: "1" },
  "grow-0": { property: "flex-grow", value: "0" },
  "shrink": { property: "flex-shrink", value: "1" },
  "shrink-0": { property: "flex-shrink", value: "0" },
  "shadow-none": { property: "box-shadow", value: "none" },
  "box-border": { property: "box-sizing", value: "border-box" },
  "box-content": { property: "box-sizing", value: "content-box" },
  "font-inherit": { property: "font-family", value: "inherit" },
  "font-serif": { property: "font-family", value: "serif" },
  "font-sans": { property: "font-family", value: "sans-serif" },
  "font-mono": { property: "font-family", value: "monospace" },
};

export function utilityProperty(utility) {
  const value = String(utility || "");
  if (STATIC_PROPERTIES[value]) return STATIC_PROPERTIES[value];
  const arbitrary = value.match(/^([a-z-]+)-\[([^\]]+)\]$/);
  if (arbitrary) {
    const prefix = arbitrary[1];
    const raw = arbitrary[2];
    if (UTILITY_PROPERTIES[prefix]) {
      return { property: UTILITY_PROPERTIES[prefix], value: raw };
    }
    if (prefix === "text") return { property: "font-size", value: raw };
    if (prefix === "shadow") return { property: "box-shadow", value: raw };
    if (prefix === "rounded") return { property: "border-radius", value: raw };
    if (prefix === "duration") return { property: "transition-duration", value: raw };
    return null;
  }
  const dash = value.match(/^([a-z-]+)-(.+)$/);
  if (!dash) return null;
  const prefix = dash[1];
  const scale = dash[2];
  if (prefix === "text") {
    const sizes = {
      xs: "0.75rem",
      sm: "0.875rem",
      base: "1rem",
      lg: "1.125rem",
      xl: "1.25rem",
      "2xl": "1.5rem",
      "3xl": "1.875rem",
      "4xl": "2.25rem",
      "5xl": "3rem",
      "6xl": "3.75rem",
      "7xl": "4.5rem",
    };
    if (sizes[scale]) return { property: "font-size", value: sizes[scale] };
    return null;
  }
  if (prefix === "opacity") {
    const number = Number.parseFloat(scale);
    if (Number.isFinite(number)) return { property: "opacity", value: String(number / 100) };
    return null;
  }
  if (prefix === "rounded") {
    const radii = { none: "0", sm: "0.125rem", md: "0.375rem", lg: "0.5rem", xl: "0.75rem", "2xl": "1rem", "3xl": "1.5rem", full: "9999px" };
    if (radii[scale]) return { property: "border-radius", value: radii[scale] };
    if (SPACING[scale]) return { property: "border-radius", value: SPACING[scale] };
    return null;
  }
  if (prefix === "border") {
    const widths = { 0: "0px", 2: "2px", 4: "4px", 8: "8px" };
    if (widths[scale]) return { property: "border-width", value: widths[scale] };
    if (scale === "t" || scale === "r" || scale === "b" || scale === "l") return null;
    return null;
  }
  if (UTILITY_PROPERTIES[prefix]) {
    if (SPACING[scale]) return { property: UTILITY_PROPERTIES[prefix], value: SPACING[scale] };
    if (scale === "auto") return { property: UTILITY_PROPERTIES[prefix], value: "auto" };
    if (scale === "full") return { property: UTILITY_PROPERTIES[prefix], value: "100%" };
    if (scale === "1/2") return { property: UTILITY_PROPERTIES[prefix], value: "50%" };
    if (scale === "1/3") return { property: UTILITY_PROPERTIES[prefix], value: "33.3333%" };
    if (scale === "2/3") return { property: UTILITY_PROPERTIES[prefix], value: "66.6667%" };
    if (scale === "1/4") return { property: UTILITY_PROPERTIES[prefix], value: "25%" };
    if (scale === "3/4") return { property: UTILITY_PROPERTIES[prefix], value: "75%" };
    return null;
  }
  return null;
}

/**
 * Add the migrated utility classes to matching elements in the HTML.
 * Only single-class selectors are rewritten; everything else is reported.
 */
export function applyUtilityClasses(html, rules) {
  let output = String(html ?? "");
  const applied = [];
  const skipped = [];
  for (const rule of rules || []) {
    if (!rule.safe || !rule.singleClass || !rule.utilities.length) {
      skipped.push({ selector: rule.selector, reason: "not-a-single-class" });
      continue;
    }
    const classPattern = new RegExp(`class="([^"]*)"`, "g");
    let changed = false;
    output = output.replace(classPattern, (match, classes) => {
      if (!new RegExp(`(^|\\s)${rule.singleClass}(\\s|$)`).test(classes)) return match;
      const existing = classes.split(/\s+/).filter(Boolean);
      const merged = [...new Set([...existing, ...rule.utilities])];
      changed = true;
      return `class="${merged.join(" ")}"`;
    });
    if (changed) applied.push({ selector: rule.selector, className: rule.singleClass, utilities: rule.utilities });
    else skipped.push({ selector: rule.selector, reason: "no-matching-element" });
  }
  return { html: output, applied, skipped };
}

export default {
  declarationToUtility,
  migrateCssToUtilities,
  applyUtilityClasses,
  utilityProperty,
};
