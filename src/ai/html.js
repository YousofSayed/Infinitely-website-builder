// Turns HTML written by a model into the HTML your builder actually uses. Verified against your code:
//  - Interpolation: your petite-vue app is created with $delimiters ["${", "}"], so {{ x }} would show as
//    literal text. It is converted to ${ x }.
//  - Directives: your blocks and the builder's own helpers (setTryCatchInDirectives, getDirectiveContext,
//    buildInteractionsAttributes ...) only know the long forms v-on: and v-bind:. @click -> v-on:click and
//    :class -> v-bind:class.
//  - <template v-for / v-if>: GrapesJS renders template children inside the element instead of its
//    .content, so the canvas shows an EMPTY list. The directive is moved onto the real element.
//  - Empty elements get the "no-drop" class, otherwise the canvas paints its "Drop Here" box on them
//    (src/plugins/infBulkGuard.js + public/styles/dev.css).
// It is idempotent: preparing already prepared HTML changes nothing.

const SKIP_EMPTY = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
  "svg", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "g", "defs", "use", "symbol", "stop", "mask",
  "clippath", "lineargradient", "radialgradient", "text", "tspan", "title", "desc", "pattern", "filter", "marker",
  "video", "audio", "canvas", "iframe", "textarea", "select", "option", "optgroup", "script", "style", "slot", "object",
  "picture", "template", "td", "th", "tr", "thead", "tbody", "tfoot", "colgroup", "head", "html", "body",
]);
const RAW_TEXT = new Set(["script", "style", "textarea", "code", "pre"]);
const CONTROL = /^v-(for|if|else-if|else)$/;
const MOVE = /^(v-for|v-if|v-else-if|v-else|key|:key|v-bind:key)$/;

const attrsOf = (el) => Object.fromEntries(Array.from(el.attributes).map((attr) => [attr.name, attr.value]));
const isBlankText = (node) => node.nodeType === 3 && !node.textContent.trim();

function convertAttributes(el, counts) {
  for (const { name, value } of Array.from(el.attributes)) {
    let renamed = null;
    if (name.length > 1 && name[0] === "@") renamed = `v-on:${name.slice(1)}`;
    else if (name.length > 1 && name[0] === ":" && name[1] !== ":") renamed = `v-bind:${name.slice(1)}`;
    if (!renamed) continue;
    el.removeAttribute(name);
    el.setAttribute(renamed, value);
    counts.shorthand++;
  }
}

function convertInterpolation(node, counts) {
  const text = node.textContent;
  if (!text.includes("{{")) return;
  const next = text.replace(/\{\{\s*([\s\S]*?)\s*\}\}/g, (_all, expression) => {
    counts.interpolation++;
    return `\${ ${expression} }`;
  });
  node.textContent = next;
}

function host(directives, kids, { forceWrap = false } = {}) {
  const single = kids.length === 1 && kids[0].nodeType === 1 ? kids[0] : null;
  const conflict = single && Object.keys(directives).some((name) => single.hasAttribute(name) || (CONTROL.test(name) && Array.from(single.attributes).some((a) => CONTROL.test(a.name))));
  if (single && !conflict && !forceWrap) {
    for (const [name, value] of Object.entries(directives)) single.setAttribute(name, value);
    return single;
  }
  const wrapper = kids[0].ownerDocument.createElement("div");
  wrapper.setAttribute("style", "display: contents");
  for (const [name, value] of Object.entries(directives)) wrapper.setAttribute(name, value);
  kids.forEach((kid) => wrapper.appendChild(kid));
  return wrapper;
}

function unwrapTemplate(template, counts) {
  const attrs = attrsOf(template);
  const names = Object.keys(attrs);
  if (!names.some((name) => CONTROL.test(name))) return false; // not a conditional/loop template (e.g. a $template source)
  if (names.some((name) => name.startsWith("v-slot") || name.startsWith("#"))) return false;
  const kids = Array.from(template.content.childNodes).filter((node) => !isBlankText(node) && node.nodeType !== 8);
  if (!kids.length) return false;

  const directives = Object.fromEntries(names.filter((name) => MOVE.test(name)).map((name) => [name, attrs[name]]));
  const loop = Object.fromEntries(Object.entries(directives).filter(([name]) => name === "v-for" || /key$/.test(name)));
  const condition = Object.fromEntries(Object.entries(directives).filter(([name]) => /^v-(if|else-if|else)$/.test(name)));

  let replacement;
  if (Object.keys(loop).some((n) => n === "v-for") && Object.keys(condition).length) {
    // petite-vue evaluates v-if before v-for on one element, so the condition must be the outer element.
    replacement = host(condition, [host(loop, kids)], { forceWrap: true });
  } else {
    replacement = host(directives, kids);
  }
  template.replaceWith(replacement);
  counts.templates++;
  return true;
}

function visit(node, counts, options) {
  if (node.nodeType === 3) {
    if (options.interpolation && !RAW_TEXT.has(node.parentNode?.nodeName?.toLowerCase?.())) convertInterpolation(node, counts);
    return;
  }
  if (node.nodeType !== 1 && node.nodeType !== 11) return;
  const tag = node.nodeType === 1 ? node.nodeName.toLowerCase() : "";
  if (RAW_TEXT.has(tag)) return;

  if (node.nodeType === 1 && options.shorthand) convertAttributes(node, counts);
  Array.from(node.childNodes).forEach((child) => visit(child, counts, options));
  if (tag === "template") Array.from(node.content.childNodes).forEach((child) => visit(child, counts, options));

  if (node.nodeType !== 1) return;
  if (tag === "template" && options.templates && unwrapTemplate(node, counts)) return;
  if (options.noDrop && !SKIP_EMPTY.has(tag) && node.childNodes.length === 0 && !node.closest?.("svg")) {
    const classes = (node.getAttribute("class") || "").split(/\s+/).filter(Boolean);
    if (!classes.includes("no-drop")) {
      node.setAttribute("class", [...classes, "no-drop"].join(" "));
      counts.noDrop++;
    }
  }
}

export function prepareHtml(input, options = {}) {
  const settings = { shorthand: true, templates: true, interpolation: true, noDrop: true, ...options };
  const counts = { shorthand: 0, templates: 0, interpolation: 0, noDrop: 0 };
  const html = String(input ?? "");
  const template = document.createElement("template");
  template.innerHTML = html;
  Array.from(template.content.childNodes).forEach((child) => visit(child, counts, settings));
  const notes = [];
  if (counts.interpolation) notes.push(`Converted ${counts.interpolation} {{ }} interpolation(s) to \${ } (your petite-vue uses \${ } delimiters).`);
  if (counts.shorthand) notes.push(`Converted ${counts.shorthand} shorthand directive(s) (@event / :attr) to v-on: / v-bind: (the builder only reads the long forms).`);
  if (counts.templates) notes.push(`Moved ${counts.templates} <template> directive(s) onto real elements (the canvas cannot render <template> children).`);
  if (counts.noDrop) notes.push(`Added the no-drop class to ${counts.noDrop} empty element(s) so the canvas does not show "Drop Here" boxes.`);
  return { html: template.innerHTML, counts, notes, changed: Object.values(counts).some(Boolean) };
}
