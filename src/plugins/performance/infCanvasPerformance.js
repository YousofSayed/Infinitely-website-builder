/**
 * Infinitely Studio canvas performance controller.
 *
 * Editor-only optimizations for heavy GrapesJS pages.
 *
 * Goals:
 * - Preserve exported HTML/CSS.
 * - Preserve fixed/sticky/absolute behavior.
 * - Avoid global will-change/transform hacks.
 * - Avoid global content-visibility.
 * - Reduce editor decoration cost during scrolling/dragging.
 * - Optionally reduce offscreen CSS animation cost in heavy-animation mode.
 * - Avoid observing every DOM node.
 */

const PERF_CSS = `
/*
  Infinitely Studio editor-only canvas performance styles.
  These styles are injected into the GrapesJS iframe and must not be exported.
*/

/*
  Preserve existing useful containment.
  contain: style is safe because it does not create a containing block
  for fixed or sticky descendants.
*/
body,
[data-gjs-type="wrapper"] > * {
  contain: style;
}

/*
  GrapesJS editor decorations should not animate during fast editing.
*/
.gjs-hoverer,
.gjs-highlighter,
.gjs-badge,
.gjs-selected-badge {
  transition: none !important;
}

/*
  During scrolling and dragging, hide non-essential hover/selection decoration.
  This reduces paint invalidation and hit-testing work.

  We avoid display:none where possible because some editor overlays may be
  positioned by GrapesJS. visibility + opacity + pointer-events is safer.
*/
html.inf-editor-scrolling .gjs-hoverer,
html.inf-editor-scrolling .gjs-highlighter,
html.inf-editor-scrolling .gjs-badge,
html.inf-editor-scrolling .gjs-selected-badge,
html.inf-editor-dragging .gjs-hoverer,
html.inf-editor-dragging .gjs-highlighter,
html.inf-editor-dragging .gjs-badge,
html.inf-editor-dragging .gjs-selected-badge {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

/*
  Avoid transitions on selected component decoration while scrolling/dragging.
*/
html.inf-editor-scrolling .gjs-selected,
html.inf-editor-dragging .gjs-selected {
  transition: none !important;
}

/*
  If the user CSS uses smooth scrolling, force immediate scrolling inside the
  editor while the editor is already in a scrolling state.
*/
html.inf-editor-scrolling,
html.inf-editor-scrolling body {
  scroll-behavior: auto !important;
}

/*
  Prevent accidental text selection while dragging.
*/
html.inf-editor-dragging,
html.inf-editor-dragging body {
  user-select: none !important;
  -webkit-user-select: none !important;
}

/*
  Optional safe effect reduction.

  This is intentionally not enabled by default. If you verify an element is
  safe, you may add .inf-perf-effect-safe to it and enable the
  inf-editor-fast-effects mode.

  box-shadow and text-shadow do not create containing blocks and do not
  affect fixed positioning, unlike transform/filter/will-change.
*/
html.inf-editor-fast-effects .inf-perf-effect-safe,
html.inf-editor-fast-effects .inf-perf-effect-safe * {
  box-shadow: none !important;
  text-shadow: none !important;
}
`;

export function installInfinitelyCanvasPerformance(editor, options = {}) {
  if (!editor || editor.__infCanvasPerfInstalled) {
    return () => {};
  }

  editor.__infCanvasPerfInstalled = true;

  const opts = {
    scrollIdleMs: 180,
    dragEndMs: 120,
    scrollFps: 30,
    dragFps: 24,
    normalFps: 60,
    heavyAnimations: false,
    suppressHoverDuringScroll: true,
    injectStyles: true,
    observeTopLevelSections: true,
    intersectionRootMargin: "600px 0px",
    ...options,
  };

  const editorDisposers = [];
  let canvasDisposers = [];

  let canvasWin = null;
  let canvasDoc = null;
  let rootEl = null;
  let wrapperEl = null;

  let perfStyleEl = null;
  let offscreenStyleEl = null;

  let io = null;
  let mo = null;

  let setupTimeout = 0;
  let scrollTimer = 0;
  let dragTimer = 0;
  let styleRaf = 0;
  let gsapCheckRaf = 0;
  let gsapNormalFps = null;

  const activeModes = new Set();
  const observedEls = new Set();
  const offscreenEls = new Set();
  const lastIntersection = new WeakMap();

  function safeGet(fn) {
    try {
      return fn();
    } catch {
      return null;
    }
  }

  function editorOn(event, fn) {
    editor.on(event, fn);
    return () => editor.off(event, fn);
  }

  function listen(target, type, fn, listenerOptions) {
    if (!target || typeof target.addEventListener !== "function") {
      return () => {};
    }

    target.addEventListener(type, fn, listenerOptions);
    return () => target.removeEventListener(type, fn, listenerOptions);
  }

  function addCanvasDisposer(fn) {
    canvasDisposers.push(fn);
  }

  function getCanvasTargets() {
    return [
      rootEl,
      canvasDoc?.body,
      safeGet(() => editor.Canvas?.getCanvas?.()),
    ].filter(Boolean);
  }

  function setMode(mode, active) {
    const cls = `inf-editor-${mode}`;
    const targets = getCanvasTargets();

    if (active) {
      if (activeModes.has(mode)) return;

      activeModes.add(mode);
      targets.forEach((target) => target.classList.add(cls));

      if (mode === "heavy-animations") {
        refreshIntersectionObservation();
      }
    } else {
      if (!activeModes.has(mode)) return;

      activeModes.delete(mode);
      targets.forEach((target) => target.classList.remove(cls));

      if (mode === "heavy-animations") {
        clearOffscreen();
      }
    }

    try {
      editor.trigger?.("inf:perf:mode", { mode, active });
    } catch {
      // Ignore editor trigger failures.
    }

    applyGsapTuning();
  }

  function applyGsapTuning() {
    const gsap = canvasWin?.gsap;

    if (!gsap || !gsap.ticker || typeof gsap.ticker.fps !== "function") {
      return;
    }

    if (gsapNormalFps == null) {
      try {
        gsapNormalFps = gsap.ticker.fps();
      } catch {
        gsapNormalFps = opts.normalFps;
      }
    }

    const targetFps = activeModes.has("drag")
      ? opts.dragFps
      : activeModes.has("scroll")
        ? opts.scrollFps
        : gsapNormalFps || opts.normalFps;

    try {
      gsap.ticker.fps(targetFps);
    } catch {
      // Ignore GSAP ticker failures.
    }
  }

  function waitForGsap(attempts = 120) {
    if (!canvasWin) return;

    if (canvasWin.gsap) {
      applyGsapTuning();
      return;
    }

    if (attempts <= 0) return;

    gsapCheckRaf = canvasWin.requestAnimationFrame(() =>
      waitForGsap(attempts - 1)
    );
  }

  function injectStyles() {
    if (!opts.injectStyles || !canvasDoc || !rootEl) return;

    const parent = canvasDoc.head || rootEl;

    if (!canvasDoc.querySelector("style[data-inf-perf-base]")) {
      perfStyleEl = canvasDoc.createElement("style");
      perfStyleEl.dataset.infPerfBase = "true";
      perfStyleEl.textContent = PERF_CSS;
      parent.appendChild(perfStyleEl);
    }

    if (!canvasDoc.querySelector("style[data-inf-perf-offscreen]")) {
      offscreenStyleEl = canvasDoc.createElement("style");
      offscreenStyleEl.dataset.infPerfOffscreen = "true";
      parent.appendChild(offscreenStyleEl);
    }
  }

  function updateOffscreenStyles() {
    if (!offscreenStyleEl) return;

    if (!activeModes.has("heavy-animations")) {
      offscreenStyleEl.textContent = "";
      return;
    }

    const selectors = [];

    offscreenEls.forEach((el) => {
      if (!el || !el.isConnected) return;
      if (!wrapperEl || el.parentElement !== wrapperEl) return;

      const index = Array.prototype.indexOf.call(wrapperEl.children, el) + 1;
      if (index > 0) {
        selectors.push(`[data-gjs-type="wrapper"] > *:nth-child(${index})`);
      }
    });

    const pauseRules = selectors
      .map((selector) => {
        return [
          `html.inf-editor-heavy-animations ${selector}:not(:hover):not(.gjs-selected),`,
          `html.inf-editor-heavy-animations ${selector}:not(:hover):not(.gjs-selected) * {`,
          `  animation-play-state: paused !important;`,
          `}`,
        ].join("\n");
      })
      .join("\n");

    /*
      High-specificity selected rule.

      We repeat .gjs-selected to increase specificity and ensure selected
      components remain animated while the user is actively editing them.
    */
    const selectedRules = [
      "html.inf-editor-heavy-animations body [data-gjs-type=\"wrapper\"] .gjs-selected.gjs-selected,",
      "html.inf-editor-heavy-animations body [data-gjs-type=\"wrapper\"] .gjs-selected.gjs-selected * {",
      "  animation-play-state: running !important;",
      "}",
    ].join("\n");

    offscreenStyleEl.textContent = [pauseRules, selectedRules]
      .filter(Boolean)
      .join("\n");
  }

  function scheduleStyleUpdate() {
    if (!canvasWin || styleRaf) return;

    styleRaf = canvasWin.requestAnimationFrame(() => {
      styleRaf = 0;
      updateOffscreenStyles();
    });
  }

  function clearOffscreen() {
    offscreenEls.clear();
    updateOffscreenStyles();
  }

  function isFixedOrSticky(el) {
    try {
      const position = canvasWin.getComputedStyle(el).position;
      return position === "fixed" || position === "sticky";
    } catch {
      return false;
    }
  }

  function isSelectedInside(el) {
    try {
      const selectedEl = editor.getSelected?.()?.getEl?.();
      return Boolean(selectedEl && el.contains(selectedEl));
    } catch {
      return false;
    }
  }

  function observeTopLevelEl(el) {
    if (!opts.observeTopLevelSections) return;
    if (!io || !wrapperEl) return;
    if (!el || el.nodeType !== 1) return;
    if (el === wrapperEl) return;
    if (observedEls.has(el)) return;
    if (el.parentElement !== wrapperEl) return;

    /*
      Do not observe fixed/sticky top-level elements.
      This avoids surprising behavior around fixed-position UI.
    */
    if (isFixedOrSticky(el)) return;

    observedEls.add(el);
    io.observe(el);
  }

  function unobserveEl(el) {
    if (!el || el.nodeType !== 1) return;

    if (observedEls.delete(el) && io) {
      try {
        io.unobserve(el);
      } catch {
        // Ignore unobserve failures.
      }
    }

    offscreenEls.delete(el);

    try {
      lastIntersection.delete(el);
    } catch {
      // Ignore WeakMap delete failures.
    }
  }

  function onIntersection(entries) {
    for (const entry of entries) {
      const el = entry.target;

      try {
        lastIntersection.set(el, entry.isIntersecting);
      } catch {
        // Ignore WeakMap set failures.
      }

      if (!activeModes.has("heavy-animations")) {
        if (offscreenEls.delete(el)) {
          scheduleStyleUpdate();
        }
        continue;
      }

      if (!entry.isIntersecting && !isSelectedInside(el)) {
        if (!offscreenEls.has(el)) {
          offscreenEls.add(el);
          scheduleStyleUpdate();
        }
      } else {
        if (offscreenEls.delete(el)) {
          scheduleStyleUpdate();
        }
      }
    }
  }

  function refreshIntersectionObservation() {
    if (!io) return;

    io.disconnect();

    const previous = [...observedEls];
    observedEls.clear();

    previous.forEach((el) => {
      if (el && el.isConnected) {
        observedEls.add(el);
        io.observe(el);
      }
    });
  }

  function setupIntersectionObserver() {
    if (!opts.observeTopLevelSections) return;
    if (!canvasWin || !canvasWin.IntersectionObserver) return;
    if (!wrapperEl) return;

    io = new canvasWin.IntersectionObserver(onIntersection, {
      root: null,
      rootMargin: opts.intersectionRootMargin,
      threshold: 0,
    });

    Array.from(wrapperEl.children).forEach(observeTopLevelEl);
  }

  function setupMutationObserver() {
    if (!canvasWin || !canvasWin.MutationObserver) return;
    if (!wrapperEl) return;

    /*
      Important:
      Observe only direct wrapper children, not the whole subtree.

      This is dramatically cheaper than subtree observation on large pages.
    */
    mo = new canvasWin.MutationObserver((mutations) => {
      let structureChanged = false;

      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            observeTopLevelEl(node);
            structureChanged = true;
          }
        });

        mutation.removedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            unobserveEl(node);
            structureChanged = true;
          }
        });
      }

      if (structureChanged) {
        scheduleStyleUpdate();
      }
    });

    mo.observe(wrapperEl, {
      childList: true,
      subtree: false,
      attributes: false,
      characterData: false,
    });
  }

  function teardownCanvas() {
    canvasDisposers.forEach((dispose) => {
      try {
        dispose();
      } catch {
        // Ignore disposer failures.
      }
    });

    canvasDisposers = [];

    if (io) {
      io.disconnect();
      io = null;
    }

    if (mo) {
      mo.disconnect();
      mo = null;
    }

    if (styleRaf && canvasWin) {
      canvasWin.cancelAnimationFrame(styleRaf);
    }

    if (gsapCheckRaf && canvasWin) {
      canvasWin.cancelAnimationFrame(gsapCheckRaf);
    }

    styleRaf = 0;
    gsapCheckRaf = 0;

    observedEls.clear();
    offscreenEls.clear();
    activeModes.clear();

    clearTimeout(scrollTimer);
    clearTimeout(dragTimer);

    canvasWin = null;
    canvasDoc = null;
    rootEl = null;
    wrapperEl = null;
    perfStyleEl = null;
    offscreenStyleEl = null;
    gsapNormalFps = null;
  }

  function beginScroll() {
    setMode("scroll", true);

    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      setMode("scroll", false);
    }, opts.scrollIdleMs);
  }

  function endScrollNow() {
    clearTimeout(scrollTimer);
    setMode("scroll", false);
  }

  function suppressHover(event) {
    if (!activeModes.has("scroll")) return;

    /*
      During active scrolling we do not need hover detection.
      This prevents expensive GrapesJS hover processing.
    */
    event.stopImmediatePropagation();
  }

  function beginDrag() {
    setMode("drag", true);
    clearTimeout(dragTimer);
  }

  function endDrag() {
    clearTimeout(dragTimer);
    dragTimer = setTimeout(() => {
      setMode("drag", false);
    }, opts.dragEndMs);
  }

  function onSelected() {
    if (!offscreenEls.size) return;

    const selectedEl = safeGet(() => editor.getSelected?.()?.getEl?.());
    if (!selectedEl) return;

    let changed = false;

    offscreenEls.forEach((el) => {
      if (el && el.contains && el.contains(selectedEl)) {
        offscreenEls.delete(el);
        changed = true;
      }
    });

    if (changed) {
      scheduleStyleUpdate();
    }
  }

  function ensureWrapperThenObserve(attempts = 30) {
    wrapperEl = safeGet(() => editor.getWrapper?.()?.getEl?.());

    if (wrapperEl) {
      setupIntersectionObserver();
      setupMutationObserver();
      updateOffscreenStyles();

      if (opts.heavyAnimations) {
        setMode("heavy-animations", true);
      }

      return;
    }

    if (attempts > 0 && canvasWin) {
      canvasWin.requestAnimationFrame(() =>
        ensureWrapperThenObserve(attempts - 1)
      );
    }
  }

  function setupCanvas() {
    teardownCanvas();

    canvasWin = safeGet(() => editor.Canvas?.getWindow?.());
    canvasDoc = safeGet(() => editor.Canvas?.getDocument?.());
    rootEl = canvasDoc?.documentElement || null;

    if (!canvasWin || !canvasDoc || !rootEl) return;

    injectStyles();

    addCanvasDisposer(
      listen(canvasWin, "scroll", beginScroll, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "wheel", beginScroll, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "touchmove", beginScroll, {
        capture: true,
        passive: true,
      })
    );

    if ("onscrollend" in canvasWin) {
      addCanvasDisposer(
        listen(canvasWin, "scrollend", endScrollNow, {
          passive: true,
        })
      );
    }

    if (opts.suppressHoverDuringScroll) {
      const hoverEvents = [
        "pointerover",
        "pointermove",
        "mouseover",
        "mousemove",
      ];

      hoverEvents.forEach((type) => {
        addCanvasDisposer(
          listen(canvasDoc, type, suppressHover, {
            capture: true,
            passive: true,
          })
        );
      });
    }

    addCanvasDisposer(
      listen(canvasDoc, "dragstart", beginDrag, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasDoc, "drag", beginDrag, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasDoc, "dragend", endDrag, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasDoc, "drop", endDrag, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "gsap:run", applyGsapTuning, {
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "gsap:all:run", applyGsapTuning, {
        passive: true,
      })
    );

    waitForGsap();
    ensureWrapperThenObserve();
  }

  function requestSetup() {
    clearTimeout(setupTimeout);
    setupTimeout = setTimeout(setupCanvas, 0);
  }

  function uninstall() {
    teardownCanvas();

    editorDisposers.forEach((dispose) => {
      try {
        dispose();
      } catch {
        // Ignore disposer failures.
      }
    });

    editorDisposers.length = 0;

    clearTimeout(setupTimeout);

    editor.__infCanvasPerfInstalled = false;
  }

  editorDisposers.push(editorOn("canvas:frame:load", requestSetup));
  editorDisposers.push(editorOn("canvas:frame:load:body", requestSetup));
  editorDisposers.push(editorOn("component:drag:start", beginDrag));
  editorDisposers.push(editorOn("component:drag:end", endDrag));
  editorDisposers.push(editorOn("component:selected", onSelected));
  editorDisposers.push(editorOn("destroy", uninstall));

  function hasCommand(name) {
    try {
      return Boolean(editor.Commands?.get?.(name));
    } catch {
      return false;
    }
  }

  if (editor.Commands) {
    if (!hasCommand("inf:perf:enable-heavy-animations")) {
      editor.Commands.add("inf:perf:enable-heavy-animations", {
        run: () => setMode("heavy-animations", true),
      });
    }

    if (!hasCommand("inf:perf:disable-heavy-animations")) {
      editor.Commands.add("inf:perf:disable-heavy-animations", {
        run: () => setMode("heavy-animations", false),
      });
    }

    if (!hasCommand("inf:perf:toggle-heavy-animations")) {
      editor.Commands.add("inf:perf:toggle-heavy-animations", {
        run: () =>
          setMode(
            "heavy-animations",
            !activeModes.has("heavy-animations")
          ),
      });
    }
  }

  requestSetup();

  return uninstall;
}