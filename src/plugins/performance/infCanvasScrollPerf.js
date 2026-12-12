/**
 * Infinitely canvas scroll performance (editor-only).
 *
 * WHAT WAS SLOW
 * GrapesJS reacts to EVERY scroll event of the canvas frame:
 *   - `canvas.refreshSpots()` -> repositions every "spot" overlay (one rect
 *     read + one style write per component of the page),
 *   - `updateTools()` -> repositions the toolbar / badge / highlighter.
 * On a heavy page (hundreds of components) the spots refresh alone is enough
 * to make the canvas stutter while scrolling.
 *
 * WHAT THIS PLUGIN DOES (and ONLY this)
 *   - While the canvas is scrolling, the spot refresh is SKIPPED and the
 *     overlay positions are refreshed once, when the scroll stops.
 *   - Outside of scrolling, the spot refresh is coalesced to at most one call
 *     per animation frame (several components can ask for a refresh in the
 *     same tick).
 *
 * WHAT IT DOES NOT DO
 *   - It never hides the editor chrome. The hover highlight, the badge with
 *     the element name and the toolbar stay visible at all times - hiding
 *     them is what broke the "blue border + name" feedback.
 *   - It never patches MutationObserver, console or postMessage.
 *   - It never suppresses mouse/hover events.
 *   - It never touches the published output (editor only, runtime only).
 *
 * @param {import('grapesjs').Editor} editor
 * @returns {() => void} cleanup
 */
export const infCanvasScrollPerf = (editor) => {
  if (!editor) return () => {};

  if (editor.__infCanvasScrollPerf) {
    return editor.__infCanvasScrollPerf.uninstall;
  }

  const SCROLL_IDLE_MS = 160;

  let disposed = false;
  let canvasWin = null;
  let scrollTimer = 0;
  let scrolling = false;
  let spotsPending = false;
  let spotsRaf = 0;

  let origRefreshSpots = null;
  let canvasDisposers = [];

  const safe = (fn, fallback = null) => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };

  const listen = (target, type, fn, options) => {
    if (!target || typeof target.addEventListener !== "function") return () => {};

    target.addEventListener(type, fn, options);

    return () => {
      try {
        target.removeEventListener(type, fn, options);
      } catch {
        // ignore
      }
    };
  };

  const flushSpots = () => {
    if (spotsRaf) {
      cancelAnimationFrame(spotsRaf);
      spotsRaf = 0;
    }

    spotsPending = false;

    safe(() => {
      if (typeof origRefreshSpots === "function") {
        origRefreshSpots({ all: true, spots: true });
      }
    });
  };

  const endScroll = () => {
    if (!scrolling) return;

    scrolling = false;
    clearTimeout(scrollTimer);

    // One final, accurate refresh of the overlays.
    flushSpots();
  };

  const startScroll = () => {
    if (disposed) return;

    if (!scrolling) {
      scrolling = true;
    }

    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(endScroll, SCROLL_IDLE_MS);
  };

  const patchCanvas = () => {
    const canvas = safe(() => editor.Canvas);

    if (!canvas || canvas.__infScrollPerfPatched) return;

    canvas.__infScrollPerfPatched = true;

    origRefreshSpots =
      typeof canvas.refreshSpots === "function"
        ? canvas.refreshSpots.bind(canvas)
        : null;

    canvas.refreshSpots = function (...args) {
      // While the user scrolls, every overlay position would be recomputed
      // for every scroll event - that is the stutter. Skip it and refresh
      // once the scroll stops.
      if (scrolling) {
        spotsPending = true;
        return;
      }

      if (spotsRaf) return;

      spotsRaf = requestAnimationFrame(() => {
        spotsRaf = 0;

        if (scrolling) {
          spotsPending = true;
          return;
        }

        safe(() => {
          if (typeof origRefreshSpots === "function") {
            origRefreshSpots(...args);
          }
        });
      });
    };
  };

  const restoreCanvas = () => {
    const canvas = safe(() => editor.Canvas);

    if (!canvas || !canvas.__infScrollPerfPatched) return;

    if (origRefreshSpots) {
      canvas.refreshSpots = origRefreshSpots;
    }

    delete canvas.__infScrollPerfPatched;
    origRefreshSpots = null;
  };

  const attachFrame = () => {
    canvasDisposers.forEach((dispose) => safe(dispose));
    canvasDisposers = [];

    canvasWin = safe(() => editor.Canvas?.getWindow?.());

    if (!canvasWin) return;

    canvasDisposers.push(
      listen(canvasWin, "scroll", startScroll, {
        capture: true,
        passive: true,
      }),
    );

    canvasDisposers.push(
      listen(canvasWin, "wheel", startScroll, {
        capture: true,
        passive: true,
      }),
    );

    canvasDisposers.push(
      listen(canvasWin, "touchmove", startScroll, {
        capture: true,
        passive: true,
      }),
    );

    // Diagnostic: the canvas console feed shows it, so the installation can be
    // verified without opening the developer tools. The console feed of the
    // canvas is installed a tick after the frame is loaded - the small delay
    // makes the message visible.
    try {
      setTimeout(() => {
        try {
          canvasWin?.console?.log?.(
            "[canvas-scroll-perf] spot refresh coalesced - the editor feedback stays visible while the page moves",
          );
        } catch {
          // ignore
        }
      }, 300);
    } catch {
      // ignore
    }
  };

  const uninstall = () => {
    disposed = true;

    clearTimeout(scrollTimer);

    if (spotsRaf) {
      cancelAnimationFrame(spotsRaf);
      spotsRaf = 0;
    }

    canvasDisposers.forEach((dispose) => safe(dispose));
    canvasDisposers = [];

    restoreCanvas();

    editor.__infCanvasScrollPerf = null;
  };

  editor.on("canvas:frame:load", attachFrame);
  editor.on("canvas:frame:load:body", attachFrame);
  editor.on("destroy", uninstall);

  patchCanvas();
  attachFrame();

  const api = { uninstall };
  editor.__infCanvasScrollPerf = api;

  return api.uninstall;
};
