/**
 * Infinitely Studio Canvas Lag Fix
 *
 * ⚠️  THIS PLUGIN IS NOT INSTALLED AND MUST NOT BE INSTALLED AS IS.
 *
 * It hides the editor chrome while scrolling or dragging
 * (`.gjs-highlighter`, `.gjs-badge`, `.gjs-toolbar`, `.gjs-hoverer`,
 * `.gjs-resizer`, `.gjs-spot` -> opacity 0 / visibility hidden). That is
 * exactly what removed the blue border + element name the user expects from
 * the editor, and the `.inf-lag-scrolling` / `.inf-lag-dragging` class can
 * stay behind when a drag is interrupted, which leaves the feedback hidden
 * for good.
 *
 * It also patches MutationObserver (breaking the Tailwind runtime), the
 * console and window.postMessage.
 *
 * The scroll performance that is actually used now lives in
 * `src/plugins/performance/infCanvasScrollPerf.js` (it skips the spot
 * refresh while scrolling and never hides anything) plus the canvas-side
 * ticker throttling in `public/scripts/gsapRuner.dev.js`.
 *
 * Fixes heavy-page lag in GrapesJS canvas during:
 * - scrolling
 * - hover/mouse movement
 * - drag and drop
 *
 * This plugin is editor-only.
 * It does not change exported HTML/CSS.
 */

const TOOL_SELECTOR = [
  ".gjs-hoverer",
  ".gjs-highlighter",
  ".gjs-badge",
  ".gjs-toolbar",
  ".gjs-resizer",
  ".gjs-compt-count",
  ".gjs-spot",
  ".gjs-highlighter-sel",
].join(", ");

const TOOL_CSS = `
.inf-lag-scrolling ${TOOL_SELECTOR},
.inf-lag-dragging ${TOOL_SELECTOR} {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

.inf-lag-scrolling .gjs-selected,
.inf-lag-dragging .gjs-selected {
  transition: none !important;
}
`;

const CANVAS_CSS = `
body,
[data-gjs-type="wrapper"] > * {
  contain: style;
}

${TOOL_CSS}

html.inf-lag-scrolling,
html.inf-lag-scrolling body {
  scroll-behavior: auto !important;
}

html.inf-lag-dragging,
html.inf-lag-dragging body {
  user-select: none !important;
  -webkit-user-select: none !important;
}

html.inf-lag-pause-anim,
html.inf-lag-pause-anim body,
html.inf-lag-pause-anim * {
  animation-play-state: paused !important;
  transition: none !important;
}
`;

export function installInfCanvasLagFix(editor, userOptions = {}) {
  if (!editor) return () => {};

  if (editor.__infCanvasLagFix) {
    return editor.__infCanvasLagFix.uninstall;
  }

  const opts = {
    scrollIdleMs: 180,
    dragIdleMs: 160,

    hoverThrottleMs: 28,

    suppressHoverDuringScroll: true,
    suppressHoverDuringDrag: true,

    hideToolsDuringScroll: true,
    hideToolsDuringDrag: true,

    pauseCssAnimationsDuringDrag: true,
    pauseCssAnimationsDuringScroll: false,

    throttleGsapDuringScroll: true,
    throttleGsapDuringDrag: true,
    gsapScrollFps: 30,
    gsapDragFps: 20,

    patchCanvasMutationObservers: true,
    stripClassAndStyleFromObservers: true,
    safeAttributeFilter: [
      "src",
      "srcset",
      "data-src",
      "data-srcset",
      "href",
      "controls",
      "autoplay",
      "muted",
      "loop",
      "poster",
      "loading",
      "aria-hidden",
    ],

    suppressConsoleDuringInteractions: true,
    dropConsolePostMessagesDuringInteractions: true,

    disableComponentOutlineDuringInteractions: false,

    ...userOptions,
  };

  let disposed = false;

  let canvasWin = null;
  let canvasDoc = null;
  let rootEl = null;
  let canvasStyleEl = null;

  let scrollActive = false;
  let dragActive = false;

  let scrollTimer = 0;
  let dragTimer = 0;
  let setupTimeout = 0;

  let refreshRaf = 0;
  let spotsRaf = 0;
  let forceRefreshRaf = 0;
  let gsapCheckRaf = 0;

  let gsapOriginalFps = null;
  let outlineWasActive = false;

  let originalPostMessage = null;

  let origCanvasRefresh = null;
  let origCanvasRefreshSpots = null;

  const editorDisposers = [];
  let canvasDisposers = [];

  function safe(fn) {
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

  function listen(target, type, fn, options) {
    if (!target || typeof target.addEventListener !== "function") {
      return () => {};
    }

    target.addEventListener(type, fn, options);

    return () => {
      try {
        target.removeEventListener(type, fn, options);
      } catch {
        // ignore
      }
    };
  }

  function addCanvasDisposer(fn) {
    canvasDisposers.push(fn);
  }

  function isInteracting() {
    return scrollActive || dragActive;
  }

  function getModeTargets() {
    return [
      rootEl,
      canvasDoc?.body,
      safe(() => editor.Canvas?.getCanvas?.()),
      safe(() => editor.Canvas?.getElement?.()),
      safe(() => editor.Canvas?.getFrame?.()),
    ].filter(Boolean);
  }

  function addClass(className) {
    getModeTargets().forEach((el) => {
      try {
        el.classList.add(className);
      } catch {
        // ignore
      }
    });
  }

  function removeClass(className) {
    getModeTargets().forEach((el) => {
      try {
        el.classList.remove(className);
      } catch {
        // ignore
      }
    });
  }

  function injectParentStyles() {
    if (typeof document === "undefined") return;

    if (document.querySelector("style[data-inf-lag-fix-parent]")) {
      return;
    }

    const style = document.createElement("style");
    style.dataset.infLagFixParent = "true";
    style.textContent = TOOL_CSS;

    (document.head || document.documentElement).appendChild(style);
  }

  function injectCanvasStyles() {
    if (!canvasDoc || !rootEl) return;

    if (canvasDoc.querySelector("style[data-inf-lag-fix]")) {
      canvasStyleEl = canvasDoc.querySelector("style[data-inf-lag-fix]");
      return;
    }

    canvasStyleEl = canvasDoc.createElement("style");
    canvasStyleEl.dataset.infLagFix = "true";
    canvasStyleEl.textContent = CANVAS_CSS;

    const parent = canvasDoc.head || rootEl;
    parent.appendChild(canvasStyleEl);
  }

  function getObserverPatchScript() {
    const safeAttrs = JSON.stringify(opts.safeAttributeFilter);
    const stripClassStyle = opts.stripClassAndStyleFromObservers ? "true" : "false";

    return `
(function () {
  if (window.__infLagFixObserverPatch) return;
  window.__infLagFixObserverPatch = true;

  const SAFE_ATTRS = ${safeAttrs};
  const STRIP_CLASS_STYLE = ${stripClassStyle};

  const OriginalMutationObserver = window.MutationObserver;
  if (!OriginalMutationObserver || !OriginalMutationObserver.prototype) return;

  const originalObserve = OriginalMutationObserver.prototype.observe;

  function patchedObserve(target, init) {
    try {
      if (init && typeof init === "object") {
        const isRootTarget =
          target === document ||
          target === document.body ||
          target === document.documentElement;

        if (init.attributes && isRootTarget) {
          init = Object.assign({}, init);

          if (!init.attributeFilter) {
            init.attributeFilter = SAFE_ATTRS.slice();
          } else if (STRIP_CLASS_STYLE) {
            init.attributeFilter = init.attributeFilter.filter(function (name) {
              return name !== "class" && name !== "style";
            });

            if (!init.attributeFilter.length) {
              init.attributes = false;
            }
          }
        }
      }
    } catch (err) {
      // ignore
    }

    return originalObserve.call(this, target, init);
  }

  try {
    window.__infLagFixObservers = new Set();

    class PatchedMutationObserver extends OriginalMutationObserver {
      constructor(callback) {
        super(callback);
        window.__infLagFixObservers.add(this);
      }
    }

    PatchedMutationObserver.prototype.observe = patchedObserve;
    window.MutationObserver = PatchedMutationObserver;
  } catch (err) {
    OriginalMutationObserver.prototype.observe = patchedObserve;
  }
})();
    `;
  }

  function injectObserverPatch() {
    if (!opts.patchCanvasMutationObservers) return;
    if (!canvasDoc || !rootEl) return;

    if (canvasDoc.querySelector("script[data-inf-lag-fix-mo]")) {
      return;
    }

    const script = canvasDoc.createElement("script");
    script.dataset.infLagFixMo = "true";
    script.textContent = getObserverPatchScript();

    const parent = canvasDoc.head || rootEl;
    parent.prepend(script);
  }

  function patchPostMessage() {
    if (typeof window === "undefined") return;
    if (originalPostMessage || typeof window.postMessage !== "function") return;

    originalPostMessage = window.postMessage.bind(window);

    window.postMessage = function (message, targetOrigin, transfer) {
      if (
        opts.dropConsolePostMessagesDuringInteractions &&
        isInteracting() &&
        message &&
        typeof message === "object" &&
        message.type === "CONSOLE_LOG"
      ) {
        return;
      }

      return originalPostMessage(message, targetOrigin, transfer);
    };
  }

  function unpatchPostMessage() {
    if (originalPostMessage) {
      window.postMessage = originalPostMessage;
      originalPostMessage = null;
    }
  }

  function patchCanvasConsole() {
    if (!canvasWin || !canvasWin.console) return;

    const consoleObj = canvasWin.console;

    if (consoleObj.__infLagFixPatched) return;

    consoleObj.__infLagFixPatched = true;

    const methods = ["log", "info", "debug", "trace", "table", "dir"];

    methods.forEach((method) => {
      const original = consoleObj[method];

      if (typeof original !== "function") return;

      consoleObj[method] = function (...args) {
        if (opts.suppressConsoleDuringInteractions && isInteracting()) {
          return;
        }

        return original.apply(consoleObj, args);
      };
    });
  }

  function applyGsapFps() {
    const gsap = canvasWin?.gsap;

    if (!gsap || !gsap.ticker || typeof gsap.ticker.fps !== "function") {
      return;
    }

    if (gsapOriginalFps == null) {
      try {
        gsapOriginalFps = gsap.ticker.fps();
      } catch {
        gsapOriginalFps = 60;
      }
    }

    const shouldThrottle =
      (dragActive && opts.throttleGsapDuringDrag) ||
      (scrollActive && opts.throttleGsapDuringScroll);

    const targetFps = shouldThrottle
      ? dragActive
        ? opts.gsapDragFps
        : opts.gsapScrollFps
      : gsapOriginalFps || 60;

    try {
      gsap.ticker.fps(targetFps);
    } catch {
      // ignore
    }
  }

  function waitForGsap(attempts = 140) {
    if (!canvasWin) return;

    let tries = 0;

    const check = () => {
      if (disposed || !canvasWin) return;

      if (canvasWin.gsap) {
        applyGsapFps();
        return;
      }

      if (tries < attempts) {
        tries += 1;
        gsapCheckRaf = canvasWin.requestAnimationFrame(check);
      }
    };

    check();
  }

  function syncAnimationClass() {
    const shouldPause =
      (dragActive && opts.pauseCssAnimationsDuringDrag) ||
      (scrollActive && opts.pauseCssAnimationsDuringScroll);

    if (shouldPause) {
      addClass("inf-lag-pause-anim");
    } else {
      removeClass("inf-lag-pause-anim");
    }
  }

  function syncOutline() {
    if (!opts.disableComponentOutlineDuringInteractions) return;

    try {
      if (isInteracting()) {
        if (
          !outlineWasActive &&
          typeof editor.Commands?.isActive === "function" &&
          editor.Commands.isActive("core:component-outline")
        ) {
          outlineWasActive = true;
          editor.stopCommand("core:component-outline");
        }
      } else if (outlineWasActive) {
        outlineWasActive = false;
        editor.runCommand("core:component-outline");
      }
    } catch {
      // ignore
    }
  }

  function forceRefresh() {
    if (forceRefreshRaf) return;

    forceRefreshRaf = requestAnimationFrame(() => {
      forceRefreshRaf = 0;

      safe(() => {
        if (typeof origCanvasRefreshSpots === "function") {
          origCanvasRefreshSpots({ all: true, spots: true });
        }
      });

      safe(() => {
        if (typeof origCanvasRefresh === "function") {
          origCanvasRefresh({ tools: true });
        }
      });
    });
  }

  function patchCanvasMethods() {
    const canvas = safe(() => editor.Canvas);

    if (!canvas || canvas.__infLagFixPatched) return;

    canvas.__infLagFixPatched = true;

    origCanvasRefresh =
      typeof canvas.refresh === "function" ? canvas.refresh.bind(canvas) : null;

    origCanvasRefreshSpots =
      typeof canvas.refreshSpots === "function"
        ? canvas.refreshSpots.bind(canvas)
        : null;

    canvas.refresh = function (...args) {
      if (scrollActive) return;

      if (refreshRaf) return;

      refreshRaf = requestAnimationFrame(() => {
        refreshRaf = 0;

        if (!scrollActive && typeof origCanvasRefresh === "function") {
          origCanvasRefresh(...args);
        }
      });
    };

    canvas.refreshSpots = function (...args) {
      if (scrollActive) return;

      if (spotsRaf) return;

      spotsRaf = requestAnimationFrame(() => {
        spotsRaf = 0;

        if (!scrollActive && typeof origCanvasRefreshSpots === "function") {
          origCanvasRefreshSpots(...args);
        }
      });
    };
  }

  function restoreCanvasMethods() {
    const canvas = safe(() => editor.Canvas);

    if (!canvas || !canvas.__infLagFixPatched) return;

    if (origCanvasRefresh) {
      canvas.refresh = origCanvasRefresh;
    }

    if (origCanvasRefreshSpots) {
      canvas.refreshSpots = origCanvasRefreshSpots;
    }

    delete canvas.__infLagFixPatched;
  }

  function startScroll() {
    if (disposed) return;

    if (!scrollActive) {
      scrollActive = true;

      if (opts.hideToolsDuringScroll) {
        addClass("inf-lag-scrolling");
      }

      syncAnimationClass();
      applyGsapFps();
      syncOutline();
    }

    clearTimeout(scrollTimer);

    scrollTimer = setTimeout(() => {
      endScroll();
    }, opts.scrollIdleMs);
  }

  function endScroll() {
    if (!scrollActive) return;

    scrollActive = false;

    clearTimeout(scrollTimer);

    removeClass("inf-lag-scrolling");

    syncAnimationClass();
    applyGsapFps();
    syncOutline();
    forceRefresh();
  }

  function startDrag() {
    if (disposed) return;

    if (!dragActive) {
      dragActive = true;

      if (opts.hideToolsDuringDrag) {
        addClass("inf-lag-dragging");
      }

      syncAnimationClass();
      applyGsapFps();
      syncOutline();
    }

    clearTimeout(dragTimer);
  }

  function endDrag() {
    clearTimeout(dragTimer);

    dragTimer = setTimeout(() => {
      if (!dragActive) return;

      dragActive = false;

      removeClass("inf-lag-dragging");

      syncAnimationClass();
      applyGsapFps();
      syncOutline();
      forceRefresh();
    }, opts.dragIdleMs);
  }

  function setupCanvasListeners() {
    if (!canvasWin || !canvasDoc) return;

    addCanvasDisposer(
      listen(canvasWin, "scroll", startScroll, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "wheel", startScroll, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasWin, "touchmove", startScroll, {
        capture: true,
        passive: true,
      })
    );

    if ("onscrollend" in canvasWin) {
      addCanvasDisposer(
        listen(canvasWin, "scrollend", endScroll, {
          passive: true,
        })
      );
    }

    addCanvasDisposer(
      listen(canvasDoc, "dragstart", startDrag, {
        capture: true,
        passive: true,
      })
    );

    addCanvasDisposer(
      listen(canvasDoc, "drag", startDrag, {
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

    const hoverEvents = [
      "mouseover",
      "mouseout",
      "mouseenter",
      "mouseleave",
      "pointerover",
      "pointerout",
      "pointerenter",
      "pointerleave",
    ];

    hoverEvents.forEach((type) => {
      addCanvasDisposer(
        listen(
          canvasDoc,
          type,
          (event) => {
            if (
              (scrollActive && opts.suppressHoverDuringScroll) ||
              (dragActive && opts.suppressHoverDuringDrag)
            ) {
              event.stopImmediatePropagation();
            }
          },
          {
            capture: true,
            passive: true,
          }
        )
      );
    });

    let lastMoveTime = 0;

    addCanvasDisposer(
      listen(
        canvasDoc,
        "mousemove",
        (event) => {
          if (scrollActive) {
            event.stopImmediatePropagation();
            return;
          }

          if (dragActive) {
            return;
          }

          if (opts.hoverThrottleMs <= 0) return;

          const now =
            canvasWin?.performance?.now?.() ?? performance.now();

          if (now - lastMoveTime < opts.hoverThrottleMs) {
            event.stopImmediatePropagation();
          } else {
            lastMoveTime = now;
          }
        },
        {
          capture: true,
          passive: true,
        }
      )
    );
  }

  function teardownCanvas() {
    canvasDisposers.forEach((dispose) => {
      safe(dispose);
    });

    canvasDisposers = [];

    if (gsapCheckRaf && canvasWin) {
      safe(() => canvasWin.cancelAnimationFrame(gsapCheckRaf));
    }

    gsapCheckRaf = 0;

    clearTimeout(scrollTimer);
    clearTimeout(dragTimer);

    scrollActive = false;
    dragActive = false;

    outlineWasActive = false;

    canvasWin = null;
    canvasDoc = null;
    rootEl = null;
    canvasStyleEl = null;
  }

  function setupCanvas() {
    teardownCanvas();

    canvasWin = safe(() => editor.Canvas?.getWindow?.());
    canvasDoc = safe(() => editor.Canvas?.getDocument?.());
    rootEl = canvasDoc?.documentElement || null;

    if (!canvasWin || !canvasDoc || !rootEl) return;

    injectCanvasStyles();
    injectObserverPatch();
    setupCanvasListeners();
    patchCanvasConsole();
    waitForGsap();
    patchCanvasMethods();
  }

  function setupEarly() {
    const win = safe(() => editor.Canvas?.getWindow?.());
    const doc = safe(() => editor.Canvas?.getDocument?.());

    if (!win || !doc) return;

    canvasWin = win;
    canvasDoc = doc;
    rootEl = doc.documentElement;

    injectObserverPatch();
  }

  function requestSetup() {
    clearTimeout(setupTimeout);
    setupTimeout = setTimeout(setupCanvas, 0);
  }

  function uninstall() {
    disposed = true;

    editorDisposers.forEach((dispose) => {
      safe(dispose);
    });

    editorDisposers.length = 0;

    teardownCanvas();
    restoreCanvasMethods();
    unpatchPostMessage();

    clearTimeout(setupTimeout);

    if (refreshRaf) cancelAnimationFrame(refreshRaf);
    if (spotsRaf) cancelAnimationFrame(spotsRaf);
    if (forceRefreshRaf) cancelAnimationFrame(forceRefreshRaf);

    refreshRaf = 0;
    spotsRaf = 0;
    forceRefreshRaf = 0;

    safe(() => {
      document
        .querySelector("style[data-inf-lag-fix-parent]")
        ?.remove();
    });

    editor.__infCanvasLagFix = null;
  }

  editorDisposers.push(
    editorOn("canvas:frame:load:head", setupEarly)
  );

  editorDisposers.push(
    editorOn("canvas:frame:load:body", requestSetup)
  );

  editorDisposers.push(
    editorOn("canvas:frame:load", requestSetup)
  );

  editorDisposers.push(
    editorOn("load", () => {
      injectParentStyles();
      patchPostMessage();
      patchCanvasMethods();
      requestSetup();
    })
  );

  editorDisposers.push(editorOn("component:drag:start", startDrag));
  editorDisposers.push(editorOn("component:drag:end", endDrag));

  editorDisposers.push(editorOn("block:drag:start", startDrag));
  editorDisposers.push(editorOn("block:drag:end", endDrag));

  editorDisposers.push(editorOn("component:drag", startDrag));

  editorDisposers.push(editorOn("destroy", uninstall));

  injectParentStyles();
  patchPostMessage();
  patchCanvasMethods();
  requestSetup();

  const api = {
    uninstall,
    setScrollActive: startScroll,
    setDragActive: startDrag,
  };

  editor.__infCanvasLagFix = api;

  return api.uninstall;
}