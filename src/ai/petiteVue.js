import { validateJs } from "@/ai/validators";

// Checks petite-vue markup the way the builder will run it. Verified against your public/scripts/initPVue.js:
// createApp({ $delimiters: ["${", "}"] }) mounted on document.body, with the extra directives
// v-view, v-ref, v-gsap, v-mount and v-auto-animate.

export const ALLOWED_DIRECTIVES = new Set([
  "scope", "if", "else-if", "else", "for", "show", "bind", "on", "model", "text", "html", "once", "pre", "cloak", "effect",
  "view", "ref", "gsap", "mount", "auto-animate",
]);
const UNSUPPORTED_ELEMENTS = new Set(["component", "transition", "transition-group", "keep-alive", "teleport", "suspense"]);
const UNSUPPORTED_DIRECTIVES = { slot: "components/slots do not exist in petite-vue", memo: "v-memo is not supported by petite-vue", teleport: "teleport is not supported by petite-vue" };
const BLOCKED = [
  [/(?<![\w$.])(?:window\.)?(?:parent|top)\s*[.\[]/, "references window.parent/window.top"],
  [/\.\s*electron\b|\bwindow\.electron\b|\belectronApi\b|\.claim\s*\(/, "references the desktop app API"],
];

const compile = (kind, source) => {
  try {
    if (kind === "expression") new Function("$scope", "$event", `with($scope){ return (${source}\n) }`);
    else new Function("$scope", "$event", `with($scope){ ${source}\n }`);
    return null;
  } catch (error) {
    return error.message;
  }
};

export function usesPetiteVue(html) {
  return /\sv-[a-z]|\sv-on:|\sv-bind:|\$\{|\s@[a-z]|\s:[a-z]/i.test(String(html ?? "")) ;
}

function checkExpression(kind, source, where, errors) {
  const text = String(source ?? "").trim();
  if (!text) return;
  const problem = compile(kind, text);
  if (problem) errors.push(`${where}: invalid JavaScript (${problem}) in "${text.slice(0, 80)}".`);
  for (const [pattern, message] of BLOCKED) if (pattern.test(text)) errors.push(`${where}: ${message}.`);
}

function checkFor(value, where, errors) {
  const match = String(value).match(/^\s*([\s\S]*?)\s+(?:in|of)\s+([\s\S]+?)\s*$/);
  if (!match) return errors.push(`${where}: v-for must look like "item in items" or "(item, index) in items".`);
  const left = match[1].replace(/^\(([\s\S]*)\)$/, "$1");
  const problem = compile("statement", `(${left || "_"}) => 0`);
  if (problem) errors.push(`${where}: the loop variables "${match[1]}" are not valid (${problem}).`);
  checkExpression("expression", match[2], `${where} (the list)`, errors);
}

export function analyzePetiteVue(html) {
  const errors = [];
  const warnings = [];
  const template = document.createElement("template");
  template.innerHTML = String(html ?? "");

  const walk = (node) => {
    if (node.nodeType === 3) {
      const parent = node.parentNode?.nodeName?.toLowerCase?.();
      if (["script", "style", "code", "pre", "textarea"].includes(parent)) return;
      const text = node.textContent;
      if (/\{\{[\s\S]*?\}\}/.test(text)) errors.push('Interpolation must use ${ expression } in this builder, not {{ expression }}.');
      for (const match of text.matchAll(/\$\{([\s\S]*?)\}/g)) checkExpression("expression", match[1], "Interpolation", errors);
      if (/\$\{(?![\s\S]*\})/.test(text)) errors.push('An interpolation "${" is not closed with "}".');
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.nodeName.toLowerCase();
    if (UNSUPPORTED_ELEMENTS.has(tag)) errors.push(`<${tag}> is not supported in petite-vue.`);
    if (tag === "script") return;
    for (const { name, value } of Array.from(node.attributes)) {
      if (!name.startsWith("v-")) continue;
      const base = name.slice(2).split(/[:.]/)[0];
      const where = `${name}="${String(value).slice(0, 40)}"`;
      if (UNSUPPORTED_DIRECTIVES[base]) errors.push(`${name}: ${UNSUPPORTED_DIRECTIVES[base]}.`);
      else if (!ALLOWED_DIRECTIVES.has(base)) errors.push(`${name}: unknown directive. Available: ${[...ALLOWED_DIRECTIVES].map((d) => `v-${d}`).join(", ")}.`);
      else if (base === "for") checkFor(value, where, errors);
      else if (base === "on" || base === "effect") checkExpression("statement", value, where, errors);
      else if (base === "scope") checkExpression("expression", value || "{}", where, errors);
      else if (base === "bind" || base === "if" || base === "else-if" || base === "show" || base === "model" || base === "text" || base === "html" || base === "view" || base === "auto-animate") {
        if (base === "html") warnings.push(`${name} inserts raw HTML; only use it with data you trust.`);
        checkExpression("expression", value, where, errors);
      } else if (base === "gsap") {
        const result = validateJs(String(value));
        result.errors.filter((m) => !/syntax/i.test(m)).forEach((m) => errors.push(`${where}: ${m}`));
      }
    }
    const kids = tag === "template" ? Array.from(node.content.childNodes) : Array.from(node.childNodes);
    kids.forEach(walk);
  };
  Array.from(template.content.childNodes).forEach(walk);
  return { errors: [...new Set(errors)].slice(0, 10), warnings: [...new Set(warnings)] };
}
