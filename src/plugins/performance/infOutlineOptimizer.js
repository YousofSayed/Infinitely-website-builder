/**
 * Infinitely canvas outlines + hover highlight (infOutlineOptimizer).
 *
 * Everything about "element edges" and the editor hover feedback lives in
 * THIS plugin - nothing is injected from anywhere else.
 *
 * 1) ELEMENT EDGES (the bottom-bar "Edges" switch, localStorage
 *    "outlines_enabled"): ONE editor-only stylesheet in the canvas frame:
 *
 *      body *:not([class*="gjs-"]):not([data-inf-outline]):not([data-inf-hover]) {
 *        outline: 1px solid rgba(37, 99, 235, 0.28) !important;
 *        outline-offset: -1px;
 *      }
 *
 *    A CSS outline is painted BY THE BROWSER as part of the element itself, so
 *    it stays glued to the element through scrolling, canvas zoom, device
 *    switches, GSAP motions, Swiper and 3D transforms - with no measuring, no
 *    caches, no special cases and no rAF loop.
 *
 *    The rule NEVER touches GrapesJS chrome (gjs-*), the editor's own hover
 *    target, or the label, so the default editor feedback (blue border +
 *    element name) always stays visible on top of the edges.
 *
 * 2) HOVER FEEDBACK (always on): hovering a canvas element paints a 2px blue
 *    border on that element and shows a small name label next to it - the
 *    classic editor feedback, restored in a way that cannot be hidden by
 *    scroll/drag CSS or by any other plugin.
 *    - The border is a CSS rule keyed on a data attribute (NOT a class), so the
 *      Tailwind browser runtime (which watches class changes) is not triggered.
 *    - The label is one absolutely positioned node in the canvas body. It is
 *      placed with a measured offset (the label is measured once at the origin
 *      of its containing block, the element is measured in the same frame, and
 *      the difference is applied), so it stays glued to the element while the
 *      page moves - without any per-frame JavaScript.
 *
 * - Editor-only: the stylesheets live in the canvas frame at runtime. They are
 *   never written to project files and never appear in published output.
 * - A watchdog re-injects the stylesheets if the editor replaces the frame
 *   (project switch, device reload).
 *
 * @param {import('grapesjs').Editor} editor
 * @returns {() => void} cleanup
 */
export const infOutlineOptimizer = (editor) => {
  const SETTINGS_KEY = "outlines_enabled";
  const TOGGLE_EVENT = "infinitely:outlines:toggle";

  const EDGES_STYLE_ID = "inf-outline-style";
  const HOVER_STYLE_ID = "inf-hover-style";
  const LABEL_ID = "inf-hover-label";
  const ANCHOR_ATTR = "data-inf-hover-anchor";

  // One rule for every element in the page body. Editor chrome (gjs-*) is
  // excluded so GrapesJS's own badges/toolbar/highlighter stay clean, and the
  // hover target is excluded so the hover border wins over the hairline.
  const EDGES_CSS = `
    body *:not([class*="gjs-"]):not([data-inf-outline]):not([data-inf-hover]) {
      outline: 1px solid rgba(37, 99, 235, 0.28) !important;
      outline-offset: -1px;
    }
  `;

  // Hover feedback: a real 2px blue border on the hovered element + a name
  // label. Both are painted by the browser, so they stay stuck to the element.
  //
  // The anchor rule is only applied when the canvas body has no transform and
  // no positioned ancestor (the editor stylesheet already gives the body a
  // transform). It makes the body the containing block of the label, so the
  // label scrolls WITH the content instead of staying on the viewport.
  const HOVER_CSS = `
    body [data-inf-hover] {
      outline: 2px solid #2563eb !important;
      outline-offset: -2px;
    }

    body[${ANCHOR_ATTR}] {
      transform: translateZ(0);
    }

    #${LABEL_ID} {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 2147483647;
      margin: 0;
      padding: 1px 6px;
      border-radius: 3px;
      background: #2563eb;
      color: #fff;
      font: 600 11px/1.7 ui-sans-serif, system-ui, -apple-system, sans-serif;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
      display: none;
    }
  `;

  let enabled = readEnabled();

  function readEnabled() {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY);
      return stored === null ? true : String(stored) === "true";
    } catch {
      return true;
    }
  }

  let disposed = false;
  let cleanupFrame = null;
  let retryTimer = 0;
  let watchdogTimer = 0;
  let logTimer = 0;

  // ------------------------------------------------------------------ hover
  let hoveredEl = null;
  let labelEl = null;

  const clearHover = () => {
    if (hoveredEl) {
      try {
        hoveredEl.removeAttribute("data-inf-hover");
      } catch {
        // ignore
      }
      hoveredEl = null;
    }

    if (labelEl) {
      try {
        labelEl.style.display = "none";
      } catch {
        // ignore
      }
    }
  };

  const getLabel = (doc) => {
    if (labelEl && labelEl.ownerDocument === doc && labelEl.isConnected) {
      return labelEl;
    }

    const existing = doc.getElementById(LABEL_ID);

    if (existing) {
      labelEl = existing;
      return labelEl;
    }

    const node = doc.createElement("div");
    node.id = LABEL_ID;
    node.setAttribute("data-inf-outline", "1");
    node.style.display = "none";
    (doc.body || doc.documentElement).appendChild(node);
    labelEl = node;

    return node;
  };

  const showHover = (component) => {
    try {
      const doc = editor.Canvas?.getDocument?.();
      const el = component?.getEl?.();

      if (!doc || !el || !el.isConnected) {
        clearHover();
        return;
      }

      if (hoveredEl && hoveredEl !== el) {
        hoveredEl.removeAttribute("data-inf-hover");
      }

      hoveredEl = el;
      el.setAttribute("data-inf-hover", "1");

      const label = getLabel(doc);
      const name =
        (typeof component.getName === "function" && component.getName()) ||
        component.get?.("tagName") ||
        "element";

      label.textContent = String(name);

      // ---------------------------------------------------------------------
      // POSITIONING
      //
      // The label is absolutely positioned inside the canvas body. Its
      // containing block can be the body (the editor body has a transform) or
      // the initial containing block - and the body can be the scroller.
      //
      // Instead of guessing the origin, the label is measured at the origin of
      // its own containing block and the element is measured in the SAME
      // frame. The difference between the two positions is independent of the
      // containing block and of the current offset: moving the label by that
      // difference puts it exactly on the element, in every layout.
      //
      // Both rects are read in one task, so the browser cannot move anything
      // between the two measurements.
      // ---------------------------------------------------------------------
      label.style.display = "block";
      label.style.left = "0px";
      label.style.top = "0px";

      const base = label.getBoundingClientRect();
      const rect = el.getBoundingClientRect();

      let targetTop = rect.top - 18;

      // Keep the label visible when the element sits at the very top.
      if (targetTop < base.top) {
        targetTop = rect.bottom + 2;
      }

      label.style.left = `${Math.round(rect.left - base.left)}px`;
      label.style.top = `${Math.round(targetTop - base.top)}px`;
    } catch {
      clearHover();
    }
  };

  const onHovered = (component) => {
    if (disposed) return;
    showHover(component);
  };

  const onUnhovered = () => {
    if (disposed) return;
    clearHover();
  };

  editor.on("component:hovered", onHovered);
  editor.on("component:unhovered", onUnhovered);
  editor.on("component:deselected", onUnhovered);
  editor.on("component:remove", onUnhovered);

  // ------------------------------------------------------------------ attach
  const logToCanvas = (message) => {
    clearTimeout(logTimer);

    // The console feed of the canvas is installed a tick after the frame is
    // loaded - a small delay makes the diagnostic visible in the console.
    logTimer = window.setTimeout(() => {
      try {
        const win = editor.Canvas?.getWindow?.();
        win?.console?.log?.(`[outline-optimizer] ${message}`);
      } catch {
        // ignore
      }
    }, 400);
  };

  const applyAnchor = (doc, win) => {
    try {
      const body = doc.body;

      if (!body) return;

      const style = win?.getComputedStyle?.(body);
      const transformed = style?.transform && style.transform !== "none";
      const positioned = style?.position && style.position !== "static";

      // The body already creates a containing block -> nothing to do.
      if (transformed || positioned) {
        body.removeAttribute(ANCHOR_ATTR);
        return;
      }

      body.setAttribute(ANCHOR_ATTR, "1");
    } catch {
      // ignore
    }
  };

  const attach = () => {
    if (disposed) return;

    cleanupFrame?.();
    cleanupFrame = null;

    clearTimeout(retryTimer);
    retryTimer = 0;

    try {
      const frameWindow = editor.Canvas?.getFrameEl?.()?.contentWindow;
      const doc = frameWindow?.document;

      // The canvas frame is not ready yet (project switch, device reload):
      // retry shortly instead of giving up - the plugin must never stay
      // without its hover feedback.
      if (!frameWindow || !doc || !doc.head || !doc.body) {
        retryTimer = window.setTimeout(attach, 250);
        return;
      }

      // 1) the edges stylesheet (toggleable)
      let style = doc.getElementById(EDGES_STYLE_ID);

      if (!style) {
        style = doc.createElement("style");
        style.id = EDGES_STYLE_ID;
        style.setAttribute("data-inf-outline", "1");
        style.textContent = EDGES_CSS;
        doc.head.appendChild(style);
      }

      // Respect the persisted switch immediately.
      style.disabled = !enabled;

      // 2) the hover stylesheet (always on)
      let hoverStyle = doc.getElementById(HOVER_STYLE_ID);

      if (!hoverStyle) {
        hoverStyle = doc.createElement("style");
        hoverStyle.id = HOVER_STYLE_ID;
        hoverStyle.setAttribute("data-inf-outline", "1");
        hoverStyle.textContent = HOVER_CSS;
        doc.head.appendChild(hoverStyle);
      }

      hoverStyle.disabled = false;

      // 3) the label + the containing block of the label
      applyAnchor(doc, frameWindow);
      getLabel(doc);

      const applyEnabled = () => {
        const current = doc.getElementById(EDGES_STYLE_ID);
        if (current) current.disabled = !enabled;
      };

      const onToggle = () => {
        enabled = readEnabled();
        applyEnabled();
      };

      window.addEventListener(TOGGLE_EVENT, onToggle);

      cleanupFrame = () => {
        window.removeEventListener(TOGGLE_EVENT, onToggle);
        doc.getElementById(EDGES_STYLE_ID)?.remove();
        doc.getElementById(HOVER_STYLE_ID)?.remove();
        doc.getElementById(LABEL_ID)?.remove();
        labelEl = null;
      };

      logToCanvas(
        `element edges ${enabled ? "on" : "off"} - hover feedback (blue border + name) active`,
      );
    } catch (error) {
      console.warn(
        "[outline-optimizer] attach failed:",
        error?.message || error,
      );

      retryTimer = window.setTimeout(attach, 500);
    }
  };

  // The watchdog lives in the EDITOR window (not in the canvas frame), so it
  // survives a frame replacement. It re-injects the stylesheets when the
  // editor wipes the canvas DOM (project switch, device reload, re-render).
  const startWatchdog = () => {
    if (watchdogTimer) return;

    watchdogTimer = window.setInterval(() => {
      if (disposed) return;

      try {
        const frameWindow = editor.Canvas?.getFrameEl?.()?.contentWindow;
        const doc = frameWindow?.document;

        if (!frameWindow || !doc || !doc.head || !doc.body) {
          attach();
          return;
        }

        const hasEdges = !!doc.getElementById(EDGES_STYLE_ID);
        const hasHover = !!doc.getElementById(HOVER_STYLE_ID);
        const hasLabel = !!doc.getElementById(LABEL_ID);

        if (!hasEdges || !hasHover || !hasLabel) {
          attach();
        }
      } catch {
        // Canvas tearing down; the next tick recovers.
      }
    }, 1000);
  };

  const onFrameLoad = () => {
    clearHover();
    attach();
    startWatchdog();
  };

  editor.onReady(onFrameLoad);
  editor.on("canvas:frame:load:body", onFrameLoad);
  editor.on("canvas:frame:load", onFrameLoad);

  startWatchdog();

  return () => {
    disposed = true;
    clearHover();
    cleanupFrame?.();
    cleanupFrame = null;
    clearTimeout(retryTimer);
    clearTimeout(logTimer);
    if (watchdogTimer) {
      clearInterval(watchdogTimer);
      watchdogTimer = 0;
    }
    editor.off("component:hovered", onHovered);
    editor.off("component:unhovered", onUnhovered);
    editor.off("component:deselected", onUnhovered);
    editor.off("component:remove", onUnhovered);
    editor.off("canvas:frame:load:body", onFrameLoad);
    editor.off("canvas:frame:load", onFrameLoad);
  };
};
