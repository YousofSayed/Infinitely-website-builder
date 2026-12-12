import { getComponentRules, getCssRuleIndex } from "@/helpers/functions";

/**
 * ---------------------------------------------------------------------------
 * COMPONENT RULES CACHE (EDITOR PERFORMANCE)
 * ---------------------------------------------------------------------------
 * WHY THIS EXISTS
 * The style panel has dozens of property inputs. EVERY one of them called
 * `getComponentRules()`, which did two very expensive things:
 *
 *   1. `editor.getCss()`  -> serializes the WHOLE stylesheet
 *   2. `csstree.parse()`  -> parses the WHOLE stylesheet
 *   3. for every class/id/attribute of the component AND of every descendant
 *      it re-walked the whole AST
 *
 * On a real page (538 rules / 47 KB CSS, measured with a real GrapesJS
 * editor) that was 8.0 ms per call - and the panel calls it dozens of times
 * per selection, which is a multi-hundred-millisecond freeze every time the
 * user clicked an element or opened the Classes accordion.
 *
 * WHAT THIS CACHE DOES
 *   - serializes the stylesheet ONCE per editor state (instead of once per
 *     property input),
 *   - parses it ONCE (the parsed index lives in `getCssRuleIndex`),
 *   - keeps the rules of the last N components in a Map, so switching back
 *     and forth between two elements is instant,
 *   - returns the SAME array instance while the stylesheet did not change,
 *     so Recoil can bail out of the update (this is what stops the blue
 *     "notifier" dot from flickering on the device icon).
 *
 * INVALIDATION
 *   - the GrapesJS "update" event (fired for ANY change, including CSS),
 *   - the app level "inf:rules:update" event,
 *   - undo / redo / project load,
 *   - the explicit `invalidateRulesCache()` (called after a class is added),
 *   - a time based backstop, so a missed event can never keep stale rules
 *     around for more than one and a half seconds.
 */

const MAX_COMPONENT_ENTRIES = 16;
const CSS_TEXT_TTL_MS = 1500;

const INVALIDATION_EVENTS = [
  "update",
  "inf:rules:update",
  "undo",
  "redo",
  "load",
  "projectLoad",
  "projectLoaded",
  "component:update",
];

let cacheVersion = 0;

const editorStates = new WeakMap();
const knownStates = new Set();

const createState = (editor) => ({
  editor,
  version: cacheVersion,
  cssText: null,
  cssTextAt: 0,
  index: null,
  entries: new Map(),
  // The fingerprint of the stylesheet the cached text/index belongs to.
  fingerprint: null,
  // The fingerprint of the CURRENT stylesheet (memoized per task).
  currentFingerprint: null,
  fingerprintValid: false,
  // The signature (id + classes + attributes) of the components, memoized per
  // task: the style panel asks for the rules of the selected component once
  // per property input, and `getAttributes()` resolves the inline style and
  // the data variables on every call.
  signatures: new WeakMap(),
  signaturesValid: false,
});

const clearState = (state) => {
  state.cssText = null;
  state.cssTextAt = 0;
  state.index = null;
  state.entries.clear();
  state.fingerprint = null;
  state.currentFingerprint = null;
  state.fingerprintValid = false;
  state.signatures = new WeakMap();
  state.signaturesValid = false;
};

const attachInvalidation = (editor, state) => {
  if (!editor || typeof editor.on !== "function") return;

  const handler = () => clearState(state);

  INVALIDATION_EVENTS.forEach((eventName) => {
    try {
      editor.on(eventName, handler);
    } catch {
      // ignore unknown events
    }
  });

  // The CSS rule models: every rule change (add / remove / value change) is
  // forwarded by the collection SYNCHRONOUSLY. This is the reliable signal -
  // the editor "update" event is skipped for writes with `avoidStore`,
  // `partial`, `noCount` or `temporary`, and it is debounced with a timeout.
  const collection = editor.CssComposer?.all || editor.CssComposer?.rules;

  if (collection && typeof collection.on === "function") {
    ["change", "add", "remove"].forEach((eventName) => {
      try {
        collection.on(eventName, handler);
      } catch {
        // ignore
      }
    });
  }

  try {
    editor.on("destroy", () => {
      knownStates.delete(state);
    });
  } catch {
    // ignore
  }
};

const getState = (editor) => {
  if (!editor) return null;

  let state = editorStates.get(editor);

  if (!state) {
    state = createState(editor);

    editorStates.set(editor, state);
    knownStates.add(state);

    attachInvalidation(editor, state);
  }

  return state;
};

/**
 * A cheap fingerprint of the stylesheet.
 *
 * Not every style write fires the editor "update" event (GrapesJS skips it
 * for writes with `avoidStore`, `partial`, `noCount` or `temporary`), so the
 * cache cannot rely on events alone. Reading the style of every rule is
 * cheap - 0.43 ms for 538 rules, measured with a real GrapesJS editor - and
 * it detects every value change.
 *
 * The fingerprint is memoized for the current task: the style panel reads
 * the rules dozens of times in one render pass and the fingerprint is
 * computed once for all of them.
 */
const getFingerprint = (editor, state) => {
  if (state.fingerprintValid) return state.currentFingerprint;

  const rules = editor.CssComposer?.getAll?.() || [];

  let fingerprint = String(rules.length);

  for (const rule of rules) {
    fingerprint += `|${JSON.stringify(rule.getStyle?.() || {})}`;
  }

  state.currentFingerprint = fingerprint;
  state.fingerprintValid = true;

  // Valid only inside the current task (the microtask queue is drained
  // before the next task starts).
  queueMicrotask(() => {
    state.fingerprintValid = false;
  });

  return fingerprint;
};

/**
 * The stylesheet of the editor, serialized at most once per state.
 */
const getCssText = (editor, state, fingerprint) => {
  const now = Date.now();

  if (state.cssText && now - state.cssTextAt < CSS_TEXT_TTL_MS) {
    return state.cssText;
  }

  let text = "";

  try {
    text =
      editor.getCss({
        keepUnusedStyles: true,
        avoidProtected: true,
      }) || "";
  } catch {
    text = "";
  }

  state.cssText = text;
  state.cssTextAt = now;
  state.index = getCssRuleIndex(text);
  state.fingerprint = fingerprint;

  return text;
};

/**
 * Drop every cached stylesheet / rule set (all editors).
 */
export const invalidateRulesCache = () => {
  cacheVersion++;

  knownStates.forEach((state) => {
    state.version = cacheVersion;
    clearState(state);
  });
};

/**
 * The signature of a component: everything that can change the rules that
 * belong to it (its id, its classes and its attributes).
 *
 * `cmp.getAttributes()` is not cheap in GrapesJS: it resolves the data
 * variables and serializes the inline style. The style panel asks for the
 * rules of the selected component once per PROPERTY INPUT (there are dozens
 * of them), so the signature is memoized for the current task.
 */
const getComponentSignature = (state, cmp) => {
  if (!state.signaturesValid) {
    state.signatures = new WeakMap();
    state.signaturesValid = true;

    queueMicrotask(() => {
      state.signaturesValid = false;
    });
  }

  const cached = state.signatures.get(cmp);

  if (cached) return cached;

  const classes = (cmp.getClasses?.() || []).join(",");
  const attributes = JSON.stringify(cmp.getAttributes?.() || {});
  const cmpId = cmp.getId?.() || cmp.cid || "";
  const signature = `${cmpId}|${classes}|${attributes}`;

  state.signatures.set(cmp, signature);

  return signature;
};

/**
 * Rules of a component, cached.
 *
 * The returned object is STABLE: while the stylesheet and the component did
 * not change, the very same `{ rules, stringRules }` object is returned.
 *
 * @param {{ editor: any, cmp: any, nested?: boolean }} param0
 * @returns {{ rules: Array<any>, stringRules: string }}
 */
export const getCachedComponentRules = ({ editor, cmp, nested = true }) => {
  if (!cmp) return { rules: [], stringRules: "" };

  const state = getState(editor);

  if (!state) {
    const result = getComponentRules({ editor, cmp, nested });

    return { rules: result.rules || [], stringRules: result.stringRules || "" };
  }

  const fingerprint = getFingerprint(editor, state);

  // The stylesheet changed without an event (a write with avoidStore /
  // partial / noCount) -> the cached text, index and rules are stale.
  if (state.fingerprint && state.fingerprint !== fingerprint) {
    state.cssText = null;
    state.cssTextAt = 0;
    state.index = null;
    state.entries.clear();
    state.fingerprint = null;
  }

  const cssText = getCssText(editor, state, fingerprint);

  // The cache key must contain everything that can change the result: the
  // component id, ITS CLASSES, its attributes and whether the descendants are
  // included. Adding a class to a component changes its rules even when the
  // stylesheet itself did not change.
  const key = `${getComponentSignature(state, cmp)}|${
    nested ? 1 : 0
  }|${state.version}`;

  const cached = state.entries.get(key);

  if (cached && cached.cssText === cssText) {
    return cached.result;
  }

  const index = state.index || getCssRuleIndex(cssText);

  const raw = getComponentRules({
    editor,
    cmp,
    nested,
    cssCode: cssText,
    index,
  });

  const result = {
    rules: raw.rules || [],
    stringRules: raw.stringRules || "",
  };

  state.entries.set(key, { cssText, result });

  while (state.entries.size > MAX_COMPONENT_ENTRIES) {
    const oldest = state.entries.keys().next().value;

    if (oldest === undefined) break;

    state.entries.delete(oldest);
  }

  return result;
};

/**
 * The rules of a list of CLASS NAMES.
 *
 * The Classes panel only needs to know "does this class have a rule for the
 * current device?". Answering that by walking the component subtree (the
 * `nested: true` path) was the freeze the user felt while switching the
 * selection with the Classes accordion open: every descendant contributed its
 * attributes and every attribute was turned into a selector that had to be
 * parsed.
 *
 * The stylesheet index already buckets every rule by class name, so the
 * answer is ONE map lookup per class - and the result is stable while the
 * stylesheet and the class list did not change (no re-render of the chips).
 *
 * @param {{ editor: any, classNames?: string[] }} param0
 * @returns {Array<{ className: string, rules: Array<any> }>}
 */
export const getCachedClassRules = ({ editor, classNames = [] }) => {
  if (!editor || !classNames.length) return [];

  const state = getState(editor);

  if (!state) return [];

  const fingerprint = getFingerprint(editor, state);

  if (state.fingerprint && state.fingerprint !== fingerprint) {
    state.cssText = null;
    state.cssTextAt = 0;
    state.index = null;
    state.entries.clear();
    state.fingerprint = null;
  }

  const cssText = getCssText(editor, state, fingerprint);
  const index = state.index || getCssRuleIndex(cssText);

  if (!index) return [];

  const names = [...new Set(classNames.filter(Boolean))].sort();
  const key = `classes:${names.join(",")}|${state.version}`;

  const cached = state.entries.get(key);

  if (cached && cached.cssText === cssText) {
    return cached.result;
  }

  const result = names.map((className) => {
    const records = index.byClass.get(className) || [];
    const seen = new Set();
    const rules = [];

    for (const record of records) {
      if (seen.has(record.base)) continue;
      seen.add(record.base);

      rules.push({
        rule: record.base.rule,
        fullRule: record.base.fullRule,
        styles: record.base.styles,
        states: record.states,
        atRuleType: record.base.atRuleType,
        atRuleParams: record.base.atRuleParams,
      });
    }

    return { className, rules };
  });

  state.entries.set(key, { cssText, result });

  while (state.entries.size > MAX_COMPONENT_ENTRIES) {
    const oldest = state.entries.keys().next().value;

    if (oldest === undefined) break;

    state.entries.delete(oldest);
  }

  return result;
};

/**
 * Signature of a rule list (the rule id is random on purpose and must not
 * take part in the comparison).
 */
const rulesSignature = (rules) => {
  if (!Array.isArray(rules) || !rules.length) return "";

  return rules
    .map(
      (rule) =>
        `${rule.rule}|${rule.states || ""}|${rule.atRuleType || ""}|${
          rule.atRuleParams || ""
        }`,
    )
    .join("\n");
};

/**
 * Write the rules to the recoil state ONLY when they really changed.
 *
 * Every writer used to push a brand new array (with brand new random ids)
 * on every selection, which made every `cmpRulesState` subscriber re-render
 * and made the media "notifier" dot appear and disappear again - the blue
 * dot the user reported on the desktop device icon.
 *
 * @param {Function} setCmpRules
 * @param {Array<any>} nextRules
 */
export const writeCmpRules = (setCmpRules, nextRules) => {
  if (typeof setCmpRules !== "function") return;

  const next = Array.isArray(nextRules) ? nextRules : [];

  setCmpRules((prev) => {
    if (prev === next) return prev;

    if (Array.isArray(prev) && rulesSignature(prev) === rulesSignature(next)) {
      return prev;
    }

    return next;
  });
};
