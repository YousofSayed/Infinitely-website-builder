import { Icons } from "@/components/Icons/Icons";
import {
  CANVAS_ASSET_KEY_ATTRIBUTE,
  collectAssetKeys,
  existingCanvasScriptKeys,
  existingCanvasStyleKeys,
  getCanvasAssetKey,
  inlineScriptKey,
  inlineStyleKey,
  isExecutableScriptType,
} from "@/helpers/canvasAssets";
import { defineTraits, debounce, isWordpress } from "@/helpers/functions";
import {
  ensureShortcodePreflight,
  finishShortcodePreflight,
  finishShortcodeScripts,
  recordShortcodeScripts,
} from "@/helpers/shortcodePreflight";
import { reactToStringMarkup } from "@/helpers/reactToStringMarkup";
import {
  fetchWpRenderShortcode,
  getShortcodeRenderContext,
  wpRenderShortcodeQueryKey,
} from "@/queries/wp.queries";
import { queryClient } from "@/utils/queryClient";

const SHORTCODE_STALE_TIME = 5 * 60 * 1000;
const SHORTCODE_BLOCK_CLASS = "inf-shortcode-block";
const SCRIPT_LOAD_TIMEOUT = 15000;
const renderState = new WeakMap();

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };

    return map[char] || char;
  });
}

function getShortcodeFromModel(model) {
  const attributes = model?.getAttributes?.() || {};

  return String(attributes.shortcode ?? attributes["inf-shortcode"] ?? "").trim();
}

function getRenderState(model, editor) {
  let state = renderState.get(model);

  if (!state) {
    state = {
      lastShortcode: null,
      renderToken: 0,
      timer: debounce(() => refreshShortcodeModel(editor, model), 250),
    };

    renderState.set(model, state);
  }

  return state;
}

function getRenderContext(shortcode) {
  return {
    shortcode,
    ...getShortcodeRenderContext(),
  };
}

function fetchShortcode(shortcode) {
  const params = getRenderContext(shortcode);

  return queryClient.fetchQuery({
    queryKey: wpRenderShortcodeQueryKey(params),
    queryFn: () => fetchWpRenderShortcode(params),
    staleTime: SHORTCODE_STALE_TIME,
  });
}

function getCachedShortcode(shortcode) {
  return queryClient.getQueryData(
    wpRenderShortcodeQueryKey(getRenderContext(shortcode)),
  );
}

function placeholderMarkup(message, shortcode) {
  const code = shortcode
    ? `<code style="display:block;margin-top:4px;font-size:11px;opacity:.8">${escapeHtml(shortcode)}</code>`
    : "";

  return `<span style="display:inline-block;padding:8px 12px;border:1px dashed #94a3b8;border-radius:6px;color:#64748b;font:12px/1.4 sans-serif">${escapeHtml(message)}${code}</span>`;
}

function setPlaceholder(model, message, shortcode, state = "idle") {
  const el = model?.getEl?.();

  if (!el) return;

  el.innerHTML = placeholderMarkup(message, shortcode);
  el.setAttribute("data-inf-shortcode-state", state);
}

/**
 * WordPress themes and page builders define global CSS variables on runtime
 * body classes (for example a kit-id class). The saved builder body attributes
 * do not contain those classes, so they must be copied from the rendered
 * document before its styles and scripts are evaluated.
 */
function applyEndpointBodyContext(editor, sourceDoc) {
  const wrapper = editor?.getWrapper?.();
  const sourceBody = sourceDoc?.body;

  if (!wrapper || !sourceBody) return;

  const currentClasses = wrapper.getClasses?.() || [];
  const endpointClasses = Array.from(sourceBody.classList || []);
  const mergedClasses = [...new Set([...currentClasses, ...endpointClasses])];

  if (
    mergedClasses.length !== currentClasses.length ||
    mergedClasses.some((name, index) => name !== currentClasses[index])
  ) {
    wrapper.setClass?.(mergedClasses.join(" "));
  }

  const currentAttributes = wrapper.getAttributes?.({ noClass: true }) || {};
  const endpointAttributes = {};

  Array.from(sourceBody.attributes || []).forEach((attribute) => {
    if (attribute.name !== "class") {
      endpointAttributes[attribute.name] = attribute.value;
    }
  });

  if (Object.keys(endpointAttributes).length) {
    wrapper.setAttributes?.({ ...currentAttributes, ...endpointAttributes });
  }
}

/**
 * Apply only the styles from the rendered response that the canvas has not
 * already loaded. Styles are appended to the canvas document head so CSS
 * custom properties and @font-face rules work exactly as in the PHP render.
 */
function applyStyles(canvasDoc, sourceDoc) {
  const head = canvasDoc.head || canvasDoc.documentElement;
  const existing = existingCanvasStyleKeys(canvasDoc);

  sourceDoc.querySelectorAll("link,style").forEach((original) => {
    const isLink = original.tagName === "LINK";

    if (
      isLink &&
      String(original.getAttribute("rel") || "").toLowerCase() !== "stylesheet"
    ) {
      return;
    }

    const content = isLink ? "" : original.textContent || "";
    const key = isLink
      ? getCanvasAssetKey("styles", original)
      : inlineStyleKey(content);

    if (
      !key ||
      collectAssetKeys("styles", original).some((candidate) =>
        existing.has(candidate),
      )
    ) {
      return;
    }

    const node = canvasDoc.createElement(original.tagName.toLowerCase());

    Array.from(original.attributes).forEach((attribute) => {
      node.setAttribute(attribute.name, attribute.value);
    });

    node.setAttribute(CANVAS_ASSET_KEY_ATTRIBUTE, key);

    if (!isLink) {
      node.textContent = content;
    }

    head.appendChild(node);
    existing.add(key);
  });
}

/**
 * WordPress adds inline config with `script_id-js-before`, then the external
 * script with `script_id-js`. The header/footer endpoint used by the editor
 * can omit the inline half, so copy the config from the rendered document into
 * the canvas before the footer asset pass loads the external script.
 */
function applyInlineConfigScripts(canvasDoc, sourceDoc) {
  const head = canvasDoc.head || canvasDoc.documentElement;
  const existing = existingCanvasScriptKeys(canvasDoc);

  sourceDoc.querySelectorAll("script").forEach((original) => {
    if (!isExecutableScriptType(original.type)) return;

    const id = original.getAttribute("id") || "";

    if (!id.endsWith("-js-before")) return;

    const content = original.textContent || "";

    if (!content.trim()) return;

    const key = inlineScriptKey(content);

    if (existing.has(key)) return;

    const script = canvasDoc.createElement("script");

    Array.from(original.attributes).forEach((attribute) => {
      script.setAttribute(attribute.name, attribute.value);
    });

    script.setAttribute(CANVAS_ASSET_KEY_ATTRIBUTE, key);
    script.textContent = content;
    head.appendChild(script);
    existing.add(key);
  });
}

/**
 * Keep `*-js-before` and its external `*-js` script together so the config is
 * always evaluated immediately before the script that consumes it.
 */
function groupScripts(scripts) {
  const groups = [];

  for (let index = 0; index < scripts.length; index += 1) {
    const original = scripts[index];
    const id = original.getAttribute("id") || "";
    const next = scripts[index + 1];

    if (
      id.endsWith("-js-before") &&
      next?.tagName === "SCRIPT" &&
      next.getAttribute("id") === id.slice(0, -"-before".length)
    ) {
      groups.push([original, next]);
      index += 1;
    } else {
      groups.push([original]);
    }
  }

  return groups;
}

/**
 * Scripts inserted after DOM ready would otherwise fire their ready callbacks
 * one by one while later scripts are still loading. That can miss subscriptions
 * registered by those later scripts. Queue ready callbacks until the whole
 * rendered script set is present, then flush them in original order.
 */
function deferCanvasReadyCallbacks(canvasDoc) {
  const win = canvasDoc?.defaultView;
  const jq = win?.jQuery;

  if (!jq?.fn?.ready || win.__infReadyBarrier) return () => {};

  const queue = [];
  const originalReady = jq.fn.ready;

  win.__infReadyBarrier = { queue, originalReady };

  jq.fn.ready = function deferredReady(callback) {
    if (typeof callback === "function") queue.push(callback);
    return this;
  };

  return () => {
    if (win.__infReadyBarrier?.originalReady !== originalReady) return;

    jq.fn.ready = originalReady;
    delete win.__infReadyBarrier;

    for (const callback of queue) {
      try {
        originalReady.call(jq(canvasDoc), callback);
      } catch {
        // One initializer must not prevent the remaining callbacks.
      }
    }
  };
}

/**
 * Recreate one missing script and wait for external scripts to load before the
 * next one is inserted. Scripts already loaded by the canvas are skipped.
 */
function recreateScript(canvasDoc, original, target, existing, el, token) {
  if (!isExecutableScriptType(original.type)) return Promise.resolve();

  const src = original.getAttribute("src");
  const key = src
    ? getCanvasAssetKey("scripts", original)
    : inlineScriptKey(original.textContent || "");

  if (
    !key ||
    collectAssetKeys("scripts", original).some((candidate) =>
      existing.has(candidate),
    )
  ) {
    return Promise.resolve();
  }

  const script = canvasDoc.createElement("script");

  Array.from(original.attributes).forEach((attribute) => {
    script.setAttribute(attribute.name, attribute.value);
  });

  script.setAttribute(CANVAS_ASSET_KEY_ATTRIBUTE, key);
  script.textContent = original.textContent || "";

  // Dynamically inserted external scripts are async by default. Keep their
  // document order unless the response explicitly asked for async.
  if (script.src && !script.hasAttribute("async")) {
    script.async = false;
  }

  existing.add(key);

  return new Promise((resolve) => {
    let settled = false;
    let timer = null;

    const done = () => {
      if (settled) return;
      settled = true;

      if (timer !== null) {
        clearTimeout(timer);
      }

      resolve();
    };

    // GrapesJS can detach and reattach the component view while assets load.
    // The render token is the stable signal that this response is still fresh.
    const isCurrent = () =>
      el.ownerDocument === canvasDoc &&
      el.getAttribute("data-inf-shortcode-render") === String(token);

    if (!isCurrent()) {
      done();
      return;
    }

    if (script.src) {
      script.addEventListener("load", done, { once: true });
      script.addEventListener("error", done, { once: true });
      timer = setTimeout(done, SCRIPT_LOAD_TIMEOUT);
    }

    target.appendChild(script);

    if (!script.src) {
      done();
    }
  });
}

/**
 * Execute only scripts that the canvas has not already loaded, in document
 * order and as logical pairs. This keeps framework/jQuery/plugin
 * initialization intact and avoids duplicate custom elements and redeclared
 * globals.
 */
async function activateScripts(canvasDoc, sourceDoc, el, token) {
  const groups = groupScripts(Array.from(sourceDoc.querySelectorAll("script")));
  const existing = existingCanvasScriptKeys(canvasDoc);
  const body = canvasDoc.body || canvasDoc.documentElement;
  const head = canvasDoc.head || body;

  for (const group of groups) {
    for (const original of group) {
      if (
        el.ownerDocument !== canvasDoc ||
        el.getAttribute("data-inf-shortcode-render") !== String(token)
      ) {
        return;
      }

      const target = original.parentNode === sourceDoc.head ? head : body;

      await recreateScript(
        canvasDoc,
        original,
        target,
        existing,
        el,
        token,
      );
    }
  }
}

/**
 * Find global objects that expose a frontend ready-hook API. No framework is
 * hard-coded: any global with `elementsHandler.runReadyTrigger` qualifies.
 */
function getFrontendReadyProviders(canvasDoc) {
  const win = canvasDoc?.defaultView || window;
  const providers = [];
  const register = (candidate) => {
    if (
      typeof candidate?.elementsHandler?.runReadyTrigger === "function" &&
      !providers.includes(candidate)
    ) {
      providers.push(candidate);
    }
  };

  register(win);

  try {
    for (const key of Object.keys(win || {})) {
      if (/frontend|app|builder|editor/i.test(key)) {
        register(win[key]);
      }
    }
  } catch {
    // Some host objects cannot be enumerated; ignore them.
  }

  return providers;
}

/**
 * Re-run frontend init hooks for markup that was inserted *after* the
 * framework already initialized. Frameworks normally scan the document once
 * when their scripts load; calling these hooks for markup that was present
 * during that scan would bind handlers twice (a burger toggle would open and
 * immediately close again). Callers therefore use this only for re-renders.
 */
function runFrontendReadyHooks(canvasDoc, el) {
  const win = canvasDoc.defaultView || window;
  const providers = getFrontendReadyProviders(canvasDoc);
  const roots = [];
  const rootSelector =
    "[data-element_type],[data-widget_type],[data-inf-component-root]";

  if (el?.matches?.(rootSelector)) {
    roots.push(el);
  }

  el?.querySelectorAll?.(rootSelector).forEach((root) => roots.push(root));

  if (!roots.length && el) roots.push(el);

  for (const root of roots) {
    if (root.getAttribute("data-inf-ready-hooks") === "1") continue;

    root.setAttribute("data-inf-ready-hooks", "1");

    for (const provider of providers) {
      try {
        provider.elementsHandler.runReadyTrigger(root);
      } catch {
        // One widget handler must not prevent the remaining widgets.
      }
    }
  }
}

/**
 * Generic notification for any integration that wants to observe shortcode
 * DOM updates without depending on a specific page builder.
 */
function dispatchShortcodeRendered(canvasDoc, el) {
  const win = canvasDoc?.defaultView || window;

  try {
    canvasDoc.dispatchEvent(
      new win.CustomEvent("inf:shortcode-rendered", {
        bubbles: true,
        detail: { element: el },
      }),
    );
  } catch {
    // Event dispatch is best-effort.
  }
}

/**
 * The endpoint returns the complete rendered response as one HTML string.
 * Copy the rendered body context and markup before the footer asset pass so
 * page-builder widgets initialize against the real shortcode DOM. Styles are
 * applied immediately and the complete script set runs in document order; the
 * footer pass waits for it before appending its own partial asset set.
 */
async function applyShortcodeResult(editor, model, data, shortcode, token) {
  const el = model?.getEl?.();

  if (!el) {
    finishShortcodeScripts(editor);
    return;
  }

  try {
    const html = String(data?.html ?? "");

    if (!html.trim()) {
      el.innerHTML = placeholderMarkup("Shortcode returned no HTML", shortcode);
      el.setAttribute("data-inf-shortcode-state", "error");
      el.setAttribute("data-inf-shortcode-value", shortcode);
      finishShortcodePreflight(editor);
      return;
    }

    const sourceDoc = new DOMParser().parseFromString(html, "text/html");
    const canvasDoc = el.ownerDocument;

    /*
     * A framework that is already loaded will not scan markup inserted later.
     * One that loads afterwards scans this markup itself, so calling its hooks
     * again would bind every widget handler twice.
     */
    const hadReadyProviders = getFrontendReadyProviders(canvasDoc).length > 0;
    const connectedBeforeScripts = el.isConnected;

    el.setAttribute("data-inf-shortcode-render", String(token));

    applyEndpointBodyContext(editor, sourceDoc);
    applyStyles(canvasDoc, sourceDoc);
    applyInlineConfigScripts(canvasDoc, sourceDoc);
    recordShortcodeScripts(editor, sourceDoc);
    finishShortcodePreflight(editor);

    /*
     * Scripts inserted through innerHTML are inert but still appear in the
     * document, which makes the asset dedupe think they already ran. Insert
     * markup only; activateScripts() recreates every script as a real element
     * so WordPress order and initialization are preserved.
     */
    const markup = sourceDoc.body?.cloneNode(true);
    markup?.querySelectorAll?.("script").forEach((script) => script.remove());

    el.innerHTML = (markup?.innerHTML || "").trim();

    el.setAttribute("data-inf-shortcode-state", "rendered");
    el.setAttribute("data-inf-shortcode-value", shortcode);
    dispatchShortcodeRendered(canvasDoc, el);

    if (
      el.ownerDocument !== canvasDoc ||
      el.getAttribute("data-inf-shortcode-render") !== String(token)
    ) {
      return;
    }

    const releaseReadyCallbacks = deferCanvasReadyCallbacks(canvasDoc);

    try {
      await activateScripts(canvasDoc, sourceDoc, el, token);
    } catch {
      // Keep the rendered markup usable even if one third-party script fails.
    } finally {
      releaseReadyCallbacks();

      /*
       * GrapesJS often detaches the component view while these scripts run.
       * A framework that loads afterwards only scans connected nodes, so the
       * hooks must be replayed once the markup is available again.
       */
      if (!connectedBeforeScripts || hadReadyProviders) {
        runFrontendReadyHooks(canvasDoc, el);
      }
    }
  } finally {
    finishShortcodeScripts(editor);
  }
}

function refreshShortcodeModel(editor, model, element) {
  const state = getRenderState(model, editor);
  const shortcode = getShortcodeFromModel(model);
  const el = element || model?.getEl?.();
  const alreadyRendered =
    shortcode === state.lastShortcode &&
    el?.getAttribute("data-inf-shortcode-state") === "rendered" &&
    el?.getAttribute("data-inf-shortcode-value") === shortcode;

  if (alreadyRendered) return;

  state.renderToken += 1;
  const token = state.renderToken;
  state.lastShortcode = shortcode;

  ensureShortcodePreflight(editor);

  if (!shortcode) {
    setPlaceholder(model, "Add a shortcode", "", "idle");
    finishShortcodePreflight(editor);
    return;
  }

  if (!isWordpress()) {
    setPlaceholder(model, "Shortcode requires WordPress", shortcode, "idle");
    finishShortcodePreflight(editor);
    return;
  }

  const cached = getCachedShortcode(shortcode);

  if (cached) {
    applyShortcodeResult(editor, model, cached, shortcode, token);
    return;
  }

  setPlaceholder(model, "Rendering shortcode...", shortcode, "loading");

  fetchShortcode(shortcode)
    .then((data) => {
      if (token !== state.renderToken) return;
      applyShortcodeResult(editor, model, data, shortcode, token);
    })
    .catch((error) => {
      if (token !== state.renderToken) return;
      setPlaceholder(
        model,
        `Shortcode failed: ${error?.message || "unknown error"}`,
        shortcode,
        "error",
      );
      finishShortcodePreflight(editor);
    });
}

/**
 * Mark the Shortcode block card as active while an inf-shortcode component is
 * selected. The CSS handles hover separately.
 */
function syncShortcodeBlockSelection(editor) {
  if (typeof document === "undefined") return;

  const selected = editor.getSelected()?.get?.("type") === "inf-shortcode";
  const apply = () => {
    document
      .querySelectorAll(`.gjs-block.${SHORTCODE_BLOCK_CLASS}`)
      .forEach((block) => block.classList.toggle("is-selected", selected));
  };

  apply();

  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(apply);
  }
}

/**
 * Register the `inf-shortcode` GrapesJS component.
 *
 * The `shortcode` trait is an attribute, so the saved markup keeps only the
 * shortcode string. The rendered response is fetched through React Query and
 * placed into the canvas element at runtime.
 *
 * @param {{ editor: import('grapesjs').Editor }} options
 */
export const Shortcode = ({ editor }) => {
  editor.Components.addType("inf-shortcode", {
    isComponent: (el) => {
      const attributes = el?.getAttribute
        ? {
            shortcode: el.getAttribute("shortcode"),
            legacy: el.getAttribute("inf-shortcode"),
          }
        : {};

      const value = attributes.shortcode ?? attributes.legacy;

      return value === null || value === undefined
        ? false
        : { type: "inf-shortcode" };
    },

    model: {
      defaults: {
        name: "Shortcode",
        icon: reactToStringMarkup(Icons.code({ strokeColor: "#fff" })),
        tagName: "div",
        droppable: false,
        attributes: {
          shortcode: "",
        },
        traits: defineTraits([
          {
            name: "shortcode",
            label: "Shortcode",
            type: "textarea",
            role: "attribute",
            bindToAttribute: true,
            placeholder: '[contact-form-7 id="123"]',
            callback() {
              const model = editor.getSelected();

              if (model) {
                getRenderState(model, editor).timer();
              }
            },
          },
        ]),
      },

      init() {
        this.on("change:attributes", (model) => {
          getRenderState(model, editor).timer();
        });
      },
    },

    view: {
      onRender({ model, el }) {
        refreshShortcodeModel(editor, model, el);
      },
    },
  });

  const syncSelection = () => syncShortcodeBlockSelection(editor);

  editor.on("component:selected component:deselected", syncSelection);
  syncSelection();
};
