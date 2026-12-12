/**
 * Observe scrolling inside the GrapesJS canvas only.
 *
 * @param {import('grapesjs').Editor} editor
 * @param {(info: {
 *   source: 'canvas',
 *   event: Event,
 *   element: Element | null,
 *   x: number,
 *   y: number
 * }) => void} callback
 * @returns {() => void} Cleanup function
 */
export function observeGrapesJSScroll(editor, callback) {
  const removers = [];
  const attachedWindows = new WeakSet();
  const seenEvents = new WeakSet();

  function addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);

    removers.push(() => {
      target.removeEventListener(type, handler, options);
    });
  }

  function attachDocument(doc, win) {
    if (!doc || !win || attachedWindows.has(win)) return;

    attachedWindows.add(win);

    const handleScroll = (event) => {
      if (seenEvents.has(event)) return;
      seenEvents.add(event);

      const target = event.target;

      const element =
        target?.nodeType === 9
          ? target.scrollingElement
          : target?.nodeType === 1
            ? target
            : doc.scrollingElement;

      callback({
        source: "canvas",
        event,
        element: element || null,
        x: element?.scrollLeft ?? win.scrollX,
        y: element?.scrollTop ?? win.scrollY,
      });
    };

    // All scrollable elements inside the canvas iframe.
    addListener(doc, "scroll", handleScroll, {
      capture: true,
      passive: true,
    });

    // Iframe viewport scrolling.
    addListener(win, "scroll", handleScroll, {
      passive: true,
    });
  }

  // Attach to the canvas iframe.
  function attachCanvasFrame(data = {}) {
    const win = data.window || editor.Canvas.getWindow();

    if (!win) return;

    try {
      attachDocument(win.document, win);
    } catch (error) {
      console.warn("Unable to observe GrapesJS canvas scrolling:", error);
    }
  }

  // Current iframe.
  attachCanvasFrame();

  // Future iframe reloads.
  editor.on("canvas:frame:load", attachCanvasFrame);

  removers.push(() => {
    editor.off("canvas:frame:load", attachCanvasFrame);
  });

  return () => {
    removers.splice(0).forEach((remove) => remove());
  };
}


/**
 * Temporarily changes canvas rendering while scrolling.
 *
 * @param {import('grapesjs').Editor} editor
 * @returns {() => void}
 */
export const improveEditorScroll = (editor) => {
  let previewTimeout = null;
  let stopObserving = null;
  let disposed = false;
  let body = null;
  let activatedByUs = false;

  const PREVIEW_DELAY = 50;
  const CLASS_NAME = "inf-bulk-scroll";

  const stopPreview = () => {
    if (!activatedByUs) return;

    activatedByUs = false;
    body?.classList.remove(CLASS_NAME);
  };

  const handleScroll = () => {
    if (disposed || !body) return;

    if (!activatedByUs) {
      // Preserve an existing class owned by another feature.
      if (body.classList.contains(CLASS_NAME)) return;

      body.classList.add(CLASS_NAME);
      activatedByUs = true;
    }

    clearTimeout(previewTimeout);

    previewTimeout = setTimeout(() => {
      previewTimeout = null;
      stopPreview();
    }, PREVIEW_DELAY);
  };

  const onReady = () => {
    if (disposed) return;

    body =  document.body; //editor.Canvas.getBody();

    if (!body) return;

    stopObserving = observeGrapesJSScroll(editor, handleScroll);
  };

  editor.onReady(onReady);

  return () => {
    disposed = true;

    clearTimeout(previewTimeout);
    previewTimeout = null;

    stopObserving?.();
    stopPreview();

    editor.off("load", onReady);
  };
};
