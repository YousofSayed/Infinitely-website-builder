// Typed symbols and dynamic templates for MCP.
//
// Symbols and templates are builder-owned records: symbols live in
// projectData.symbols/blocks with OPFS content under editor/symbols/<id>, and
// dynamic templates live in projectData.dynamicTemplates as blobs. MCP only
// uses the builder's own helpers, store and worker commands; it never accepts
// raw HTML, arbitrary OPFS paths or generated-file paths from a caller.

import { wp_delete_posts, wp_insert_post, wp_unlink_symbols, wp_update_symbol } from "@/Apps/wordpress/functions";
import { current_page_id, inf_class_name, inf_symbol_Id_attribute } from "@/constants/shared";
import { defineRoot } from "@/helpers/bridge";
import { uniqueID } from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  callWorkerCommand,
  extractChildsRules,
  extractRulesById,
  getComponentRules,
  getInfinitelySymbolInfo,
  getProjectData,
  getProjectId,
  getProjectSettings,
  gjsComponentsToJSON,
  initSymbol,
  initToolbar,
  isWordpress,
  store,
} from "@/helpers/functions";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { opfs } from "@/helpers/initOpfs";
import { editorIcons } from "@/components/Icons/editorIcons";
import { uniqueId } from "lodash";
import { minify } from "csso";

const MAX_RECORDS = 200;
const MAX_FIELD = 4000;
const MAX_HTML = 200_000;
const SAFE_ID = /^[A-Za-z0-9_-]{1,160}$/;
const SAFE_LABEL = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,119}$/;
const SAFE_PATH = /^editor\/(symbols|templates)\/[A-Za-z0-9_-]{1,160}\/[A-Za-z0-9_-]{1,160}\.(html|css)$/;

const clip = (value, limit = MAX_FIELD) => String(value ?? "").slice(0, limit);
const text = (value) => String(value ?? "").trim();

function recordError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

function labelOf(value, field, fallback) {
  const label = text(value);
  if (!SAFE_LABEL.test(label)) {
    throw recordError("INVALID_LABEL", `${field} must be 1-120 letters, digits, spaces, '-' or '_'.`);
  }
  return label;
}

function idOf(value, field) {
  const id = text(value);
  if (!SAFE_ID.test(id)) throw recordError("INVALID_ID", `${field} must be a discovered builder id.`);
  return id;
}

function safePath(value) {
  const path = text(value);
  return SAFE_PATH.test(path) && !path.includes("..") ? path : null;
}

function selectedComponent(editor) {
  const component = editor?.getSelected?.();
  if (!component) throw recordError("NO_SELECTION", "Select a canvas component first.");
  return component;
}

function componentsWithSymbolId(editor, id) {
  const all = editor?.getWrapper?.().find?.(`[${inf_symbol_Id_attribute}]`) || [];
  return all.filter((component) => component.getAttributes?.()[inf_symbol_Id_attribute] === id);
}

/** Bounded metadata only; no symbol HTML/CSS is copied into MCP output. */
export function listSymbolRecords(projectData, editor) {
  const symbols = projectData?.symbols && typeof projectData.symbols === "object" ? projectData.symbols : {};
  const blocks = projectData?.blocks && typeof projectData.blocks === "object" ? projectData.blocks : {};
  const entries = Object.entries(symbols).slice(0, MAX_RECORDS);
  return {
    records: entries.map(([key, symbol]) => {
      const id = SAFE_ID.test(key) ? key : null;
      const block = blocks[key] || {};
      return {
        id: clip(id || key, 160),
        label: clip(symbol?.label || block?.label || key, 120),
        category: clip(symbol?.category || block?.category || "symbols", 80),
        contentPath: safePath(symbol?.pathes?.content),
        stylePath: safePath(symbol?.pathes?.style),
        instances: id ? Math.min(componentsWithSymbolId(editor, id).length, MAX_RECORDS) : 0,
        hasWpPostId: Boolean(block?.wpPostId || symbol?.wpPostId),
      };
    }),
    count: entries.length,
    total: Object.keys(symbols).length,
    truncated: Object.keys(symbols).length > MAX_RECORDS,
    note: "Read-only builder symbol records. Use inf_code_editor_get/set/save with symbolCodeEditor for source code.",
  };
}

/** Blob fields are described, never serialized into MCP output. */
export function listTemplateRecords(projectData) {
  const templates = projectData?.dynamicTemplates && typeof projectData.dynamicTemplates === "object"
    ? projectData.dynamicTemplates
    : {};
  const entries = Object.entries(templates).slice(0, MAX_RECORDS);
  return {
    records: entries.map(([key, template]) => ({
      key: clip(key, 120),
      id: clip(template?.id || key, 160),
      name: clip(template?.name || key, 120),
      cmpElId: clip(template?.cmpElId || "", 160),
      cmpChildsChars: typeof template?.cmpChilds === "string" ? template.cmpChilds.length : 0,
      hasCmp: Boolean(template?.cmp),
      hasRules: Boolean(template?.allRules),
      commandCount: template?.cmds && typeof template.cmds === "object" ? Object.keys(template.cmds).length : 0,
      hasDataImage: typeof template?.imgSrc === "string" && template.imgSrc.startsWith("data:"),
    })),
    count: entries.length,
    total: Object.keys(templates).length,
    truncated: Object.keys(templates).length > MAX_RECORDS,
    note: "Read-only dynamic template metadata. Blob bodies stay inside the builder project store.",
  };
}

export function planSymbolCreate(editor, params) {
  const component = selectedComponent(editor);
  if (getInfinitelySymbolInfo(component).isSymbol) {
    throw recordError("SYMBOL_FROM_SYMBOL", "A symbol cannot be created from another symbol instance.");
  }
  return {
    source: "selection",
    selectedId: clip(component.getId?.() || "", 160),
    tagName: clip(component.tagName || "", 80),
    name: labelOf(params.name, "name"),
    category: params.category === undefined ? "symbols" : labelOf(params.category, "category"),
    note: "Dry-run only. Apply uses the builder's store and symbol initialization path.",
  };
}

export async function createSymbolRecord({ editor, params }) {
  const plan = planSymbolCreate(editor, params);
  const component = editor.getSelected();
  const projectId = getProjectId();
  if (!projectId) throw recordError("NO_PROJECT", "No active project is selected.");
  const projectData = (await getProjectData()) || {};
  const uuid = uniqueId(`${uniqueID()}-`);
  if (!SAFE_ID.test(uuid)) throw recordError("INVALID_ID", "The builder generated an unsupported symbol id.");

  const attributes = component.getAttributes();
  component.addAttributes({
    [inf_symbol_Id_attribute]: uuid,
    ...(!attributes[inf_class_name] && { [inf_class_name]: `inf-${uuid}` }),
  });
  if (!attributes[inf_class_name]) component.addClass(`inf-${uuid}`);
  const isSplitter = component.get("type") === "splitter";
  if (!isSplitter) {
    component.forEachChild?.((child) => {
      const childAttributes = child.getAttributes?.() || {};
      if (!childAttributes[inf_class_name]) {
        const childUuid = uniqueID();
        child.addAttributes?.({ [inf_class_name]: `inf-${childUuid}` });
        child.addClass?.(`inf-${childUuid}`);
      }
    });
  }

  const dragValue = component.get("draggable");
  component.set({ draggable: true });
  const rules = getComponentRules({ editor, cmp: component, nested: true });
  const pathes = {
    content: `editor/symbols/${uuid}/${uuid}.html`,
    style: `editor/symbols/${uuid}/${uuid}.css`,
  };
  const element = component.getEl?.();
  const splitterContent = isSplitter && element
    ? `<${component.tagName.toLowerCase()} ${[...element.attributes]
      .concat({ name: "is-plain", value: "true" })
      .map((attribute) => `${attribute.name}="${attribute.value}"`)
      .join(" ")}>${element.textContent}</${component.tagName.toLowerCase()}>`
    : "";
  const html = isSplitter
    ? splitterContent
    : component.toHTML({ keepInlineStyle: true, withProps: true });
  const css = minify(rules.stringRules || "").css;
  if (html.length > MAX_HTML || css.length > MAX_HTML) {
    component.set({ draggable: dragValue });
    throw recordError("SYMBOL_TOO_LARGE", "The selected component is too large to become a symbol.");
  }

  try {
    if (isWordpress()) {
      const media = component.getIcon() || editorIcons.components({ strokeColor: "white", strokeWidth: 2 });
      const dataToSave = {
        html: gjsComponentsToJSON(component, true),
        css,
        category: plan.category,
        media,
      };
      await wp_insert_post({
        projectId,
        post_data: {
          post_type: "inf_symbols",
          post_name: plan.name,
          post_status: "publish",
        },
        meta_data: {
          "inf-symbol-id": uuid,
          media,
          inf_meta: { before_save: dataToSave, saved: dataToSave },
        },
      });
    } else {
      await store(
        {
          data: {
            symbols: {
              ...(projectData.symbols || {}),
              [uuid]: { id: uuid, label: plan.name, category: plan.category, pathes },
            },
            blocks: {
              ...(projectData.blocks || {}),
              [uuid]: {
                name: plan.name,
                label: plan.name,
                category: plan.category,
                id: uuid,
                media: component.getIcon() || editorIcons.components({ strokeColor: "white", strokeWidth: 2 }),
                type: "symbol",
                pathes,
              },
            },
          },
          files: {
            [defineRoot(pathes.content)]: html,
            [defineRoot(pathes.style)]: css,
          },
          updatePreviewPages: true,
          pageName: localStorage.getItem(current_page_id),
        },
        editor,
      );
    }
  } catch (error) {
    component.removeAttributes?.([inf_symbol_Id_attribute]);
    component.set({ draggable: dragValue });
    throw error;
  }

  component.set({ draggable: dragValue });
  initToolbar(editor, component);
  initSymbol(uuid, editor);
  editor.trigger?.("block:add");
  editor.trigger?.("block:update");
  return { id: uuid, name: plan.name, category: plan.category, paths: pathes, wordpress: isWordpress() };
}

function symbolRecord(projectData, id) {
  const symbol = projectData?.symbols?.[id];
  if (!symbol) throw recordError("SYMBOL_NOT_FOUND", `Symbol "${id}" was not found. Call inf_symbols_list first.`);
  return symbol;
}

export async function updateSymbolRecord({ editor, params }) {
  const id = idOf(params.id, "id");
  const projectId = getProjectId();
  if (!projectId) throw recordError("NO_PROJECT", "No active project is selected.");
  const projectData = (await getProjectData()) || {};
  const symbol = symbolRecord(projectData, id);
  const block = projectData.blocks?.[id] || {};
  const name = params.name === undefined ? clip(symbol.label || id, 120) : labelOf(params.name, "name");
  const category = params.category === undefined
    ? clip(symbol.category || block.category || "symbols", 80)
    : labelOf(params.category, "category");
  if (params.name === undefined && params.category === undefined) {
    throw recordError("NO_CHANGES", "Provide name and/or category to update.");
  }
  const symbols = { ...(projectData.symbols || {}), [id]: { ...symbol, label: name, category } };
  const blocks = { ...(projectData.blocks || {}), [id]: { ...block, name, label: name, category } };
  await db.projects.update(projectId, { symbols, blocks });
  if (isWordpress()) {
    await wp_update_symbol({
      projectId,
      symbol_id: id,
      symbol_meta: { label: name, category },
    });
  }
  editor.trigger?.("block:add");
  editor.trigger?.("block:update");
  return { id, name, category, wordpress: isWordpress() };
}

export async function insertSymbolRecord({ editor, params }) {
  const id = idOf(params.id, "id");
  const projectData = (await getProjectData()) || {};
  const symbol = symbolRecord(projectData, id);
  const path = safePath(symbol.pathes?.content);
  if (!path) throw recordError("SYMBOL_CONTENT_UNAVAILABLE", "This symbol has no builder-owned content path.");
  const html = await (await opfs.getFile(defineRoot(path))).text?.();
  if (!html || html.length > MAX_HTML) {
    throw recordError("SYMBOL_CONTENT_INVALID", "The builder-owned symbol content is empty or too large.");
  }
  let parent = editor.getWrapper?.();
  if (params.parentId) {
    const parentId = idOf(params.parentId, "parentId");
    parent = editor.Components?.getById?.(parentId) || parent;
  } else {
    parent = editor.getSelected?.() || parent;
  }
  if (!parent) throw recordError("NO_PARENT", "No selected component or canvas wrapper is available.");
  const at = Number.isInteger(params.at) && params.at >= 0 ? params.at : undefined;
  const added = parent.append(html, at === undefined ? {} : { at }) || [];
  const inserted = (Array.isArray(added) ? added : [added]).filter(Boolean).map((component) => {
    const attributes = component.getAttributes?.() || {};
    if (attributes[inf_symbol_Id_attribute] !== id) {
      component.addAttributes?.({ [inf_symbol_Id_attribute]: id });
    }
    return clip(component.getId?.() || "", 160);
  });
  initSymbol(id, editor);
  editor.trigger?.("infinitely:layers:update");
  return { id, inserted, insertedCount: inserted.length, at: at ?? null };
}

export async function deleteSymbolRecord({ editor, params }) {
  const id = idOf(params.id, "id");
  const projectId = getProjectId();
  if (!projectId) throw recordError("NO_PROJECT", "No active project is selected.");
  const projectData = (await getProjectData()) || {};
  symbolRecord(projectData, id);
  const settings = getProjectSettings?.().projectSettings || {};
  const deleteAll = Boolean(settings.delete_symbols_after_delete_from_page);

  if (isWordpress()) {
    const wpPostId = projectData.blocks?.[id]?.wpPostId || projectData.symbols?.[id]?.wpPostId;
    if (wpPostId) await wp_delete_posts({ projectId, ids: [wpPostId] });
    await wp_unlink_symbols({ projectId, symbol_ids: [id] });
  } else {
    const folder = defineRoot(`editor/symbols/${id}`);
    const folders = await opfs.getFolders?.([folder]);
    if (folders) await opfs.remove({ dirOrFile: folders });
    const symbols = { ...(projectData.symbols || {}) };
    const blocks = { ...(projectData.blocks || {}) };
    delete symbols[id];
    delete blocks[id];
    await db.projects.update(projectId, { symbols, blocks });
    await callWorkerCommand(infinitelyWorker, "deleteAllSymbolsById", {
      projectId,
      symbolId: id,
      unlink: true,
      deleteAll,
    });
  }

  for (const component of componentsWithSymbolId(editor, id)) {
    if (deleteAll) component.remove?.();
    else component.removeAttributes?.([inf_symbol_Id_attribute]);
  }
  editor.trigger?.("block:add");
  editor.trigger?.("block:update");
  return { id, deletedAllInstances: deleteAll, wordpress: isWordpress() };
}

export function planTemplateCreate(editor, params, projectData = null) {
  const component = selectedComponent(editor);
  const name = labelOf(params.name, "name");
  const templates = projectData?.dynamicTemplates;
  if (templates && typeof templates === "object" && Object.prototype.hasOwnProperty.call(templates, name)) {
    throw recordError("TEMPLATE_EXISTS", `Template "${name}" already exists. Choose another name.`);
  }
  return {
    source: "selection",
    selectedId: clip(component.getId?.() || "", 160),
    tagName: clip(component.tagName || "", 80),
    name,
    note: "Dry-run only. Apply stores builder-owned blobs in projectData.dynamicTemplates.",
  };
}

export async function createTemplateRecord({ editor, params }) {
  const projectId = getProjectId();
  if (!projectId) throw recordError("NO_PROJECT", "No active project is selected.");
  const projectData = (await getProjectData()) || {};
  const plan = planTemplateCreate(editor, params, projectData);
  const templates = projectData.dynamicTemplates && typeof projectData.dynamicTemplates === "object"
    ? projectData.dynamicTemplates
    : {};
  if (Object.prototype.hasOwnProperty.call(templates, plan.name)) {
    throw recordError("TEMPLATE_EXISTS", `Template "${plan.name}" already exists. Choose another name.`);
  }
  const component = editor.getSelected();
  const cmp = component.toHTML({ withProps: true, keepInlineStyle: true });
  const allRules = getComponentRules({ editor, cmp: component, nested: true }).stringRules || "";
  const cssText = editor.getCss?.() || "";
  const cmpElId = clip(component.getId?.() || "", 160);
  if (cmp.length > MAX_HTML || allRules.length > MAX_HTML || cssText.length > MAX_HTML) {
    throw recordError("TEMPLATE_TOO_LARGE", "The selected component is too large to become a dynamic template.");
  }
  const id = uniqueID();
  if (!SAFE_ID.test(id)) throw recordError("INVALID_ID", "The builder generated an unsupported template id.");
  const record = {
    cmp: new Blob([cmp], { type: "text/html" }),
    cmds: {},
    imgSrc: component.getIcon?.() || editorIcons.dynamicTemp,
    name: plan.name,
    allRules: new Blob([allRules], { type: "text/css" }),
    cmpElId,
    cmpChilds: component.getInnerHTML?.(),
    oldAttributes: component.getAttributes?.(),
    id,
    parentRules: extractRulesById(cssText, `#${cmpElId}`),
    childsRules: extractChildsRules(cssText, component),
    jsonCmp: JSON.stringify(component),
  };
  await db.projects.update(projectId, {
    dynamicTemplates: { ...templates, [plan.name]: record },
  });
  component.remove?.();
  editor.select?.(null);
  editor.Canvas?.refresh?.({ all: true, spots: true });
  editor.Canvas?.refreshSpots?.();
  editor.refresh?.();
  return { key: plan.name, id, name: plan.name, sourceId: cmpElId };
}

export async function deleteTemplateRecord({ params }) {
  const name = labelOf(params.name, "name");
  const projectId = getProjectId();
  if (!projectId) throw recordError("NO_PROJECT", "No active project is selected.");
  const projectData = (await getProjectData()) || {};
  const templates = projectData.dynamicTemplates && typeof projectData.dynamicTemplates === "object"
    ? projectData.dynamicTemplates
    : {};
  if (!Object.prototype.hasOwnProperty.call(templates, name)) {
    throw recordError("TEMPLATE_NOT_FOUND", `Template "${name}" was not found. Call inf_templates_list first.`);
  }
  const next = { ...templates };
  delete next[name];
  await db.projects.update(projectId, { dynamicTemplates: next });
  return { key: name, deleted: true };
}
