// Narrow registry for Monaco editors that MCP may inspect or replace.
//
// MCP never receives the editor instance or a DOM selector. It discovers stable
// ids from inf_code_editor_list and can only set a whole editor value through
// inf_code_editor_set with confirm:true. Values are read through the Monaco
// model API, not by scraping hidden textareas.

const MAX_VALUE_PREVIEW = 240;
const MAX_REGISTERED_EDITORS = 40;

const editors = new Map();
let generatedId = 0;

function editorError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}

function cleanText(value, limit = MAX_VALUE_PREVIEW) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function normalizeId(value, language) {
  const explicit = cleanText(value, 120).replace(/[^A-Za-z0-9_.:-]+/g, "_");
  if (explicit) return explicit;
  generatedId += 1;
  const safeLanguage = cleanText(language, 30).replace(/[^A-Za-z0-9_-]+/g, "_") || "text";
  return `${safeLanguage}-${generatedId}`;
}

export function registerCodeEditor({ id, label, language, getValue, setValue, save }) {
  if (typeof getValue !== "function" || typeof setValue !== "function") {
    throw editorError("INVALID_EDITOR", "A Monaco editor registration needs get/set functions.");
  }
  if (save !== undefined && typeof save !== "function") {
    throw editorError("INVALID_EDITOR", "A Monaco editor save hook must be a function.");
  }
  const editorId = normalizeId(id, language);
  if (!editors.has(editorId) && editors.size >= MAX_REGISTERED_EDITORS) {
    throw editorError("EDITOR_LIMIT", "Too many Monaco editors are registered.", {
      limit: MAX_REGISTERED_EDITORS,
    });
  }
  editors.set(editorId, {
    id: editorId,
    label: cleanText(label, 120) || editorId,
    language: cleanText(language, 40) || "plaintext",
    getValue,
    setValue,
    save: typeof save === "function" ? save : null,
  });
  return editorId;
}

export function unregisterCodeEditor(id) {
  return editors.delete(String(id || ""));
}

export function listCodeEditors() {
  const listed = [];
  for (const entry of editors.values()) {
    try {
      const value = String(entry.getValue() ?? "");
      listed.push({
        id: entry.id,
        label: entry.label,
        language: entry.language,
        valuePreview: cleanText(value),
        bytes: value.length,
        canSave: typeof entry.save === "function",
      });
    } catch (error) {
      listed.push({
        id: entry.id,
        label: entry.label,
        language: entry.language,
        error: cleanText(error?.message || error, 200),
      });
    }
  }
  return {
    editors: listed,
    total: listed.length,
    note: "Use only these ids with inf_code_editor_set. Read full source with inf_code_editor_get and, when canSave is true, persist through inf_code_editor_save so the owning modal's save path stays authoritative.",
  };
}

/** Full current value of a registered Monaco editor, bounded by the caller. */
export function getCodeEditorValue(id) {
  const editorId = String(id || "");
  const entry = editors.get(editorId);
  if (!entry) {
    throw editorError("EDITOR_NOT_FOUND", `Code editor "${editorId}" was not found.`, {
      id: editorId,
      available: [...editors.keys()],
    });
  }
  const value = String(entry.getValue() ?? "");
  return {
    id: entry.id,
    label: entry.label,
    language: entry.language,
    value,
    bytes: value.length,
  };
}

export function setCodeEditorValue(id, value) {
  const editorId = String(id || "");
  const entry = editors.get(editorId);
  if (!entry) {
    throw editorError("EDITOR_NOT_FOUND", `Code editor "${editorId}" was not found.`, {
      id: editorId,
      available: [...editors.keys()],
    });
  }
  entry.setValue(String(value ?? ""));
  const next = String(entry.getValue() ?? "");
  return {
    id: entry.id,
    label: entry.label,
    language: entry.language,
    valuePreview: cleanText(next),
    bytes: next.length,
    updated: true,
  };
}

/** Persist through the owning modal's registered save hook, never via MCP. */
export async function saveCodeEditorValue(id) {
  const editorId = String(id || "");
  const entry = editors.get(editorId);
  if (!entry) {
    throw editorError("EDITOR_NOT_FOUND", `Code editor "${editorId}" was not found.`, {
      id: editorId,
      available: [...editors.keys()],
    });
  }
  if (typeof entry.save !== "function") {
    throw editorError("EDITOR_SAVE_UNAVAILABLE", `Code editor "${editorId}" has no registered save path.`, {
      id: editorId,
      note: "Use the owning modal's own Save button instead.",
    });
  }
  const result = await entry.save(String(entry.getValue() ?? ""));
  return {
    id: entry.id,
    label: entry.label,
    language: entry.language,
    saved: true,
    result: result && typeof result === "object" ? result : null,
  };
}
