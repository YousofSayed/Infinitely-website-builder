// Typed @keyframes records for MCP.
//
// Keyframes live in builder-managed CSS files. MCP never hand-writes those
// files through OPFS: it builds the exact css-module record shape used by the
// Animation builder and hands it to the builder's own keyframesGetterWorker
// commands (getKeyFrames / saveAnimations / removeAnimation).

import { keyframesGetterWorker } from "@/helpers/defineWorkers";
import {
  callWorkerCommand,
  getCurrentPageName,
  getProjectData,
  getProjectId,
} from "@/helpers/functions";

const MAX_RECORDS = 200;
const MAX_STEPS = 24;
const MAX_VALUES = 8;
const MAX_DECLARATIONS = 40;
const MAX_VALUE_CHARS = 400;
const SAFE_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,119}$/;
const SAFE_PATH = /^[A-Za-z0-9_][A-Za-z0-9_./-]{0,198}\.css$/;
const SAFE_PERCENTAGE = /^(?:from|to|(?:0|[1-9]?\d|100)(?:\.\d+)?%)$/;
const SAFE_PROPERTY = /^(?:--[A-Za-z0-9_-]+|-?[a-z][a-z0-9-]*)$/;
const UNSAFE_VALUE = /[{};]|@import|\b(?:javascript|expression|behavior|-moz-binding)\b|\burl\s*\(/i;
const KEYFRAME_OPERATIONS = new Set(["create", "update", "delete"]);

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const text = (value) => String(value ?? "").trim();

function safePath(value) {
  const path = text(value);
  return SAFE_PATH.test(path) && !path.includes("..") && !path.includes("\\") ? path : null;
}

/** Paths the builder can actually hold keyframes in, discovered from project records. */
export function keyframePaths(projectData, pageName) {
  const candidates = [
    pageName ? `css/${pageName}.css` : null,
    "css/main.css",
    "global/global.css",
    ...(Array.isArray(projectData?.cssLibs) ? projectData.cssLibs.map((lib) => lib?.path) : []),
    projectData?.globalCss?.slug,
  ];
  return [...new Set(candidates.map(safePath).filter(Boolean))].slice(0, 60);
}

function boundDeclarations(raw, errors, warnings, where) {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length > MAX_DECLARATIONS) errors.push(`${where}: at most ${MAX_DECLARATIONS} declarations per step.`);
  const built = [];
  for (const [index, item] of list.slice(0, MAX_DECLARATIONS).entries()) {
    const property = text(item?.property);
    const value = text(item?.value);
    if (!SAFE_PROPERTY.test(property) || property.length > 100) {
      errors.push(`${where}: declaration ${index + 1} has an unsupported CSS property.`);
      continue;
    }
    if (!value || value.length > MAX_VALUE_CHARS || UNSAFE_VALUE.test(value)) {
      errors.push(`${where}: declaration ${index + 1} has an unsupported CSS value.`);
      continue;
    }
    built.push({ type: "declaration", property, value });
  }
  if (!built.length && !errors.length) warnings.push(`${where}: this step has no valid declarations.`);
  return built;
}

function boundSteps(raw, errors, warnings) {
  const list = Array.isArray(raw) ? raw : [];
  if (!list.length) errors.push("keyframes must be a non-empty array of steps.");
  if (list.length > MAX_STEPS) errors.push(`At most ${MAX_STEPS} keyframe steps are allowed.`);
  return list.slice(0, MAX_STEPS).map((step, index) => {
    const where = `Step ${index + 1}`;
    const values = (Array.isArray(step?.values) ? step.values : []).slice(0, MAX_VALUES).map((value) => text(value));
    if (!values.length) errors.push(`${where}: values must be a non-empty array such as ["0%", "100%"].`);
    for (const value of values) {
      if (!SAFE_PERCENTAGE.test(value)) errors.push(`${where}: "${value.slice(0, 40)}" is not a supported keyframe position.`);
    }
    return {
      type: "keyframe",
      values,
      declarations: boundDeclarations(step?.declarations, errors, warnings, where),
    };
  });
}

/** Project the worker's css-module records into bounded, round-trippable data. */
function projectRecords(items) {
  return (Array.isArray(items) ? items : []).slice(0, MAX_RECORDS).map((item) => ({
    name: text(item?.name).slice(0, 120),
    path: text(item?.path).slice(0, 200),
    keyframes: (Array.isArray(item?.keyframes) ? item.keyframes : []).slice(0, MAX_STEPS).map((step) => ({
      type: "keyframe",
      values: (Array.isArray(step?.values) ? step.values : []).slice(0, MAX_VALUES).map((value) => text(value).slice(0, 40)),
      declarations: (Array.isArray(step?.declarations) ? step.declarations : []).slice(0, MAX_DECLARATIONS).map((declaration) => ({
        type: "declaration",
        property: text(declaration?.property).slice(0, 100),
        value: text(declaration?.value).slice(0, MAX_VALUE_CHARS),
      })),
    })),
  }));
}

export async function readKeyframeRecords({ editor, pageName }) {
  const projectId = getProjectId();
  const currentPage = text(pageName) || getCurrentPageName();
  const editorCss = editor.getCss({ keepUnusedStyles: false, avoidProtected: true });
  const raw = await callWorkerCommand(keyframesGetterWorker, "getKeyFrames", {
    projectId,
    pageName: currentPage,
    editorCss,
  });
  const projectData = await getProjectData();
  const records = projectRecords(raw);
  return {
    records,
    paths: keyframePaths(projectData, currentPage),
    page: currentPage || null,
    truncated: Array.isArray(raw) && raw.length > MAX_RECORDS,
  };
}

export function validateKeyframeArgs(args, snapshot) {
  const errors = [];
  const warnings = [];
  const operation = text(args?.operation || "create").toLowerCase();
  if (!KEYFRAME_OPERATIONS.has(operation)) errors.push("operation must be create, update, or delete.");

  const name = text(args?.name);
  if (!SAFE_NAME.test(name)) errors.push("name must be a CSS identifier (letters, digits, '-' or '_', starting with a letter or '_').");
  const path = safePath(args?.path);
  if (!path) errors.push("path must be a builder keyframe CSS path returned by inf_keyframes_get.");
  else if (!snapshot.paths.includes(path)) errors.push(`path "${path}" is not a builder keyframe destination. Call inf_keyframes_get first.`);

  const records = Array.isArray(snapshot.records) ? snapshot.records : [];
  const existing = records.find((record) => record.name === name && record.path === path) || null;
  if (operation === "create" && existing) errors.push(`@keyframes "${name}" already exists in ${path}. Use operation:"update".`);
  if ((operation === "update" || operation === "delete") && !existing) {
    errors.push(`@keyframes "${name}" was not found in ${path}. Call inf_keyframes_get first.`);
  }

  let record = null;
  if (operation === "create" || operation === "update") {
    const keyframes = boundSteps(args?.keyframes, errors, warnings);
    if (!errors.length) {
      record = { type: "keyframes", name, path, keyframes, changed: true };
    }
  }

  return {
    errors,
    warnings,
    data: errors.length ? null : { operation, name, path, existing: Boolean(existing), record },
  };
}

/**
 * Mutate keyframes only through the builder worker. An update removes the old
 * record first, then saves the new one, matching the Animation builder flow.
 */
export async function writeKeyframeRecords({ editor, data }) {
  const projectId = getProjectId();
  const pageName = getCurrentPageName();
  const editorCss = editor.getCss({ keepUnusedStyles: false, avoidProtected: true });
  const removed = data.operation !== "create";
  if (removed) {
    await callWorkerCommand(keyframesGetterWorker, "removeAnimation", {
      keyframes: [{ name: data.name, path: data.path }],
      projectId,
      editorCss,
    });
  }
  if (data.operation !== "delete") {
    await callWorkerCommand(keyframesGetterWorker, "saveAnimations", {
      animations: [clone(data.record)],
      projectId,
      editorCss,
    });
  }
  return {
    operation: data.operation,
    name: data.name,
    path: data.path,
    removedOldRecord: removed,
    savedNewRecord: data.operation !== "delete",
  };
}
